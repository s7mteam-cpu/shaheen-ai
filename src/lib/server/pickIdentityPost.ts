import { aiJson } from "@/lib/providers/text";
import type { FieldIdentity } from "@/design/fieldIdentities";

/** Which of the identity's posts fits what the customer wrote (index). Never throws: the first one when unsure. */
export async function pickIdentityPost(idn: FieldIdentity, info: string): Promise<number> {
  try {
    const list = idn.posts.map((p, i) => `${i}: ${p.name} (${p.brief})`).join("\n");
    const r = await aiJson<{ i?: number }>(
      `Pick the ONE kind of post from this list that best fits what the customer wants to publish. Answer {"i": index}.\n${list}`,
      info.slice(0, 1200), 30, { provider: "claude", model: "claude-haiku-5-5" });
    const i = Number(r.i);
    return Number.isInteger(i) && i >= 0 && i < idn.posts.length ? i : 0;
  } catch { return 0; }
}

/** Which KIND of post (by name) of the whole field library fits what the customer wrote. Returns the name; the first kind when unsure. Never throws. */
export async function pickKindName(kinds: { name: string; brief: string }[], info: string): Promise<string> {
  try {
    const list = kinds.map((p, i) => `${i}: ${p.name} (${p.brief})`).join("\n");
    const r = await aiJson<{ i?: number }>(
      `Pick the ONE kind of post from this list that best fits what the customer wants to publish. Answer {"i": index}.\n${list}`,
      info.slice(0, 1200), 30, { provider: "claude", model: "claude-haiku-5-5" });
    const i = Number(r.i);
    return kinds[Number.isInteger(i) && i >= 0 && i < kinds.length ? i : 0]?.name ?? "";
  } catch { return kinds[0]?.name ?? ""; }
}
