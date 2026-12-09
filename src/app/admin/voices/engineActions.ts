"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/server/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { cleanEngine, forgetVoiceEngine } from "@/lib/server/gvoice";
import { audit } from "@/lib/server/audit";

/** (306) «محرك الصوت»: Gemini or ElevenLabs, the Gemini model, and which Gemini voice each registered voice uses. */
export async function saveVoiceEngine(raw: unknown) {
  const me = await requireAdmin("voices");
  if (!me) return { ok: false, error: "غير مصرّح." };
  const v = cleanEngine(raw);
  const { error } = await createAdminClient().from("site_content").upsert({ key: "voice_engine", value: v, updated_at: new Date().toISOString() });
  if (error) return { ok: false, error: "تعذّر الحفظ." };
  forgetVoiceEngine();
  await audit(me, "voice_engine", undefined, `${v.engine} · ${v.model}`).catch(() => null);
  revalidatePath("/admin/voices");
  return { ok: true };
}
