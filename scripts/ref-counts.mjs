// Counts the reference pictures kept in worker/refs/library/<section>/<button>/<kind>/ and writes src/design/refCounts.generated.json.
// Runs before every build (package.json "prebuild"), so the admin library page always shows the REAL count of what is in the project.
// A picture counts only if it is a real JPEG (same rule the worker uses); videos folders count any file except .gitkeep.
import { readdirSync, statSync, openSync, readSync, closeSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const lib = join(root, "worker", "refs", "library");
const isJpeg = (p) => { try { const fd = openSync(p, "r"); const b = Buffer.alloc(3); readSync(fd, b, 0, 3, 0); closeSync(fd); return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff; } catch { return false; } };
const walk = (d, f) => { let n = 0; if (!existsSync(d)) return 0; for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) n += walk(p, f); else if (f(p, e.name)) n++; } return n; };
const jpg = (p, n) => /\.jpe?g$/i.test(n) && isJpeg(p);
const VID = ["motion", "montage", "montage-creative", "animation"];
const buttons = {};
if (existsSync(lib)) for (const sec of readdirSync(lib)) {
  const sd = join(lib, sec); if (!statSync(sd).isDirectory()) continue;
  for (const btn of readdirSync(sd)) {
    const bd = join(sd, btn); if (!statSync(bd).isDirectory()) continue;
    const flat = readdirSync(bd, { withFileTypes: true }).filter((e) => e.isFile() && jpg(join(bd, e.name), e.name)).length;
    buttons[`${sec}/${btn}`] = {
      post: walk(join(bd, "post"), jpg) + flat,
      carousel: walk(join(bd, "carousel"), jpg),
      story: walk(join(bd, "story"), jpg),
      video: VID.reduce((a, k) => a + walk(join(bd, k), (p, n) => n !== ".gitkeep"), 0),
    };
  }
}
if (!existsSync(lib)) { console.log("[ref-counts] no library folder here: keeping the committed counts"); process.exit(0); }
const out = join(root, "src", "design", "refCounts.generated.json");
writeFileSync(out, JSON.stringify({ updated: new Date().toISOString().slice(0, 10), buttons }, null, 1) + "\n");
const t = Object.values(buttons).reduce((a, b) => a + b.post + b.carousel + b.story, 0);
console.log(`[ref-counts] ${Object.keys(buttons).length} button folders, ${t} pictures`);
