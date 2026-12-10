import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { presentationFor, type TransitionSpec } from "./opus/transitions";

/**
 * (310) Opus transitions in the montage: all 96 scene-to-scene transitions of the Opus Motion Library (MIT, vendored in ./opus).
 * A real transition: the old shot and the new one are on screen together for a few frames, the cut stays at the same second
 * (each shot borrows half the transition from its own footage), so the voice, captions and graphics keep their timing.
 * m.opus = one name for every cut, or "mix" = a different, lively one at each cut.
 */
import { OPUS_TRANSITIONS } from "./opusList";
export { OPUS_TRANSITIONS, OPUS_MIX, cleanOpus, opusAt } from "./opusList";
const specOf = (name: string): TransitionSpec => { const [type, variant] = name.split(":"); return { type: type as TransitionSpec["type"], ...(variant ? { variant } : {}) }; };
/** frames the transition lasts at 30 fps, never longer than 60% of either shot */
export function opusFrames(name: string, fps: number, lenA: number, lenB: number) {
  const base = OPUS_TRANSITIONS.find((x) => x[0] === name)?.[2] ?? 15;
  return Math.max(0, Math.min(Math.round((base * fps) / 30), Math.floor(Math.min(lenA, lenB) * 0.6), Math.round(fps * 1.4)));
}

/** one shot with its entering transition (head) and its exiting one (tail), by the shot's own frame */
export function OpusShot({ head, headLen, tail, tailLen, len, children }: { head: string | null; headLen: number; tail: string | null; tailLen: number; len: number; children: React.ReactNode }) {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  let el = <AbsoluteFill>{children}</AbsoluteFill>;
  const wrap = (name: string, dir: "entering" | "exiting", p: number, d: number) => {
    const pr = presentationFor(specOf(name), width, height);
    const C = pr.component as React.ComponentType<Record<string, unknown>>;
    return <C presentationDirection={dir} presentationProgress={Math.min(1, Math.max(0, p))} presentationDurationInFrames={d} passedProps={pr.props ?? {}}>{el}</C>;
  };
  if (tail && tailLen > 0 && f >= len - tailLen) el = wrap(tail, "exiting", (f - (len - tailLen)) / tailLen, tailLen);
  if (head && headLen > 0 && f < headLen) el = wrap(head, "entering", f / headLen, headLen);
  return el;
}
