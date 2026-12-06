// «ميزة الـ3D»: the admin's switch (site_content key "feat3d", {enabled}). OFF unless the admin turned it on.
// The worker reads it at most once every 30 seconds. A missing or broken value means OFF.
import { createClient } from "@supabase/supabase-js";

let db = null, cache = { at: 0, on: false };
export async function is3dOn() {
  if (Date.now() - cache.at < 30_000) return cache.on;
  try {
    if (!db && process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
    if (!db) { cache = { at: Date.now(), on: false }; return false; }
    const { data } = await db.from("site_content").select("value").eq("key", "feat3d").maybeSingle();
    cache = { at: Date.now(), on: data?.value?.enabled === true };
  } catch { cache = { at: Date.now(), on: cache.on }; }
  return cache.on;
}

/** when 3D is off the designer is never told about it: rules 1ج (three), 1ط (physical subject), 1ي (studio3d), 1د (model quality) are dropped.
 * TEST (temporary): 1ز (Anime.js) and 1ح (GSAP) are dropped too, to find out whether the motion libraries changed the look. */
export const strip3dRules = (text) => String(text).split("\n").filter((l) => !/^1[جطيدزح]\./.test(l)).join("\n");
