import { createAdminClient } from "@/lib/supabase/admin";

/** «ميزة الـ3D»: the admin's switch (site_content "feat3d"). OFF unless the admin turned it on; a missing or broken value means OFF. */
export async function feat3dOn(): Promise<boolean> {
  try {
    const { data } = await createAdminClient().from("site_content").select("value").eq("key", "feat3d").maybeSingle();
    return (data?.value as { enabled?: boolean } | null)?.enabled === true;
  } catch { return false; }
}
