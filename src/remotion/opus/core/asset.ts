/* eslint-disable */
// @ts-nocheck
// Opus Motion Library (MIT, (c) 2026 Govindu Sasanka), vendored by Shaheen: fonts come from Shaheen (core/fonts.ts, core/gfont.ts), three.js text fonts from ./fonts3d. See ./LICENSE.
import {staticFile} from 'remotion';

/**
 * public/ path, absolute URL, root-relative URL or data:/blob: URL -> loadable URL.
 * - "demo/owl.jpg"            -> staticFile("demo/owl.jpg")  (served from the host's web root, or window.remotion_staticBase)
 * - "https://cdn.x/owl.jpg"   -> unchanged
 * - "data:…" / "blob:…"       -> unchanged
 */
export const resolveSrc = (src: string) => (/^(https?:|data:|blob:)/.test(src) ? src : staticFile(src.replace(/^\/+/, '')));
