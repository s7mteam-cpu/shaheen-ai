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
