import React from "react";
import { AbsoluteFill, Sequence, continueRender, delayRender, useCurrentFrame, useVideoConfig } from "remotion";
import { OPUS_LOAD } from "./opusMotionsLoad";
import CATALOG from "./opusCatalog.json";

/**
 * (311) One Opus motion inside a montage graphic: loaded on demand (the render waits for it), played from the graphic's own
 * first frame, coloured with the video's colours, and fitted into the area the graphic has (panel, card or the whole frame).
 */
export type OpusMeta = { id: string; t: string; c: string; o: boolean; op: Record<string, unknown>; tx: string[]; col: string[]; img: boolean; len: number; use: string; ex?: Record<string, unknown> };
export const OPUS_CATALOG = CATALOG as OpusMeta[];
export const opusMeta = (id?: string) => OPUS_CATALOG.find((x) => x.id === id);

type Def = { component: React.ComponentType<Record<string, unknown>>; defaultProps: Record<string, unknown> };
const loaded = new Map<string, Def>();

function useDef(id: string): Def | null {
  const [def, setDef] = React.useState<Def | null>(() => loaded.get(id) ?? null);
  const [handle] = React.useState(() => (loaded.has(id) || !OPUS_LOAD[id] ? null : delayRender(`Opus motion ${id}`)));
  React.useEffect(() => {
    if (def || !OPUS_LOAD[id]) return;
    let dead = false;
    OPUS_LOAD[id]().then((m) => { const d = m as unknown as Def; loaded.set(id, d); if (!dead) setDef(d); if (handle !== null) continueRender(handle); })
      .catch((e) => { console.error("opus motion", id, e); if (handle !== null) continueRender(handle); });
    return () => { dead = true; };
  }, [id, def, handle]);
  return def;
}

/** (312/313) meta.ex: the motion's other English words (labels, tickers, notes) replaced by Arabic or left empty when the video is Arabic.
 *  The language follows the customer's own texts: Arabic letters in them (or no texts at all) = Arabic; only Latin letters = the motion's own English words stay. */
const isLatinOnly = (xs: string[]) => xs.length > 0 && xs.every((x) => !/[\u0600-\u06FF]/.test(x)) && xs.some((x) => /[A-Za-z]/.test(x));
/** colours of the video given to the motion's own colour props, by what the prop is for */
function colourProps(meta: OpusMeta, c: { bg: string; text: string; accent: string }, transparent: boolean) {
  const out: Record<string, string> = {};
  for (const k of meta.col) {
    const n = k.toLowerCase();
    if (/(background|^bg|backdrop|paper|canvas|sky)/.test(n)) out[k] = transparent ? "transparent" : c.bg;
    else if (/(text|ink|title|fg|foreground|label|body|font)/.test(n)) out[k] = c.text;
    else if (/(accent|primary|highlight|brand|main|fill|color$|colour$)/.test(n)) out[k] = c.accent;
  }
  return out;
}

export function OpusMotion({ id, texts, f, len, w, h, colors, transparent, lang }: { lang?: "ar" | "en"; id: string; texts?: string[]; f: number; len: number; w: number; h: number; colors: { bg: string; text: string; accent: string }; transparent: boolean }) {
  const meta = opusMeta(id);
  const def = useDef(id);
  const cur = useCurrentFrame();
  const { width: W, height: H } = useVideoConfig();
  if (!meta || !def) return null;
  const words: Record<string, string> = {};
  meta.tx.forEach((k, i) => { const v = texts?.[i]; if (typeof v === "string" && v.trim()) words[k] = v.trim(); });
  const english = lang ? lang === "en" : isLatinOnly(Object.values(words));
  const props = { ...def.defaultProps, ...(english ? {} : meta.ex ?? {}), ...(transparent ? meta.op : {}), ...colourProps(meta, colors, transparent), ...words };
  const C = def.component;
  const s = Math.min(w / W, h / H);
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <div style={{ position: "absolute", left: (w - W * s) / 2, top: (h - H * s) / 2, width: W, height: H, transform: `scale(${s})`, transformOrigin: "0 0" }}>
        <Sequence from={cur - f} durationInFrames={Math.max(1, len)} layout="none">
          <C {...props} />
        </Sequence>
      </div>
    </AbsoluteFill>
  );
}
