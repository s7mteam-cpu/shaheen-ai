/* eslint-disable */
// @ts-nocheck
// Opus Motion Library (MIT, (c) 2026 Govindu Sasanka), vendored by Shaheen: fonts come from Shaheen (core/fonts.ts, core/gfont.ts), three.js text fonts from ./fonts3d. See ./LICENSE.
/** (Shaheen) stand-in for @remotion/google-fonts: no download while rendering; the family falls back to Shaheen's Arabic-capable fonts. */
export const gfont = (name: string) => (..._args: unknown[]) => ({ fontFamily: `'${name}', Cairo, 'Noto Sans Arabic', sans-serif`, waitUntilDone: () => Promise.resolve() });
