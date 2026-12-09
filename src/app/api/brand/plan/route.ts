import { NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import { makePlan } from "@/lib/server/makePlan";

export const maxDuration = 300;

export async function POST(req: Request) {
  const scope: "week" | "month" = ((await req.json().catch(() => ({}))) as { scope?: string }).scope === "week" ? "week" : "month";
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "سجّل دخولك أولاً." }, { status: 401 });
  const r = await makePlan(user.id, scope);
  if (!r.ok) return NextResponse.json({ error: r.error, ...(r.detail ? { detail: r.detail } : {}) }, { status: r.status });
  return NextResponse.json({ plan: r.plan, analysis: r.analysis, cost: r.cost });
}
