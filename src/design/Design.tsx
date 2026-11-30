import React from "react";
import { Img } from "remotion";
import { ArrowLeft, Check, ChevronLeft, Quote } from "lucide-react";
import { DIcon, IconStyleContext } from "./icons";
import { RECIPES, rcpScale, isSide, type Recipe } from "./recipes";
import { DSIZE, mix, onColor, type DImg, type DItem, type DesignSpec, type Slide, RICH_RE, stripRich } from "./spec";

/** One slide of a post / carousel / ad, drawn at full size (1080 wide). Used by the studio preview and the worker. */
/** edit: the customer is moving things on the canvas (studio only; the worker never passes it). */
export type DesignProps = { spec: DesignSpec; index: number; edit?: { sel?: string | null } };

type Ctx = {
  s: Slide; spec: DesignSpec; index: number; total: number; W: number; H: number; k: number;
  bg: string; ink: string; accent: string; soft: string; muted: string; line: string; onAccent: string; font: string;
  /** an AI background is behind this slide: layouts must not paint their own opaque backdrop */
  clear?: boolean;
  edit?: { sel?: string | null };
};

/** Direct editing: every main element has an id; the customer can move, resize or remove it right on the design. */
export const EL_LABELS: Record<string, string> = { title: "العنوان", kicker: "العنوان الصغير", body: "الوصف", meta: "التفاصيل", cta: "الزر", price: "السعر", badge: "الشارة", avatar: "الصورة الشخصية", handle: "الحساب", brand: "الشعار والاسم", photo: "الصورة", sticker: "الملصق", stat: "الرقم الكبير", statlabel: "كلمة تحت الرقم", note: "الصندوق المميّز", tagline: "السطر الصغير", date: "التاريخ", items: "النقاط", icon: "الأيقونة", num: "رقم الشريحة" };
const gone = (c: Ctx, id: string) => !!c.s.hide?.includes(id);
const da = (id: string) => ({ "data-el": id });
const eo = (c: Ctx, id: string): React.CSSProperties => {
  const p = c.s.pos?.[id];
  const col = c.s.col?.[id];
  return {
    ...(col ? { color: col } : {}),
    ...(p ? { translate: `${p.x}px ${p.y}px`, ...(p.s && p.s !== 1 ? { scale: String(p.s) } : {}) } : {}),
    ...(c.edit ? { cursor: "move", outline: c.edit.sel === id ? "6px dashed #E8B44C" : "3px dashed rgba(150,150,150,.4)", outlineOffset: 8 } : {}),
  };
};

const PAD = 80;
const rgba = (hex: string, a: number) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${a})`; };
// First real letter of a name ("أكاديمية مدار" → "م" would be odd; skip "ال" only).
const initial = (name: string) => name.trim().replace(/^ال/, "").charAt(0);

/** colour a single word: {{#hex|word}} */
const rich = (text: string): React.ReactNode => {
  if (!text.includes("{{")) return text;
  const out: React.ReactNode[] = []; let last = 0, i = 0;
  for (const m of text.matchAll(RICH_RE)) {
    if (m.index! > last) out.push(text.slice(last, m.index));
    out.push(<span key={i++} style={{ color: m[1] }}>{m[2]}</span>);
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
};

// Long titles shrink so they never break the layout.
const fit = (text: string, base: number, chars = 12, min = 0.5) => Math.round(base * Math.max(min, Math.min(1, Math.sqrt(chars / Math.max(1, stripRich(text).length)))));

function Photo({ img, style, c }: { img?: DImg | null; style?: React.CSSProperties; c: Ctx }) {
  if (gone(c, "photo")) return null;
  if (img?.url) return <Img {...da("photo")} src={img.url} style={{ objectFit: "cover", display: "block", ...style, ...eo(c, "photo") }} />;
  return (
    <div {...da("photo")} style={{ ...eo(c, "photo"), background: `repeating-linear-gradient(135deg, ${c.soft} 0 22px, ${mix(c.soft, c.ink, 0.05)} 22px 44px)`, display: "grid", placeItems: "center", ...style }}>
      <DIcon name="image" size={90} color={mix(c.ink, c.bg, 0.6)} stroke={1.4} />
    </div>
  );
}

function Logo({ c, size = 64, dark = false }: { c: Ctx; size?: number; dark?: boolean }) {
  const b = c.spec.brand;
  if (b.showLogo && b.logo?.url && b.box) return null; // the logo is placed freely: no monogram in the layout's own slot
  if (b.showLogo && b.logo?.url && !b.box) return <Img src={b.logo.url} style={{ height: size, maxWidth: size * 3.2, objectFit: "contain", display: "block" }} />;
  if (!b.name) return null;
  return (
    <div style={{ width: size, height: size, borderRadius: "50%", background: dark ? c.bg : c.ink, color: dark ? c.ink : c.bg, display: "grid", placeItems: "center", fontSize: size * 0.52, fontWeight: 800, flex: "none" }}>
      {initial(b.name)}
    </div>
  );
}

function BrandRow({ c, color }: { c: Ctx; color?: string }) {
  const b = c.spec.brand;
  const hasImg = b.showLogo && !!b.logo?.url && !b.box;
  if ((!b.name && !hasImg) || gone(c, "brand") || (b.showLogo && b.logo?.url && b.box)) return <div />;
  return (
    <div {...da("brand")} style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 30 * c.k, fontWeight: 800, color: color ?? c.ink, ...eo(c, "brand") }}>
      <Logo c={c} size={hasImg ? 70 * c.k : 58 * c.k} />
      {!hasImg && b.name}
    </div>
  );
}

/** biggest font size at which the longest word still fits the width (a word cannot wrap, so it would spill out) */
const wordCap = (text: string, maxW?: number) => {
  if (!maxW) return Infinity;
  const longest = Math.max(3, ...text.replace(/\{\{#[0-9a-fA-F]{6}\|([^{}]*)\}\}/g, "$1").split(/\s+/).map((w) => w.length));
  return maxW / (longest * 0.6);
};
function Title({ c, base, color, hcolor, align, maxW }: { c: Ctx; base: number; color?: string; hcolor?: string; align?: "center"; maxW?: number }) {
  if (gone(c, "title")) return null;
  const all = `${c.s.title} ${c.s.highlight ?? ""}`.trim();
  const size = Math.min(fit(all, base * c.k, 16), wordCap(all, maxW));
  return (
    <h1 {...da("title")} style={{ fontSize: size, lineHeight: 1.16, fontWeight: 800, letterSpacing: -0.5, color: color ?? c.ink, textAlign: align, margin: 0, ...eo(c, "title") }}>
      {rich(c.s.title)}
      {c.s.highlight && <><br /><span style={{ color: hcolor ?? c.accent }}>{rich(c.s.highlight)}</span></>}
    </h1>
  );
}

function Kicker({ c, color, line = true }: { c: Ctx; color?: string; line?: boolean }) {
  if (!c.s.kicker || gone(c, "kicker")) return null;
  return (
    <div {...da("kicker")} style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 32 * c.k, fontWeight: 700, color: color ?? c.accent, ...eo(c, "kicker") }}>
      {line && <span style={{ width: 64, height: 4, background: color ?? c.accent, borderRadius: 2 }} />}
      {rich(c.s.kicker)}
    </div>
  );
}

function Body({ c, size = 34, color, align, max }: { c: Ctx; size?: number; color?: string; align?: "center"; max?: number }) {
  if (!c.s.body || gone(c, "body")) return null;
  return <p {...da("body")} style={{ fontSize: fit(c.s.body, size * c.k, 70, 0.72), lineHeight: 1.6, fontWeight: 500, color: color ?? c.muted, margin: 0, maxWidth: max, textAlign: align, ...eo(c, "body") }}>{rich(c.s.body)}</p>;
}

function Meta({ list, c, color, iconColor, size = 30 }: { list?: DItem[]; c: Ctx; color?: string; iconColor?: string; size?: number }) {
  if (!list?.length || gone(c, "meta")) return null;
  return (
    <div {...da("meta")} style={{ display: "flex", flexWrap: "wrap", gap: "14px 44px", fontSize: size * c.k, fontWeight: 700, color: color ?? c.ink, ...eo(c, "meta") }}>
      {list.map((m, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", gap: 12 }}><DIcon name={m.icon ?? "check"} size={34 * c.k} color={iconColor ?? c.accent} />{rich(m.text)}</div>
      ))}
    </div>
  );
}

function Cta({ c, bg, fg, size = 38 }: { c: Ctx; bg?: string; fg?: string; size?: number }) {
  if (!c.s.cta || gone(c, "cta")) return null;
  const b = bg ?? c.accent;
  return (
    <div {...da("cta")} style={{ ...eo(c, "cta"), background: b, color: fg ?? onColor(b), fontSize: size * c.k, fontWeight: 800, borderRadius: 999, padding: `${22 * c.k}px ${50 * c.k}px`, display: "flex", alignItems: "center", gap: 16, flex: "none", whiteSpace: "nowrap" }}>
      {rich(c.s.cta)}<ArrowLeft size={40 * c.k} strokeWidth={2.4} />
    </div>
  );
}

function Price({ c, color, sub, cur }: { c: Ctx; color?: string; sub?: string; cur?: string }) {
  const p = c.s.price;
  if (!p || gone(c, "price")) return null;
  return (
    <div {...da("price")} style={eo(c, "price")}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 16, color: color ?? c.ink }}>
        <span style={{ fontSize: fit(p.value, 92 * c.k, 4, 0.6), fontWeight: 800, lineHeight: 1 }}>{p.value}</span>
        {p.currency && <span style={{ fontSize: 34 * c.k, fontWeight: 700, color: cur ?? c.accent }}>{p.currency}</span>}
        {p.old && <span style={{ fontSize: 34 * c.k, fontWeight: 700, color: sub ?? c.muted, textDecoration: "line-through" }}>{p.old}</span>}
      </div>
      {p.note && <div style={{ fontSize: 24 * c.k, fontWeight: 600, color: sub ?? c.muted, marginTop: 8 }}>{p.note}</div>}
    </div>
  );
}

function Badge({ c, bg, fg, outline }: { c: Ctx; bg?: string; fg?: string; outline?: boolean }) {
  if (!c.s.badge || gone(c, "badge")) return null;
  const b = bg ?? c.accent;
  return (
    <div {...da("badge")} style={{ ...eo(c, "badge"), fontSize: 26 * c.k, fontWeight: 700, borderRadius: 999, padding: "8px 28px", whiteSpace: "nowrap",
      ...(outline ? { border: `2.5px solid ${b}`, color: b } : { background: b, color: fg ?? onColor(b) }) }}>
      {rich(c.s.badge)}
    </div>
  );
}

function Avatar({ c, size, ring }: { c: Ctx; size: number; ring?: string }) {
  const p = c.s.person;
  if (!p || gone(c, "avatar")) return null;
  const style: React.CSSProperties = { ...eo(c, "avatar"), width: size, height: size, borderRadius: "50%", flex: "none", boxShadow: ring ? `0 0 0 4px ${c.bg}, 0 0 0 7px ${ring}` : undefined };
  if (p.photo?.url) return <Img {...da("avatar")} src={p.photo.url} style={{ ...style, objectFit: "cover" }} />;
  return <div {...da("avatar")} style={{ ...style, background: c.accent, color: c.onAccent, display: "grid", placeItems: "center", fontSize: size * 0.44, fontWeight: 800 }}>{p.name.trim().charAt(0)}</div>;
}

function Dots({ c, color }: { c: Ctx; color?: string }) {
  if (c.spec.kind !== "carousel" || c.total < 2) return null;
  return (
    <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
      {Array.from({ length: c.total }, (_, i) => (
        <span key={i} style={{ width: i === c.index ? 34 : 12, height: 12, borderRadius: 6, background: i === c.index ? c.accent : mix(color ?? c.ink, c.bg, 0.75) }} />
      ))}
    </div>
  );
}

/** Carousel continuity: one wavy ribbon that runs across the bottom of ALL slides (its wave lines up where one slide ends and the next begins), so the slides read as one piece. */
function Ribbon({ c }: { c: Ctx }) {
  if (c.spec.kind !== "carousel" || c.total < 2) return null;
  const period = c.W * 1.5, amp = 9, base = c.H - 22;
  const pts: string[] = [];
  for (let x = 0; x <= c.W; x += 20) pts.push(`${x},${(base + amp * Math.sin((2 * Math.PI * (x + c.index * c.W)) / period)).toFixed(1)}`);
  return (
    <svg width={c.W} height={c.H} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      <polyline points={`${pts.join(" ")} ${c.W},${c.H} 0,${c.H}`} fill={c.accent} opacity={0.92} />
      <polyline points={pts.join(" ")} fill="none" stroke={mix(c.accent, c.bg, 0.5)} strokeWidth={3} transform="translate(0,-14)" opacity={0.7} />
    </svg>
  );
}

function Handle({ c, color }: { c: Ctx; color?: string }) {
  const h = c.spec.brand.handle;
  if (!h || gone(c, "handle")) return null;
  return <div {...da("handle")} dir="auto" style={{ fontSize: 26 * c.k, fontWeight: 700, color: color ?? c.muted, ...eo(c, "handle") }}>{h}</div>;
}


// Background decoration: layered behind every layout, so one layout has many looks.

function Deco({ c }: { c: Ctx }) {
  const d = c.spec.deco ?? "circles";
  const a = c.accent, L = c.line, S = c.soft;
  const abs: React.CSSProperties = { position: "absolute", pointerEvents: "none" };
  switch (d) {
    case "circles": return <><div style={{ ...abs, width: 760, height: 760, borderRadius: "50%", border: `3px solid ${L}`, left: -300, top: c.H * 0.36 }} /><div style={{ ...abs, width: 460, height: 460, borderRadius: "50%", border: `3px solid ${L}`, left: -150, top: c.H * 0.36 + 150 }} /></>;
    case "grid": return <div style={{ ...abs, inset: 0, opacity: 0.08, backgroundImage: `linear-gradient(${a} 2px, transparent 2px), linear-gradient(90deg, ${a} 2px, transparent 2px)`, backgroundSize: "90px 90px" }} />;
    case "dots": return <div style={{ ...abs, inset: 0, opacity: 0.16, backgroundImage: `radial-gradient(${a} 3px, transparent 3.5px)`, backgroundSize: "44px 44px", maskImage: "linear-gradient(200deg, #000 0%, transparent 55%)", WebkitMaskImage: "linear-gradient(200deg, #000 0%, transparent 55%)" }} />;
    case "blob": return <><div style={{ ...abs, width: c.W * 0.95, height: c.W * 0.95, borderRadius: "46% 54% 40% 60% / 55% 45% 55% 45%", background: S, left: -c.W * 0.4, top: -c.W * 0.3 }} /><div style={{ ...abs, width: 260, height: 260, borderRadius: "50%", background: a, opacity: 0.14, right: -60, bottom: c.H * 0.3 }} /></>;
    case "arc": return <div style={{ ...abs, width: c.W * 1.2, height: c.W * 1.2, borderRadius: "50%", background: S, left: -c.W * 0.1, top: -c.W * 0.62 }} />;
    case "lines": return <div style={{ ...abs, inset: 0, opacity: 0.1, backgroundImage: `repeating-linear-gradient(135deg, ${a} 0 2px, transparent 2px 28px)`, maskImage: "linear-gradient(180deg, transparent 40%, #000 100%)", WebkitMaskImage: "linear-gradient(180deg, transparent 40%, #000 100%)" }} />;
    case "corner": return <><div style={{ ...abs, width: 300, height: 300, background: a, left: 0, top: 0, borderBottomRightRadius: 300 }} /><div style={{ ...abs, width: 140, height: 140, border: `3px solid ${L}`, borderRadius: "50%", right: 60, bottom: c.H * 0.32 }} /></>;
    case "waves": return <svg width={c.W} height={c.H * 0.34} viewBox="0 0 1080 360" preserveAspectRatio="none" style={{ ...abs, left: 0, bottom: 0 }}><path d="M0 120 C180 60 360 180 540 120 C720 60 900 180 1080 120 V360 H0 Z" fill={S} /><path d="M0 200 C200 140 380 250 560 200 C740 150 900 250 1080 200 V360 H0 Z" fill={a} opacity={0.18} /></svg>;
    case "confetti": return <>{Array.from({ length: 26 }, (_, i) => { const x = (i * 397) % c.W, y = (i * 211) % (c.H * 0.45); return <div key={i} style={{ ...abs, left: x, top: y, width: 14 + (i % 3) * 8, height: i % 2 ? 14 : 30, borderRadius: i % 2 ? 99 : 4, background: [a, L, S][i % 3], opacity: 0.55, transform: `rotate(${i * 37}deg)` }} />; })}</>;
    case "sparkle": return <>{Array.from({ length: 9 }, (_, i) => { const x = (i * 331 + 60) % (c.W - 80), y = (i * 173 + 40) % (c.H * 0.5); const z = 26 + (i % 3) * 18; return <svg key={i} width={z} height={z} viewBox="0 0 24 24" style={{ ...abs, left: x, top: y, opacity: 0.5 }}><path d="M12 1l2.2 8.8L23 12l-8.8 2.2L12 23l-2.2-8.8L1 12l8.8-2.2z" fill={a} /></svg>; })}</>;
    case "leaves": return <svg width={420} height={520} viewBox="0 0 100 124" style={{ ...abs, left: -90, bottom: c.H * 0.12, opacity: 0.18 }}><path d="M50 120 C50 80 50 40 50 4 M50 30 C30 20 14 26 8 40 C24 46 40 42 50 30 M50 54 C70 44 86 50 92 64 C76 70 60 66 50 54 M50 78 C30 68 14 74 8 88 C24 94 40 90 50 78" fill="none" stroke={a} strokeWidth={3} strokeLinecap="round" /></svg>;
    case "geo": return <div style={{ ...abs, inset: 0, opacity: 0.09, backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'><g fill='none' stroke='${a}' stroke-width='3'><rect x='30' y='30' width='60' height='60'/><rect x='30' y='30' width='60' height='60' transform='rotate(45 60 60)'/><circle cx='60' cy='60' r='12'/></g></svg>`)}")`, backgroundSize: "120px 120px", maskImage: "linear-gradient(180deg, #000 0%, transparent 60%)", WebkitMaskImage: "linear-gradient(180deg, #000 0%, transparent 60%)" }} />;
    case "halftone": return <div style={{ ...abs, right: -60, top: -60, width: c.W * 0.7, height: c.W * 0.7, opacity: 0.22, backgroundImage: `radial-gradient(${a} 30%, transparent 32%)`, backgroundSize: "26px 26px", maskImage: "radial-gradient(circle at 100% 0%, #000 0%, transparent 70%)", WebkitMaskImage: "radial-gradient(circle at 100% 0%, #000 0%, transparent 70%)" }} />;
    default: return null;
  }
}

