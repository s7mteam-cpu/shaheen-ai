/**
 * (313) Opus in the HTML studios («المونتاج المبتكر» and «الموشن المبتكر»): their video is a web page recorded to a video, so the Opus parts are laid on the finished video:
 *  - motions (OpusItem): a motion played from second s to second e, over the whole picture or in a window (top / centre / bottom) of a chosen size;
 *  - transitions (OpusCut): one of the 96 Opus transitions at second t: the picture before t leaves and the picture after t comes in, the length of the video stays the same.
 * No React here: the API routes and the worker read it too.
 */
import { OPUS_PICK } from "./opusPick";
import { OPUS_TRANSITIONS } from "./opusList";

export type OpusPos = "full" | "top" | "center" | "bottom";
export type OpusItem = { oid: string; s: number; e: number; pos: OpusPos; size: number; tx: string[] };
export type OpusCut = { t: number; name: string };

const IDS = new Set(OPUS_PICK.map((x) => x[0]));
const NAMES = new Set(OPUS_TRANSITIONS.map((x) => x[0]));
const POS: OpusPos[] = ["full", "top", "center", "bottom"];
const r2 = (x: number) => Math.round(x * 100) / 100;

/** the motions as the customer left them, checked: known motion, inside the video, at most 12, texts short */
export function cleanOpusItems(v: unknown, seconds: number): OpusItem[] {
  if (!Array.isArray(v)) return [];
  const max = Number.isFinite(seconds) && seconds > 0 ? seconds : 600;
  return v.slice(0, 12).flatMap((x) => {
    const o = (x ?? {}) as Record<string, unknown>;
    const oid = String(o.oid ?? ""), s = Number(o.s), e = Number(o.e);
    if (!IDS.has(oid) || !Number.isFinite(s) || !Number.isFinite(e)) return [];
    const s1 = Math.max(0, Math.min(max - 0.5, s)), e1 = Math.min(max, Math.max(s1 + 0.5, e));
    if (e1 - s1 > 30) return [];
    const pos = POS.includes(o.pos as OpusPos) ? (o.pos as OpusPos) : "full";
    const size = Math.min(1, Math.max(0.35, Number(o.size) || 0.6));
    const tx = (Array.isArray(o.tx) ? o.tx : []).slice(0, 8).map((t) => String(t ?? "").replace(/[<>]/g, "").slice(0, 80));
    return [{ oid, s: r2(s1), e: r2(e1), pos, size: r2(size), tx }];
  });
}

/** the transitions: known name, inside the video, at least a second apart, at most 20 */
export function cleanOpusCuts(v: unknown, seconds: number): OpusCut[] {
  if (!Array.isArray(v)) return [];
  const max = Number.isFinite(seconds) && seconds > 0 ? seconds : 600;
  const out: OpusCut[] = [];
  for (const x of v.slice(0, 40)) {
    const o = (x ?? {}) as Record<string, unknown>;
    const t = Number(o.t), name = String(o.name ?? "");
    if (!NAMES.has(name) || !Number.isFinite(t) || t < 0.6 || t > max - 0.6) continue;
    if (out.some((c) => Math.abs(c.t - t) < 1)) continue;
    out.push({ t: r2(t), name });
    if (out.length >= 20) break;
  }
  return out.sort((a, b) => a.t - b.t);
}

/** where a motion sits in a W×H picture (a window keeps the picture's shape) */
export function opusBox(it: Pick<OpusItem, "pos" | "size">, W: number, H: number) {
  if (it.pos === "full") return { x: 0, y: 0, w: W, h: H };
  const w = Math.round(W * it.size), h = Math.round(H * it.size), m = Math.round(Math.min(W, H) * 0.04);
  const x = Math.round((W - w) / 2);
  const y = it.pos === "top" ? m : it.pos === "bottom" ? H - h - m : Math.round((H - h) / 2);
  return { x, y, w, h };
}

/** frames a transition lasts (at 30 fps), never more than 1.4 s */
export function cutFrames(name: string, fps: number) {
  const base = OPUS_TRANSITIONS.find((x) => x[0] === name)?.[2] ?? 15;
  return Math.max(6, Math.min(Math.round((base * fps) / 30), Math.round(fps * 1.4)));
}

/** the colours the motions take (the studio sends the video's own), hex only */
export function cleanOcol(v: unknown): { bg?: string; text?: string; accent?: string } | undefined {
  if (!v || typeof v !== "object") return undefined;
  const o = v as Record<string, unknown>, h = (x: unknown) => (typeof x === "string" && /^#[0-9a-fA-F]{6}$/.test(x) ? x : undefined);
  return { bg: h(o.bg), text: h(o.text), accent: h(o.accent) };
}
/** the texts of the motions, for the content check */
export const opusWords = (items: OpusItem[]) => items.flatMap((x) => x.tx).join(" ");
