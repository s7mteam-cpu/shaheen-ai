import { NextResponse } from "next/server";
import { requireUser, adminAccess } from "@/lib/server/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { igReady } from "@/lib/server/instagram";
import { adsReady, fbPage } from "@/lib/server/metaAds";
import { flagOn, soonShown, ttShown } from "@/lib/server/flags";
import { ttReady } from "@/lib/server/tiktok";

/** (341) the cards of «حساباتي على وسائل التواصل» (هويتي): each platform shown or not (لوحة الإدارة ← ربط وسائل التواصل),
 *  linked or not, and what it is linked to. Platforms not built yet come back as «soon». */
const SOON = [["snapchat", "سناب شات"], ["youtube", "يوتيوب"], ["x", "إكس (تويتر)"], ["whatsapp", "واتساب للأعمال"]] as const;
export async function GET() {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "سجّل دخولك أولاً." }, { status: 401 });
  const full = !!(await adminAccess())?.full;
  const admin = createAdminClient();
  const igOn = igReady() && (full || (await flagOn("social_instagram", true)));
  const { data: ig } = igOn ? await admin.from("ig_accounts").select("ig_user_id,username,token_exp").eq("user_id", user.id).maybeSingle() : { data: null };
  const igLive = !!ig && (!ig.token_exp || new Date(ig.token_exp).getTime() > Date.now());
  const fbOn = adsReady() && (full || (await flagOn("meta_open")));
  const fb = fbOn ? await fbPage(user.id).catch(() => null) : null;
  // linked to Facebook but no page picked yet (that is done on the ads page)
  const { data: half } = fbOn && !fb ? await admin.from("ad_links").select("user_id").eq("user_id", user.id).maybeSingle() : { data: null };
  // (345) TikTok: built. Shown to customers from the admin page; linked = his renewal key still good
  const ttOn = ttReady() && (await ttShown());
  const { data: tt } = ttOn ? await admin.from("tt_accounts").select("name,refresh_exp").eq("user_id", user.id).maybeSingle() : { data: null };
  const ttLive = !!tt && (!tt.refresh_exp || new Date(tt.refresh_exp).getTime() > Date.now());
  const soon = await soonShown(); // (343) a hidden «قريباً» card disappears too
  const items = [
    { key: "instagram", name: "إنستغرام", shown: igOn, soon: false, linked: igLive && !!ig?.ig_user_id, pick: igLive && !ig?.ig_user_id, label: ig?.username ? `@${ig.username}` : null },
    { key: "facebook", name: "فيسبوك", shown: fbOn, soon: false, linked: !!fb, pick: !fb && !!half, label: fb?.name || null },
    { key: "tiktok", name: "تيك توك", shown: ttOn, soon: false, linked: ttLive, pick: false, label: tt?.name || null },
    ...SOON.map(([key, name]) => ({ key, name, shown: soon.includes(key), soon: true, linked: false, pick: false, label: null })),
  ];
  return NextResponse.json({ items });
}
