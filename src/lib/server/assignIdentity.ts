import { createAdminClient } from "@/lib/supabase/admin";
import { industryById, customField } from "@/design/industries";
import { guessIndustry } from "@/lib/server/guessIndustry";
import { identitiesOf, identityById } from "@/design/fieldIdentities";

/** The field of a brand kit as a library id: from the list, or the nearest one to what the customer typed. */
export async function fieldOf(raw?: string | null): Promise<string | undefined> {
  const own = customField(raw);
  return industryById(raw)?.id ?? (own ? await guessIndustry(own) : undefined);
}

/** Gives the customer ONE identity of his field: the least used one. Keeps the one he has while it still belongs to his field. Never throws (column may not exist yet). */
export async function assignFieldIdentity(userId: string, rawField?: string | null) {
  try {
    const field = await fieldOf(rawField);
    const list = field ? identitiesOf(field) : [];
    const db = createAdminClient();
    if (!list.length) { await db.from("brand_kits").update({ field_identity: null }).eq("user_id", userId); return; }
    const { data: mine } = await db.from("brand_kits").select("field_identity").eq("user_id", userId).maybeSingle();
    if (identityById(mine?.field_identity as string | undefined)?.field === field) return;
    const use: Record<string, number> = {};
    for (const x of list) {
      const { count } = await db.from("brand_kits").select("user_id", { count: "exact", head: true }).eq("field_identity", x.id);
      use[x.id] = count ?? 0;
    }
    const pick = [...list].sort((a, b) => use[a.id] - use[b.id])[0];
    await db.from("brand_kits").update({ field_identity: pick.id }).eq("user_id", userId);
  } catch { /* the identity is a bonus: saving the brand never depends on it */ }
}
