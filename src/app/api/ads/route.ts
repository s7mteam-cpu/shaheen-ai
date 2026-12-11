import { NextResponse } from "next/server";
import { metaUser, setFlag, flagOn } from "@/lib/server/flags";
import { choices, choose, createBoost, igMedia, myAds, removeAd, setRunning, GOALS, type Goal } from "@/lib/server/metaAds";

/** (329) «📣 الإعلانات» (تجريبي): full admins only until Meta approves the app */
const gate = async () => (await metaUser())?.user ?? null;
const uuid = (v: unknown) => (typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v) ? v : null);
const COUNTRIES = new Set(["KW", "SA", "AE", "QA", "BH", "OM", "JO", "EG", "IQ", "LB", "SY", "PS", "YE", "MA", "TN", "DZ", "LY", "SD", "TR"]);

export async function GET(req: Request) {
  const user = await gate();
  if (!user) return NextResponse.json({ error: "غير مسموح." }, { status: 403 });
  const what = new URL(req.url).searchParams.get("what");
  try {
    if (what === "choices") return NextResponse.json({ choices: await choices(user.id) });
    if (what === "media") return NextResponse.json(await igMedia(user.id));
    return NextResponse.json({ ads: await myAds(user.id) });
  } catch (e) { return NextResponse.json({ error: String((e as Error).message) }, { status: 400 }); }
}

export async function POST(req: Request) {
  const user = await gate();
  if (!user) return NextResponse.json({ error: "غير مسموح." }, { status: 403 });
  const b = await req.json().catch(() => ({}));
  try {
    if (b.action === "choose") {
      const acc = b.account ?? {}, pg = b.page ?? {};
      await choose(user.id, { id: String(acc.id ?? ""), name: String(acc.name ?? ""), currency: String(acc.currency ?? "") }, { id: String(pg.id ?? ""), name: String(pg.name ?? "") });
      return NextResponse.json({ ok: true });
    }
    if (b.action === "unlink") {
      // (341) «فك ربط فيسبوك» from هويتي: his page and ad account are forgotten here (his ads stay at Meta)
      const { createAdminClient } = await import("@/lib/supabase/admin");
      await createAdminClient().from("ad_links").delete().eq("user_id", user.id);
      return NextResponse.json({ ok: true });
    }
    if (b.action === "flag") {
      // (338) «🔓 افتح فيسبوك والإعلانات للعملاء»: full admins only
      if (!(await metaUser())?.full) return NextResponse.json({ error: "غير مسموح." }, { status: 403 });
      await setFlag("meta_open", b.on === true);
      return NextResponse.json({ ok: true, open: await flagOn("meta_open") });
    }
    if (b.action === "delete") {
      const id = uuid(b.id); if (!id) throw new Error("طلب غير صالح.");
      await removeAd(user.id, id);
      return NextResponse.json({ ok: true });
    }
    if (b.action === "run" || b.action === "pause") {
      const id = uuid(b.id); if (!id) throw new Error("طلب غير صالح.");
      await setRunning(user.id, id, b.action === "run");
      return NextResponse.json({ ok: true });
    }
    const mediaId = /^\d{5,30}$/.test(String(b.mediaId ?? "")) ? String(b.mediaId) : "";
    const goal = (b.goal in GOALS ? b.goal : "reach") as Goal;
    const countries = (Array.isArray(b.countries) ? b.countries : []).map(String).filter((c: string) => COUNTRIES.has(c)).slice(0, 10);
    const ageMin = Math.max(18, Math.min(65, Math.round(Number(b.ageMin) || 18))), ageMax = Math.max(ageMin, Math.min(65, Math.round(Number(b.ageMax) || 65)));
    const daily = Math.round(Number(b.daily) * 100) / 100, days = Math.round(Number(b.days));
    if (!mediaId || !countries.length || !(daily > 0 && daily <= 1000) || !(days >= 1 && days <= 30)) throw new Error("كمّل البيانات: المنشور، البلد، الميزانية اليومية، والأيام (1 لـ 30).");
    return NextResponse.json(await createBoost(user.id, { mediaId, goal, countries, ageMin, ageMax, daily, days }));
  } catch (e) { return NextResponse.json({ error: String((e as Error).message) }, { status: 400 }); }
}
