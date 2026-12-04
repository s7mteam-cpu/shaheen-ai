/** reference pictures kept in worker/refs/library/<section>/<button>/<kind>/ (a main field's pictures sit in its home button's folder; the designer LOOKS at 3 of them). Typed by hand and updated after every upload that is CONFIRMED on production; pictures made ready but not uploaded yet go to REF_PENDING. */
export type RefKind = "post" | "carousel" | "story";
export const REF_COUNTS: Record<string, Partial<Record<RefKind, number>>> = {
  coach: { post: 8 },
  education: { post: 430, carousel: 185, story: 114 }, // 100 flat + 330 posts (188), 185 carousels, 114 stories: counted in the GitHub repo on 2026-12-04
  dental: { post: 138, carousel: 15, story: 38 }, // made from the PSD/AI files; in library/صحة ورياضة/طبيب أسنان (carousel 008+009 added in 201)
  abaya: { post: 100, story: 87 }, // Canva abaya search; in library/جمال وأزياء/عباية: counted in the GitHub repo on 2026-12-04 (198)
};
export const REF_PENDING: Record<string, Partial<Record<RefKind, number>>> = {
};
export const REF_UPDATED = "2026-12-04";
const sum = (o?: Partial<Record<RefKind, number>>) => Object.values(o ?? {}).reduce((a, b) => a + (b ?? 0), 0);
export const refTotal = (id: string) => sum(REF_COUNTS[id]);
export const refPending = (id: string) => sum(REF_PENDING[id]);

/** pictures kept for ONE button (worker/refs/buttons/<slug>/<kind>/): typed by hand after upload is confirmed, like REF_COUNTS. Empty until the first button-specific upload. */
export const REF_BUTTONS: Record<string, Partial<Record<RefKind, number>>> = {};
export const buttonTotal = (label: string) => sum(REF_BUTTONS[label]);
