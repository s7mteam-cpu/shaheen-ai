// (copy of worker/htmlkit.mjs: keep both the same) Helpers for «original HTML» templates (kept exactly as Gemini made them). Pure functions, no network.
// Texts are the visible text pieces between tags; colours are the #rrggbb values used in the page. Both can be swapped before showing/recording.
import { LIB_FONT_IDS } from "./fonts";
const TEXT_RE = />([^<>]{1,400})</g;
const HEX_RE = /#[0-9a-fA-F]{6}\b/g;

const strip = (html: string) => html.replace(/<script[\s\S]*?<\/script>/gi, (m) => "<script></script>".padEnd(m.length, " ")).replace(/<style[\s\S]*?<\/style>/gi, (m) => "<style></style>".padEnd(m.length, " "));
const dec = (s: string) => s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, " ");
const enc = (s: unknown) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const AR = /[\u0600-\u06FF]/;
const ATTR_RE = /\b(alt|title|placeholder|aria-label|data-[\w-]+)=("([^"<>]{2,200})"|'([^'<>]{2,200})')/gi;
const SCRIPT_RE = /<script\b[^>]*>([\s\S]*?)<\/script>/gi;
const STR_RE = /(["'`])((?:\\.|(?!\1)[^\\\n])*)\1/g;
const unesc = (s: string) => s.replace(/\\n/g, " ").replace(/\\(["'`\\])/g, "$1");
const escq = (s: unknown, q: string) => String(s).replace(/\\/g, "\\\\").replace(/\r?\n/g, " ").split(q).join("\\" + q).replace(q === "`" ? /\$\{/g : /$^/g, "\\${").replace(/</g, "\\x3C");

/** unique visible texts in order of appearance: [{key:"t0", label, value}]. Order: text between tags, then Arabic attribute values, then Arabic string literals inside <script> (designs that write their words from JavaScript). */
export function extractTexts(html: string, max = 60) {
  const seen = new Set<string>(); const out: { key: string; label: string; value: string }[] = [];
  const add = (raw: string) => {
    const v = dec(raw).replace(/\s+/g, " ").trim();
    if (v.length < 2 || v.length > 160 || !/[\p{L}\p{N}]/u.test(v) || seen.has(v)) return;
    seen.add(v); out.push({ key: `t${out.length}`, label: v.slice(0, 40), value: v });
  };
  for (const m of strip(html).matchAll(TEXT_RE)) { add(m[1]); if (out.length >= max) return out; }
  for (const m of html.matchAll(ATTR_RE)) { const v = m[3] ?? m[4] ?? ""; if (AR.test(v)) add(v); if (out.length >= max) return out; }
  for (const sc of html.matchAll(SCRIPT_RE)) for (const m of sc[1].matchAll(STR_RE)) { const v = unesc(m[2]); if ((AR.test(v) || /^\+?\d{1,4}[\s-]?\d{3,4}[\s-]?\d{3,5}$/.test(v) || /^@[\w.]{2,40}$/.test(v)) && !/\$\{/.test(v) && !/[{}<>=;]/.test(v)) add(v); if (out.length >= max) return out; }
  return out;
}

/** colours by how often they appear (most used first) */
export function extractColors(html: string, max = 8) {
  const n = new Map<string, number>();
  for (const m of html.matchAll(HEX_RE)) { const c = m[0].toLowerCase(); n.set(c, (n.get(c) ?? 0) + 1); }
  return [...n.entries()].sort((a, b) => b[1] - a[1]).slice(0, max).map(([hex]) => hex);
}

/** texts: {key: newValue} (keys from extractTexts of the ORIGINAL), hex: {"#aabbcc": "#112233"}. Only changed pieces are touched. */
/** a web address, an e-mail or a phone number in a text the customer typed is kept on one line, left to right (never broken into "www.site-" / "kw.com") */
const LINK_RE = /((?:https?:\/\/|www\.)[^\s<>"]+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+|\+?\d[\d -]{5,}\d)/g;
export const keepLinks = (t: string) => String(t).replace(LINK_RE, '<span style="direction:ltr;unicode-bidi:isolate;white-space:nowrap;display:inline-block">$1</span>');
export function applyEdits(html: string, { texts = {}, hex = {} }: { texts?: Record<string, string>; hex?: Record<string, string> } = {}) {
  let out = html;
  const orig = extractTexts(html, 200); const map = new Map<string, string>();
  for (const f of orig) { const nv = texts[f.key]; if (typeof nv === "string" && nv !== f.value) map.set(f.value, nv.slice(0, 300)); }
  if (map.size) {
    const safe = strip(html);
    let res = ""; let last = 0;
    for (const m of safe.matchAll(TEXT_RE)) {
      const v = dec(m[1]).replace(/\s+/g, " ").trim();
      if (!map.has(v)) continue;
      const start = (m.index ?? 0) + 1; const end = start + m[1].length; // position of the text inside "> … <"
      res += out.slice(last, start) + m[1].replace(m[1].trim(), keepLinks(enc(map.get(v)))); last = end;
    }
    out = res + out.slice(last);
  }
  if (map.size) {
    out = out.replace(ATTR_RE, (all: string, name: string, _q: string, d?: string, sq?: string) => { const v = dec(d ?? sq ?? "").replace(/\s+/g, " ").trim(); return map.has(v) ? `${name}="${enc(map.get(v)).replace(/"/g, "&quot;")}"` : all; });
    out = out.replace(SCRIPT_RE, (all: string, body: string) => all.replace(body, body.replace(STR_RE, (lit: string, q: string, inner: string) => { const v = unesc(inner); return map.has(v) ? q + escq(map.get(v), q) + q : lit; })));
  }
  // (302) all colours in ONE pass: a colour that was just changed is never changed again (old → new → newer broke the looks)
  const hx = new Map<string, string>();
  for (const [from, to] of Object.entries(hex)) if (/^#[0-9a-f]{6}$/i.test(from) && /^#[0-9a-f]{6}$/i.test(to) && from.toLowerCase() !== to.toLowerCase()) hx.set(from.toLowerCase(), to);
  if (hx.size) out = out.replace(new RegExp(`(?:${[...hx.keys()].join("|")})`, "gi"), (m: string) => hx.get(m.toLowerCase()) ?? m);
  return out;
}

// longest names first so "Cairo Play" is never mistaken for "Cairo"
const FONT_NAMES = [...LIB_FONT_IDS].sort((a, b) => b.length - a.length);
/** the first font family the page asks for (only the five fonts the platform embeds count) */
export function currentFont(html: string) {
  const m = html.match(/font-family\s*:\s*([^;}]*)/i);
  const hit = m ? FONT_NAMES.find((f) => new RegExp(`\\b${f}\\b`, "i").test(m[1])) : undefined;
  return hit ?? "Cairo";
}
/** switch every use of the page's current font to another embedded font */
export function applyFont(html: string, to: string) {
  if (!FONT_NAMES.includes(to)) return html;
  const from = currentFont(html);
  if (from === to) return html;
  return html.replace(/font-family\s*:\s*([^;}]*)/gi, (all: string, v: string) => (new RegExp(`\\b${from}\\b`, "i").test(v) ? all.replace(new RegExp(`\\b${from}\\b`, "gi"), to) : all));
}

/** put (or remove, when logo is null) the customer's logo on top of the page. box = centre x,y and width as fractions of the frame. Any earlier logo is replaced. */
export function applyLogo(html: string, logo: { src: string; x: number; y: number; w: number } | null) {
  const clean = html.replace(/<img id="__shlogo"[^>]*>/gi, "");
  if (!logo) return clean;
  const c = (v: number, a: number, b: number) => Math.min(b, Math.max(a, Number(v) || a));
  const tag = `<img id="__shlogo" alt="" src="${logo.src.replace(/"/g, "")}" style="position:fixed;left:${(c(logo.x, 0.03, 0.97) * 100).toFixed(2)}%;top:${(c(logo.y, 0.03, 0.97) * 100).toFixed(2)}%;width:${(c(logo.w, 0.06, 0.7) * 100).toFixed(2)}%;height:auto;transform:translate(-50%,-50%);z-index:2147483000;pointer-events:none;object-fit:contain">`;
  return /<\/body>/i.test(clean) ? clean.replace(/<\/body>/i, tag + "</body>") : clean + tag;
}

export type ElEdit = { sel: string; hide?: boolean; s?: number; x?: number; y?: number; fg?: string; bg?: string; bd?: string; sh?: string; f?: string; a?: number; b?: number };
const SEL_RE = /^body(?: > :nth-child\(\d{1,3}\)){1,30}$/;
/** element edits made by clicking in the studio: only a strict structural path, clamped numbers and plain #rrggbb colours get through.
 *  274: fg = its text colour, bg = its background, bd = its border, sh = the fill of its drawn shapes (SVG), a / b = the seconds it shows from / until. */
export function cleanEls(list: unknown): ElEdit[] {
  const out: ElEdit[] = [];
  const n = (v: unknown, d: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(Number(v)) ? Number(v) : d));
  const hx = (v: unknown) => (/^#[0-9a-f]{6}$/i.test(String(v ?? "")) ? String(v).toLowerCase() : undefined);
  for (const e of Array.isArray(list) ? list.slice(0, 60) : []) {
    const o = (e ?? {}) as Record<string, unknown>;
    if (typeof o.sel !== "string" || !SEL_RE.test(o.sel)) continue;
    const a = Number.isFinite(Number(o.a)) && o.a !== null && o.a !== "" ? Math.round(n(o.a, 0, 0, 600) * 100) / 100 : undefined;
    const b = Number.isFinite(Number(o.b)) && o.b !== null && o.b !== "" ? Math.round(n(o.b, 0, 0, 600) * 100) / 100 : undefined;
    const fg = hx(o.fg), bg = hx(o.bg), bd = hx(o.bd), sh = hx(o.sh); const f = /^[A-Za-z][A-Za-z0-9 ]{1,40}$/.test(String(o.f ?? "")) ? String(o.f) : undefined; // its own font (a name only: letters, digits, spaces)
    out.push({ sel: o.sel, hide: o.hide === true, s: Math.round(n(o.s, 1, 0.3, 3) * 100) / 100, x: Math.round(n(o.x, 0, -2000, 2000)), y: Math.round(n(o.y, 0, -2000, 2000)), ...(fg ? { fg } : {}), ...(bg ? { bg } : {}), ...(bd ? { bd } : {}), ...(sh ? { sh } : {}), ...(f ? { f } : {}), ...(a !== undefined && b !== undefined && b > a + 0.2 ? { a, b } : {}) });
  }
  return out;
}
/** hide / move / resize / recolour the chosen elements with one style block (the page's own animations keep running: translate and scale are separate from transform);
 *  an element with a time window (a…b) shows only between those seconds, read from the page clock (the same virtual clock in the preview and the recorder). */
export function applyEls(html: string, list: unknown) {
  const els = cleanEls(list);
  if (!els.length) return html;
  const css = els.map((e) => {
    if (e.hide) return `${e.sel}{visibility:hidden !important}`;
    let r = `${e.sel}{translate:${e.x}px ${e.y}px !important;scale:${e.s} !important${e.bg ? `;background:${e.bg} !important` : ""}${e.bd ? `;border-color:${e.bd} !important;outline-color:${e.bd} !important` : ""}}`;
    if (e.fg) r += `${e.sel},${e.sel} *{color:${e.fg} !important;-webkit-text-fill-color:${e.fg} !important}`;
    if (e.f) r += `${e.sel},${e.sel} *{font-family:"${e.f}",sans-serif !important}`;
    if (e.sh) r += `${e.sel} :is(path,circle,rect,ellipse,polygon,polyline),${e.sel}:is(path,circle,rect,ellipse,polygon,polyline){fill:${e.sh} !important}`;
    return r;
  }).join("");
  const win = els.filter((e) => !e.hide && e.a !== undefined && e.b !== undefined).map((e) => [e.sel, e.a, e.b]);
  const js = win.length ? `<script data-shwin="1">(()=>{const W=${JSON.stringify(win)};const f=()=>{const t=performance.now()/1000;for(const [s,a,b] of W){let el=null;try{el=document.querySelector(s)}catch(e){}if(!el)continue;if(t>=a&&t<b){if(el.__shw){el.style.removeProperty("visibility");el.__shw=0}}else{el.style.setProperty("visibility","hidden","important");el.__shw=1}}requestAnimationFrame(f)};requestAnimationFrame(f)})()</script>` : "";
  const tag = `<style data-shel="1">${css}</style>${js}`;
  return /<\/head>/i.test(html) ? html.replace(/<\/head>/i, tag + "</head>") : /<body[^>]*>/i.test(html) ? html.replace(/<\/body>/i, tag + "</body>") : tag + html;
}

/** «➕ أضف نص» in the post studio: the customer's own lines on a slide. Plain text only (escaped), a font name, #rrggbb colours, clamped numbers.
 *  Each line goes at the END of its slide (so the design's own element paths do not move), placed by its centre (fractions of the slide). Same code in worker/htmlkit.mjs. */
export type PostAdd = { id: string; slide: number; text: string; x: number; y: number; size: number; font?: string; color: string; bg?: string; bold: boolean };
export function cleanPostAdds(list: unknown): PostAdd[] {
  const n = (v: unknown, d: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(Number(v)) ? Number(v) : d));
  const hx = (v: unknown) => (/^#[0-9a-f]{6}$/i.test(String(v ?? "")) ? String(v).toLowerCase() : undefined);
  const out: PostAdd[] = [];
  for (const raw of Array.isArray(list) ? list.slice(0, 12) : []) {
    const o = (raw ?? {}) as Record<string, unknown>;
    const text = String(o.text ?? "").replace(/[<>&"'`\\]/g, "").replace(/\s+/g, " ").trim().slice(0, 200);
    if (!text) continue;
    const font = /^[A-Za-z][A-Za-z0-9 ]{1,40}$/.test(String(o.font ?? "")) ? String(o.font) : undefined;
    const bg = hx(o.bg);
    out.push({ id: /^[a-z0-9]{1,12}$/i.test(String(o.id ?? "")) ? String(o.id) : `a${out.length + 1}`, slide: Math.round(n(o.slide, 1, 1, 8)), text, x: +n(o.x, 0.5, 0.02, 0.98).toFixed(4), y: +n(o.y, 0.5, 0.02, 0.98).toFixed(4), size: Math.round(n(o.size, 48, 12, 220)), ...(font ? { font } : {}), color: hx(o.color) ?? "#111111", ...(bg ? { bg } : {}), bold: o.bold !== false });
  }
  return out;
}
export function applyPostAdds(html: string, list: unknown) {
  const adds = cleanPostAdds(list);
  if (!adds.length) return html;
  const tagOf = (a: PostAdd, pos: string) => `<div data-shadd="${a.id}" dir="auto" style="position:${pos};left:${(a.x * 100).toFixed(2)}%;top:${(a.y * 100).toFixed(2)}%;transform:translate(-50%,-50%);z-index:2147482000;max-width:92%;width:max-content;text-align:center;line-height:1.35;white-space:pre-wrap;font-size:${a.size}px;font-weight:${a.bold ? 800 : 500};color:${a.color};${a.font ? `font-family:'${a.font}',sans-serif;` : ""}${a.bg ? `background:${a.bg};padding:.25em .6em;border-radius:.4em;` : ""}">${a.text}</div>`;
  let out = String(html);
  const opens = [...out.matchAll(/<section\b[^>]*\bdata-slide\s*=\s*["']?(\d+)["']?[^>]*>/gi)];
  if (!opens.length) { const tags = adds.filter((a) => a.slide === 1).map((a) => tagOf(a, "fixed")).join(""); return /<\/body>/i.test(out) ? out.replace(/<\/body>/i, tags + "</body>") : out + tags; }
  // from the last slide back, so the places found before stay right
  for (let k = opens.length - 1; k >= 0; k--) {
    const i = Number(opens[k][1]); const mine = adds.filter((a) => a.slide === i); if (!mine.length) continue;
    const start = opens[k].index ?? 0, stop = k + 1 < opens.length ? opens[k + 1].index ?? out.length : (out.search(/<\/body>/i) >= 0 ? out.search(/<\/body>/i) : out.length);
    const close = out.lastIndexOf("</section>", stop); const at = close > start ? close : stop;
    out = out.slice(0, at) + mine.map((a) => tagOf(a, "absolute")).join("") + out.slice(at);
  }
  return /<\/head>/i.test(out) ? out.replace(/<\/head>/i, "<style>:where(section.slide){position:relative}</style></head>") : out;
}

/** «أي جزء من الصورة يبين»: where the design's picture is anchored inside its frame (object-position, in %). */
export function applyPhotoPos(html: string, pos: unknown) {
  const o = (pos ?? null) as { x?: unknown; y?: unknown } | null;
  if (!o || typeof o !== "object") return html;
  const c = (v: unknown) => Math.round(Math.min(100, Math.max(0, Number.isFinite(Number(v)) ? Number(v) : 50)));
  const x = c(o.x), y = c(o.y);
  if (x === 50 && y === 50) return html;
  const tag = `<style data-shpos="1">img[data-shot="photo"]{object-position:${x}% ${y}% !important}</style>`;
  return /<\/head>/i.test(html) ? html.replace(/<\/head>/i, tag + "</head>") : tag + html;
}

export const looksHtml = (s: string) => /<(!doctype html|html|body|div|svg|style|script)\b/i.test(s) && !/export\s+(const|function)\s+Free\b/.test(s);

/** «فيديو مبتكر من موقعك»: the page marks where a real picture of the customer's website goes (<img data-shot="mobile|desktop">, no src);
 *  the pictures are put in only when the page is shown or drawn, so the saved page stays small and never carries a link. */
export function injectShots(html: string, shots: Record<string, string | undefined> | null | undefined) {
  if (!shots || !Object.values(shots).some(Boolean)) return html;
  return String(html).replace(/<img\b[^>]*\bdata-shot\s*=\s*["']?(mobile|desktop|logo|photo|bg[1-8]|ph[1-8]|p[1-6])["']?[^>]*>/gi, (tag: string, k: string) => {
    const src = shots[String(k).toLowerCase()];
    if (typeof src !== "string" || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(src)) return tag;
    return tag.replace(/\ssrc\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "").replace(/<img\b/i, `<img src="${src}"`);
  });
}

/** «بطاقة جديدة من الاستوديو»: the customer's own cards on a piece, at his chosen seconds (times from the piece's start). Plain text only (escaped).
 * On a montage made with the fixed design library (its page has <style id="fxkit">) the card IS a library part (same look, colours and motion as the
 * rest of the video): word card, accent card, dark card, bare title, big number, tag, name strip, quote, closing card, animated icon. Older pages get our simple card.
 * Same code as worker/htmlkit.mjs applyAdds. */
export const ADD_KINDS = ["card", "accent", "dark", "title", "num", "tag", "lower", "quote", "cta", "icon"] as const;
export type AddKind = (typeof ADD_KINDS)[number];
export type AddCard = { text: string; sub?: string; kind?: AddKind; icon?: string; s: number; e: number; x: number; y: number; size: "s" | "m" | "l"; bg: string; fg: string };
export function cleanAdds(list: unknown, len = 600): AddCard[] {
  const n = (v: unknown, d: number, lo: number, hi: number) => { const x = Number(v); return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d; };
  const hex = (v: unknown, d: string) => (/^#[0-9a-f]{6}$/i.test(String(v)) ? String(v) : d);
  return (Array.isArray(list) ? list : []).slice(0, 12).flatMap((raw) => {
    const o = (raw ?? {}) as Record<string, unknown>;
    const kind = (ADD_KINDS as readonly string[]).includes(String(o.kind)) ? (String(o.kind) as AddKind) : undefined;
    const text = String(o.text ?? "").replace(/[<>]/g, "").trim().slice(0, 120), sub = String(o.sub ?? "").replace(/[<>]/g, "").trim().slice(0, 120);
    const icon = /^[A-Za-z0-9]{2,30}$/.test(String(o.icon ?? "")) ? String(o.icon) : "";
    if (!text && !(kind === "icon" && icon)) return [];
    const s = n(o.s, 0, 0, len), e = n(o.e, s + 2.5, s + 0.5, len);
    const size = o.size === "s" || o.size === "l" ? o.size : "m";
    return [{ text, ...(sub ? { sub } : {}), ...(kind ? { kind } : {}), ...(icon ? { icon } : {}), s: +s.toFixed(2), e: +e.toFixed(2), x: Math.round(n(o.x, 50, 5, 95)), y: Math.round(n(o.y, 20, 5, 90)), size, bg: hex(o.bg, "#ffffff"), fg: hex(o.fg, "#111111") }];
  });
}
export function applyAdds(html: string, list: unknown, len = 600) {
  const adds = cleanAdds(list, len);
  if (!adds.length) return html;
  const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  const lib = /\/\*fxlib1\*\//.test(html); // only the fixed library has the ready motions (an older generated kit does not)
  const fs = { s: "4.6vw", m: "6.5vw", l: "9.5vw" }, step = { s: "fx-small", m: "fx-mid", l: "fx-big" };
  const css = `<style data-shaheen="adds">.fx-added-cue{position:absolute;transform:translate(-50%,-50%);z-index:50;pointer-events:none;width:max-content;max-width:90vw;display:flex;justify-content:center}.fx-added{width:fit-content;max-width:86vw;text-wrap:balance;text-align:center;font-family:'Cairo',sans-serif;font-weight:800;line-height:1.25;padding:.3em .65em;border-radius:.45em;box-shadow:0 .25em .8em rgba(0,0,0,.25);opacity:0}@keyframes fxAddIn{from{opacity:0;translate:0 .6em;scale:.92}to{opacity:1;translate:0 0;scale:1}}@keyframes fxAddOut{from{opacity:1}to{opacity:0}}</style>`;
  const part = (a: AddCard) => {
    const t = keepLinks(esc(a.text)), sub = a.sub ? `<span class="fx-sub">${keepLinks(esc(a.sub))}</span>` : "", sz = step[a.size];
    const ic = a.icon ? `<span class="fx-lottie" data-lottie="${a.icon}"></span>` : "";
    switch (a.kind) {
      case "accent": return `<div class="fx-card fx-accent ${sz} fx-auto">${ic}${t}${sub}</div>`;
      case "dark": return `<div class="fx-card fx-dark ${sz} fx-auto">${ic}${t}${sub}</div>`;
      case "title": return `<div class="fx-title ${a.size === "l" ? "fx-hero" : "fx-big"} fx-auto-up">${t}</div>`;
      case "num": return `<div class="fx-num fx-auto-pop">${t}${sub}</div>`;
      case "tag": return `<div class="fx-tag fx-auto">${ic}${t}</div>`;
      case "lower": return `<div class="fx-lower fx-auto-side">${t}${sub}</div>`;
      case "quote": return `<div class="fx-quote fx-auto-side">${t}</div>`;
      case "cta": return `<div class="fx-cta fx-auto-up">${a.sub ? `<span class="fx-tag">${keepLinks(esc(a.sub))}</span>` : ""}<span>${t}</span></div>`;
      case "icon": return `<div style="display:flex;flex-direction:column;align-items:center;gap:1vw"><div class="fx-lottie ${a.size === "l" ? "fx-big" : a.size === "s" ? "fx-small" : "fx-mid"} fx-auto-pop" data-lottie="${a.icon || "check"}"></div>${a.text ? `<div class="fx-tag fx-auto">${t}</div>` : ""}</div>`;
      default: return `<div class="fx-card ${sz} fx-auto">${ic}${t}${sub}</div>`;
    }
  };
  const divs = adds.map((a) => {
    const pos = `left:${a.x}%;top:${a.y}%`;
    if (lib && a.kind) return `<div class="fx-added-cue" data-start="${a.s}" data-end="${a.e}" style="--s:${a.s}s;--e:${a.e}s;${pos}">${part(a)}</div>`;
    return `<div class="fx-added-cue" data-start="${a.s}" data-end="${a.e}" style="${pos}"><div class="fx-added" style="font-size:${fs[a.size]};background:${a.bg};color:${a.fg};animation:fxAddIn .4s cubic-bezier(.2,.9,.3,1.2) ${a.s}s forwards,fxAddOut .3s ease-in ${Math.max(a.s + 0.4, a.e - 0.3)}s forwards">${keepLinks(esc(a.text))}${a.sub ? `<br><span style="font-size:.62em;font-weight:600">${keepLinks(esc(a.sub))}</span>` : ""}</div></div>`;
  }).join("");
  const at = html.toLowerCase().lastIndexOf("</body>");
  return at > 0 ? html.slice(0, at) + css + divs + html.slice(at) : html + css + divs;
}
