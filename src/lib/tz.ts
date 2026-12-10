/**
 * (326) Times for scheduling, in the customer's REAL local time: the time zone of where he is connected from (found by the
 * server from his internet address), not his computer's clock setting. Pure helpers, safe on both sides.
 */
export const DEFAULT_TZ = "Asia/Kuwait";

export function validTz(tz: unknown): string | null {
  if (typeof tz !== "string" || tz.length > 64 || !/^[A-Za-z_]+(\/[A-Za-z0-9_+-]+){0,2}$/.test(tz)) return null;
  try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); return tz; } catch { return null; }
}

/** minutes the zone is ahead of UTC at that moment */
function offsetMin(ms: number, tz: string): number {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
  return Math.round((asUtc - Math.floor(ms / 1000) * 1000) / 60000);
}

/** «2026-12-11T15:38» on the wall clock of `tz` → the real moment (ms). null = not a valid time. */
export function zonedToUtc(local: string, tz: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(local);
  if (!m) return null;
  const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  if (!Number.isFinite(guess)) return null;
  let t = guess - offsetMin(guess, tz) * 60000;
  t = guess - offsetMin(t, tz) * 60000; // once more, across a clock change
  return t;
}

/** the wall clock of `tz` at moment `ms`, as «YYYY-MM-DDTHH:mm» (for the date-time box) */
export function localInTz(ms: number, tz: string): string {
  const d = new Date(ms + offsetMin(ms, tz) * 60000);
  return d.toISOString().slice(0, 16);
}

/** a short Arabic name for the zone («الكويت», «مصر»…) */
const NAMES: Record<string, string> = {
  "Asia/Kuwait": "الكويت", "Africa/Cairo": "مصر", "Asia/Riyadh": "السعودية", "Asia/Dubai": "الإمارات", "Asia/Qatar": "قطر",
  "Asia/Bahrain": "البحرين", "Asia/Muscat": "عُمان", "Asia/Amman": "الأردن", "Asia/Damascus": "سوريا", "Asia/Beirut": "لبنان",
  "Asia/Baghdad": "العراق", "Asia/Gaza": "فلسطين", "Asia/Hebron": "فلسطين", "Asia/Aden": "اليمن", "Africa/Tripoli": "ليبيا",
  "Africa/Tunis": "تونس", "Africa/Algiers": "الجزائر", "Africa/Casablanca": "المغرب", "Africa/Khartoum": "السودان", "Europe/Istanbul": "تركيا",
};
export function tzName(tz: string): string {
  return NAMES[tz] ?? tz.split("/").pop()!.replace(/_/g, " ");
}
