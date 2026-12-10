import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { deleteJobs } from "@/lib/server/deleteJobs";

/** (321) «حدّد واحذف»: several of his works at once (up to 100). */
export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "سجّل دخولك أول." }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { ids?: unknown };
  const ids = Array.isArray(b.ids) ? b.ids.map(String) : [];
  const r = await deleteJobs(user.id, ids);
  return NextResponse.json({ ok: r.deleted.length > 0, deleted: r.deleted, busy: r.busy });
}
