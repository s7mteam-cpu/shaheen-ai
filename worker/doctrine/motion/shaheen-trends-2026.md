# Shaheen — what looks new right now (written for Shaheen, December 2026)

Read this when you choose the LOOK of a video. Pick ONE main style (two at most) that fits the brand and the message. Never stack them all. The customer's own words always win over this list.

## The styles that lead in 2026, and how to build each one in this page

1. **Bold minimalism.** A lot of clean, empty space; one heavy, very large headline; one bright, unexpected accent colour on a calm base; fluid transitions. Build it with: an empty background (one colour or a very soft gradient), the headline at 18–24% of the screen width per line, a single accent shape (a bar, a circle, an underline) that moves in, and nothing else in the frame. Best for: offers, prices, launches.

2. **Liquid glass.** Frosted, see-through panels with depth, soft light edges and slow fluid movement behind them. Build it with: cards using `backdrop-filter: blur(18px) saturate(1.4)`, a white border at 18–30% opacity, a thin highlight line on the top edge, and blurred colour blobs drifting slowly behind (GSAP, long `sine.inOut` loops). Best for: tech, apps, premium services, anything "modern".

3. **Kinetic typography as the main picture.** The words ARE the visual, not a caption on top. Build it with: whole Arabic words (never split letters) that arrive one by one with weight, scale from 1.15 to 1, slide 4–8% with `expo.out`, a key word in the accent colour, and a hard cut to the next line on a sound effect. Best for: hooks, slogans, the first 3 seconds.

4. **Vertical-first composition.** Designed for 9:16 from the start: everything important in the middle 70% of the height, big centred text, close framing, quick cuts every 1.5–3 s, the call to action in the lower third but above the bottom 12% (the app's own buttons sit there).

5. **Tactile, soft 3D.** Surfaces you want to touch: glossy, rounded, slightly inflated shapes and buttons that squash and bounce a little (springs, never a cartoon bounce for luxury brands). Build it with: layered shadows, inner highlights, `back.out(1.4)` or elastic only on small objects, and a slow tilt for depth.

6. **Mixed media / cut-out collage.** Real photos cut out like paper, torn edges, tape, hand-drawn arrows and circles drawn on (SVG stroke animation), scribbled underlines under key words. Build it with: photos in rotated frames (−4° to 4°), SVG paths drawn with DrawSVG or `stroke-dashoffset`, a paper or grain texture over everything. Best for: youth, food, education, personal brands.

7. **Handmade imperfection and grain.** A fine film grain over the whole video, a tiny 1–2 px wobble on hand-drawn elements, slightly irregular timing. Build it with: an SVG `feTurbulence` noise layer at 4–8% opacity that changes every 2 frames. Use it to make a clean design feel human; keep it subtle.

8. **UI motion and micro-interactions.** Showing a product as if someone is using it: a tap ripple, a button that fills, a progress bar, a card that opens into a screen, a counter that ticks. Build it with: a phone frame, a cursor or finger dot, `Flip` for card-to-screen moves, numbers counting with `snap`. Best for: apps, platforms, online services (Shaheen itself).

9. **Local culture.** Regional colours, patterns and Arabic typography the audience knows: Gulf geometric patterns, Arabic calligraphic accents, local dialect in the words. Build it with: a thin geometric pattern line or corner ornament, never a heavy background pattern behind text.

10. **Chrome / glitch / retro (use rarely).** Chrome text, quick glitch slices, pixel noise. Only for gaming, youth, music-free entertainment or events. Never for luxury, medical, legal or formal brands.

## Rules that make any of these look expensive

- One idea per scene, one focal point per frame, and generous empty space.
- Arrivals slow and long (`expo.out`, `power4.out`), exits quick and clean (`power3.in`); never the same ease and duration on everything.
- Stagger groups by 60–120 ms; the most important element moves first or last, never in the middle of the crowd.
- Colour: one base, one accent, one neutral. The accent appears at most on 10–15% of the frame.
- Every scene changes something at least every second (a move, a reveal, a light sweep), but the text stays still long enough to read: about 0.35 s per word, never less than 1.2 s for a line.
- Sound effects (no music) land exactly on the main hits: the headline, the number, the button.
