import {
  configureWebPush,
  getSupabaseAdmin,
  getSupabasePublicClient,
  isAllowedPushEndpoint,
  webpush,
} from './_pushUtils.js';

interface ApiRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (body: unknown) => void;
}

interface SubscriptionRow {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

function isInvalidApiKeyMessage(msg: string): boolean {
  const lower = msg.toLowerCase();
  return (
    lower.includes('invalid api key') ||
    lower.includes('no api key') ||
    lower.includes('apikey') ||
    lower.includes('service_role')
  );
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  try {
    if (req.method !== 'POST') {
      return res.status(405).json({ error: 'Method not allowed' });
    }

    const pushConfig = configureWebPush();
    if (!pushConfig.ok) {
      return res.status(503).json({ error: pushConfig.reason });
    }

    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      return res.status(503).json({
        error:
          'Sunucuda SUPABASE_URL veya SUPABASE_SERVICE_ROLE_KEY eksik. Vercel Environment Variables bölümünü kontrol edin.',
      });
    }

    const authHeaderRaw = req.headers.authorization ?? req.headers.Authorization;
    const authHeader = Array.isArray(authHeaderRaw) ? authHeaderRaw[0] ?? '' : authHeaderRaw ?? '';
    const accessToken = /^Bearer\s+/i.test(authHeader)
      ? authHeader.replace(/^Bearer\s+/i, '').trim()
      : '';

    if (!accessToken) {
      return res.status(401).json({ error: 'Oturum doğrulaması gerekli. Lütfen giriş yapın.' });
    }

    let verifiedUserId: string | null = null;
    let authFailureReason = '';

    const { data: adminAuthData, error: adminAuthErr } =
      await supabaseAdmin.auth.getUser(accessToken);

    if (!adminAuthErr && adminAuthData?.user) {
      verifiedUserId = adminAuthData.user.id;
    } else {
      authFailureReason = adminAuthErr?.message || '';
      const supabasePublic = getSupabasePublicClient();
      if (supabasePublic) {
        const { data: publicAuthData, error: publicAuthErr } =
          await supabasePublic.auth.getUser(accessToken);
        if (!publicAuthErr && publicAuthData?.user) {
          verifiedUserId = publicAuthData.user.id;
        } else if (!authFailureReason && publicAuthErr?.message) {
          authFailureReason = publicAuthErr.message;
        }
      }
    }

    if (!verifiedUserId) {
      if (isInvalidApiKeyMessage(authFailureReason)) {
        return res.status(503).json({
          error:
            "Vercel'deki SUPABASE_SERVICE_ROLE_KEY geçersiz görünüyor. Supabase → Project Settings → API Keys bölümünden 'service_role' (veya Secret key) anahtarını kopyalayıp Vercel'de güncelleyin ve yeniden yayınlayın.",
        });
      }
      const shortReason = authFailureReason ? ` (${authFailureReason.slice(0, 120)})` : '';
      return res.status(401).json({
        error: `Geçersiz veya süresi dolmuş oturum${shortReason}. Sağ üstten çıkış yapıp tekrar giriş yapın.`,
      });
    }

    const { data: subs, error: subErr } = await supabaseAdmin
      .from('push_subscriptions')
      .select('id, endpoint, p256dh, auth')
      .eq('user_id', verifiedUserId)
      .eq('enabled', true)
      .limit(10);

    if (subErr) {
      if (isInvalidApiKeyMessage(subErr.message || '')) {
        return res.status(503).json({
          error:
            "Vercel'deki SUPABASE_SERVICE_ROLE_KEY veritabanına erişemedi. Supabase → Project Settings → API Keys bölümünden 'service_role' (Secret) anahtarını kontrol edip Vercel'de güncelleyin.",
        });
      }
      return res.status(500).json({ error: `Abonelik bilgisi okunamadı: ${subErr.message}` });
    }

    const rows = (subs ?? []) as SubscriptionRow[];
    if (rows.length === 0) {
      return res.status(404).json({
        error:
          'Kayıtlı arka plan push cihazı bulunamadı. Önce Arka Planı Aktifleştir butonuna basın.',
      });
    }

    let delivered = 0;
    let lastPushError = '';

    for (const sub of rows) {
      if (!isAllowedPushEndpoint(sub.endpoint)) {
        lastPushError = 'Push servisi adresi doğrulanamadı.';
        continue;
      }
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          JSON.stringify({
            title: 'FitPlan 15 · Arka Plan Push Aktif',
            body: 'Harika! Sunucu bildirimi başarıyla ulaştı. Uygulama kapalıyken de hatırlatmalarınız gelecek.',
            tag: `fitplan-server-test-${Date.now()}`,
            url: '/',
          }),
          { TTL: 300 },
        );
        delivered += 1;
      } catch (err: unknown) {
        const pushErr = err as { statusCode?: number; body?: string; message?: string };
        lastPushError =
          pushErr.statusCode
            ? `Push servisi HTTP ${pushErr.statusCode}`
            : pushErr.message || 'Bilinmeyen gönderim hatası';
        if (pushErr.statusCode === 404 || pushErr.statusCode === 410) {
          await supabaseAdmin.from('push_subscriptions').delete().eq('id', sub.id);
        }
      }
    }

    if (delivered === 0) {
      return res.status(502).json({
        error: `Cihaz push servisi yanıt vermedi (${lastPushError || 'bağlantı hatası'}). Arka planı Kapat yapıp yeniden Aktifleştirin.`,
      });
    }

    return res.status(200).json({ ok: true, delivered });
  } catch (err: unknown) {
    const detail = err instanceof Error ? err.message : 'Bilinmeyen sunucu hatası';
    return res.status(500).json({ error: `Sunucu hatası: ${detail}` });
  }
}
