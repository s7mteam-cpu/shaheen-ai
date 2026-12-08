// «أدلة الحرفة»: craft guides from open-source motion-design skills (see doctrine/NOTICE.md for their sources and licences), sent whole and unchanged:
// the director reads the planning guides (direction, composition, colour, motion doctrine, captions), the designer reads the execution guides (kinetic type, animation principles, curves).
// Their tool commands (GSAP, Remotion, After Effects, CLIs, CDNs) are not available here: the reader translates the IDEA into plain CSS/JS/SVG. The platform rules always win.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const here = join(dirname(fileURLToPath(import.meta.url)), "doctrine");
const load = (sub) => { const d = join(here, sub); if (!existsSync(d)) return ""; return readdirSync(d).filter((f) => f.endsWith(".md")).sort().map((f) => `<guide file="${f}">\n${readFileSync(join(d, f), "utf8")}\n</guide>`).join("\n"); };
const NOTE = (who) => `<craft_guides for="${who}">
These are professional craft guides from senior motion designers, given whole. Use their THINKING (hierarchy, restraint, timing, easing, composition, colour, how text reveals, how motion carries meaning). Where they name a tool (GSAP, SplitText, Framer Motion, Remotion, After Effects, a CDN, a CLI or a verifier script), that tool is NOT available here: do the same idea with plain CSS, JavaScript and SVG. Where a guide conflicts with the platform rules you were given (Arabic words animate as whole words, never split into letters or letter-spaced; no outside links; the size scale; the safe margins; the timing format), the platform rules win.
`;
let D = null, G = null;
export const directorGuides = () => (D ??= (() => { const t = load("director"); return t ? `\n\n${NOTE("director")}${t}\n</craft_guides>` : ""; })());
export const designerGuides = () => (G ??= (() => { const t = load("designer"); return t ? `\n\n${NOTE("designer")}${t}\n</craft_guides>` : ""; })());
