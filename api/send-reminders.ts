import {
  computeDueServerReminders,
  configureWebPush,
  getSupabaseAdmin,
  isAllowedPushEndpoint,
  safeEqualSecret,
  webpush,
  type ServerDailyLogRow,
  type ServerProfileRow,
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
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  timezone: string;
  reminder_settings: Record<string, unknown> | null;
  sent_log: Record<string, string[]> | null;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  try {
    if (req.method !== 'GET' && req.method !== 'POST') {
      return res.status(405).json({ error: 'Method not allowed' });
    }

    const cronSecret = (process.env.CRON_SECRET || '').trim().replace(/^["']|["']$/g, '');
    if (!cronSecret) {
      return res.status(503).json({ error: 'CRON_SECRET is not configured on the server.' });
    }

    const authHeaderRaw = req.headers.authorization;
    const authHeader = Array.isArray(authHeaderRaw) ? authHeaderRaw[0] ?? '' : authHeaderRaw ?? '';
    const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

    if (!safeEqualSecret(bearerToken, cronSecret)) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const pushConfig = configureWebPush();
    if (!pushConfig.ok) {
      return res.status(503).json({ error: pushConfig.reason });
    }

    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      return res.status(503).json({
        error: 'SUPABASE_URL veya SUPABASE_SERVICE_ROLE_KEY sunucuda tanımlı değil.',
      });
    }

    const { data: subscriptions, error: subErr } = await supabaseAdmin
      .from('push_subscriptions')
      .select('id, user_id, endpoint, p256dh, auth, timezone, reminder_settings, sent_log')
      .eq('enabled', true)
      .limit(500);

    if (subErr) {
      return res.status(500).json({ error: 'Failed to load push subscriptions.' });
    }

    const rows = (subscriptions ?? []) as SubscriptionRow[];
    const now = new Date();

    const profileCache = new Map<string, ServerProfileRow | null>();
    const dailyLogCache = new Map<string, ServerDailyLogRow | null>();

    let sentCount = 0;
    let prunedCount = 0;

    for (const sub of rows) {
      if (!isAllowedPushEndpoint(sub.endpoint)) {
        continue;
      }

      const tz = sub.timezone || 'Europe/Istanbul';

      if (!profileCache.has(sub.user_id)) {
        const { data: prof } = await supabaseAdmin
          .from('user_profiles')
          .select('selected_day, daily_step_goal')
          .eq('user_id', sub.user_id)
          .maybeSingle();
        profileCache.set(sub.user_id, (prof as ServerProfileRow | null) ?? null);
      }

      const probe = computeDueServerReminders({
        now,
        timeZone: tz,
        rawSettings: sub.reminder_settings,
        sentTodayKeys: [],
        dailyLog: null,
        profile: null,
      });

      const logCacheKey = `${sub.user_id}:${probe.dateKey}`;
      if (!dailyLogCache.has(logCacheKey)) {
        const { data: logRow } = await supabaseAdmin
          .from('daily_logs')
          .select('completed_meals, water_liters, steps, workout_completed')
          .eq('user_id', sub.user_id)
          .eq('date_key', probe.dateKey)
          .maybeSingle();
        dailyLogCache.set(logCacheKey, (logRow as ServerDailyLogRow | null) ?? null);
      }

      const sentToday = Array.isArray(sub.sent_log?.[probe.dateKey])
        ? sub.sent_log![probe.dateKey]
        : [];

      const { dateKey, due } = computeDueServerReminders({
        now,
        timeZone: tz,
        rawSettings: sub.reminder_settings,
        sentTodayKeys: sentToday,
        dailyLog: dailyLogCache.get(logCacheKey) ?? null,
        profile: profileCache.get(sub.user_id) ?? null,
      });

      if (due.length === 0) continue;

      const deliveredKeys: string[] = [];
      let endpointGone = false;

      for (const item of due) {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: { p256dh: sub.p256dh, auth: sub.auth },
            },
            JSON.stringify({
              title: item.title,
              body: item.body,
              tag: `fitplan-${item.key}`,
              url: item.url,
            }),
            { TTL: 3600 },
          );
          deliveredKeys.push(item.key);
          sentCount += 1;
        } catch (err: unknown) {
          const statusCode = (err as { statusCode?: number })?.statusCode;
          if (statusCode === 404 || statusCode === 410) {
            endpointGone = true;
            break;
          }
        }
      }

      if (endpointGone) {
        await supabaseAdmin.from('push_subscriptions').delete().eq('id', sub.id);
        prunedCount += 1;
      } else if (deliveredKeys.length > 0) {
        const nextSentLog = {
          [dateKey]: Array.from(new Set([...sentToday, ...deliveredKeys])),
        };
        await supabaseAdmin
          .from('push_subscriptions')
          .update({ sent_log: nextSentLog })
          .eq('id', sub.id);
      }
    }

    return res.status(200).json({
      ok: true,
      checkedSubscriptions: rows.length,
      sentCount,
      prunedCount,
      timestamp: now.toISOString(),
    });
  } catch (err: unknown) {
    const detail = err instanceof Error ? err.message : 'Unexpected server error';
    return res.status(500).json({ error: `Sunucu hatası: ${detail}` });
  }
}
