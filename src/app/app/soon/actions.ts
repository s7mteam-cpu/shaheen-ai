"use server";
import { getSessionProfile } from "@/lib/data";
import { createAdminClient } from "@/lib/supabase/admin";
import { normalizePhone } from "@/lib/phone";

/** A customer on the «coming soon» screen leaves his number: it lands in the admin's «الطلبات» list (source: coming_soon) so he can be told when the site is ready. */
export async function notifyWhenReady(_prev: { ok?: boolean; error?: string }, form: FormData): Promise<{ ok?: boolean; error?: string }> {
  const me = await getSessionProfile();
  if (!me) return { error: "سجّل دخولك أول." };
  const raw = String(form.get("phone") ?? "").trim().slice(0, 30);
  const phone = normalizePhone(raw, me.country ?? "KW");
  if (!phone) return { error: "اكتب رقم جوال صحيح." };
  const admin = createAdminClient();
  const row = { name: (me.full_name || me.email || "عميل").slice(0, 80), phone, message: "يبي ينبَّه أول ما الموقع يشتغل له", source: "coming_soon", user_id: me.id, status: "new" };
  const { data: old } = await admin.from("leads").select("id").eq("user_id", me.id).eq("source", "coming_soon").maybeSingle();
  const { error } = old ? await admin.from("leads").update({ phone, status: "new" }).eq("id", old.id) : await admin.from("leads").insert(row);
  if (error) return { error: "ما قدرنا نحفظ رقمك، حاول مرة ثانية." };
  return { ok: true };
}
