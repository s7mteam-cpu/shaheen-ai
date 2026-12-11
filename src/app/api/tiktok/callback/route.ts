import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { requireUser } from "@/lib/server/auth";
import { linkTikTok } from "@/lib/server/tiktok";

/** (345) TikTok sends him back here with a one-time code: checked against the state cookie, then exchanged on the server */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const jar = await cookies();
  const [state, back = "/app/brand"] = String(jar.get("tt_state")?.value ?? "").split("|");
  const to = (q: string) => { const b = back.startsWith("/app/") ? back : "/app/brand"; const r = NextResponse.redirect(new URL(`${b}${b.includes("?") ? "&" : "?"}tt=${q}#social`, url.origin)); r.cookies.delete({ name: "tt_state", path: "/api/tiktok" }); return r; };
  const user = await requireUser();
  if (!user) return NextResponse.redirect(new URL("/login", url.origin));
  if (url.searchParams.get("error")) return to("cancel");
  const code = url.searchParams.get("code");
  if (!state || !code || url.searchParams.get("state") !== state) return to("bad");
  // he must allow posting, not only his name
  const scopes = String(url.searchParams.get("scopes") ?? "");
  if (scopes && !scopes.includes("video.publish")) return to("scope");
  try { await linkTikTok(user.id, code); return to("ok"); }
  catch (e) { console.error("tt link", e); return to("fail"); }
}