/** Border around the whole design. */
function FrameLayer({ c }: { c: Ctx }) {
  const f = c.spec.frame ?? "none";
  const abs: React.CSSProperties = { position: "absolute", pointerEvents: "none" };
  const a = c.accent;
  switch (f) {
    case "gold": return <><div style={{ ...abs, inset: 26, border: `4px solid ${a}` }} /><div style={{ ...abs, inset: 40, border: `1.5px solid ${a}` }} /></>;
    case "rounded": return <div style={{ ...abs, inset: 28, border: `3px solid ${mix(a, c.bg, 0.3)}`, borderRadius: 48 }} />;
    case "dashed": return <div style={{ ...abs, inset: 28, border: `4px dashed ${mix(a, c.bg, 0.25)}`, borderRadius: 30 }} />;
    case "double": return <><div style={{ ...abs, inset: 22, border: `2px solid ${c.line}` }} /><div style={{ ...abs, inset: 34, border: `2px solid ${c.line}` }} /></>;
    case "corners": return <>{[[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => <div key={`${x}${y}`} style={{ ...abs, width: 110, height: 110, [x ? "right" : "left"]: 30, [y ? "bottom" : "top"]: 30, [`border${y ? "Bottom" : "Top"}`]: `6px solid ${a}`, [`border${x ? "Right" : "Left"}`]: `6px solid ${a}` }} />)}</>;
    default: return null;
  }
}

/** A field-specific touch pinned to the top-left corner (the text side is the right). */
function StickerLayer({ c }: { c: Ctx }) {
  const el = StickerInner({ c });
  return el ? <div {...da("sticker")} style={{ position: "absolute", left: 0, top: 0, width: 0, height: 0, ...eo(c, "sticker"), outline: undefined }}>{el}</div> : null;
}
function StickerInner({ c }: { c: Ctx }) {
  const st = c.s.sticker;
  if (!st || gone(c, "sticker")) return null;
  const a = c.accent, on = c.onAccent;
  // the layout's own badge sits in the top-left corner: step below it
  const top = c.s.badge && st.kind !== "ribbon" ? 150 : 60;
  const abs: React.CSSProperties = { position: "absolute", pointerEvents: c.edit ? "auto" : "none", fontFamily: `"${c.font}", Cairo, sans-serif` };
  switch (st.kind) {
    case "ribbon": return <div style={{ ...abs, left: -70, top: 50, width: 340, padding: "14px 0", textAlign: "center", background: a, color: on, fontSize: 34, fontWeight: 900, transform: "rotate(-45deg)", boxShadow: "0 8px 20px rgba(0,0,0,.2)" }}>{st.text}</div>;
    case "stamp": return <div style={{ ...abs, left: 60, top, width: 190, height: 190, borderRadius: "50%", border: `5px solid ${a}`, outline: `2px solid ${a}`, outlineOffset: -16, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", padding: 30, color: a, fontSize: 30, fontWeight: 900, lineHeight: 1.15, transform: "rotate(-14deg)" }}>{st.text}</div>;
    case "burst": {
      const R = 120, pts = Array.from({ length: 28 }, (_, i) => { const t = (i / 28) * Math.PI * 2, r = i % 2 ? R * 0.84 : R; return `${R + Math.cos(t) * r},${R + Math.sin(t) * r}`; }).join(" ");
      return <div style={{ ...abs, left: 50, top: top - 10, width: R * 2, height: R * 2, transform: "rotate(-10deg)" }}><svg width={R * 2} height={R * 2} style={{ position: "absolute", inset: 0 }}><polygon points={pts} fill={a} /></svg><div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", padding: 40, color: on, fontSize: 34, fontWeight: 900, lineHeight: 1.1 }}>{st.text}</div></div>;
    }
    case "stars": return <div style={{ ...abs, left: 60, top, display: "flex", flexDirection: "column", alignItems: "center", gap: 6, padding: "14px 22px", borderRadius: 22, background: c.soft, border: `2px solid ${c.line}` }}><div style={{ display: "flex", gap: 4, direction: "ltr" }}>{Array.from({ length: 5 }, (_, i) => <svg key={i} width={34} height={34} viewBox="0 0 24 24"><path d="M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17l-5.9 3.3 1.3-6.5L2.5 9.3l6.6-.8z" fill="#F5B301" /></svg>)}</div>{st.text && <span style={{ fontSize: 24, fontWeight: 800, color: c.ink }}>{st.text}</span>}</div>;
    case "tape": return <div style={{ ...abs, left: 50, top: top + 10, padding: "12px 34px", background: mix(a, "#FFFFFF", 0.35), opacity: 0.92, color: c.ink, fontSize: 30, fontWeight: 800, transform: "rotate(-6deg)", clipPath: "polygon(3% 0, 97% 4%, 100% 50%, 97% 100%, 2% 96%, 0 50%)" }}>{st.text}</div>;
    case "tag": return <div style={{ ...abs, left: 70, top: top - 60, display: "flex", flexDirection: "column", alignItems: "center", transform: "rotate(8deg)", transformOrigin: "50% 0" }}><div style={{ width: 3, height: 70, background: c.muted }} /><div style={{ position: "relative", padding: "26px 26px 22px", minWidth: 140, textAlign: "center", background: a, color: on, fontSize: 36, fontWeight: 900, borderRadius: "14px 14px 18px 18px", clipPath: "polygon(25% 0, 75% 0, 100% 18%, 100% 100%, 0 100%, 0 18%)" }}><div style={{ position: "absolute", top: 10, left: "50%", width: 14, height: 14, marginLeft: -7, borderRadius: 99, background: c.bg }} />{st.text}</div></div>;
    default: return null;
  }
}

/** Highlighted box (certificate / guarantee): its own background and frame, so it pulls the eye. */
function NoteBox({ c }: { c: Ctx }) {
  const n = c.s.note;
  if (!n || gone(c, "note")) return null;
  const gold = "#D4A93F";
  const look = n.look;
  const bg = look === "royal" ? mix(c.ink, "#0B1B3A", 0.5) : look === "soft" ? c.soft : c.accent;
  const fg = look === "royal" ? "#FFF6DC" : look === "soft" ? c.ink : c.onAccent;
  const bd = look === "royal" ? gold : look === "soft" ? c.accent : onColor(c.accent);
  const pos: React.CSSProperties = n.at === "br" ? { right: 70 } : n.at === "bc" ? { left: "50%", marginLeft: -c.W * 0.31 } : { left: 70 };
  const k = c.k;
  return (
    <div {...da("note")} style={{
      position: "absolute", bottom: (spec_bottom(c)), width: c.W * 0.62, ...pos, ...eo(c, "note"),
      background: look === "royal" ? `linear-gradient(135deg, ${bg}, ${mix(bg, "#000000", 0.3)})` : bg, color: look === "royal" ? "#FFF6DC" : fg,
      border: `${3 * k}px solid ${bd}`, borderRadius: look === "royal" ? 14 : 28, padding: `${26 * k}px ${34 * k}px`,
      boxShadow: look === "royal" ? `0 0 0 ${6 * k}px ${bg}, 0 0 0 ${9 * k}px ${gold}, 0 18px 40px rgba(0,0,0,.28)` : "0 14px 32px rgba(0,0,0,.18)",
      display: "flex", alignItems: "center", gap: 22 * k,
    }}>
      <div style={{ width: 84 * k, height: 84 * k, borderRadius: "50%", flex: "none", display: "grid", placeItems: "center", background: look === "royal" ? gold : look === "soft" ? c.accent : onColor(c.accent), color: look === "royal" ? "#1B1B1B" : look === "soft" ? c.onAccent : c.accent }}>
        <DIcon name="award" size={46 * k} color={look === "royal" ? "#1B1B1B" : look === "soft" ? c.onAccent : c.accent} stroke={2} />
      </div>
      <div style={{ fontSize: fit(n.text, 34 * k, 40, 0.7), fontWeight: 800, lineHeight: 1.45 }}>{rich(n.text)}</div>
    </div>
  );
}
const spec_bottom = (c: Ctx) => (c.spec.kind === "carousel" && c.total > 1 ? 70 : 60);

// ---------------- layouts ----------------

function Classic(c: Ctx) {
  const { s } = c;
  const list = (s.items ?? []).slice(0, 6);
  const hasBar = !!(s.price || s.cta);
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <div style={{ position: "absolute", inset: `${PAD * c.k}px ${PAD}px ${hasBar ? 0 : PAD * c.k}px`, display: "flex", flexDirection: "column", gap: 0 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><BrandRow c={c} /><Badge c={c} outline /></div>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 26 * c.k, paddingBlock: 30 * c.k }}>
          <Kicker c={c} />
          <Title c={c} base={104} />
          <Body c={c} max={760} />
          {list.length > 0 ? (
            <div style={{ display: "grid", gridTemplateColumns: `repeat(${list.length > 4 ? 3 : Math.min(list.length, 3)}, 1fr)`, gap: 22, marginTop: 18 * c.k }}>
              {list.map((it, i) => (
                <div key={i} style={{ background: c.soft, border: `2px solid ${c.line}`, borderRadius: 26, padding: `${(list.length > 3 ? 20 : 28) * c.k}px 26px` }}>
                  <div style={{ width: 68 * c.k, height: 68 * c.k, borderRadius: 18, background: c.spec.icons === "3d" ? "transparent" : c.accent, display: "grid", placeItems: "center", marginBottom: 20 * c.k }}>
                    <DIcon name={it.icon ?? "check"} size={34 * c.k} color={c.onAccent} />
                  </div>
                  <b style={{ display: "block", fontSize: fit(it.text, 30 * c.k, 22, 0.75), fontWeight: 800, lineHeight: 1.35, color: c.ink }}>{rich(it.text)}</b>
                </div>
              ))}
            </div>
          ) : s.photo ? <Photo img={s.photo} c={c} style={{ width: "100%", flex: 1, minHeight: 200, borderRadius: 30, marginTop: 10 }} /> : null}
          <div style={{ marginTop: 14 * c.k }}><Meta list={s.meta} c={c} /></div>
        </div>
      </div>
      {hasBar && (
        <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 220 * c.k, background: c.ink, display: "flex", alignItems: "center", justifyContent: "space-between", padding: `0 ${PAD}px` }}>
          {s.price ? <Price c={c} color={c.bg} sub={mix(c.bg, c.ink, 0.45)} cur={mix(c.accent, c.bg, 0.35)} /> : <BrandRow c={c} color={c.bg} />}
          <Cta c={c} />
        </div>
      )}
    </div>
  );
}

function Bold(c: Ctx) {
  const { s } = c;
  const list = (s.items ?? []).slice(0, 6);
  return (
    <div style={{ position: "absolute", inset: 0, color: c.ink }}>
      <div style={{ position: "absolute", inset: `${PAD * c.k}px ${PAD}px`, display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 30 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 22 * c.k, flex: 1, minWidth: 0 }}>
            <BrandRow c={c} color={c.accent} />
            {s.kicker && !gone(c, "kicker") && <div {...da("kicker")} style={{ fontSize: 38 * c.k, fontWeight: 700, color: c.muted, ...eo(c, "kicker") }}>{rich(s.kicker)}</div>}
          </div>
          {s.date && !gone(c, "date") && (
            <div {...da("date")} style={{ ...eo(c, "date"), width: 220 * c.k, height: 240 * c.k, background: c.accent, color: c.onAccent, borderRadius: 28, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", flex: "none" }}>
              <div style={{ fontSize: 112 * c.k, fontWeight: 800, lineHeight: 1 }}>{s.date.day}</div>
              <div style={{ fontSize: 34 * c.k, fontWeight: 800 }}>{s.date.month}</div>
              {s.date.weekday && <div style={{ fontSize: 22 * c.k, fontWeight: 700, opacity: 0.75 }}>{s.date.weekday}</div>}
            </div>
          )}
        </div>
        <div style={{ marginTop: 20 * c.k, maxWidth: s.date ? 720 : undefined }}><Title c={c} base={112} /></div>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", paddingBlock: 20 * c.k }}>
          {list.length > 0 && (
            <div style={{ borderTop: `2px solid ${c.line}` }}>
              {list.map((it, i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 26, padding: `${24 * c.k}px 0`, borderBottom: `2px solid ${c.line}` }}>
                  <span style={{ fontSize: 30 * c.k, fontWeight: 800, color: c.accent, width: 56 }}>{i + 1}</span>
                  <b style={{ fontSize: fit(it.text, 38 * c.k, 28, 0.7), fontWeight: 800, flex: 1 }}>{rich(it.text)}</b>
                  <DIcon name={it.icon ?? "check"} size={40 * c.k} color={c.accent} />
                </div>
              ))}
            </div>
          )}
          <div style={{ marginTop: 28 * c.k }}><Meta list={s.meta} c={c} color={c.muted} size={28} /></div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 30 }}>
          {s.person ? (
            <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
              <Avatar c={c} size={104 * c.k} ring={c.accent} />
              <div>{s.person.role && <div style={{ fontSize: 24 * c.k, color: c.muted, fontWeight: 600 }}>{s.person.role}</div>}<b style={{ fontSize: 34 * c.k, fontWeight: 800 }}>{s.person.name}</b></div>
            </div>
          ) : <Handle c={c} />}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 14 }}>
            <Price c={c} />
            <Cta c={c} bg={c.ink} fg={c.bg} size={34} />
          </div>
        </div>
      </div>
    </div>
  );
}

