import {
  configureWebPush,
  describeServiceKeyFormat,
  getSupabaseAdmin,
  getSupabasePublicClient,
  getSupabaseUserClient,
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
    const supabasePublic = getSupabasePublicClient();
    if (!supabaseAdmin && !supabasePublic) {
      return res.status(503).json({
        error:
          'Sunucuda SUPABASE_URL ve Supabase API anahtarları eksik. Vercel Environment Variables bölümünü kontrol edin.',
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

    // Verify user JWT with public client first (matches the key used by the browser), then fallback to admin
    if (supabasePublic) {
      const { data: publicAuthData, error: publicAuthErr } =
        await supabasePublic.auth.getUser(accessToken);
      if (!publicAuthErr && publicAuthData?.user) {
        verifiedUserId = publicAuthData.user.id;
      } else if (publicAuthErr?.message) {
        authFailureReason = publicAuthErr.message;
      }
    }

    if (!verifiedUserId && supabaseAdmin) {
      const { data: adminAuthData, error: adminAuthErr } =
        await supabaseAdmin.auth.getUser(accessToken);
      if (!adminAuthErr && adminAuthData?.user) {
        verifiedUserId = adminAuthData.user.id;
      } else if (!authFailureReason && adminAuthErr?.message) {
        authFailureReason = adminAuthErr.message;
      }
    }

    if (!verifiedUserId) {
      const shortReason = authFailureReason ? ` (${authFailureReason.slice(0, 140)})` : '';
      return res.status(401).json({
        error: `Geçersiz veya süresi dolmuş oturum${shortReason}. Sağ üstten çıkış yapıp tekrar giriş yapın.`,
      });
    }

    // Try admin client first so we also validate background-cron readiness; fall back to user RLS client
    let dbClient = supabaseAdmin;
    let rows: SubscriptionRow[] = [];
    let adminWarning: string | undefined;

    if (supabaseAdmin) {
      const { data: adminSubs, error: adminSubErr } = await supabaseAdmin
        .from('push_subscriptions')
        .select('id, endpoint, p256dh, auth')
        .eq('user_id', verifiedUserId)
        .eq('enabled', true)
        .limit(10);

      if (!adminSubErr) {
        rows = (adminSubs ?? []) as SubscriptionRow[];
      } else {
        const keyFormat = describeServiceKeyFormat();
        adminWarning = `SUPABASE_SERVICE_ROLE_KEY uyarısı (${keyFormat} · Supabase yanıtı: ${adminSubErr.message}). Test bildirimi kullanıcı oturumuyla gönderildi ancak zamanlanmış arka plan hatırlatmaları için bu anahtarı düzeltmeniz gerekir.`;
        dbClient = null;
      }
    } else {
      adminWarning =
        'Vercel ortam değişkenlerinde SUPABASE_SERVICE_ROLE_KEY tanımlı değil; zamanlanmış arka plan hatırlatmaları için eklemeniz gerekir.';
    }

    if (!dbClient) {
      const userClient = getSupabaseUserClient(accessToken);
      if (!userClient) {
        return res.status(503).json({
          error: adminWarning || 'Supabase veritabanı bağlantısı kurulamadı.',
        });
      }
      dbClient = userClient;
      const { data: userSubs, error: userSubErr } = await userClient
        .from('push_subscriptions')
        .select('id, endpoint, p256dh, auth')
        .eq('user_id', verifiedUserId)
        .eq('enabled', true)
        .limit(10);

      if (userSubErr) {
        return res.status(500).json({
          error: `Abonelik bilgisi okunamadı (${userSubErr.message}).${adminWarning ? ` ${adminWarning}` : ''}`,
        });
      }
      rows = (userSubs ?? []) as SubscriptionRow[];
    }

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
          await dbClient.from('push_subscriptions').delete().eq('id', sub.id);
        }
      }
    }

    if (delivered === 0) {
      return res.status(502).json({
        error: `Cihaz push servisi yanıt vermedi (${lastPushError || 'bağlantı hatası'}). Arka planı Kapat yapıp yeniden Aktifleştirin.`,
      });
    }

    return res.status(200).json({ ok: true, delivered, warning: adminWarning });
  } catch (err: unknown) {
    const detail = err instanceof Error ? err.message : 'Bilinmeyen sunucu hatası';
    return res.status(500).json({ error: `Sunucu hatası: ${detail}` });
  }
}
