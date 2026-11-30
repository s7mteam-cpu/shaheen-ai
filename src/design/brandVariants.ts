import { lum, mix, onColor, type DColors } from "./spec";

const valid = (colors: string[] | undefined | null) => (colors ?? []).filter((c) => /^#[0-9a-f]{6}$/i.test(c));
const sat = (h: string) => { const n = parseInt(h.slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255]; return (Math.max(...c) - Math.min(...c)) / 255; };

/** The customer's identity colours exactly as he saved them in «هويتي»: [background, accent, text, cards]. */
export function kitColors(colors: string[] | undefined | null): DColors | null {
  const cs = valid(colors);
  if (!cs.length) return null;
  const bg = cs[0];
  const ink = cs[2] ?? onColor(bg);
  const accent = cs[1] ?? (lum(bg) < 0.4 ? mix(bg, "#FFFFFF", 0.55) : mix(bg, "#000000", 0.45));
  return { bg, ink, accent, soft: cs[3] ?? mix(bg, ink, 0.14) };
}

/** Three looks of the customer's own brand colour, for variety on his feed with one identity:
 *  1) his identity exactly as saved, 2) a white background with his colour as the accent, 3) a deep shade of his colour. */
export function brandVariants(colors: string[] | undefined | null): { name: string; colors: DColors }[] {
  const cs = valid(colors);
  const own = kitColors(colors);
  if (!cs.length || !own) return [];
  // his colour = his background colour; only when that one is white/black/grey do we take the most colourful one
  const main = sat(cs[0]) >= 0.12 ? cs[0] : ([...cs].sort((a, b) => sat(b) - sat(a))[0]);
  const strong = lum(main) > 0.8 ? mix(main, "#000000", 0.4) : main; // a very light colour still has to show on white
  const deep = mix(main, "#000000", 0.55);
  return [
    { name: "هويتك", colors: own },
    { name: "خلفية بيضاء", colors: { bg: "#FFFFFF", ink: "#14161A", accent: strong, soft: mix(strong, "#FFFFFF", 0.92) } },
    { name: "درجة غامقة", colors: { bg: deep, ink: "#FFFFFF", accent: own.accent === deep ? mix(main, "#FFFFFF", 0.5) : own.accent, soft: mix(main, "#000000", 0.4) } },
  ];
}
