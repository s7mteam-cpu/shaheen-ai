import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { readSignedRequest } from "@/lib/server/instagram";

/** Meta's «data deletion» and «deauthorize» callbacks: when a customer removes Shaheen from his Instagram, his link (and token) is deleted here.
 *  The request is signed by Meta with our app secret; anything else is refused. */
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const sr = readSignedRequest(String(form?.get("signed_request") ?? ""));
  if (!sr?.user_id) return NextResponse.json({ error: "bad request" }, { status: 400 });
  await createAdminClient().from("ig_accounts").delete().eq("ig_user_id", String(sr.user_id));
  const code = `del-${String(sr.user_id).slice(-6)}-${Date.now().toString(36)}`;
  const site = new URL(req.url).origin;
  return NextResponse.json({ url: `${site}/privacy?deleted=${code}`, confirmation_code: code });
}
