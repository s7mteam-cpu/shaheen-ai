import { createServerClient } from "@supabase/ssr";
import { authUser } from "@/lib/supabase/authUser";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { MAINTENANCE_KEY, MAINTENANCE_OPEN, parseAllow } from "@/lib/maintenance";
import { REMEMBER_COOKIE, sessionOnly, wantsRemember } from "@/lib/supabase/remember";

/** Account state of a signed-in customer, checked live (a blocked person is thrown out at once; a suspended one can look around but not use anything). Cached a few seconds per server instance. */
const acct = new Map<string, { s: "ok" | "blocked" | "suspended"; at: number }>();
async function accountState(id: string, email?: string): Promise<"ok" | "blocked" | "suspended"> {
  const c = acct.get(id);
  if (c && Date.now() - c.at < 8000) return c.s;
  let s: "ok" | "blocked" | "suspended" = "ok";
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (key && process.env.NEXT_PUBLIC_SUPABASE_URL) {
    try {
      const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
      const [p, b] = await Promise.all([
        db.from("profiles").select("role,is_suspended").eq("id", id).maybeSingle(),
        email ? db.from("blocked_emails").select("email").eq("email", email.toLowerCase()).maybeSingle() : Promise.resolve({ data: null }),
      ]);
      if (p.data?.role === "user") s = b.data ? "blocked" : p.data.is_suspended ? "suspended" : "ok"; // the team (admin / staff) is never locked out here
    } catch { /* if the check can't run, nobody is locked out by mistake */ }
  }
  acct.set(id, { s, at: Date.now() });
  if (acct.size > 2000) acct.clear();
  return s;
}

/** the maintenance switch is read at most once every few seconds per server instance */
let mnt: { on: boolean; allow: string[]; at: number } = { on: false, allow: [], at: 0 };

export async function middleware(request: NextRequest) {
  // Pages and server actions learn which admin section they belong to from this header.
  const withPath = () => { const h = new Headers(request.headers); h.set("x-path", request.nextUrl.pathname); return h; };
  let response = NextResponse.next({ request: { headers: withPath() } });

  // Keep referral code from ?ref=CODE for 30 days
  const ref = request.nextUrl.searchParams.get("ref");
  if (ref) response.cookies.set("shaheen_ref", ref, { maxAge: 60 * 60 * 24 * 30, path: "/" });


  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return response;
  const remember = wantsRemember(request.cookies.get(REMEMBER_COOKIE)?.value);

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request: { headers: withPath() } });
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, sessionOnly(options, remember)));
          if (ref) response.cookies.set("shaheen_ref", ref, { maxAge: 60 * 60 * 24 * 30, path: "/" });
        },
      },
    },
  );

  const user = await authUser(supabase);
  const path = request.nextUrl.pathname;
  const isPrivate = path.startsWith("/app") || path.startsWith("/admin");

  // «وضع الصيانة»: everyone except the admin team sees only the «قريباً» page
  if (Date.now() - mnt.at > 5000) {
    const { data: row } = await supabase.from("site_content").select("value").eq("key", MAINTENANCE_KEY).maybeSingle();
    const v = row?.value as { on?: boolean; allow?: unknown } | null;
    mnt = { on: v?.on === true, allow: parseAllow(v?.allow), at: Date.now() };
  }
  if (mnt.on && !MAINTENANCE_OPEN.some((p) => path === p || path.startsWith(`${p}/`))) {
    let staff = !!user?.email && mnt.allow.includes(user.email.toLowerCase()); // a tester on the allow list gets in like the team
    if (user && !staff) {
      const { data: me } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
      staff = me?.role === "admin" || me?.role === "staff";
    }
    if (!staff) {
      if (path.startsWith("/api/")) return NextResponse.json({ error: "الموقع تحت الصيانة حالياً." }, { status: 503 });
      const url = request.nextUrl.clone();
      url.pathname = "/maintenance";
      url.search = "";
      return NextResponse.rewrite(url);
    }
  }

  // blocked email → signed out at once with a message outside; suspended account → can browse, but every action (tools, jobs, saving) is refused
  if (user && (isPrivate || path.startsWith("/api/"))) {
    const st = await accountState(user.id, user.email);
    if (st === "blocked") {
      await supabase.auth.signOut().catch(() => {});
      if (path.startsWith("/api/")) { const r = NextResponse.json({ error: "هذا الحساب محظور من الموقع." }, { status: 403 }); response.cookies.getAll().forEach((c) => r.cookies.set(c)); return r; }
      const url = request.nextUrl.clone();
      url.pathname = "/login"; url.search = ""; url.searchParams.set("error", "blocked");
      const r = NextResponse.redirect(url);
      response.cookies.getAll().forEach((c) => r.cookies.set(c));
      return r;
    }
    if (st === "suspended" && !["GET", "HEAD", "OPTIONS"].includes(request.method) && !path.startsWith("/api/auth")) {
      return NextResponse.json({ error: "حسابك موقوف مؤقتاً. تقدر تتصفح الموقع، لكن ما تقدر تستخدم الأدوات. تواصل مع الدعم." }, { status: 403 });
    }
  }
  // the app opens to a visitor without an account on the home page, the tools list and the showcase; everything else asks him to sign in first
  const guestOk = ["/app", "/app/tools", "/app/showcase"].includes(path.replace(/\/$/, "") || "/");
  if (isPrivate && !user && !guestOk) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("next", path + request.nextUrl.search);
    return NextResponse.redirect(url);
  }
  // signed-in visitors skip the landing page and go straight into the app
  if (user && ((path === "/" && !request.nextUrl.searchParams.has("home")) || path === "/login" || path === "/signup" || path === "/welcome")) {
    const url = request.nextUrl.clone();
    url.pathname = "/app";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|brand|icon.png|apple-icon.png|api/stripe/webhook|api/tap/webhook|api/cron|api/webhooks|api/tiktok/media).*)"],
};
