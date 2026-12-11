import { NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import { ttReady, creatorInfo, unlinkTikTok } from "@/lib/server/tiktok";
import { ttShown } from "@/lib/server/flags";

/** (345) the TikTok part of the «انشر» box: linked or not, and what his account allows right now (TikTok requires it fresh) */
export async function GET() {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "سجّل دخولك أولاً." }, { status: 401 });
  if (!ttReady() || !(await ttShown())) return NextResponse.json({ shown: false, linked: false });
  try {
    const c = await creatorInfo(user.id);
    return NextResponse.json({ shown: true, linked: !!c, creator: c });
  } catch (e) {
    const m = String((e as Error)?.message ?? "");
    if (/spam_risk|too_many/i.test(m)) return NextResponse.json({ shown: true, linked: true, creator: null, error: "تيك توك موقّف النشر لحسابك مؤقتاً. جرّب بعد شوي." });
    return NextResponse.json({ shown: true, linked: false, error: "انفكّ ربط تيك توك. اربطه من جديد." });
  }
}

/** «فك الربط» */
export async function DELETE() {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "سجّل دخولك أولاً." }, { status: 401 });
  await unlinkTikTok(user.id);
  return NextResponse.json({ ok: true });
}
