import {
  configureWebPush,
  getSupabaseAdmin,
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
    if (!supabaseAdmin) {
      return res.status(503).json({
        error:
          'Sunucuda SUPABASE_URL veya SUPABASE_SERVICE_ROLE_KEY eksik. Vercel Environment Variables bölümünü kontrol edin.',
      });
    }

    const authHeaderRaw = req.headers.authorization;
    const authHeader = Array.isArray(authHeaderRaw) ? authHeaderRaw[0] ?? '' : authHeaderRaw ?? '';
    const accessToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

    if (!accessToken) {
      return res.status(401).json({ error: 'Oturum doğrulaması gerekli.' });
    }

    const { data: userData, error: authErr } = await supabaseAdmin.auth.getUser(accessToken);
    if (authErr || !userData?.user) {
      return res.status(401).json({ error: 'Geçersiz oturum. Lütfen tekrar giriş yapın.' });
    }

    const { data: subs, error: subErr } = await supabaseAdmin
      .from('push_subscriptions')
      .select('id, endpoint, p256dh, auth')
      .eq('user_id', userData.user.id)
      .eq('enabled', true)
      .limit(10);

    if (subErr) {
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