function PhotoLayout(c: Ctx) {
  const { s } = c;
  const ph = c.H * (c.H > 1600 ? 0.58 : c.H > 1200 ? 0.54 : 0.48);
  return (
    <div style={{ position: "absolute", inset: 0, background: c.clear ? "transparent" : c.bg }}>
      <Photo img={s.photo} c={c} style={{ position: "absolute", top: 0, left: 0, right: 0, height: ph, width: "100%" }} />
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 220, background: "linear-gradient(rgba(0,0,0,.35), transparent)" }} />
      <div style={{ position: "absolute", top: 56, right: PAD, left: PAD, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ background: "rgba(255,255,255,.92)", borderRadius: 999, padding: c.spec.brand.logo?.url && c.spec.brand.showLogo ? "10px 22px" : "6px 24px 6px 8px" }}><BrandRow c={c} color="#14161A" /></div>
        <Badge c={c} />
      </div>
      <div style={{ position: "absolute", top: ph - 50, left: 0, right: 0, bottom: 0, background: c.bg, borderRadius: "50px 50px 0 0", padding: `${60 * c.k}px ${PAD}px ${PAD * c.k}px`, display: "flex", flexDirection: "column", gap: 20 * c.k }}>
        <Kicker c={c} />
        <Title c={c} base={92} />
        <Body c={c} size={32} />
        <div style={{ flex: 1 }} />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 20 }}>
          {s.price ? <Price c={c} /> : <Handle c={c} />}
          <Cta c={c} />
        </div>
      </div>
    </div>
  );
}

function Offer(c: Ctx) {
  const { s } = c;
  const v = s.stat?.value ?? s.price?.value ?? "";
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
      <div style={{ position: "absolute", width: c.W * 1.1, height: c.W * 1.1, borderRadius: "50%", background: c.soft, top: -c.W * 0.45, left: -c.W * 0.05 }} />
      <div style={{ position: "absolute", inset: `${PAD * c.k}px ${PAD}px`, display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
        <div style={{ width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center" }}><BrandRow c={c} /><Badge c={c} /></div>
        {s.photo && <Photo img={s.photo} c={c} style={{ width: 420 * c.k, height: 420 * c.k, borderRadius: "50%", marginTop: 30 * c.k, border: `10px solid ${c.bg}`, boxShadow: `0 0 0 4px ${c.accent}` }} />}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", gap: 18 * c.k }}>
          {v && !gone(c, "stat") && (
            <div {...da("stat")} style={{ ...eo(c, "stat"), lineHeight: 0.9, fontWeight: 800, color: c.accent, fontSize: fit(v, (s.photo ? 230 : 320) * c.k, 4, 0.45) }}>{v}</div>
          )}
          {s.stat?.label && !gone(c, "statlabel") && <div {...da("statlabel")} style={{ fontSize: 44 * c.k, fontWeight: 800, color: c.ink, ...eo(c, "statlabel") }}>{rich(s.stat.label)}</div>}
          <div style={{ marginTop: 10 }}><Title c={c} base={86} align="center" /></div>
          <Body c={c} align="center" max={820} />
        </div>
        <Meta list={s.meta} c={c} />
        <div style={{ marginTop: 34 * c.k }}><Cta c={c} size={42} /></div>
      </div>
    </div>
  );
}

function QuoteLayout(c: Ctx) {
  const { s } = c;
  const text = s.body || s.title;
  return (
    <div style={{ position: "absolute", inset: 0, background: "transparent" }}>
      <div style={{ position: "absolute", inset: `${PAD * c.k}px ${PAD}px`, display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><Kicker c={c} /><BrandRow c={c} /></div>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 10 }}>
          <Quote size={130 * c.k} color={c.accent} fill={c.accent} strokeWidth={0} style={{ transform: "scaleX(-1)", marginBottom: 20 }} />
          <p style={{ margin: 0, fontSize: fit(text, 74 * c.k, 40, 0.55), lineHeight: 1.45, fontWeight: 800, color: c.ink }}>{text}</p>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: `3px solid ${c.line}`, paddingTop: 34 * c.k }}>
          {s.person ? (
            <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
              <Avatar c={c} size={96 * c.k} />
              <div><b style={{ fontSize: 34 * c.k, fontWeight: 800, color: c.ink }}>{s.person.name}</b>{s.person.role && <div style={{ fontSize: 26 * c.k, color: c.muted, fontWeight: 600 }}>{s.person.role}</div>}</div>
            </div>
          ) : <div />}
          <Handle c={c} />
        </div>
      </div>
    </div>
  );
}

function Cover(c: Ctx) {
  const { s } = c;
  const photo = !!s.photo;
  const fg = photo ? "#FFFFFF" : c.ink;
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
      {photo ? (
        <>
          <Photo img={s.photo} c={c} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
          <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(0,0,0,.25) 0%, rgba(0,0,0,.05) 35%, rgba(0,0,0,.78) 100%)" }} />
        </>
      ) : null}
      <div style={{ position: "absolute", inset: `${PAD * c.k}px ${PAD}px`, display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <BrandRow c={c} color={fg} />
          {c.spec.kind === "carousel" && <div style={{ fontSize: 26 * c.k, fontWeight: 700, color: photo ? "#FFFFFF" : c.muted }}>{c.total} شرائح</div>}
        </div>
        <div style={{ flex: 1 }} />
        <div style={{ display: "flex", flexDirection: "column", gap: 26 * c.k }}>
          <Kicker c={c} color={photo ? mix(c.accent, "#FFFFFF", 0.35) : c.accent} />
          <Title c={c} base={128} color={fg} hcolor={photo ? mix(c.accent, "#FFFFFF", 0.25) : c.accent} />
          <Body c={c} color={photo ? "rgba(255,255,255,.85)" : c.muted} max={820} />
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 50 * c.k }}>
          <Handle c={c} color={photo ? "rgba(255,255,255,.8)" : undefined} />
          {c.spec.kind === "carousel" && (
            <div style={{ display: "flex", alignItems: "center", gap: 12, background: c.accent, color: c.onAccent, borderRadius: 999, padding: "16px 34px", fontSize: 30 * c.k, fontWeight: 800 }}>
              اسحب<ChevronLeft size={34 * c.k} strokeWidth={2.6} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Point(c: Ctx) {
  const { s } = c;
  const n = String(Math.max(1, c.spec.kind === "carousel" ? c.index : c.index + 1));
  const icon = s.items?.[0]?.icon;
  const bullets = (s.items ?? []).filter((x) => x.text).slice(0, 4);
  return (
    <div style={{ position: "absolute", inset: 0, background: "transparent", overflow: "hidden" }}>
      {c.spec.bigNum === true && !gone(c, "num") && <div {...da("num")} style={{ ...eo(c, "num"), position: "absolute", left: PAD - 20, top: (PAD - 40) * c.k, fontSize: 360 * c.k, fontWeight: 800, lineHeight: 1, color: "transparent", WebkitTextStroke: `4px ${c.line}` }}>{n}</div>}
      <div style={{ position: "absolute", inset: `${PAD * c.k}px ${PAD}px`, display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><BrandRow c={c} /></div>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 30 * c.k }}>
          <div {...da("icon")} style={{ ...eo(c, "icon"), width: 120 * c.k, height: 120 * c.k, borderRadius: 32, background: c.spec.icons === "3d" ? "transparent" : c.accent, display: "grid", placeItems: "center" }}>
            <DIcon name={icon ?? "lightbulb"} size={62 * c.k} color={c.onAccent} />
          </div>
          <Kicker c={c} />
          <Title c={c} base={96} />
          <Body c={c} size={36} />
          {bullets.length > 1 && !gone(c, "items") && (
            <div {...da("items")} style={{ display: "flex", flexDirection: "column", gap: 18 * c.k, marginTop: 6, ...eo(c, "items") }}>
              {bullets.map((b, i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 32 * c.k, fontWeight: 700, color: c.ink }}>
                  <span style={{ width: 44 * c.k, height: 44 * c.k, borderRadius: "50%", background: c.soft, border: `2px solid ${c.line}`, display: "grid", placeItems: "center", flex: "none" }}>
                    <DIcon name={b.icon && i > 0 ? b.icon : "check"} size={24 * c.k} color={c.accent} stroke={2.4} />
                  </span>
                  {rich(b.text)}
                </div>
              ))}
            </div>
          )}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><Handle c={c} /><Dots c={c} /></div>
      </div>
    </div>
  );
}

function CtaLayout(c: Ctx) {
  const { s } = c;
  return (
    <div style={{ position: "absolute", inset: 0, background: c.clear ? "transparent" : c.ink, color: c.bg, overflow: "hidden" }}>
      <div style={{ position: "absolute", width: 900, height: 900, borderRadius: "50%", border: `3px solid ${mix(c.bg, c.ink, 0.8)}`, left: "50%", top: "50%", transform: "translate(-50%,-50%)" }} />
      <div style={{ position: "absolute", width: 620, height: 620, borderRadius: "50%", border: `3px solid ${mix(c.bg, c.ink, 0.86)}`, left: "50%", top: "50%", transform: "translate(-50%,-50%)" }} />
      <div style={{ position: "absolute", inset: `${PAD * c.k}px ${PAD}px`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", gap: 34 * c.k }}>
        <div style={{ background: c.bg, borderRadius: 40, padding: 22, display: c.spec.brand.name || c.spec.brand.logo?.url ? "block" : "none" }}><Logo c={c} size={110 * c.k} /></div>
        <Title c={c} base={96} color={c.bg} align="center" />
        <Body c={c} color={mix(c.bg, c.ink, 0.3)} align="center" max={820} />
        <Cta c={c} size={42} />
        <Meta list={s.meta} c={c} color={c.bg} />
        <Handle c={c} color={mix(c.bg, c.ink, 0.25)} />
      </div>
    </div>
  );
}


const AR_MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
const AR_WEEK = ["أحد", "إثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"];
const toLatinDigits = (t: string) => t.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));

/** «تقويم»: the current month as a grid; the days named in the features / description are shaded */
function CalendarLayout(c: Ctx) {
  const { s, W, k } = c;
  const now = new Date(), y = now.getFullYear(), m = now.getMonth();
  const first = new Date(y, m, 1).getDay(), count = new Date(y, m + 1, 0).getDate();
  const hi = new Set<number>();
  [...(s.items ?? []).map((i) => i.text), s.body ?? ""].forEach((t) => (toLatinDigits(t).match(/\d{1,2}/g) ?? []).forEach((n) => { const v = Number(n); if (v >= 1 && v <= count) hi.add(v); }));
  const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const cw = (W - 2 * PAD * k - 64 * k) / 7;
  return (
    <div style={{ position: "absolute", inset: 0, background: c.clear ? "transparent" : c.bg, display: "flex", flexDirection: "column", padding: `${40 * k}px ${PAD * k}px`, gap: 18 * k }}>
      <BrandRow c={c} />
      <Badge c={c} />
      <Kicker c={c} />
      <Title c={c} base={88} />
      <div style={{ background: c.soft, borderRadius: 44 * k, padding: `${22 * k}px ${32 * k}px`, boxShadow: `0 ${10 * k}px 0 ${mix(c.accent, c.bg, 0.78)}` }}>
        <div style={{ fontSize: 34 * k, fontWeight: 800, color: c.accent, textAlign: "center", marginBottom: 14 * k }}>{AR_MONTHS[m]} {y}</div>
        <div style={{ display: "grid", gridTemplateColumns: `repeat(7, ${cw}px)`, rowGap: 6 * k, justifyContent: "center" }}>
          {AR_WEEK.map((d) => <div key={d} style={{ textAlign: "center", fontSize: 22 * k, fontWeight: 800, color: c.muted, paddingBottom: 6 * k }}>{d}</div>)}
          {cells.map((d, i) => (
            <div key={i} style={{ height: cw * 0.72, display: "grid", placeItems: "center" }}>
              {d !== null && (
                <div style={{ width: cw * 0.66, height: cw * 0.66, borderRadius: "50%", display: "grid", placeItems: "center", fontSize: 28 * k, fontWeight: 800, background: hi.has(d) ? c.accent : "transparent", color: hi.has(d) ? c.onAccent : c.ink }}>{d}</div>
              )}
            </div>
          ))}
        </div>
      </div>
      <Body c={c} size={30} />
      <div style={{ flex: 1 }} />
      <Cta c={c} />
    </div>
  );
}

/** «محادثة»: short chat between a customer and the place; every feature is one message (first from the customer, next from the reply) */
function ChatLayout(c: Ctx) {
  const { s, k } = c;
  const msgs = (s.items ?? []).slice(0, 4);
  return (
    <div style={{ position: "absolute", inset: 0, background: c.clear ? "transparent" : c.bg, display: "flex", flexDirection: "column", padding: `${54 * k}px ${PAD * k}px`, gap: 26 * k }}>
      <BrandRow c={c} />
      <Badge c={c} />
      <Kicker c={c} />
      <Title c={c} base={100} />
      <Body c={c} size={30} />
      <div style={{ display: "flex", flexDirection: "column", gap: 20 * k, marginTop: 8 * k }}>
        {msgs.map((it, i) => {
          const mine = i % 2 === 1;
          return (
            <div key={i} style={{ display: "flex", justifyContent: mine ? "flex-end" : "flex-start" }}>
              <div style={{ maxWidth: "78%", padding: `${22 * k}px ${30 * k}px`, borderRadius: mine ? `${34 * k}px ${34 * k}px ${8 * k}px ${34 * k}px` : `${34 * k}px ${34 * k}px ${34 * k}px ${8 * k}px`, background: mine ? c.accent : c.soft, color: mine ? c.onAccent : c.ink, fontSize: fit(it.text, 34 * k, 30, 0.7), fontWeight: 700, lineHeight: 1.45, boxShadow: mine ? "none" : `0 ${5 * k}px 0 ${mix(c.accent, c.bg, 0.8)}` }}>{rich(it.text)}</div>
            </div>
          );
        })}
      </div>
      <div style={{ flex: 1 }} />
      <Cta c={c} />
    </div>
  );
}

/** clinic frame: a slim bar on top (name + handle) and a call card at the bottom (the button text with a phone) */
function ChromeTop({ c, h }: { c: Ctx; h: number }) {
  const b = c.spec.brand;
  return (
    <div style={{ position: "absolute", left: 40 * c.k, right: 40 * c.k, top: 0, height: h, background: mix(c.accent, c.bg, 0.22), color: c.onAccent === "#FFFFFF" ? "#FFFFFF" : c.ink, borderRadius: `0 0 ${36 * c.k}px ${36 * c.k}px`, display: "flex", alignItems: "center", justifyContent: "space-between", padding: `0 ${34 * c.k}px`, fontSize: 26 * c.k, fontWeight: 700 }}>
      <span style={{ display: "flex", alignItems: "center", gap: 12 * c.k }}><DIcon name="globe" size={30 * c.k} color="currentColor" />{b.handle || ""}</span>
      <span>{b.name || ""}</span>
    </div>
  );
}
function ChromeBottom({ c, h }: { c: Ctx; h: number }) {
  const t = c.s.cta;
  if (!t) return null;
  return (
    <div style={{ position: "absolute", left: 40 * c.k, right: 40 * c.k, bottom: 24 * c.k, height: h - 24 * c.k, background: "#FFFFFF", color: c.ink, borderRadius: 999, display: "flex", alignItems: "center", gap: 22 * c.k, padding: `0 ${26 * c.k}px`, boxShadow: `0 ${6 * c.k}px ${24 * c.k}px rgba(0,0,0,.14)` }}>
      <div style={{ width: 64 * c.k, height: 64 * c.k, borderRadius: "50%", background: c.accent, display: "grid", placeItems: "center", flex: "none" }}><DIcon name="phone" size={34 * c.k} color={c.onAccent} /></div>
      <b style={{ fontSize: fit(t, 40 * c.k, 22, 0.7), fontWeight: 800 }}>{rich(t)}</b>
    </div>
  );
}

function Bento(c: Ctx) {
  const { s } = c;
  const list = (s.items ?? []).slice(0, 4);
  const tile = (bg: string, extra?: React.CSSProperties): React.CSSProperties => ({ background: bg, borderRadius: 36, padding: 34 * c.k, display: "flex", flexDirection: "column", overflow: "hidden", position: "relative", ...extra });
  return (
    <div style={{ position: "absolute", inset: 0, background: c.clear ? "transparent" : c.bg, padding: 44, display: "grid", gap: 20, gridTemplateColumns: "1fr 1fr", gridTemplateRows: `auto 1fr ${s.price || s.cta ? "auto" : ""}` }}>
      <div style={tile(c.soft, { gridColumn: "1 / 3", gap: 22 * c.k, padding: `${44 * c.k}px 44px` })}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><BrandRow c={c} /><Badge c={c} /></div>
        <Kicker c={c} />
        <Title c={c} base={98} />
        <Body c={c} size={31} />
      </div>
      {s.photo ? <Photo img={s.photo} c={c} style={{ borderRadius: 36, width: "100%", height: "100%", minHeight: 0 }} /> : (
        <div style={tile(c.accent, { justifyContent: "space-between" })}>
          <DIcon name={list[0]?.icon ?? "sparkles"} size={90 * c.k} color={c.onAccent} stroke={1.5} />
          <b style={{ fontSize: fit(list[0]?.text ?? "", 40 * c.k, 18, 0.7), fontWeight: 800, color: c.onAccent, lineHeight: 1.3 }}>{list[0]?.text}</b>
        </div>
      )}
      <div style={{ display: "grid", gap: 20, gridTemplateRows: `repeat(${Math.max(1, list.length - (s.photo ? 0 : 1))}, 1fr)` }}>
        {list.slice(s.photo ? 0 : 1).map((it, i) => (
          <div key={i} style={tile(i % 2 ? c.soft : c.ink, { flexDirection: "row", alignItems: "center", gap: 20, padding: `${22 * c.k}px 28px` })}>
            <DIcon name={it.icon ?? "check"} size={46 * c.k} color={i % 2 ? c.accent : c.bg} />
            <b style={{ fontSize: fit(it.text, 30 * c.k, 22, 0.7), fontWeight: 800, color: i % 2 ? c.ink : c.bg, lineHeight: 1.3 }}>{rich(it.text)}</b>
          </div>
        ))}
        {!list.length && <div style={tile(c.ink)}><Meta list={s.meta} c={c} color={c.bg} /></div>}
      </div>
      {(s.price || s.cta) && (
        <div style={tile(c.ink, { gridColumn: "1 / 3", flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: `${30 * c.k}px 40px` })}>
          {s.price ? <Price c={c} color={c.bg} sub={mix(c.bg, c.ink, 0.45)} cur={mix(c.accent, c.bg, 0.3)} /> : <Meta list={s.meta} c={c} color={c.bg} size={26} />}
          <Cta c={c} />
        </div>
      )}
    </div>
  );
}

function Split(c: Ctx) {
  const { s } = c;
  const wide = c.H > 1500;
  return (
    <div style={{ position: "absolute", inset: 0, background: c.clear ? "transparent" : c.bg, display: "flex", flexDirection: wide ? "column" : "row" }}>
      <div style={{ flex: "0 0 46%", position: "relative", overflow: "hidden" }}>
        <Photo img={s.photo} c={c} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
        {s.badge && <div style={{ position: "absolute", top: 50, right: 40 }}><Badge c={c} /></div>}
      </div>
      <div style={{ flex: 1, padding: `${70 * c.k}px ${wide ? PAD : 60}px`, display: "flex", flexDirection: "column", gap: 24 * c.k, background: c.bg }}>
        <BrandRow c={c} />
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 24 * c.k }}>
          <Kicker c={c} line={false} />
          <Title c={c} base={wide ? 96 : 78} />
          <Body c={c} size={wide ? 34 : 29} />
          {(s.items ?? []).slice(0, 5).map((it, i) => (
            <div key={i} style={{ display: "flex", gap: 14, alignItems: "center", fontSize: 28 * c.k, fontWeight: 700, color: c.ink }}><DIcon name={it.icon ?? "check"} size={32 * c.k} color={c.accent} />{it.text}</div>
          ))}
          <Meta list={s.meta} c={c} size={26} />
        </div>
        <Price c={c} />
        <div style={{ display: "flex" }}><Cta c={c} size={34} /></div>
      </div>
    </div>
  );
}

