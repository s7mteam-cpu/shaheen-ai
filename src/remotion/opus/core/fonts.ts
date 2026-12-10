// @ts-nocheck
/* eslint-disable */
// Opus Motion Library (MIT, (c) 2026 Govindu Sasanka) — vendored; only the font loading below is changed (lazy). See ./LICENSE.
import {loadFont as inter} from '@remotion/google-fonts/Inter';
import {loadFont as archivo} from '@remotion/google-fonts/ArchivoBlack';
import {loadFont as mono} from '@remotion/google-fonts/JetBrainsMono';
import {loadFont as serif} from '@remotion/google-fonts/CormorantGaramond';
import {loadFont as comic} from '@remotion/google-fonts/Bangers';
import {loadFont as hand} from '@remotion/google-fonts/Caveat';
import {loadFont as grotesk} from '@remotion/google-fonts/SpaceGrotesk';

/** Font roles seen across the 23 samples. Load once; every motion refers to roles, not families. */
// (Shaheen) loaded only when a transition really draws text, so a montage without such a transition never waits for Google Fonts
const lazy = (load: () => string) => { let v = ''; return () => (v ||= load()); };
const F = {
  sans: lazy(() => inter('normal', {weights: ['400', '600', '800'], subsets: ['latin']}).fontFamily),
  display: lazy(() => archivo('normal', {weights: ['400'], subsets: ['latin']}).fontFamily),
  mono: lazy(() => mono('normal', {weights: ['400', '700'], subsets: ['latin']}).fontFamily),
  serif: lazy(() => serif('normal', {weights: ['500', '700'], subsets: ['latin']}).fontFamily),
  comic: lazy(() => comic('normal', {weights: ['400'], subsets: ['latin']}).fontFamily),
  hand: lazy(() => hand('normal', {weights: ['400', '700'], subsets: ['latin']}).fontFamily),
  grotesk: lazy(() => grotesk('normal', {weights: ['500', '700'], subsets: ['latin']}).fontFamily),
};
export const fonts = {
  get sans() { return F.sans(); }, get display() { return F.display(); }, get mono() { return F.mono(); }, get serif() { return F.serif(); },
  get comic() { return F.comic(); }, get hand() { return F.hand(); }, get grotesk() { return F.grotesk(); },
};

export type FontRole = keyof typeof fonts;
