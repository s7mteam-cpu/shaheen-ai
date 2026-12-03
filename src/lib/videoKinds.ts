/** Kinds of video reference in the styles library. Stored as a tag «kind:<id>» on the template (no database change). A template without one counts as motion graphics. */
export const VIDEO_KINDS = [
  { id: "motion", label: "الموشن جرافيك" },
  { id: "anim", label: "الأنيميشن" },
  { id: "ad", label: "الإعلانات" },
  { id: "montage", label: "المونتاج" },
] as const;
export type VideoKind = (typeof VIDEO_KINDS)[number]["id"];
export const isKind = (x: unknown): x is VideoKind => VIDEO_KINDS.some((k) => k.id === x);
export const kindOf = (tags: string[] | null | undefined): VideoKind => {
  const t = (tags ?? []).find((x) => x.startsWith("kind:"))?.slice(5);
  return isKind(t) ? t : "motion";
};
export const kindTag = (k: unknown): string[] => (isKind(k) ? [`kind:${k}`] : []);
