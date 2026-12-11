import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { requireUser } from "@/lib/server/auth";
import { SITE, igReady, loginUrl } from "@/lib/server/instagram";
import { igShown } from "@/lib/server/flags";

/** «اربط إنستغرام»: sends the customer to Meta's own login (Instagram or Facebook; we never see his password). A random state in a short cookie stops forged returns.
 *  Always from our main address, so the cookie and the one registered return address are on the same site. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  if (url.origin !== SITE && !url.hostname.includes("localhost")) return NextResponse.redirect(`${SITE}${url.pathname}${url.search}`);
  const user = await requireUser();
  if (!user) return NextResponse.redirect(new URL("/login", url.origin));
  if (!igReady() || !(await igShown())) return NextResponse.redirect(new URL("/app/brand?ig=off", url.origin));
  const back = (url.searchParams.get("next") ?? "").startsWith("/app/") ? url.searchParams.get("next")! : "/app/brand";
  const state = randomBytes(18).toString("base64url");
  const res = NextResponse.redirect(loginUrl(state));
  res.cookies.set("ig_state", `${state}|${back}`, { httpOnly: true, secure: true, sameSite: "lax", path: "/api/instagram", maxAge: 900 });
  return res;
}
