"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin, adminAccess } from "@/lib/server/auth";
import { PLATFORMS, setFlag } from "@/lib/server/flags";

/** (339) «ربط وسائل التواصل»: show or hide one platform for customers. Full admins only. */
export async function togglePlatform(form: FormData) {
  if (!(await requireAdmin("social")) || !(await adminAccess())?.full) return;
  const key = String(form.get("key") ?? "");
  const p = PLATFORMS.find((x) => x.key === key); // (343) «قريباً» ones can be hidden too
  if (!p) return;
  await setFlag(p.key, form.get("on") === "1");
  revalidatePath("/admin/social");
}
