import { NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { igReady } from "@/lib/server/instagram";

/** is his Instagram linked (and to which account); DELETE unlinks it (the token is deleted) */
export async function GET() {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "سجّل دخولك أولاً." }, { status: 401 });
  if (!igReady()) return NextResponse.json({ ready: false, linked: false });
  const { data } = await createAdminClient().from("ig_accounts").select("username,token_exp").eq("user_id", user.id).maybeSingle();
  const live = !!data && (!data.token_exp || new Date(data.token_exp).getTime() > Date.now());
  return NextResponse.json({ ready: true, linked: live, username: live ? data?.username ?? null : null });
}
export async function DELETE() {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "سجّل دخولك أولاً." }, { status: 401 });
  await createAdminClient().from("ig_accounts").delete().eq("user_id", user.id);
  return NextResponse.json({ ok: true });
}
