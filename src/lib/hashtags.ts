/** «هاشتاقاتي» (292): Instagram allows 5 hashtags per post / reel (caption and comments together). One rule for the page and the server. */
export const MAX_TAGS = 5;
const TAG = /#[\p{L}\p{N}_]+/gu;
export const tagsIn = (s: string) => [...new Set((String(s ?? "").match(TAG) ?? []).map((t) => t.toLowerCase()))];
/** his saved tags: letters, digits and _ only, # added, no doubles, at most 5 */
export function cleanTags(list: unknown): string[] {
  const raw = Array.isArray(list) ? list : String(list ?? "").split(/[\s,،]+/);
  const out: string[] = [];
  for (const x of raw) { const t = String(x ?? "").replace(/^#+/, "").replace(/[^\p{L}\p{N}_]/gu, "").slice(0, 40); if (t && !out.some((o) => o.toLowerCase() === `#${t}`.toLowerCase())) out.push(`#${t}`); }
  return out.slice(0, MAX_TAGS);
}
