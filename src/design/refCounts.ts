import data from "./refCounts.generated.json";

/** Reference pictures kept in worker/refs/library/<section>/<button>/<kind>/.
 *  The numbers are COUNTED from the project files by scripts/ref-counts.mjs before every build (no typing by hand). */
export type RefKind = "post" | "carousel" | "story";
export type ButtonRefs = { post: number; carousel: number; story: number; video: number };
const BUTTONS = (data as { buttons: Record<string, ButtonRefs> }).buttons;
export const REF_UPDATED = (data as { updated: string }).updated;
const ZERO: ButtonRefs = { post: 0, carousel: 0, story: 0, video: 0 };

/** pictures held for one button (its own folder); section = the customer-facing section name */
export const buttonRefs = (section: string, label: string): ButtonRefs => BUTTONS[`${section}/${label}`] ?? ZERO;
export const picsOf = (r: ButtonRefs) => r.post + r.carousel + r.story;

/** Main fields whose pictures the worker reads for the whole field (worker/index.mjs HOME + REF_FALLBACK); keep in step with it. */
export const HOME_FIELDS = ["dental", "abaya", "education", "coach"];
export const REF_FALLBACK: Record<string, string> = { education: "coach", teacher: "coach", driving: "coach" };
