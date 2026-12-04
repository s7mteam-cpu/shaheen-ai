/** reference pictures kept in worker/refs/<field>/<kind>/ (the designer LOOKS at 3 of them). Typed by hand and updated after every upload that is CONFIRMED on production; pictures made ready but not uploaded yet go to REF_PENDING. */
export type RefKind = "post" | "carousel" | "story";
export const REF_COUNTS: Record<string, Partial<Record<RefKind, number>>> = {
  coach: { post: 8 },
  education: { post: 100 }, // 100 flat posts, confirmed by the [refs] line on Railway
};
export const REF_PENDING: Record<string, Partial<Record<RefKind, number>>> = {
  education: { post: 330, carousel: 185, story: 114 }, // 629 uploaded in 188: move to REF_COUNTS after the [refs] line confirms it
  dental: { post: 138, carousel: 15, story: 38 }, // 191 made from the PSD/AI files, uploaded in 189: move to REF_COUNTS after the [refs] line confirms it
};
export const REF_UPDATED = "2026-12-04";
const sum = (o?: Partial<Record<RefKind, number>>) => Object.values(o ?? {}).reduce((a, b) => a + (b ?? 0), 0);
export const refTotal = (id: string) => sum(REF_COUNTS[id]);
export const refPending = (id: string) => sum(REF_PENDING[id]);
