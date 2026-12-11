import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { requireUser } from "@/lib/server/auth";
import { linkAccount } from "@/lib/server/instagram";
import { linkAds } from "@/lib/server/metaAds";

/** Meta sends the customer back here with a one-time code: checked against the state cookie, then exchanged on the server for his token */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const jar = await cookies();
  const [state, back = "/app/brand", mode = ""] = String(jar.get("ig_state")?.value ?? "").split("|");
  const to = (q: string) => { const r = NextResponse.redirect(new URL(`${back.startsWith("/app/") ? back : "/app/brand"}${back.includes("?") ? "&" : "?"}ig=${q}`, url.origin)); r.cookies.delete({ name: "ig_state", path: "/api/instagram" }); return r; };
  const user = await requireUser();
  if (!user) return NextResponse.redirect(new URL("/login", url.origin));
  if (url.searchParams.get("error")) return to("cancel");
  const code = url.searchParams.get("code");
  if (!state || !code || url.searchParams.get("state") !== state) return to("bad");
  // (329) the login for ads («اربط حسابك الإعلاني»)
  if (mode === "ads") { try { await linkAds(user.id, code); return to("ads"); } catch (e) { console.error("ads link", e); return to("adsfail"); } }
  try { const r = await linkAccount(user.id, code); return to(r.pick ? "pick" : "ok"); }
  catch (e) { console.error("ig link", e); return to(String((e as Error)?.message) === "NO_IG_ACCOUNT" ? "noacc" : "fail"); }
}
