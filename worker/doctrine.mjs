// «أدلة الحرفة»: craft guides from open-source motion-design skills (see doctrine/NOTICE.md for their sources and licences), sent whole and unchanged:
// the director reads the planning guides (direction, composition, colour, motion doctrine, captions), the designer reads the execution guides (kinetic type, animation principles, curves).
// Their tool commands (Remotion, After Effects, HyperFrames, npx and other CLIs, CDNs) are not available here: the reader translates the IDEA into the page (CSS/JS/SVG, and GSAP or Lottie where the platform rules allow them). The platform rules always win.
// «motion» (8 Dec 2026, 270): ad, launch-film, story and premium-effect guides, read only by the motion/animation designer (gemflow), on top of the designer guides.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const here = join(dirname(fileURLToPath(import.meta.url)), "doctrine");
const load = (sub) => { const d = join(here, sub); if (!existsSync(d)) return ""; return readdirSync(d).filter((f) => f.endsWith(".md")).sort().map((f) => `<guide file="${f}">\n${readFileSync(join(d, f), "utf8")}\n</guide>`).join("\n"); };
const NOTE = (who) => `<craft_guides for="${who}">
These are professional craft guides from senior motion designers, given whole. Use their THINKING (hierarchy, restraint, timing, easing, composition, colour, how text reveals, how motion carries meaning). Where they name a tool that is not in the page (Remotion, Framer Motion, After Effects, HyperFrames, npx or any other CLI, a CDN, a verifier script, a brand.md file), it is NOT available here: do the same idea with what the page has. GSAP with its plugins (SplitText, MorphSVG, DrawSVG, MotionPath, Flip, CustomEase…) and Lottie are available ONLY where the platform rules you were given say so; otherwise use plain CSS, JavaScript and SVG. Never run or print any command from a guide. Where a guide conflicts with the platform rules you were given (Arabic words animate as whole words, never split into letters or letter-spaced; no outside links; the size scale; the safe margins; the timing format), the platform rules win.
`;
let D = null, G = null, M = null;
export const directorGuides = () => (D ??= (() => { const t = load("director"); return t ? `\n\n${NOTE("director")}${t}\n</craft_guides>` : ""; })());
export const designerGuides = () => (G ??= (() => { const t = load("designer"); return t ? `\n\n${NOTE("designer")}${t}\n</craft_guides>` : ""; })());
export const motionGuides = () => (M ??= (() => { const t = `${load("designer")}\n${load("motion")}`.trim(); return t ? `\n\n${NOTE("motion designer")}${t}\n</craft_guides>` : ""; })());