function Minimal(c: Ctx) {
  const { s } = c;
  return (
    <div style={{ position: "absolute", inset: 0, background: "transparent" }}>
      <div style={{ position: "absolute", inset: `${PAD * c.k}px ${PAD}px`, display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: `3px solid ${c.ink}`, paddingBottom: 26 * c.k }}>
          <BrandRow c={c} />{!gone(c, "tagline") && <div {...da("tagline")} style={{ fontSize: 26 * c.k, fontWeight: 700, color: c.ink, ...eo(c, "tagline") }}>{s.badge ?? s.kicker ?? ""}</div>}
        </div>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "flex-end", gap: 30 * c.k, paddingBottom: 40 * c.k }}>
          <h1 {...da("title")} style={{ margin: 0, fontSize: fit(`${s.title} ${s.highlight ?? ""}`, 150 * c.k, 10, 0.45), lineHeight: 1.05, fontWeight: 800, color: c.ink, letterSpacing: -2, ...eo(c, "title") }}>
            {s.title}{s.highlight && <><br /><span style={{ color: c.accent }}>{s.highlight}</span></>}
          </h1>
          <Body c={c} size={34} max={760} />
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: `3px solid ${c.ink}`, paddingTop: 30 * c.k, gap: 20 }}>
          {s.price ? <Price c={c} /> : <Meta list={s.meta?.slice(0, 2)} c={c} size={28} />}
          <Cta c={c} bg={c.ink} fg={c.bg} size={34} />
        </div>
      </div>
    </div>
  );
}


// ----- finish: "foil" paints the accent as a metallic gradient (gold, rose gold, copper...) like hot-foil printing -----
const foilOn = (c: Ctx) => c.spec.finish === "foil";
const foilGrad = (a: string) => `linear-gradient(135deg, ${mix(a, "#FFFFFF", 0.55)} 0%, ${a} 28%, ${mix(a, "#000000", 0.28)} 52%, ${mix(a, "#FFFFFF", 0.4)} 76%, ${a} 100%)`;
/** accent as a background (flat or foil) */
const ac = (c: Ctx) => (foilOn(c) ? foilGrad(c.accent) : c.accent);
/** accent as text colour (flat or foil) */
const fx = (c: Ctx): React.CSSProperties => (foilOn(c) ? { backgroundImage: foilGrad(c.accent), WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent", WebkitTextFillColor: "transparent", filter: "drop-shadow(0 2px 1.5px rgba(0,0,0,0.22))" } : { color: c.accent });
/** accent as a border of w px (flat or foil) */
const bd = (c: Ctx, w: number): React.CSSProperties => (foilOn(c) ? { borderStyle: "solid", borderWidth: w, borderImage: `${foilGrad(c.accent)} 1` } : { border: `${w}px solid ${c.accent}` });
/** Arabesque corner flourish (drawn for the top-left, rotate for the others) */
const Flourish = ({ c, size = 150, rot = 0 }: { c: Ctx; size?: number; rot?: number }) => {
  const col = foilOn(c) ? "url(#flg)" : c.accent;
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" fill="none" stroke={col} strokeWidth="1.8" style={{ transform: `rotate(${rot}deg)` }}>
      <defs><linearGradient id="flg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={mix(c.accent, "#FFFFFF", 0.5)} /><stop offset="0.55" stopColor={c.accent} /><stop offset="1" stopColor={mix(c.accent, "#000000", 0.3)} /></linearGradient></defs>
      <path d="M4 4 H64 M4 4 V64" strokeWidth="2.6" />
      <path d="M4 100 A96 96 0 0 1 100 4" />
      <path d="M14 70 A60 60 0 0 1 70 14" />
      <circle cx="26" cy="26" r="7" fill={col} />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <ellipse key={a} cx="26" cy="12" rx="3.2" ry="8" fill="none" transform={`rotate(${a} 26 26)`} />)}
      {[[56, 26, 20], [76, 40, 50], [90, 58, 70], [26, 56, -20], [40, 76, -50], [58, 90, -70]].map(([x, y, r], i) => <path key={i} d="M0 0 C6 -8 14 -8 18 0 C14 8 6 8 0 0Z" fill={col} fillOpacity="0.85" transform={`translate(${x} ${y}) rotate(${r}) scale(0.7)`} />)}
      <circle cx="104" cy="4" r="2.4" fill={col} /><circle cx="4" cy="104" r="2.4" fill={col} />
    </svg>
  );
};
const Corners = ({ c, inset, size = 150 }: { c: Ctx; inset: number; size?: number }) => (
  <>
    {[[0, 0, 0], [1, 0, 90], [1, 1, 180], [0, 1, 270]].map(([x, y, r]) => <div key={`${x}${y}`} style={{ position: "absolute", [x ? "right" : "left"]: inset, [y ? "bottom" : "top"]: inset }}><Flourish c={c} size={size} rot={r} /></div>)}
  </>
);
/** paper grain over the whole card / invitation */
const Grain = () => (
  <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", mixBlendMode: "multiply", opacity: 0.22 }}>
    <filter id="pgr"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="7" /><feColorMatrix values="0 0 0 0 0.45  0 0 0 0 0.4  0 0 0 0 0.35  0 0 0 0.55 0" /></filter>
    <rect width="100%" height="100%" filter="url(#pgr)" />
  </svg>
);
// ---------------- business cards (1050 x 600, text in Arabic, front + back) ----------------

/** Contact lines (phone, mail, site, address) with icons: one column, or two. */
function CardMeta({ c, size = 25, cols = 1, color, icon }: { c: Ctx; size?: number; cols?: 1 | 2; color?: string; icon?: string }) {
  const list = c.s.meta ?? [];
  if (!list.length || gone(c, "meta")) return null;
  return (
    <div {...da("meta")} style={{ display: "grid", gridTemplateColumns: cols === 2 ? "1fr 1fr" : "1fr", gap: `${size * 0.5}px ${size * 1.4}px`, fontSize: size, fontWeight: 700, color: color ?? c.ink, ...eo(c, "meta") }}>
      {list.map((m, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", gap: size * 0.45, minWidth: 0 }}>
          <DIcon name={m.icon ?? "check"} size={size * 1.15} color={icon ?? c.accent} /><span style={{ direction: "ltr", unicodeBidi: "plaintext", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{rich(m.text)}</span>
        </div>
      ))}
    </div>
  );
}
const CardName = ({ c, base, color, hcolor, align }: { c: Ctx; base: number; color?: string; hcolor?: string; align?: "center" | "right" | "left" }) =>
  gone(c, "title") ? null : (
    <h1 {...da("title")} style={{ ...tf(c), margin: 0, fontSize: fit(c.s.title, base, 12, 0.55), lineHeight: 1.12, fontWeight: 800, color: color ?? c.ink, textAlign: align, ...eo(c, "title") }}>
      {rich(c.s.title)}{c.s.highlight && <span style={hcolor ? { color: hcolor } : fx(c)}> {rich(c.s.highlight)}</span>}
    </h1>
  );
const CardRole = ({ c, size = 28, color, align }: { c: Ctx; size?: number; color?: string; align?: "center" | "right" | "left" }) =>
  !c.s.kicker || gone(c, "kicker") ? null : <div {...da("kicker")} style={{ fontSize: size, fontWeight: 700, ...(color ? { color } : fx(c)), textAlign: align, ...eo(c, "kicker") }}>{rich(c.s.kicker)}</div>;
const CardBody = ({ c, size = 22, color, align, max }: { c: Ctx; size?: number; color?: string; align?: "center" | "right" | "left"; max?: number }) =>
  !c.s.body || gone(c, "body") ? null : <div {...da("body")} style={{ fontSize: size, lineHeight: 1.5, fontWeight: 500, color: color ?? c.muted, textAlign: align, maxWidth: max, ...eo(c, "body") }}>{rich(c.s.body)}</div>;

function CardA(c: Ctx) {
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <div style={{ position: "absolute", top: 0, bottom: 0, right: 0, width: 56, background: ac(c) }} />
      <div style={{ position: "absolute", top: 50, bottom: 50, right: 56 + 54, left: 60, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
        <BrandRow c={c} />
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <CardName c={c} base={64} />
          <CardRole c={c} />
          <CardBody c={c} max={620} />
        </div>
        <CardMeta c={c} cols={2} size={23} />
      </div>
    </div>
  );
}

function CardB(c: Ctx) {
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, padding: "40px 70px", textAlign: "center" }}>
      <BrandRow c={c} />
      <CardName c={c} base={58} align="center" />
      <CardRole c={c} size={26} align="center" />
      <div style={{ width: 130, height: 4, background: ac(c), borderRadius: 2, margin: "6px 0" }} />
      <CardBody c={c} size={21} align="center" max={700} />
      {!gone(c, "meta") && c.s.meta?.length ? (
        <div {...da("meta")} style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "10px 34px", fontSize: 22, fontWeight: 700, color: c.ink, marginTop: 8, ...eo(c, "meta") }}>
          {c.s.meta.map((m, i) => <div key={i} style={{ display: "flex", alignItems: "center", gap: 10 }}><DIcon name={m.icon ?? "check"} size={26} color={c.accent} /><span style={{ direction: "ltr", unicodeBidi: "plaintext" }}>{rich(m.text)}</span></div>)}
        </div>
      ) : null}
    </div>
  );
}

