import type { StepSource } from '../types';

export function estimateWalkingMetrics(steps: number, weightKg: number, heightCm: number) {
  const safeSteps = Math.max(0, steps);
  // Average walking stride length ~ 41.5% of height
  const strideMeters = Math.max(0.55, (heightCm * 0.415) / 100);
  const distanceKm = (safeSteps * strideMeters) / 1000;
  // Average brisk walking cadence ~ 105 steps/min
  const durationMin = Math.round(safeSteps / 105);
  // ~0.72 kcal per kg per km for moderate walking
  const caloriesBurned = Math.round(distanceKm * weightKg * 0.72);

  return {
    distanceKm: Math.round(distanceKm * 100) / 100,
    durationMin,
    caloriesBurned,
  };
}

export interface ParsedSyncParams {
  steps: number;
  source: StepSource;
  dateKey?: string;
}

/**
 * Reads phone shortcut / automation query parameters like:
 * ?steps=8420&source=ios_health
 * ?steps=10250&source=android_health&date=2026-12-19
 */
export function parseUrlStepSync(search: string): ParsedSyncParams | null {
  const params = new URLSearchParams(search);
  const rawSteps = params.get('steps') ?? params.get('sync_steps');
  if (!rawSteps) return null;

  const cleaned = Number(rawSteps.replace(/[^0-9.]/g, ''));
  if (!Number.isFinite(cleaned) || cleaned < 0 || cleaned > 100000) {
    return null;
  }

  const rawSource = params.get('source');
  const source: StepSource =
    rawSource === 'ios_health' ||
    rawSource === 'android_health' ||
    rawSource === 'sensor' ||
    rawSource === 'file_import'
      ? rawSource
      : 'ios_health';

  const rawDate = params.get('date');
  const dateKey =
    rawDate && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(rawDate) ? rawDate : undefined;

  return {
    steps: Math.round(cleaned),
    source,
    dateKey,
  };
}

/**
 * Parses Apple Health XML (`export.xml`), Google Fit / Health Connect CSV, or JSON step exports.
 * Returns a map of YYYY-MM-DD -> total steps.
 */
export function parseHealthStepFile(
  fileName: string,
  content: string,
): Record<string, number> {
  const totals: Record<string, number> = {};
  const lower = fileName.toLowerCase();

  // 1. JSON format (array of { date, steps } or { "2026-12-19": 8500 })
  if (lower.endsWith('.json') || content.trim().startsWith('{') || content.trim().startsWith('[')) {
    try {
      const parsed = JSON.parse(content);
      if (Array.isArray(parsed)) {
        for (const row of parsed) {
          const d = String(row.date || row.dateKey || row.day || '').slice(0, 10);
          const s = Number(row.steps ?? row.stepCount ?? row.value ?? 0);
          if (/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(d) && Number.isFinite(s) && s >= 0) {
            totals[d] = Math.min(100000, Math.round((totals[d] ?? 0) + s));
          }
        }
      } else if (parsed && typeof parsed === 'object') {
        for (const [k, v] of Object.entries(parsed)) {
          const d = k.slice(0, 10);
          const s = Number(v);
          if (/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(d) && Number.isFinite(s) && s >= 0) {
            totals[d] = Math.min(100000, Math.round(s));
          }
        }
      }
      return totals;
    } catch {
      return totals;
    }
  }

  // 2. Apple Health export.xml (HKQuantityTypeIdentifierStepCount)
  if (lower.endsWith('.xml') || content.includes('HKQuantityTypeIdentifierStepCount')) {
    const regex =
      /<Record[^>]*type="HKQuantityTypeIdentifierStepCount"[^>]*startDate="([0-9]{4}-[0-9]{2}-[0-9]{2})[^"]*"[^>]*value="([0-9.]+)"[^>]*>/g;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(content)) !== null) {
      const dateKey = match[1];
      const val = Number(match[2]);
      if (Number.isFinite(val) && val > 0) {
        totals[dateKey] = Math.min(100000, Math.round((totals[dateKey] ?? 0) + val));
      }
    }
    // Also support attribute ordering where value appears before startDate
    if (Object.keys(totals).length === 0) {
      const recordTagRegex = /<Record[^>]*HKQuantityTypeIdentifierStepCount[^>]*>/g;
      let tagMatch: RegExpExecArray | null;
      while ((tagMatch = recordTagRegex.exec(content)) !== null) {
        const tag = tagMatch[0];
        const dMatch = /startDate="([0-9]{4}-[0-9]{2}-[0-9]{2})/.exec(tag);
        const vMatch = /value="([0-9.]+)"/.exec(tag);
        if (dMatch && vMatch) {
          const dateKey = dMatch[1];
          const val = Number(vMatch[1]);
          if (Number.isFinite(val) && val > 0) {
            totals[dateKey] = Math.min(100000, Math.round((totals[dateKey] ?? 0) + val));
          }
        }
      }
    }
    return totals;
  }

  // 3. CSV format (Google Fit Daily activity metrics.csv / Samsung Health / generic date,steps)
  const lines = content.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length >= 2) {
    const headers = lines[0].split(/[,;]/).map((h) => h.trim().toLowerCase());
    let dateIdx = headers.findIndex((h) => h.includes('date') || h.includes('tarih') || h.includes('day'));
    let stepIdx = headers.findIndex((h) => h.includes('step') || h.includes('adım') || h.includes('adim'));
    if (dateIdx < 0) dateIdx = 0;
    if (stepIdx < 0) stepIdx = 1;

    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(/[,;]/).map((c) => c.trim().replace(/^"|"$/g, ''));
      const rawDate = (cols[dateIdx] || '').slice(0, 10);
      const rawSteps = Number((cols[stepIdx] || '').replace(/[^0-9.]/g, ''));
      if (/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(rawDate) && Number.isFinite(rawSteps) && rawSteps >= 0) {
        totals[rawDate] = Math.min(100000, Math.round((totals[rawDate] ?? 0) + rawSteps));
      }
    }
  }

  return totals;
}
