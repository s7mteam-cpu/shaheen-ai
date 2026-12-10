import React from "react";
import { AbsoluteFill, OffthreadVideo, Sequence, useCurrentFrame, useVideoConfig } from "remotion";
import { OpusMotion, opusMeta } from "./OpusMotion";
import { OpusShot } from "./opusFx";
import { opusBox, type OpusItem } from "./opusLayerData";

export type OpusColors = { bg: string; text: string; accent: string };

/** one motion of the layer, playing from its own first frame */
function Item({ it, len, colors }: { it: OpusItem; len: number; colors: OpusColors }) {
  const f = useCurrentFrame();
  const { width: W, height: H } = useVideoConfig();
  const meta = opusMeta(it.oid);
  if (!meta) return null;
  const b = opusBox(it, W, H);
  const card = it.pos !== "full"; // in a window the motion is a card: its own background in the video's colour, rounded
  const see = meta.o && !card; // over the whole picture a see-through motion keeps the video behind it
  return (
    <div style={{ position: "absolute", left: b.x, top: b.y, width: b.w, height: b.h, overflow: "hidden", background: see ? undefined : colors.bg, borderRadius: card ? Math.round(Math.min(W, H) * 0.035) : 0, boxShadow: card ? "0 18px 50px rgba(0,0,0,.35)" : undefined }}>
      <AbsoluteFill style={{ width: b.w, height: b.h }}>
        <OpusMotion id={it.oid} texts={it.tx} f={f} len={len} w={b.w} h={b.h} colors={colors} transparent={see} />
      </AbsoluteFill>
    </div>
  );
}

/**
 * (313) the Opus motions of an HTML studio, on a see-through picture: drawn over the studio's preview (in the Player)
 * and rendered by the worker for each motion alone (from = 0) to lay it on the finished video.
 */
export function OpusLayerComp({ items, colors, from = 0 }: { items: OpusItem[]; colors: OpusColors; from?: number }) {
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill style={{ background: "transparent" }}>
      {items.map((it, i) => {
        const a = Math.round(it.s * fps) - from, len = Math.max(1, Math.round((it.e - it.s) * fps));
        return (
          <Sequence key={`${it.oid}-${i}`} from={a} durationInFrames={len} layout="none">
            <Item it={it} len={len} colors={colors} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
}

/**
 * (313) one Opus transition between two parts of a finished video, rendered by the worker.
 * a = the picture before the cut (its last frame held at the end), b = the picture after it (its first frame held at the start);
 * both last the whole transition, so the video keeps its length and the voice stays on time.
 */
export function OpusCutComp({ a, b, name }: { a: string; b: string; name: string }) {
  const { durationInFrames: len } = useVideoConfig();
  const vid = (src: string) => <OffthreadVideo src={src} muted style={{ width: "100%", height: "100%" }} />;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <AbsoluteFill><OpusShot head={null} headLen={0} tail={name} tailLen={len} len={len}>{vid(a)}</OpusShot></AbsoluteFill>
      <AbsoluteFill><OpusShot head={name} headLen={len} tail={null} tailLen={0} len={len}>{vid(b)}</OpusShot></AbsoluteFill>
    </AbsoluteFill>
  );
}