function CardC(c: Ctx) {
  const b = c.spec.brand;
  const hasImg = b.showLogo && !!b.logo?.url && !b.box;
  const moved = b.showLogo && !!b.logo?.url && !!b.box;
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <div style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: 380, background: ac(c), display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 18, color: c.onAccent }}>
        {moved ? null : hasImg ? <Img src={b.logo!.url} style={{ width: 230, height: 230, objectFit: "contain" }} /> : <div style={{ width: 170, height: 170, borderRadius: "50%", border: `5px solid ${c.onAccent}`, display: "grid", placeItems: "center", fontSize: 92, fontWeight: 800 }}>{initial(b.name ?? c.s.title)}</div>}
        {!hasImg && !moved && b.name && <div style={{ fontSize: 28, fontWeight: 800, textAlign: "center", padding: "0 24px" }}>{b.name}</div>}
      </div>
      <div style={{ position: "absolute", top: 46, bottom: 46, right: 64, left: 380 + 56, display: "flex", flexDirection: "column", justifyContent: "center", gap: 10 }}>
        <CardName c={c} base={60} />
        <CardRole c={c} />
        <CardBody c={c} size={21} />
        <div style={{ height: 3, width: 90, background: ac(c), margin: "10px 0" }} />
        <CardMeta c={c} size={23} />
      </div>
    </div>
  );
}

function CardD(c: Ctx) {
  const bg = c.ink, fg = c.bg;
  return (
    <div style={{ position: "absolute", inset: 0, background: bg, overflow: "hidden" }}>
      <div style={{ position: "absolute", width: 520, height: 520, borderRadius: "50%", background: ac(c), opacity: 0.9, left: -190, top: -250 }} />
      <div style={{ position: "absolute", width: 300, height: 300, borderRadius: "50%", border: `3px solid ${c.accent}`, right: -200, bottom: -210, opacity: 0.8 }} />
      <div style={{ position: "absolute", top: 48, bottom: 48, right: 64, left: 64, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
        <div style={{ display: "flex", justifyContent: "flex-start" }}><BrandRow c={{ ...c, ink: fg, bg: c.ink }} color={fg} /></div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <CardName c={c} base={68} color={fg} />
          <CardRole c={c} />
          <CardBody c={c} size={21} color={mix(fg, bg, 0.35)} max={640} />
        </div>
        <CardMeta c={c} cols={2} size={23} color={fg} />
      </div>
    </div>
  );
}

function CardE(c: Ctx) {
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <div style={{ position: "absolute", top: 56, bottom: 56, right: 70, left: 70, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: `3px solid ${c.ink}`, paddingBottom: 18 }}>
          <BrandRow c={c} />
          <span style={{ width: 22, height: 22, background: ac(c) }} />
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <CardName c={c} base={70} />
          <CardRole c={c} color={c.muted} size={30} />
          <CardBody c={c} size={21} max={640} />
        </div>
        <div style={{ borderTop: `3px solid ${c.ink}`, paddingTop: 18 }}><CardMeta c={c} cols={2} size={22} /></div>
      </div>
    </div>
  );
}

function CardF(c: Ctx) {
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 200, background: ac(c), display: "flex", alignItems: "center", padding: "0 64px" }}>
        <BrandRow c={{ ...c, ink: c.onAccent, bg: c.accent }} color={c.onAccent} />
      </div>
      <div style={{ position: "absolute", top: 200 + 34, bottom: 44, right: 64, left: 64, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <CardName c={c} base={58} />
          <CardRole c={c} />
          <CardBody c={c} size={21} max={700} />
        </div>
        <CardMeta c={c} cols={2} size={22} />
      </div>
    </div>
  );
}

function CardG(c: Ctx) {
  const b = c.spec.brand;
  const hasImg = b.showLogo && !!b.logo?.url && !b.box;
  const moved = b.showLogo && !!b.logo?.url && !!b.box;
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <div style={{ position: "absolute", inset: 26, ...bd(c, 2) }} />
      <div style={{ position: "absolute", top: 26, bottom: 26, left: 26, width: 340, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14 }}>
        <div style={{ width: 230, height: 230, borderRadius: "50%", border: `3px solid ${c.accent}`, display: "grid", placeItems: "center", boxShadow: `0 0 0 10px ${c.bg}, 0 0 0 12px ${c.accent}` }}>
          {moved ? null : hasImg ? <Img src={b.logo!.url} style={{ width: 150, height: 150, objectFit: "contain" }} /> : <span style={{ ...tf(c), fontSize: 120, fontWeight: 800, color: c.accent, lineHeight: 1 }}>{initial(b.name ?? c.s.title)}</span>}
        </div>
        {b.name && <div style={{ fontSize: 24, fontWeight: 700, color: c.ink, textAlign: "center", marginTop: 14 }}>{b.name}</div>}
      </div>
      <div style={{ position: "absolute", top: 70, bottom: 70, right: 80, left: 400, display: "flex", flexDirection: "column", justifyContent: "center", gap: 10 }}>
        <CardName c={c} base={58} />
        <CardRole c={c} />
        <CardBody c={c} size={21} />
        <div style={{ height: 2, width: 120, background: ac(c), margin: "10px 0" }} />
        <CardMeta c={c} size={22} />
      </div>
    </div>
  );
}

function CardH(c: Ctx) {
  const b = c.spec.brand;
  const hasImg = b.showLogo && !!b.logo?.url && !b.box;
  const moved = b.showLogo && !!b.logo?.url && !!b.box;
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <div style={{ position: "absolute", inset: 0, background: ac(c), clipPath: "polygon(0 0, 44% 0, 26% 100%, 0 100%)" }} />
      <div style={{ position: "absolute", top: 0, bottom: 0, left: 40, width: 230, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, color: c.onAccent }}>
        {moved ? null : hasImg ? <Img src={b.logo!.url} style={{ width: 190, height: 190, objectFit: "contain" }} /> : <div style={{ width: 150, height: 150, borderRadius: "50%", border: `5px solid ${c.onAccent}`, display: "grid", placeItems: "center", fontSize: 80, fontWeight: 800 }}>{initial(b.name ?? c.s.title)}</div>}
        {!hasImg && !moved && b.name && <div style={{ fontSize: 24, fontWeight: 800, textAlign: "center" }}>{b.name}</div>}
      </div>
      <div style={{ position: "absolute", top: 54, bottom: 54, right: 64, left: 470, display: "flex", flexDirection: "column", justifyContent: "center", gap: 10 }}>
        <CardName c={c} base={58} />
        <CardRole c={c} />
        <CardBody c={c} size={21} />
        <div style={{ height: 3, width: 90, background: ac(c), margin: "10px 0" }} />
        <CardMeta c={c} size={22} />
      </div>
    </div>
  );
}

function CardBack(c: Ctx) {
  const b = c.spec.brand;
  const hasImg = b.showLogo && !!b.logo?.url && !b.box;
  const moved = b.showLogo && !!b.logo?.url && !!b.box;
  const fg = c.onAccent;
  return (
    <div style={{ position: "absolute", inset: 0, background: ac(c), display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 18, color: fg, textAlign: "center", padding: "40px 80px" }}>
      {moved ? null : hasImg ? <Img src={b.logo!.url} style={{ maxWidth: 420, maxHeight: 220, objectFit: "contain" }} /> : <div style={{ width: 150, height: 150, borderRadius: "50%", border: `5px solid ${fg}`, display: "grid", placeItems: "center", fontSize: 80, fontWeight: 800 }}>{initial(b.name ?? c.s.title)}</div>}
      <CardName c={c} base={52} color={fg} hcolor={fg} align="center" />
      <CardBody c={c} size={24} color={fg} align="center" max={720} />
    </div>
  );
}

function CardBackB(c: Ctx) {
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <div style={{ position: "absolute", top: 0, bottom: 0, right: 0, width: 24, background: ac(c) }} />
      <div style={{ position: "absolute", top: 56, bottom: 56, right: 24 + 56, left: 64, display: "flex", flexDirection: "column", justifyContent: "center", gap: 18 }}>
        {c.s.kicker && !gone(c, "kicker") && <div {...da("kicker")} style={{ fontSize: 26, fontWeight: 700, color: c.accent, ...eo(c, "kicker") }}>{rich(c.s.kicker)}</div>}
        <CardName c={c} base={54} />
        <CardBody c={c} size={23} max={720} />
        <div style={{ height: 3, width: 90, background: ac(c) }} />
        <CardMeta c={c} size={25} />
      </div>
    </div>
  );
}

// ---------------- invitations (1080 x 1512): weddings, engagements, newborns, graduations, parties ----------------

const tf = (c: Ctx): React.CSSProperties => (c.spec.titleFont ? { fontFamily: `"${c.spec.titleFont}", "${c.font}", sans-serif` } : {});
const InvNames = ({ c, base, color, hcolor }: { c: Ctx; base: number; color?: string; hcolor?: string }) =>
  gone(c, "title") ? null : (
    <h1 {...da("title")} style={{ ...tf(c), margin: 0, fontSize: fit(c.s.title, base, 9, 0.5), lineHeight: 1.15, fontWeight: 800, color: color ?? c.ink, textAlign: "center", ...eo(c, "title") }}>
      {rich(c.s.title)}{c.s.highlight && <><br /><span style={hcolor ? { color: hcolor } : fx(c)}>{rich(c.s.highlight)}</span></>}
    </h1>
  );
const InvKicker = ({ c, color, size = 34 }: { c: Ctx; color?: string; size?: number }) =>
  !c.s.kicker || gone(c, "kicker") ? null : <div {...da("kicker")} style={{ ...tf(c), fontSize: c.spec.titleFont ? size * 1.2 : size, fontWeight: 700, ...(color ? { color } : fx(c)), textAlign: "center", letterSpacing: 1, ...eo(c, "kicker") }}>{rich(c.s.kicker)}</div>;
const InvBody = ({ c, color, size = 33, max = 700 }: { c: Ctx; color?: string; size?: number; max?: number }) =>
  !c.s.body || gone(c, "body") ? null : <p {...da("body")} style={{ margin: 0, fontSize: fit(c.s.body, size, 90, 0.75), lineHeight: 1.75, fontWeight: 500, color: color ?? c.muted, textAlign: "center", maxWidth: max, ...eo(c, "body") }}>{rich(c.s.body)}</p>;
/** weekday | big day | month, between thin lines */
function InvDate({ c, color, line, size = 120 }: { c: Ctx; color?: string; line?: string; size?: number }) {
  const d = c.s.date;
  if (!d || gone(c, "date")) return null;
  const col = color ?? c.ink, ln = line ?? c.accent;
  return (
    <div {...da("date")} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 34, color: col, ...eo(c, "date") }}>
      <div style={{ textAlign: "center", fontSize: size * 0.3, fontWeight: 700, borderTop: `3px solid ${ln}`, borderBottom: `3px solid ${ln}`, padding: "10px 22px" }}>{d.weekday ?? ""}</div>
      <div style={{ ...tf(c), fontSize: size, fontWeight: 800, lineHeight: 1.35, padding: "0 6px", ...fx(c) }}>{d.day}</div>
      <div style={{ textAlign: "center", fontSize: size * 0.3, fontWeight: 700, borderTop: `3px solid ${ln}`, borderBottom: `3px solid ${ln}`, padding: "10px 22px" }}>{d.month}</div>
    </div>
  );
}
function InvMeta({ c, color, size = 31, icon }: { c: Ctx; color?: string; size?: number; icon?: string }) {
  const list = c.s.meta ?? [];
  if (!list.length || gone(c, "meta")) return null;
  return (
    <div {...da("meta")} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: size * 0.55, fontSize: size, fontWeight: 700, color: color ?? c.ink, textAlign: "center", ...eo(c, "meta") }}>
      {list.map((m, i) => <div key={i} style={{ display: "flex", alignItems: "center", gap: 14 }}><DIcon name={m.icon ?? "map-pin"} size={size * 1.1} color={icon ?? c.accent} /><span>{rich(m.text)}</span></div>)}
    </div>
  );
}
const Orn = ({ c, w = 300 }: { c: Ctx; w?: number }) => {
  const color = foilOn(c) ? "url(#orng)" : c.accent;
  return (
    <svg width={w} height={30} viewBox="0 0 300 30" fill="none" stroke={color} strokeWidth="2">
      <defs><linearGradient id="orng" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={mix(c.accent, "#FFFFFF", 0.5)} /><stop offset="0.5" stopColor={c.accent} /><stop offset="1" stopColor={mix(c.accent, "#000000", 0.3)} /></linearGradient></defs>
      <path d="M0 15H108M192 15H300" /><path d="M150 3 L163 15 L150 27 L137 15 Z" fill={color} /><path d="M118 15 q10 -10 20 0 q-10 10 -20 0 M182 15 q-10 -10 -20 0 q10 10 20 0" /><circle cx="112" cy="15" r="3" fill={color} /><circle cx="188" cy="15" r="3" fill={color} />
    </svg>
  );
};

