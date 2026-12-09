import { NextResponse } from "next/server";
import sharp from "sharp";
import { requireUser } from "@/lib/server/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export const maxDuration = 60;

type Stock = Record<string, { q: string; ids: number[] }>;

/** (309) «🔄 غيّر الصورة» in the motion studio: another free Pixabay photo for the SAME words the scene asked for. Free; the new picture
 *  takes the old one's place (same file), so the preview shows it at once and «احفظ التعديل كفيديو جديد» puts it in the video. */
export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "سجّل دخولك أولاً." }, { status: 401 });
  const key = process.env.PIXABAY_API_KEY;
  if (!key) return NextResponse.json({ error: "تغيير الصور متوقف حالياً." }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as { job?: unknown; k?: unknown };
  const id = String(b.job ?? ""), k = String(b.k ?? "");
  if (!/^[0-9a-f-]{36}$/.test(id) || !/^p[1-6]$/.test(k)) return NextResponse.json({ error: "طلب غير صحيح." }, { status: 400 });
  const admin = createAdminClient();
  const { data: job } = await admin.from("jobs").select("id,input").eq("id", id).eq("user_id", user.id).maybeSingle();
  const inp = (job?.input ?? {}) as { aspect?: string; gem?: { shots?: Record<string, string>; stockQ?: Stock } };
  const st = inp.gem?.stockQ?.[k], path = inp.gem?.shots?.[k] ?? "";
  if (!job || !st?.q || !path.startsWith(`${user.id}/`) || path.includes("..")) return NextResponse.json({ error: "هالصورة ما تتغير من هنا." }, { status: 400 });
  if ((st.ids?.length ?? 0) >= 30) return NextResponse.json({ error: "جرّبت صور كثيرة لهالمشهد. احفظ اللي عجبك." }, { status: 429 });

  const used = new Set(st.ids ?? []);
  let hit: { id: number; largeImageURL?: string; webformatURL?: string } | undefined;
  for (const page of [1, 2, 3]) {
    const url = `https://pixabay.com/api/?key=${encodeURIComponent(key)}&q=${encodeURIComponent(st.q.slice(0, 90))}&image_type=photo&safesearch=true&per_page=50&page=${page}${inp.aspect === "16:9" ? "&orientation=horizontal" : ""}`;
    const r = await fetch(url, { signal: AbortSignal.timeout(15_000) }).catch(() => null);
    if (!r?.ok) break;
    const hits = ((await r.json())?.hits ?? []) as { id: number; tags?: string; largeImageURL?: string; webformatURL?: string }[];
    hit = hits.find((h) => h?.id && !used.has(h.id) && (h.largeImageURL || h.webformatURL) && !/\b(text|logo|sign|letter|word|font)\b/i.test(String(h.tags ?? "")));
    if (hit || hits.length < 50) break;
  }
  if (!hit) return NextResponse.json({ error: "ما لقينا صور ثانية لنفس الموضوع." }, { status: 404 });
  const src = new URL(hit.largeImageURL || hit.webformatURL!);
  if (src.protocol !== "https:" || !/(^|\.)pixabay\.com$/i.test(src.hostname)) return NextResponse.json({ error: "تعذّر جلب الصورة." }, { status: 502 });
  try {
    const res = await fetch(src, { signal: AbortSignal.timeout(20_000) });
    if (!res.ok) throw new Error(String(res.status));
    const raw = Buffer.from(await res.arrayBuffer());
    if (raw.length > 12_000_000) throw new Error("too big");
    const buf = await sharp(raw).rotate().resize({ width: 1280, height: 1280, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer(); // re-encoded: only a clean picture goes in
    const up = await admin.storage.from("results").upload(path, buf, { contentType: "image/jpeg", upsert: true });
    if (up.error) throw new Error(up.error.message);
    const gem = { ...inp.gem, stockQ: { ...inp.gem!.stockQ, [k]: { q: st.q, ids: [...(st.ids ?? []), hit.id] } } };
    await admin.from("jobs").update({ input: { ...inp, gem } }).eq("id", id).eq("user_id", user.id);
    const signed = (await admin.storage.from("results").createSignedUrl(path, 60 * 60 * 3)).data?.signedUrl ?? "";
    return NextResponse.json({ url: signed ? `${signed}&v=${hit.id}` : "" });
  } catch (e) {
    console.error("swap shot", e);
    return NextResponse.json({ error: "تعذّر تغيير الصورة. جرّب مرة ثانية." }, { status: 502 });
  }
}
