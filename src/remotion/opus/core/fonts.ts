/* eslint-disable */
// @ts-nocheck
// Opus Motion Library (MIT, (c) 2026 Govindu Sasanka), vendored by Shaheen: fonts come from Shaheen (core/fonts.ts, core/gfont.ts), three.js text fonts from ./fonts3d. See ./LICENSE.
/** (Shaheen) font roles mapped to the Arabic-capable fonts Shaheen already ships (Cairo, Amiri, Aref Ruqaa via @fontsource),
 *  so nothing is fetched from Google Fonts while rendering and Arabic text always has a proper font. */
export const fonts = {
  sans: "Cairo, 'Noto Sans Arabic', 'Noto Sans', sans-serif",
  display: "Cairo, 'Noto Sans Arabic', sans-serif",
  mono: "'JetBrains Mono', 'DejaVu Sans Mono', Cairo, monospace",
  serif: "Amiri, 'Noto Naskh Arabic', serif",
  comic: "Cairo, 'Noto Sans Arabic', sans-serif",
  hand: "'Aref Ruqaa', Cairo, cursive",
  grotesk: "Cairo, 'Noto Sans Arabic', sans-serif",
};

export type FontRole = keyof typeof fonts;
