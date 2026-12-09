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

const ratio = (a: string, b: string) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

/** (287) Looks of the customer's own identity, for variety on his feed while staying his brand: the same colours in other roles and
 *  nearby shades (a lighter / deeper background, his accent or helper colour as the background, his card colour, reversed…).
 *  Every look keeps the text readable and the accent visible. «primary» = the colour the design paints its main surface with. */
export function brandVariants(colors: string[] | undefined | null): { name: string; colors: DColors; primary?: string }[] {
  const cs = valid(colors);
  const own = kitColors(colors);
  if (!cs.length || !own) return [];
  const a2: string | undefined = undefined, hl: string | undefined = undefined; // (302) the two extra helper colours are gone from «هويتي»; old saved ones are ignored
  const light = (c: string) => lum(c) > 0.55;
  // text: his own colours first (big titles read well from 3.4), else plain white / near-black; accent: his own colours that still show (1.4)
  const inkOn = (bg: string) => [own.ink, own.bg, ...cs.slice(3, 4)].find((c) => ratio(c, bg) >= 3.4) ?? (ratio("#FFFFFF", bg) >= ratio("#14161A", bg) ? "#FFFFFF" : "#14161A");
  const accOn = (bg: string, pref: (string | undefined)[]) => (pref.find((c) => !!c && ratio(c, bg) >= 1.4) as string | undefined) ?? mix(pref[0] ?? own.accent, light(bg) ? "#000000" : "#FFFFFF", 0.45);
  const look = (name: string, bg: string, pref: (string | undefined)[], soft?: string, primary?: string) => {
    const ink = inkOn(bg), accent = accOn(bg, pref);
    return { name, colors: { bg, ink, accent, soft: soft ?? mix(bg, ink, 0.1) }, primary: primary ?? accent };
  };
  // his colour = his background colour; only when that one is white/black/grey do we take the most colourful one
  const main = sat(cs[0]) >= 0.12 ? cs[0] : ([...cs.slice(0, 4)].sort((a, b) => sat(b) - sat(a))[0]);
  const strong = lum(main) > 0.8 ? mix(main, "#000000", 0.4) : main; // a very light colour still has to show on white
  const deep = mix(main, "#000000", 0.55);
  const out = [
    { name: "هويتك", colors: own, primary: own.accent },
    look("أفتح بدرجة", light(own.bg) ? mix(own.bg, "#FFFFFF", 0.5) : mix(own.bg, "#FFFFFF", 0.14), [own.accent, a2]),
    look("أغمق بدرجة", light(own.bg) ? mix(own.bg, "#000000", 0.09) : mix(own.bg, "#000000", 0.32), [own.accent, a2]),
    look("دافئ من هويتك", mix(own.bg, own.accent, 0.14), [own.accent, a2, own.ink]),
    look("لون البطاقات", own.soft, [own.accent, a2], own.bg),
    look("خلفية بلونك المميز", own.accent, [own.bg, own.ink, a2], mix(own.accent, own.bg, 0.15), own.bg),
    ...(a2 ? [look("خلفية باللون المساعد", a2, [own.accent, own.bg, own.ink], mix(a2, own.bg, 0.15))] : []),
    ...(hl ? [look("ناعم فاتح", hl, [own.accent, a2, own.bg], mix(hl, "#FFFFFF", 0.5))] : []),
    // white: his dark colour becomes the text, his accent stays the accent (when it shows on white), so it still reads as his brand
    { name: "خلفية بيضاء", colors: { bg: "#FFFFFF", ink: ratio(own.bg, "#FFFFFF") >= 4.5 ? own.bg : ratio(own.ink, "#FFFFFF") >= 4.5 ? own.ink : "#14161A", accent: accOn("#FFFFFF", [own.accent, strong]), soft: mix(light(own.bg) ? strong : own.bg, "#FFFFFF", 0.92) }, primary: mix(strong, "#FFFFFF", 0.88) },
    { name: "درجة غامقة", colors: { bg: deep, ink: "#FFFFFF", accent: accOn(deep, [...(lum(own.accent) < 0.2 ? [hl, a2] : []), own.accent === deep ? mix(main, "#FFFFFF", 0.5) : own.accent, a2, hl, own.bg]), soft: mix(main, "#000000", 0.4) }, primary: mix(deep, "#FFFFFF", 0.1) },
    look("معكوس", own.ink, [own.accent, a2, own.bg], mix(own.ink, own.bg, 0.12)),
  ];
  // two looks that came out (almost) the same: keep the first
  return out.filter((v, i) => out.findIndex((w) => ratio(w.colors.bg, v.colors.bg) < 1.06 && w.colors.accent.toLowerCase() === v.colors.accent.toLowerCase()) === i);
}

/** (288) the four cards the customer sees: his identity first, then three clear changes of it (white, his accent as the background, then a soft or deep one) */
export function brandLooks(colors: string[] | undefined | null) {
  const all = brandVariants(colors);
  if (!all.length) return [];
  const order = ["خلفية بيضاء", "خلفية بلونك المميز", "ناعم فاتح", "درجة غامقة", "معكوس", "خلفية باللون المساعد", "أغمق بدرجة", "أفتح بدرجة", "لون البطاقات", "دافئ من هويتك"];
  const rest = order.map((n) => all.find((v) => v.name === n)).filter((v): v is (typeof all)[number] => !!v);
  return [all[0], ...rest.slice(0, 3)];
}

/** (289) put one look onto the colours a page uses, when the page does not name its colours: the first (most used) colour is the background,
 *  the readable ones on it are the text, the most colourful one is the accent, the ones close to the background are cards; others keep their colour
 *  unless they would vanish on the new background. Returns old → new. */
export function lookMap(pageColors: string[], look: DColors): Record<string, string> {
  const cs = pageColors.filter((c) => /^#[0-9a-f]{6}$/i.test(c));
  if (!cs.length) return {};
  const bg0 = cs[0];
  const out: Record<string, string> = { [bg0]: look.bg };
  const rest = cs.slice(1);
  const acc = [...rest].filter((c) => sat(c) >= 0.25 && ratio(c, bg0) >= 1.3).sort((a, b) => sat(b) - sat(a))[0];
  for (const c of rest) {
    if (c === acc) out[c] = look.accent;
    else if (ratio(c, bg0) < 1.35) out[c] = look.soft;
    else if (ratio(c, bg0) >= 3 && sat(c) < 0.25) out[c] = look.ink;
    else if (sat(c) >= 0.25) out[c] = ratio(c, look.bg) >= 1.4 ? c : look.accent;
    else out[c] = ratio(c, look.bg) >= 1.6 ? c : mix(look.ink, look.bg, 0.35);
  }
  return out;
}
