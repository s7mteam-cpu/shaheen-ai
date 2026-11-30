import type { DStyle } from "./styles";
import type { FieldIdentity } from "./fieldIdentities";

/** The posts of a field identity as ready styles: the same look (colours, font, decoration, frame), one layout per kind of post. */
export const identityStyles = (idn: FieldIdentity): DStyle[] =>
  idn.posts.map((p, i) => ({ id: `${idn.id}-${i}`, name: p.name, cat: idn.name, front: p.layout, back: p.layout, r: p.r, rm: p.r, re: p.r, colors: idn.colors, font: idn.font, deco: idn.deco, frame: idn.frame, finish: "flat" as const, chrome: idn.chrome }));
