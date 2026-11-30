import { lum, mix, onColor, type DColors } from "./spec";

/** Three looks of the customer's own brand colour, for variety on his feed with one identity:
 *  1) the brand colour as the background with light text, 2) a white background with the brand colour as the accent,
 *  3) a deep shade of the brand colour with the brand colour as the accent. */
export function brandVariants(colors: string[] | undefined | null): { name: string; colors: DColors }[] {
  const cs = (colors ?? []).filter((c) => /^#[0-9a-f]{6}$/i.test(c));
  if (!cs.length) return [];
  const sat = (h: string) => { const n = parseInt(h.slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255]; return (Math.max(...c) - Math.min(...c)) / 255; };
  // the main colour: the most colourful one of his palette (a white or black background is not "his colour")
  const main = [...cs].sort((a, b) => sat(b) - sat(a))[0];
  const strong = lum(main) > 0.8 ? mix(main, "#000000", 0.4) : main; // a very light brand colour still has to show on white
  const onMain = onColor(main);
  const deep = mix(main, "#000000", 0.8);
  return [
    { name: "لونك خلفية", colors: { bg: main, ink: onMain, accent: onMain, soft: mix(main, onMain === "#FFFFFF" ? "#000000" : "#FFFFFF", 0.16) } },
    { name: "خلفية بيضاء", colors: { bg: "#FFFFFF", ink: "#14161A", accent: strong, soft: mix(strong, "#FFFFFF", 0.9) } },
    { name: "درجة غامقة", colors: { bg: deep, ink: "#FFFFFF", accent: lum(main) < 0.25 ? mix(main, "#FFFFFF", 0.45) : main, soft: mix(main, "#000000", 0.68) } },
  ];
}