function InvA(c: Ctx) {
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <div style={{ position: "absolute", inset: 44, ...bd(c, 4) }} />
      <div style={{ position: "absolute", inset: 64, ...bd(c, 1.5) }} />
      <Corners c={c} inset={70} size={170} />
      <div style={{ position: "absolute", inset: "130px 120px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 22 }}><InvKicker c={c} /><Orn c={c} /></div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 28 }}><InvBody c={c} size={34} /><InvNames c={c} base={150} /></div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 36 }}><InvDate c={c} /><InvMeta c={c} /></div>
      </div>
    </div>
  );
}

function InvB(c: Ctx) {
  return (
    <div style={{ position: "absolute", inset: 0, background: c.soft }}>
      <div style={{ position: "absolute", left: 90, right: 90, top: 90, bottom: 90, background: c.bg, borderRadius: "540px 540px 40px 40px", border: `4px solid ${c.accent}`, boxShadow: `0 0 0 14px ${c.bg}, 0 0 0 16px ${c.accent}` }} />
      <div style={{ position: "absolute", left: 170, right: 170, top: 230, bottom: 150, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between", textAlign: "center" }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}><InvKicker c={c} /><InvBody c={c} size={30} max={560} /></div>
        <InvNames c={c} base={140} />
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 28 }}><InvDate c={c} size={104} /><InvMeta c={c} size={29} /></div>
      </div>
    </div>
  );
}

function InvC(c: Ctx) {
  const d = c.s.date;
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <div style={{ position: "absolute", inset: "100px 96px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
        <div style={{ borderBottom: `3px solid ${c.ink}`, paddingBottom: 22, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          {!gone(c, "kicker") && <div {...da("kicker")} style={{ fontSize: 32, fontWeight: 700, color: c.ink, ...eo(c, "kicker") }}>{rich(c.s.kicker ?? "")}</div>}
          <span style={{ width: 24, height: 24, background: ac(c) }} />
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 30 }}>
          {!gone(c, "title") && <h1 {...da("title")} style={{ ...tf(c), margin: 0, fontSize: fit(c.s.title, 190, 8, 0.4), lineHeight: 1.0, fontWeight: 800, color: c.ink, letterSpacing: -3, ...eo(c, "title") }}>{rich(c.s.title)}{c.s.highlight && <><br /><span style={fx(c)}>{rich(c.s.highlight)}</span></>}</h1>}
          {!gone(c, "body") && c.s.body && <p {...da("body")} style={{ margin: 0, fontSize: 34, lineHeight: 1.7, fontWeight: 500, color: c.muted, maxWidth: 680, ...eo(c, "body") }}>{rich(c.s.body)}</p>}
        </div>
        <div style={{ borderTop: `3px solid ${c.ink}`, paddingTop: 34, display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 30 }}>
          {d && !gone(c, "date") && <div {...da("date")} style={{ ...eo(c, "date"), display: "flex", alignItems: "baseline", gap: 18, color: c.ink }}><span style={{ fontSize: 150, fontWeight: 800, lineHeight: 0.9, color: c.accent }}>{d.day}</span><span style={{ fontSize: 40, fontWeight: 800, lineHeight: 1.2 }}>{d.month}<br />{d.weekday}</span></div>}
          <div style={{ display: "flex", flexDirection: "column", gap: 14, fontSize: 30, fontWeight: 700, color: c.ink }} {...da("meta")}>
            {(c.s.meta ?? []).map((m, i) => <div key={i} style={{ display: "flex", alignItems: "center", gap: 12 }}><DIcon name={m.icon ?? "map-pin"} size={32} color={c.accent} />{rich(m.text)}</div>)}
          </div>
        </div>
      </div>
    </div>
  );
}

function InvD(c: Ctx) {
  const bg = c.ink, fg = c.bg;
  return (
    <div style={{ position: "absolute", inset: 0, background: bg }}>
      <div style={{ position: "absolute", inset: 48, ...bd(c, 3) }} />
      <div style={{ position: "absolute", inset: 66, ...bd(c, 1), opacity: 0.7 }} />
      {[[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => <div key={`${x}${y}`} style={{ position: "absolute", width: 90, height: 90, [x ? "right" : "left"]: 48, [y ? "bottom" : "top"]: 48, borderTop: y ? "none" : `10px solid ${c.accent}`, borderBottom: y ? `10px solid ${c.accent}` : "none", [x ? "borderRight" : "borderLeft"]: `10px solid ${c.accent}` }} />)}
      <div style={{ position: "absolute", inset: "140px 130px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 22 }}><InvKicker c={c} /><Orn c={c} /></div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 30 }}><InvBody c={c} color={mix(fg, bg, 0.3)} size={33} /><InvNames c={c} base={150} color={fg} /></div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 36 }}><InvDate c={c} color={fg} /><InvMeta c={c} color={fg} /></div>
      </div>
    </div>
  );
}

function InvE(c: Ctx) {
  const d = c.s.date;
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 640, background: ac(c), color: c.onAccent, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10 }}>
        {c.s.kicker && !gone(c, "kicker") && <div {...da("kicker")} style={{ fontSize: 36, fontWeight: 700, ...eo(c, "kicker") }}>{rich(c.s.kicker)}</div>}
        {d && !gone(c, "date") && <div {...da("date")} style={{ textAlign: "center", ...eo(c, "date") }}><div style={{ fontSize: 330, fontWeight: 800, lineHeight: 0.95 }}>{d.day}</div><div style={{ fontSize: 56, fontWeight: 800 }}>{d.month} · {d.weekday}</div></div>}
      </div>
      <div style={{ position: "absolute", top: 640, bottom: 0, left: 110, right: 110, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-evenly", textAlign: "center" }}>
        <InvNames c={c} base={120} />
        <InvBody c={c} size={32} />
        <InvMeta c={c} size={29} />
      </div>
    </div>
  );
}

function InvF(c: Ctx) {
  return (
    <div style={{ position: "absolute", inset: 0, background: c.soft }}>
      <div style={{ position: "absolute", inset: 76, background: c.bg, borderRadius: 40, border: `1.5px solid ${mix(c.accent, c.bg, 0.45)}`, boxShadow: `0 24px 60px ${rgba(c.ink, 0.12)}` }} />
      {[[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => <span key={`${x}${y}`} style={{ position: "absolute", width: 16, height: 16, borderRadius: "50%", background: ac(c), [x ? "right" : "left"]: 112, [y ? "bottom" : "top"]: 112 }} />)}
      <div style={{ position: "absolute", inset: "170px 150px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 22 }}><InvKicker c={c} /><Orn c={c} w={220} /></div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 28 }}><InvBody c={c} size={32} max={640} /><InvNames c={c} base={140} /></div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 34 }}><InvDate c={c} size={108} /><InvMeta c={c} size={29} /></div>
      </div>
    </div>
  );
}

function InvG(c: Ctx) {
  const d = c.s.date;
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <div style={{ position: "absolute", top: 0, bottom: 0, right: 0, width: 270, background: ac(c), color: c.onAccent, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 18 }}>
        {d && !gone(c, "date") ? <div {...da("date")} style={{ textAlign: "center", ...eo(c, "date") }}>
          <div style={{ fontSize: 34, fontWeight: 700 }}>{d.weekday}</div>
          <div style={{ ...tf(c), fontSize: 190, fontWeight: 800, lineHeight: 1, margin: "10px 0" }}>{d.day}</div>
          <div style={{ fontSize: 44, fontWeight: 800 }}>{d.month}</div>
        </div> : null}
      </div>
      <div style={{ position: "absolute", top: 130, bottom: 130, right: 270 + 80, left: 90, display: "flex", flexDirection: "column", justifyContent: "space-between", alignItems: "flex-start", textAlign: "right" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 20, alignItems: "flex-start" }}>
          {c.s.kicker && !gone(c, "kicker") && <div {...da("kicker")} style={{ ...tf(c), fontSize: 36, fontWeight: 700, color: c.accent, ...eo(c, "kicker") }}>{rich(c.s.kicker)}</div>}
          <div style={{ width: 90, height: 4, background: ac(c) }} />
        </div>
        {!gone(c, "title") && <h1 {...da("title")} style={{ ...tf(c), margin: 0, fontSize: fit(c.s.title, 130, 9, 0.5), lineHeight: 1.12, fontWeight: 800, color: c.ink, ...eo(c, "title") }}>{rich(c.s.title)}{c.s.highlight && <><br /><span style={fx(c)}>{rich(c.s.highlight)}</span></>}</h1>}
        {!gone(c, "body") && c.s.body && <p {...da("body")} style={{ margin: 0, fontSize: 31, lineHeight: 1.75, fontWeight: 500, color: c.muted, ...eo(c, "body") }}>{rich(c.s.body)}</p>}
        <div {...da("meta")} style={{ display: "flex", flexDirection: "column", gap: 16, fontSize: 29, fontWeight: 700, color: c.ink }}>
          {(c.s.meta ?? []).map((m, i) => <div key={i} style={{ display: "flex", alignItems: "center", gap: 14 }}><DIcon name={m.icon ?? "map-pin"} size={32} color={c.accent} />{rich(m.text)}</div>)}
        </div>
      </div>
    </div>
  );
}

function InvH(c: Ctx) {
  const bg = c.ink, fg = c.bg;
  return (
    <div style={{ position: "absolute", inset: 0, background: bg }}>
      <div style={{ position: "absolute", inset: 52, border: `1.5px solid ${c.accent}`, opacity: 0.8, borderRadius: 24 }} />
      <svg style={{ position: "absolute", top: 110, left: "50%", marginLeft: -170 }} width={340} height={260} viewBox="0 0 100 78" fill="none">
        <defs><mask id="crsc"><rect width="100" height="78" fill="white" /><circle cx="60" cy="30" r="25" fill="black" /></mask></defs>
        <circle cx="44" cy="40" r="30" fill={c.accent} mask="url(#crsc)" />
        {[[78, 18, 5], [88, 38, 3.2], [70, 52, 3.6], [20, 12, 2.6], [92, 62, 2.4]].map(([x, y, r], i) => <path key={i} d={`M${x} ${y - r} L${x + r * 0.3} ${y - r * 0.3} L${x + r} ${y} L${x + r * 0.3} ${y + r * 0.3} L${x} ${y + r} L${x - r * 0.3} ${y + r * 0.3} L${x - r} ${y} L${x - r * 0.3} ${y - r * 0.3} Z`} fill={c.accent} />)}
      </svg>
      <div style={{ position: "absolute", top: 420, bottom: 130, left: 120, right: 120, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}><InvKicker c={c} /><InvBody c={c} color={mix(fg, bg, 0.3)} size={31} max={640} /></div>
        <InvNames c={c} base={140} color={fg} />
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 30 }}><InvDate c={c} color={fg} size={100} /><InvMeta c={c} color={fg} size={28} /></div>
      </div>
    </div>
  );
}

function InvBack(c: Ctx) {
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <div style={{ position: "absolute", inset: 48, ...bd(c, 3) }} />
      <div style={{ position: "absolute", inset: "150px 130px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 44 }}>
        <InvKicker c={c} />
        <InvNames c={c} base={110} />
        <Orn c={c} />
        <InvBody c={c} size={34} />
        <InvDate c={c} size={96} />
        <InvMeta c={c} size={33} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// The 100 designs (recipes.ts): picture area + text area + how the title, items and button are set.
// ---------------------------------------------------------------------------------------------
type Rect = { l: number; t: number; w: number; h: number };
const RCP_ICON = (c: Ctx) => (c.s.items?.[0]?.icon ?? c.s.meta?.[0]?.icon ?? "sparkles");

/** the picture area: the customer's photo, or a designed colour panel when there is no photo (the structure stays the same). */
function RcpVisual({ c, r, box, shape, quiet }: { c: Ctx; r: Rect; box: Rect; shape?: React.CSSProperties; quiet?: boolean }) {
  void r;
  const st: React.CSSProperties = { position: "absolute", left: box.l, top: box.t, width: box.w, height: box.h, overflow: "hidden", ...shape };
  void 0;
  if (c.s.photo && !gone(c, "photo")) return <div data-chk="photo" style={st}><Photo img={c.s.photo} c={c} style={{ width: "100%", height: "100%" }} /></div>;
  if (gone(c, "photo") || c.clear) return null; // a full AI background replaces the empty picture area and the decorations
  const m = Math.min(box.w, box.h);
  const fs = Math.max(22, Math.min(46, m * 0.075));
  return (
    <div data-chk="photo" style={{ ...st, background: mix(c.accent, c.bg, 0.9), border: `${Math.max(3, m * 0.006)}px dashed ${rgba(c.accent, 0.55)}`, boxSizing: "border-box" }}>
      {!quiet && (
        <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: fs * 0.5, color: rgba(c.accent, 0.9) }}>
          <DIcon name="image" size={Math.max(40, m * 0.2)} color={rgba(c.accent, 0.85)} stroke={1.6} />
          <span style={{ fontSize: fs, fontWeight: 800 }}>أضف صورة</span>
        </div>
      )}
    </div>
  );
}

function RcpTitle({ c, r, align, scale, maxW }: { c: Ctx; r: Recipe; align: React.CSSProperties["textAlign"]; scale: number; maxW?: number }) {
  if (gone(c, "title")) return null;
  const ts = scale * r.ts * (isSide(r.ph) ? 0.78 : 1);
  const jc = align === "center" ? "center" : align === "end" ? "flex-end" : "flex-start";
  if (r.tt === "stack" && c.s.highlight) {
    const big = Math.min(fit(c.s.highlight, 128 * c.k * ts, 9, 0.5), wordCap(c.s.highlight, maxW)), small = Math.min(fit(c.s.title, 64 * c.k * ts, 20, 0.6), wordCap(c.s.title, maxW));
    return (
      <h1 {...da("title")} style={{ margin: 0, textAlign: align, lineHeight: 1.1, fontWeight: 800, letterSpacing: -0.5, color: c.ink, ...eo(c, "title") }}>
        <span style={{ fontSize: small, display: "block" }}>{rich(c.s.title)}</span>
        <span style={{ fontSize: big, display: "block", color: c.accent, lineHeight: 1.02 }}>{rich(c.s.highlight)}</span>
      </h1>
    );
  }
  const tx = r.tt === "boxed" ? 72 * c.k : r.tt === "mark" ? 84 * c.k : r.tt === "bar" ? 44 * c.k : 0;
  const mw = maxW ? maxW - tx : undefined;
  const base = (r.tt === "huge" ? 168 : r.tt === "boxed" ? 104 : 122) * ts;
  if (r.tt === "mark") return <div style={{ background: rgba(c.accent, 0.14), borderInlineStart: `${16 * c.k}px solid ${c.accent}`, padding: `${22 * c.k}px ${34 * c.k}px`, borderRadius: 14 * c.k, textAlign: align }}><Title c={c} base={base * 0.92} align={align === "center" ? "center" : undefined} maxW={mw} /></div>;
  if (r.tt === "quote") return <div style={{ display: "flex", flexDirection: "column", gap: 4 * c.k, alignItems: jc }}><span style={{ fontSize: 200 * c.k, lineHeight: 0.7, height: 100 * c.k, fontWeight: 800, color: c.accent, fontFamily: "Georgia, serif" }}>“</span><Title c={c} base={base} align={align === "center" ? "center" : undefined} maxW={mw} /></div>;
  if (r.tt === "idx") return <div style={{ display: "flex", flexDirection: "column", gap: 6 * c.k, alignItems: jc }}>{c.total > 1 ? <span style={{ fontSize: 190 * c.k, lineHeight: 0.9, fontWeight: 800, color: c.accent, fontVariantNumeric: "tabular-nums" }}>{c.index + 1}</span> : <span style={{ width: 150 * c.k, height: 14 * c.k, background: c.accent, borderRadius: 8 }} />}<Title c={c} base={base * 0.92} align={align === "center" ? "center" : undefined} maxW={mw} /></div>;
  const t = <Title c={c} base={base} maxW={mw} align={align === "center" ? "center" : undefined} color={r.tt === "boxed" ? c.onAccent : undefined} hcolor={r.tt === "boxed" ? c.onAccent : undefined} />;
  if (r.tt === "boxed") return <div style={{ background: c.accent, padding: `${26 * c.k}px ${36 * c.k}px`, borderRadius: 18 * c.k, textAlign: align, alignSelf: align === "center" ? "center" : undefined }}>{t}</div>;
  if (r.tt === "under") return <div style={{ display: "flex", flexDirection: "column", gap: 18 * c.k, alignItems: jc }}>{t}<span style={{ width: "34%", minWidth: 120, height: 12 * c.k, background: c.accent, borderRadius: 6 }} /></div>;
  if (r.tt === "bar") return <div style={{ display: "flex", gap: 28 * c.k, alignItems: "stretch", justifyContent: jc }}><span style={{ width: 16 * c.k, background: c.accent, borderRadius: 8, flex: "none" }} />{t}</div>;
  return t;
}

function RcpItems({ c, r, align }: { c: Ctx; r: Recipe; align: "flex-start" | "center" | "flex-end" }) {
  const list = (c.s.items ?? []).slice(0, r.it === "chips" ? 6 : 4);
  if (!list.length || gone(c, "items")) return null;
  const k = c.k;
  if (r.it === "tiles") return (
    <div {...da("items")} style={{ display: "flex", flexDirection: "column", gap: 14 * k, width: "100%", ...eo(c, "items") }}>
      {list.map((it, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", gap: 18 * k, background: i % 2 ? mix(c.accent, c.bg, 0.78) : c.accent, color: i % 2 ? c.ink : c.onAccent, borderRadius: 26 * k, padding: `${18 * k}px ${28 * k}px`, fontSize: fit(it.text, 32 * k, 24, 0.7), fontWeight: 800 }}>
          <DIcon name={it.icon ?? "check"} size={38 * k} color={i % 2 ? c.accent : c.onAccent} /><span style={{ flex: 1 }}>{rich(it.text)}</span>
        </div>
      ))}
    </div>
  );
  if (r.it === "faq") return (
    <div {...da("items")} style={{ display: "flex", flexDirection: "column", gap: 14 * k, width: "100%", ...eo(c, "items") }}>
      {list.map((it, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", gap: 16 * k, background: c.soft, border: `2px solid ${c.line}`, borderRadius: 999, padding: `${16 * k}px ${14 * k}px ${16 * k}px ${30 * k}px`, boxShadow: `0 ${6 * k}px ${16 * k}px rgba(0,0,0,.06)` }}>
          <b style={{ flex: 1, fontSize: fit(it.text, 30 * k, 24, 0.7), fontWeight: 700, color: c.ink, lineHeight: 1.3 }}>{rich(it.text)}</b>
          <span style={{ width: 50 * k, height: 50 * k, borderRadius: "50%", background: c.accent, color: c.onAccent, display: "grid", placeItems: "center", fontSize: 34 * k, fontWeight: 800, flex: "none" }}>+</span>
        </div>
      ))}
    </div>
  );
  if (r.it === "grid") return (
    <div {...da("items")} style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18 * k, width: "100%", ...eo(c, "items") }}>
      {list.map((it, i) => (
        <div key={i} style={{ background: c.soft, border: `2px solid ${c.line}`, borderRadius: 24 * k, padding: `${22 * k}px ${24 * k}px`, display: "flex", flexDirection: "column", gap: 12 * k }}>
          <DIcon name={it.icon ?? "check"} size={44 * k} color={c.accent} />
          <b style={{ fontSize: fit(it.text, 30 * k, 18, 0.7), fontWeight: 800, lineHeight: 1.3, color: c.ink }}>{rich(it.text)}</b>
        </div>
      ))}
    </div>
  );
  if (r.it === "chips") return (
    <div {...da("items")} style={{ display: "flex", flexWrap: "wrap", gap: 14 * k, justifyContent: align, ...eo(c, "items") }}>
      {list.map((it, i) => (
        <span key={i} style={{ display: "inline-flex", alignItems: "center", gap: 10 * k, border: `2.5px solid ${c.accent}`, color: c.ink, borderRadius: 999, padding: `${12 * k}px ${26 * k}px`, fontSize: 28 * k, fontWeight: 700 }}>
          <DIcon name={it.icon ?? "check"} size={30 * k} color={c.accent} />{rich(it.text)}
        </span>
      ))}
    </div>
  );
  if (r.it === "steps") return (
    <div {...da("items")} style={{ display: "flex", flexDirection: "column", width: "100%", ...eo(c, "items") }}>
      {list.map((it, i) => (
        <div key={i} style={{ display: "flex", gap: 26 * k, alignItems: "stretch" }}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", flex: "none" }}>
            <span style={{ width: 64 * k, height: 64 * k, borderRadius: "50%", background: c.accent, color: c.onAccent, display: "grid", placeItems: "center", fontSize: 32 * k, fontWeight: 800 }}>{i + 1}</span>
            {i < list.length - 1 && <span style={{ flex: 1, width: 4 * k, background: c.line, minHeight: 26 * k }} />}
          </div>
          <b style={{ fontSize: fit(it.text, 32 * k, 24, 0.7), fontWeight: 700, lineHeight: 1.35, color: c.ink, paddingTop: 12 * k, paddingBottom: 26 * k }}>{rich(it.text)}</b>
        </div>
      ))}
    </div>
  );
  if (r.it === "cards") return (
    <div {...da("items")} style={{ display: "flex", flexDirection: "column", gap: 16 * k, width: "100%", ...eo(c, "items") }}>
      {list.map((it, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", gap: 22 * k, background: c.soft, border: `2px solid ${c.line}`, borderRadius: 26 * k, padding: `${18 * k}px ${26 * k}px` }}>
          <DIcon name={it.icon ?? "check"} size={46 * k} color={c.accent} />
          <b style={{ fontSize: fit(it.text, 31 * k, 24, 0.7), fontWeight: 700, lineHeight: 1.35, color: c.ink }}>{rich(it.text)}</b>
        </div>
      ))}
    </div>
  );
  if (r.it === "check") return (
    <div {...da("items")} style={{ display: "flex", flexDirection: "column", gap: 20 * k, width: "100%", ...eo(c, "items") }}>
      {list.map((it, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", gap: 20 * k }}>
          <Check size={50 * k} color={c.accent} strokeWidth={3.2} style={{ flex: "none" }} />
          <b style={{ fontSize: fit(it.text, 36 * k, 26, 0.7), fontWeight: 700, lineHeight: 1.3, color: c.ink }}>{rich(it.text)}</b>
        </div>
      ))}
    </div>
  );
  if (r.it === "num") return (
    <div {...da("items")} style={{ display: "flex", flexDirection: "column", width: "100%", ...eo(c, "items") }}>
      {list.map((it, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", gap: 28 * k, padding: `${16 * k}px 0`, borderTop: i ? `2px solid ${c.line}` : undefined }}>
          <span style={{ fontSize: 62 * k, fontWeight: 800, color: c.accent, lineHeight: 1, minWidth: 90 * k, fontVariantNumeric: "tabular-nums" }}>{i + 1}</span>
          <b style={{ fontSize: fit(it.text, 32 * k, 24, 0.7), fontWeight: 700, lineHeight: 1.35, color: c.ink }}>{rich(it.text)}</b>
        </div>
      ))}
    </div>
  );
  return (
    <div {...da("items")} style={{ display: "flex", flexDirection: "column", gap: 16 * k, ...eo(c, "items") }}>
      {list.map((it, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", gap: 20 * k }}>
          <span style={{ width: 62 * k, height: 62 * k, borderRadius: 18 * k, background: c.accent, display: "grid", placeItems: "center", flex: "none" }}><DIcon name={it.icon ?? "check"} size={32 * k} color={c.onAccent} /></span>
          <b style={{ fontSize: fit(it.text, 32 * k, 26, 0.7), fontWeight: 700, lineHeight: 1.35, color: c.ink }}>{rich(it.text)}</b>
        </div>
      ))}
    </div>
  );
}

/** a clip-path from an absolute SVG path drawn in a sw x sh box, scaled to w x h pixels */
const pathClip = (d: string, sw: number, sh: number, w: number, h: number) => {
  let i = 0;
  const out = d.replace(/-?\d+(\.\d+)?/g, (n) => String(Math.round(parseFloat(n) * (i++ % 2 === 0 ? w / sw : h / sh) * 10) / 10));
  return `path("${out}")`;
};

function RecipeLayout(c: Ctx) {
  const { W, H, s } = c;
  const r = RECIPES[s.rcp ?? ""] ?? RECIPES.d001;
  const k = c.k, P = PAD * k;
  const full = r.ph === "full";
  // regions
  let photo: Rect | null = null, txt: Rect = { l: 0, t: 0, w: W, h: H }, head: Rect | null = null;
  let shape: React.CSSProperties | undefined;
  switch (r.ph) {
    case "top": photo = { l: 0, t: 0, w: W, h: H * 0.42 }; txt = { l: 0, t: H * 0.42, w: W, h: H * 0.58 }; break;
    case "bot": photo = { l: 0, t: H * 0.58, w: W, h: H * 0.42 }; txt = { l: 0, t: 0, w: W, h: H * 0.58 }; break;
    case "left": photo = { l: 0, t: 0, w: W * 0.42, h: H }; txt = { l: W * 0.42, t: 0, w: W * 0.58, h: H }; break;
    case "right": photo = { l: W * 0.58, t: 0, w: W * 0.42, h: H }; txt = { l: 0, t: 0, w: W * 0.58, h: H }; break;
    case "strip": photo = { l: r.al === "s" ? 0 : W * 0.78, t: 0, w: W * 0.22, h: H }; txt = { l: r.al === "s" ? W * 0.22 : 0, t: 0, w: W * 0.78, h: H }; break;
    case "circle": { const d = Math.min(W * 0.5, H * 0.36); photo = { l: (W - d) / 2, t: H * 0.06, w: d, h: d }; shape = { borderRadius: "50%" }; txt = { l: 0, t: H * 0.06 + d + H * 0.02, w: W, h: H - (H * 0.06 + d + H * 0.02) }; break; }
    case "arch": { const w = W * 0.58, h = H * 0.38; photo = { l: (W - w) / 2, t: H * 0.05, w, h }; shape = { borderRadius: `${w / 2}px ${w / 2}px 28px 28px` }; txt = { l: 0, t: H * 0.05 + h + H * 0.02, w: W, h: H - (H * 0.07 + h) }; break; }
    case "card": { const h = H * 0.34; photo = { l: W * 0.07, t: H * 0.05, w: W * 0.86, h }; shape = { borderRadius: 38 * k }; txt = { l: 0, t: H * 0.05 + h + H * 0.015, w: W, h: H - (H * 0.065 + h) }; break; }
    case "band": photo = { l: 0, t: H * 0.34, w: W, h: H * 0.26 }; head = { l: 0, t: 0, w: W, h: H * 0.34 }; txt = { l: 0, t: H * 0.6, w: W, h: H * 0.4 }; break;
    case "inset": photo = { l: W * 0.07, t: H * 0.3, w: W * 0.86, h: H * 0.28 }; shape = { borderRadius: 44 * k }; head = { l: 0, t: 0, w: W, h: H * 0.3 }; txt = { l: 0, t: H * 0.58, w: W, h: H * 0.42 }; break;
    case "corner": photo = { l: W * 0.46, t: 0, w: W * 0.54, h: H * 0.3 }; shape = { borderBottomLeftRadius: W * 0.3 }; txt = { l: 0, t: H * 0.32, w: W, h: H * 0.68 }; break;
    case "tilt": photo = { l: W * 0.14, t: H * 0.07, w: W * 0.72, h: H * 0.32 }; shape = { borderRadius: 30 * k, transform: "rotate(-3deg)", boxShadow: `${14 * k}px ${14 * k}px 0 ${c.accent}` }; txt = { l: 0, t: H * 0.46, w: W, h: H * 0.54 }; break;
    case "diag": photo = { l: 0, t: 0, w: W, h: H * 0.44 }; shape = { clipPath: "polygon(0 0, 100% 0, 100% 84%, 0 100%)" }; txt = { l: 0, t: H * 0.4, w: W, h: H * 0.6 }; break;
    case "wave": photo = { l: 0, t: 0, w: W, h: H * 0.42 }; shape = { clipPath: "ellipse(80% 100% at 50% 0%)" }; txt = { l: 0, t: H * 0.42, w: W, h: H * 0.58 }; break;
    case "hero": photo = { l: 0, t: 0, w: W, h: H * 0.6 }; txt = { l: W * 0.05, t: H * 0.5, w: W * 0.9, h: H * 0.5 }; break;
    case "frame": photo = { l: 0, t: 0, w: W, h: H }; txt = { l: W * 0.05, t: H * 0.56, w: W * 0.9, h: H * 0.44 }; break;
    case "split": photo = { l: r.al === "s" ? 0 : W * 0.46, t: 0, w: W * 0.54, h: H }; shape = { clipPath: r.al === "s" ? "polygon(0 0, 100% 0, 84% 100%, 0 100%)" : "polygon(16% 0, 100% 0, 100% 100%, 0 100%)" }; txt = { l: r.al === "s" ? W * 0.46 : 0, t: 0, w: W * 0.54, h: H }; break;
    case "blob": { const w = W * 0.44, h = Math.min(H * 0.8, w * 1.1); photo = { l: r.al === "s" ? W * 0.02 : W * 0.54, t: (H - h) / 2, w, h }; shape = { clipPath: pathClip("M30 8 C52 -2 84 6 92 32 C100 58 86 84 58 92 C30 100 6 86 4 58 C2 34 12 16 30 8 Z", 100, 100, w, h) }; txt = { l: r.al === "s" ? W * 0.48 : 0, t: 0, w: W * 0.52, h: H }; break; }
    case "bubble": { const d = W * 0.98; photo = { l: r.al === "s" ? -W * 0.12 : W * 0.14, t: H * 0.58, w: d, h: d }; shape = { borderRadius: "50%" }; txt = { l: 0, t: 0, w: W, h: H * 0.56 }; break; }
    case "person": { const w = Math.min(W * 0.56, (H * 0.8) / 1.2), h = w * 1.2; const left = r.al === "s"; photo = { l: left ? W * 0.02 : W - w - W * 0.02, t: H - h, w, h }; shape = { clipPath: pathClip("M50 6 C62 6 71 15 71 28 C71 41 62 51 50 51 C38 51 29 41 29 28 C29 15 38 6 50 6 Z M4 120 C4 84 24 62 50 62 C76 62 96 84 96 120 Z", 100, 120, w, h) }; txt = { l: left ? W * 0.5 : 0, t: 0, w: W * 0.5, h: H }; break; }
    case "tooth": { const w = Math.min(W * 0.62, (H * 0.5) / 1.2), h = w * 1.2; photo = { l: r.al === "s" ? W * 0.06 : r.al === "e" ? W - w - W * 0.06 : (W - w) / 2, t: H - h - H * 0.03, w, h }; shape = { clipPath: pathClip("M50 12 C40 4 18 2 10 20 C2 38 12 58 18 78 C22 96 26 116 36 116 C46 116 44 92 50 92 C56 92 54 116 64 116 C74 116 78 96 82 78 C88 58 98 38 90 20 C82 2 60 4 50 12 Z", 100, 120, w, h) }; txt = { l: 0, t: 0, w: W, h: H - h - H * 0.04 }; break; }
    case "pill": { const w = W * 0.3; photo = { l: r.al === "s" ? W * 0.04 : W * 0.66, t: H * 0.1, w, h: H * 0.8 }; shape = { borderRadius: w }; txt = { l: r.al === "s" ? W * 0.38 : 0, t: 0, w: W * 0.62, h: H }; break; }
    default: break;
  }
  // text on a full-bleed picture is light, on a dark overlay
  const cc: Ctx = full ? { ...c, ink: "#FFFFFF", muted: "rgba(255,255,255,.84)", line: "rgba(255,255,255,.28)", bg: "#101010" } : c;
  const region = head ? { ...txt, h: txt.h + head.h } : txt;
  const q = rcpScale(s, r, W, H, c.k, !!c.spec.brand.name);
  const ck: Ctx = { ...cc, k: cc.k * q };
  const al: React.CSSProperties["textAlign"] = r.al === "c" ? "center" : r.al === "e" ? "end" : "start";
  const ai: "flex-start" | "center" | "flex-end" = r.al === "c" ? "center" : r.al === "e" ? "flex-end" : "flex-start";
  const jc = r.po === "t" ? "flex-start" : r.po === "b" ? "flex-end" : "center";
  const barBottom = r.ct === "bar" && (s.cta || s.price) && !full && r.ph !== "bot" && !isSide(r.ph) && r.ph !== "hero" && r.ph !== "frame";
  const gap = 24 * ck.k;
  const cardWrap = (r.pn === "card" || r.pn === "brutal" || r.pn === "glass") && (r.pn === "glass" ? full : !full) || r.ph === "hero" || r.ph === "frame";
  const titleW = region.w - 2 * P - (cardWrap ? 80 * ck.k : 0);
  const heading = (
    <>
      <BrandRow c={ck} />
      {s.badge && <Badge c={ck} outline={r.pn !== "bar"} />}
      {s.kicker && (r.pn === "bar"
        ? <div {...da("kicker")} style={{ background: ck.accent, color: ck.onAccent, padding: `${10 * ck.k}px ${28 * ck.k}px`, borderRadius: 8, fontSize: 30 * ck.k, fontWeight: 800, ...eo(ck, "kicker") }}>{rich(s.kicker)}</div>
        : <Kicker c={ck} line={r.al !== "c"} />)}
      <RcpTitle c={ck} r={r} align={al} scale={1} maxW={titleW} />
    </>
  );
  const rest = (
    <>
      <Body c={ck} size={34} align={r.al === "c" ? "center" : undefined} max={W * 0.8} />
      {(s.date || s.stat) && (
        <div style={{ display: "flex", gap: 22 * ck.k, alignItems: "stretch", justifyContent: ai, flexWrap: "wrap" }}>
          {s.date && !gone(c, "date") && (
            <div {...da("date")} style={{ background: ck.accent, color: onColor(ck.accent), borderRadius: 22 * ck.k, padding: `${14 * ck.k}px ${32 * ck.k}px`, textAlign: "center", ...eo(ck, "date") }}>
              <div style={{ fontSize: 86 * ck.k, fontWeight: 800, lineHeight: 1 }}>{s.date.day}</div>
              <div style={{ fontSize: 30 * ck.k, fontWeight: 800 }}>{s.date.month}</div>
              {s.date.weekday && <div style={{ fontSize: 22 * ck.k, fontWeight: 700, opacity: 0.8 }}>{s.date.weekday}</div>}
            </div>
          )}
          {s.stat && !gone(c, "stat") && (
            <div {...da("stat")} style={{ display: "flex", flexDirection: "column", justifyContent: "center", ...eo(ck, "stat") }}>
              <div style={{ fontSize: fit(s.stat.value, 120 * ck.k, 4, 0.5), fontWeight: 800, lineHeight: 0.95, color: ck.accent }}>{s.stat.value}</div>
              {s.stat.label && <div style={{ fontSize: 28 * ck.k, fontWeight: 700, color: ck.muted }}>{s.stat.label}</div>}
            </div>
          )}
        </div>
      )}
      <RcpItems c={ck} r={r} align={ai} />
      <Meta list={s.meta} c={ck} />
      {s.person && !gone(c, "avatar") && (
        <div style={{ display: "flex", alignItems: "center", gap: 20 * ck.k }}>
          <Avatar c={ck} size={86 * ck.k} ring={ck.accent} />
          <div><div style={{ fontSize: 32 * ck.k, fontWeight: 800, color: ck.ink }}>{s.person.name}</div>{s.person.role && <div style={{ fontSize: 24 * ck.k, fontWeight: 600, color: ck.muted }}>{s.person.role}</div>}</div>
        </div>
      )}
      {s.price && !barBottom && <Price c={ck} />}
      {s.cta && !barBottom && (r.ct === "arrow"
        ? <div {...da("cta")} style={{ display: "flex", alignItems: "center", gap: 14 * ck.k, fontSize: 38 * ck.k, fontWeight: 800, color: ck.accent, borderBottom: `4px solid ${ck.accent}`, paddingBottom: 6, ...eo(ck, "cta") }}>{rich(s.cta)}<ArrowLeft size={40 * ck.k} /></div>
        : <Cta c={ck} />)}
    </>
  );
  const colStyle: React.CSSProperties = { display: "flex", flexDirection: "column", alignItems: ai, textAlign: al, gap };
  const cardStyle: React.CSSProperties = r.pn === "brutal"
    ? { background: c.soft, border: `${4 * k}px solid ${c.ink}`, boxShadow: `${12 * k}px ${12 * k}px 0 ${c.ink}`, borderRadius: 14 * k, padding: `${34 * ck.k}px ${40 * ck.k}px` }
    : r.pn === "glass"
      ? { background: "rgba(255,255,255,.13)", backdropFilter: "blur(18px)", border: "1.5px solid rgba(255,255,255,.34)", borderRadius: 40 * k, padding: `${36 * ck.k}px ${40 * ck.k}px` }
      : { background: c.soft, border: `2px solid ${c.line}`, borderRadius: 34 * k, padding: `${36 * ck.k}px ${40 * ck.k}px` };
  const box = (rc: Rect, content: React.ReactNode, just: string, extra?: React.CSSProperties) => (
    <div style={{ position: "absolute", left: rc.l, top: rc.t, width: rc.w, height: rc.h, padding: `${P * 0.8}px ${P}px ${barBottom ? 200 * k : P * 0.8}px`, boxSizing: "border-box", display: "flex", flexDirection: "column", justifyContent: just, ...extra }}>
      <div style={{ ...colStyle, ...(cardWrap ? cardStyle : {}) }}>{content}</div>
    </div>
  );
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      {full && (
        <>
          <RcpVisual c={c} r={txt} box={{ l: 0, t: 0, w: W, h: H }} quiet />
          <div style={{ position: "absolute", inset: 0, background: `linear-gradient(${r.po === "t" ? 180 : 0}deg, rgba(8,8,8,.78) 0%, rgba(8,8,8,.52) 45%, rgba(8,8,8,.2) 100%)` }} />
        </>
      )}
      {r.dv === "corner" && !full && !c.clear && <div style={{ position: "absolute", right: 0, top: 0, width: 220 * k, height: 220 * k, background: c.accent, borderBottomLeftRadius: 220 * k, opacity: photo && photo.t === 0 && photo.l === 0 && photo.w === W ? 0 : 1 }} />}
      {r.dv === "ring" && !full && !c.clear && <div style={{ position: "absolute", left: -W * 0.16, bottom: -W * 0.16, width: W * 0.52, height: W * 0.52, borderRadius: "50%", border: `${14 * k}px solid ${rgba(c.accent, 0.35)}` }} />}
      {r.dv === "dots" && !full && !c.clear && <div style={{ position: "absolute", right: 40 * k, bottom: 40 * k, width: 240 * k, height: 240 * k, opacity: 0.35, backgroundImage: `radial-gradient(${c.accent} 4px, transparent 4.5px)`, backgroundSize: `${34 * k}px ${34 * k}px` }} />}
      {r.dv === "vtext" && !full && !c.clear && (c.spec.brand?.name || s.kicker) && <div style={{ position: "absolute", top: 0, bottom: 0, [r.al === "e" ? "left" : "right"]: 26 * k, display: "flex", alignItems: "center", writingMode: "vertical-rl", transform: "rotate(180deg)", fontSize: 30 * k, fontWeight: 800, letterSpacing: 6 * k, color: c.accent, opacity: 0.85, whiteSpace: "nowrap" }}>{c.spec.brand?.name || s.kicker}</div>}
      {r.dv === "stars" && !full && !c.clear && [[0.08, 0.1, 64], [0.86, 0.06, 40], [0.9, 0.9, 52]].map(([x, y, z], i) => <svg key={i} viewBox="0 0 100 100" style={{ position: "absolute", left: W * x, top: H * y, width: z * k, height: z * k, opacity: 0.9 }}><path d="M50 0 C54 34 66 46 100 50 C66 54 54 66 50 100 C46 66 34 54 0 50 C34 46 46 34 50 0 Z" fill={c.accent} /></svg>)}
      {r.dv === "sticker" && !full && !c.clear && <svg viewBox="0 0 100 100" style={{ position: "absolute", [r.al === "e" ? "left" : "right"]: W * 0.045, top: H * 0.04, width: W * 0.17, height: W * 0.17, transform: "rotate(14deg)" }}><path d="M50 2 L58 14 L72 8 L74 22 L90 22 L86 36 L98 44 L88 54 L96 68 L82 70 L80 86 L66 82 L58 96 L50 86 L42 96 L34 82 L20 86 L18 70 L4 68 L12 54 L2 44 L14 36 L10 22 L26 22 L28 8 L42 14 Z" fill={c.accent} /><path d="M50 30 L53 45 L68 42 L57 52 L66 64 L50 57 L34 64 L43 52 L32 42 L47 45 Z" fill={c.onAccent} /></svg>}
      {r.dv === "line" && !full && !c.clear && <div style={{ position: "absolute", inset: 30 * k, border: `2px solid ${c.line}`, pointerEvents: "none" }} />}
      {r.ph === "person" && photo && !c.clear && <div style={{ position: "absolute", left: photo.l - photo.w * 0.08, top: photo.t + photo.h * 0.12, width: photo.w * 1.16, height: photo.w * 1.16, borderRadius: "50%", background: rgba(c.accent, 0.28) }} />}
      {photo && !full && <RcpVisual c={c} r={txt} box={photo} shape={shape} />}
      {head ? (
        <>
          {box(head, heading, "flex-end", { paddingBottom: P * 0.4 })}
          {box(txt, rest, "flex-start", { paddingTop: P * 0.5 })}
        </>
      ) : box(txt, <>{heading}{rest}</>, jc)}
      {barBottom && (
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 170 * k, background: c.ink, display: "flex", alignItems: "center", justifyContent: "space-between", padding: `0 ${PAD}px` }}>
          {s.price ? <Price c={c} color={c.bg} sub={mix(c.bg, c.ink, 0.45)} cur={mix(c.accent, c.bg, 0.35)} /> : <span />}
          {s.cta && <Cta c={c} />}
        </div>
      )}
    </div>
  );
}

/** carousel: one long decoration that runs across all the slides, so swiping reads as one picture */
function Pano({ c }: { c: Ctx }) {
  const n = c.total, { W, H } = c;
  const pts: string[] = [];
  for (let x = 0; x <= n * W; x += W / 10) pts.push(`${x.toFixed(0)},${(H * 0.9 + Math.sin((x / W) * Math.PI * 1.1) * H * 0.045).toFixed(0)}`);
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none" }}>
      <svg width={n * W} height={H} viewBox={`0 0 ${n * W} ${H}`} style={{ position: "absolute", left: -c.index * W, top: 0 }}>
        <polygon points={`0,${H} ${pts.join(" ")} ${n * W},${H}`} fill={rgba(c.accent, 0.16)} />
        {Array.from({ length: n }, (_, j) => <circle key={j} cx={(j + 0.5) * W + (j % 2 ? 190 : -190)} cy={H * (0.17 + (j % 3) * 0.07)} r={W * 0.2} fill="none" stroke={rgba(c.accent, 0.3)} strokeWidth={9} />)}
        {Array.from({ length: n - 1 }, (_, j) => <circle key={`d${j}`} cx={(j + 1) * W} cy={H * 0.5} r={W * 0.05} fill={rgba(c.accent, 0.5)} />)}
      </svg>
    </div>
  );
}

