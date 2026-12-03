/** reference pictures kept in worker/refs/<field>/<kind>/ (the designer LOOKS at 3 of them). Counts are typed here by hand and updated with every upload, so the admin page can show them without reading Railway. */
export type RefKind = "post" | "carousel" | "story";
export const REF_COUNTS: Record<string, Partial<Record<RefKind, number>>> = {
  coach: { post: 8 },
  education: { post: 430, carousel: 185, story: 114 }, // 100 flat + 330 post (158) · 185 carousel · 114 story
};
export const REF_UPDATED = "2026-12-03";
export const refTotal = (id: string) => Object.values(REF_COUNTS[id] ?? {}).reduce((a, b) => a + (b ?? 0), 0);
