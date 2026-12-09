import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { requireUser } from "@/lib/server/auth";
import { IG_SCOPES, igReady } from "@/lib/server/instagram";

/** «اربط إنستغرام»: sends the customer to Instagram's own login page (we never see his password). A random state in a short cookie stops forged returns. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const user = await requireUser();
  if (!user) return NextResponse.redirect(new URL("/login", url.origin));
  if (!igReady()) return NextResponse.redirect(new URL("/app/account?ig=off", url.origin));
  const back = (url.searchParams.get("next") ?? "").startsWith("/app/") ? url.searchParams.get("next")! : "/app/account";
  const state = randomBytes(18).toString("base64url");
  const go = new URL("https://www.instagram.com/oauth/authorize");
  go.search = new URLSearchParams({ client_id: process.env.IG_APP_ID!, redirect_uri: `${url.origin}/api/instagram/callback`, response_type: "code", scope: IG_SCOPES.join(","), state }).toString();
  const res = NextResponse.redirect(go);
  res.cookies.set("ig_state", `${state}|${back}`, { httpOnly: true, secure: true, sameSite: "lax", path: "/api/instagram", maxAge: 600 });
  return res;
}