/** carousel: where the viewer is in the swipe (dots, or "2 / 5") */
function CarouselNav({ c }: { c: Ctx }) {
  const n = c.total, i = c.index, k = c.k, mode = c.spec.nav ?? "dots";
  if (n < 2 || mode === "none") return null;
  const pill: React.CSSProperties = { position: "absolute", background: "rgba(10,10,10,.42)", backdropFilter: "blur(6px)", borderRadius: 999, display: "flex", alignItems: "center", gap: 10 * k, padding: `${5 * k}px ${16 * k}px`, pointerEvents: "none" };
  if (mode === "count") return <div data-chk="nav" style={{ ...pill, left: 22 * k, top: 22 * k, color: "#fff", fontSize: 22 * k, fontWeight: 800, direction: "ltr" }}>{i + 1} / {n}</div>;
  return (
    <div data-chk="nav" style={{ ...pill, left: "50%", bottom: 14 * k, transform: "translateX(-50%)", gap: 8 * k }}>
      {Array.from({ length: n }, (_, j) => <span key={j} style={{ width: (j === i ? 30 : 10) * k, height: 10 * k, borderRadius: 999, background: j === i ? c.accent : "rgba(255,255,255,.7)" }} />)}
    </div>
  );
}

const RENDER = { calendar: CalendarLayout, chat: ChatLayout, rcp: RecipeLayout, bento: Bento, split: Split, minimal: Minimal, classic: Classic, bold: Bold, photo: PhotoLayout, offer: Offer, quote: QuoteLayout, cover: Cover, point: Point, cta: CtaLayout, cardA: CardA, cardB: CardB, cardC: CardC, cardD: CardD, cardE: CardE, cardF: CardF, cardG: CardG, cardH: CardH, cardBack: CardBack, cardBackB: CardBackB, invA: InvA, invB: InvB, invC: InvC, invD: InvD, invE: InvE, invF: InvF, invG: InvG, invH: InvH, invBack: InvBack };

