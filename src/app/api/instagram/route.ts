import { NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { igReady, pickAccount, sharedAccounts, takenBy, unseal } from "@/lib/server/instagram";
import { igShown, metaUser, soonShown } from "@/lib/server/flags";
import { fbPage } from "@/lib/server/metaAds";

/** is his Instagram linked (and to which account). When his login shared several accounts (one business portfolio holds many customers),
 *  or his account is also on another customer, nothing is linked until he picks HIS account: the list comes back with which ones are taken. */
export async function GET() {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "سجّل دخولك أولاً." }, { status: 401 });
  // (341) his Facebook page (when Facebook is shown to him), told in every answer: the «انشر» box can send to Facebook alone
  const page = (await metaUser()) ? await fbPage(user.id).catch(() => null) : null;
  const fb = page ? page.name || "Facebook" : null;
  const soon = await soonShown(); // (343) the «قريباً» chips of the «انشر» box
  if (!igReady() || !(await igShown())) return NextResponse.json({ ready: false, linked: false, fb, soon }); // (339) hidden from «ربط وسائل التواصل»
  const { data } = await createAdminClient().from("ig_accounts").select("ig_user_id,username,token_enc,token_exp").eq("user_id", user.id).maybeSingle();
  const live = !!data && (!data.token_exp || new Date(data.token_exp).getTime() > Date.now());
  if (!live || !data) return NextResponse.json({ ready: true, linked: false, fb, soon });
  if (data.ig_user_id && !(await takenBy(data.ig_user_id, user.id))) return NextResponse.json({ ready: true, linked: true, username: data.username ?? null, fb, soon });
  try {
    const list = await sharedAccounts(unseal(data.token_enc));
    const accounts = await Promise.all(list.map(async (a) => ({ id: a.id, username: a.username, taken: await takenBy(a.id, user.id) })));
    return NextResponse.json({ ready: true, linked: false, pick: true, accounts, fb, soon });
  } catch { return NextResponse.json({ ready: true, linked: false, fb, soon }); }
}

/** {pick: "<instagram account id>"}: links HIS account (one of the accounts his own login shared, not one linked to another customer) */
export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "سجّل دخولك أولاً." }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const id = typeof b.pick === "string" && /^\d{5,30}$/.test(b.pick) ? b.pick : "";
  if (!id) return NextResponse.json({ error: "اختار حساب." }, { status: 400 });
  try { const a = await pickAccount(user.id, id); return NextResponse.json({ ok: true, username: a.username }); }
  catch (e) {
    const m = String((e as Error)?.message);
    return NextResponse.json({ error: m === "TAKEN" ? "هذا الحساب مربوط بعميل ثاني بشاهين." : m === "NOT_SHARED" ? "هذا الحساب مو من الحسابات اللي اخترتها وقت الربط." : "ما قدرنا نربط الحساب. جرّب مرة ثانية." }, { status: 400 });
  }
}

export async function DELETE() {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "سجّل دخولك أولاً." }, { status: 401 });
  await createAdminClient().from("ig_accounts").delete().eq("user_id", user.id);
  return NextResponse.json({ ok: true });
}