export function DesignSlide({ spec, index, edit }: DesignProps) {
  const s = spec.slides[index] ?? spec.slides[0];
  const { width: W, height: H } = DSIZE[spec.aspect];
  const { bg, ink, accent, soft } = spec.colors;
  const c: Ctx = {
    s, spec, index, total: spec.slides.length, W, H, k: spec.aspect === "card" || spec.aspect === "inv" ? 1 : H <= 1080 ? 0.86 : 1,
    bg, ink, accent, soft, muted: mix(ink, bg, 0.38), line: mix(ink, bg, 0.84), onAccent: onColor(accent), font: spec.font, clear: !!s.bg?.url, edit,
  };
  const L = RENDER[s.layout] ?? Classic;
  // a carousel closes in the same colours as the other slides (the dark inverted closing slide made the set look like 3 different designs)
  const cc: Ctx = spec.kind === "carousel" && s.layout === "cta" ? { ...c, bg: c.ink, ink: c.bg, muted: mix(c.bg, c.ink, 0.38), line: mix(c.bg, c.ink, 0.84) } : c;
  return (
    <IconStyleContext.Provider value={{ style: spec.icons ?? "line", images: Object.fromEntries(Object.entries(spec.icon3d ?? {}).filter(([, v]) => v?.url).map(([k, v]) => [k, v.url])) }}>
    <div dir="rtl" lang="ar" style={{ position: "relative", width: W, height: H, overflow: "hidden", fontFamily: `"${spec.font}", "Cairo", sans-serif`, background: bg }}>
      {s.bg?.url && (
        <>
          <Img src={s.bg.url} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
          <div style={{ position: "absolute", inset: 0, background: `linear-gradient(180deg, ${rgba(bg, 0.62)} 0%, ${rgba(bg, 0.78)} 55%, ${rgba(bg, 0.86)} 100%)` }} />
        </>
      )}
      {!s.bg?.url && !["cta", "photo", "split", "bento", "cardC", "cardD", "cardH", "cardBack", "invB", "invD", "invE", "invF", "invG", "invH"].includes(s.layout) && <Deco c={c} />}
      {spec.kind === "carousel" && spec.pano && !s.bg?.url && spec.slides.length > 1 && <Pano c={c} />}
      {spec.chrome && spec.kind === "post" ? (
        <>
          <div style={{ position: "absolute", left: 0, right: 0, top: Math.round(H * 0.07), height: H - Math.round(H * 0.07) - Math.round(H * 0.105) }}>{L({ ...cc, H: H - Math.round(H * 0.07) - Math.round(H * 0.105), s: { ...cc.s, cta: undefined } })}</div>
          <ChromeTop c={c} h={Math.round(H * 0.06)} />
          <ChromeBottom c={c} h={Math.round(H * 0.105)} />
        </>
      ) : <div style={{ position: "absolute", inset: 0 }}>{L(cc)}</div>}
      {(spec.kind === "bcard" || spec.kind === "invite") && spec.finish !== "flat" && <Grain />}
      <Ribbon c={c} />
      <FrameLayer c={c} />
      {spec.kind === "carousel" && <CarouselNav c={c} />}
      <NoteBox c={c} />
      <StickerLayer c={c} />
      {spec.brand.box && spec.brand.showLogo && spec.brand.logo?.url && (
        <div style={{ position: "absolute", left: spec.brand.box.x * W, top: spec.brand.box.y * H, width: spec.brand.box.w * W, height: spec.brand.box.w * W, transform: "translate(-50%, -50%)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Img src={spec.brand.logo.url} style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} />
        </div>
      )}
    </div>
    </IconStyleContext.Provider>
  );
}

/** Remotion still: the worker renders one slide per call (props carry the slide index). */
export const DesignStill: React.FC<DesignProps> = (p) => <DesignSlide {...p} />;
