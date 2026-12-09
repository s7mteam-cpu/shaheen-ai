import { toolOffMessage } from "@/lib/toolPause";
import { loadStyle } from "@/lib/server/myStyle";
import { NextResponse } from "next/server";
import { extraPricing } from "@/lib/server/pricing";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireUser } from "@/lib/server/auth";
import { guardContent } from "@/lib/server/moderation";
import { cleanColors, FREE_FONTS } from "@/lib/server/freeMotion";
import { cleanEls, cleanPostAdds } from "@/lib/htmlKit";
import { brandLooks } from "@/design/brandVariants";
import { geminiImage } from "@/lib/providers/google";
import { falImages, falRun } from "@/lib/providers/fal";
import { saveFromUrl, saveResult } from "@/lib/providers/storage";
import { config } from "@/lib/tools/run";
import { setUsageCtx } from "@/lib/server/usageCtx";
import { teamBriefFor } from "@/lib/server/teamBrief";

export const maxDuration = 120; // a design with an AI picture draws the picture first
const ASPECTS = ["4:5", "1:1", "9:16", "16:9"];
const DAILY = 40; // designs + edits per customer in 24 hours
const clean = (x: unknown, n: number) => String(x ?? "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, n);
const PHOTO_TOOLS = ["free-post", "free-ad", "free-carousel"];
/** one advertising picture for a design, drawn by whichever provider runs the «صورة» tool. Returns its path in "results" (the customer's own folder). */
async function drawPhoto(userId: string, jobId: string, about: string, aspect: string) {
  const { provider, model } = await config("image");
  const ar = aspect === "16:9" ? "16:9" : aspect === "9:16" ? "4:5" : "1:1";
  const prompt = `Professional, realistic advertising photograph for a social media design about: ${about}. Clean composition with one clear subject, a pleasant calm background with no ruins, no destroyed or damaged buildings and no war scenes, soft studio or natural light, rich colours. Absolutely no text, no letters, no numbers, no logos, no watermarks and no user-interface screenshots anywhere in the picture.`;
  if (provider === "google") { const r = await geminiImage(model, prompt, [], ar === "4:5" ? "4:5" : ar); return saveResult(userId, jobId, r.bytes, r.type, r.type.includes("png") ? "png" : "jpg"); }
  const [url] = falImages(await falRun(model.replace(/\/edit$/, ""), { prompt, num_images: 1, aspect_ratio: ar }));
  if (!url) throw new Error("no image");
  return (await saveFromUrl(userId, jobId, url)).path;
}
/** one full-bleed background for slide i of n of a carousel: abstract and calm, in the customer's colours, no text or people. Returns its path in "results". */
async function drawBackground(userId: string, jobId: string, about: string, aspect: string, i: number, n: number, colors: string) {
  const { provider, model } = await config("image");
  const ar = aspect === "16:9" ? "16:9" : aspect === "9:16" ? "4:5" : aspect === "1:1" ? "1:1" : "4:5";
  const prompt = `A full-bleed atmospheric background for slide ${i + 1} of ${n} of an Instagram carousel about: ${about}. Premium, elegant and calm, ${colors}. Choose ONE refined atmospheric look that suits the topic (for example soft light bokeh, smooth silk folds, blurred city lights, subtle gradient mesh or fine paper texture) and keep exactly the same look, palette and lighting on every slide, only changing the angle or crop. Strictly one single continuous image: no panels, no stripes, no borders, no seams, no frames, no split sections. No text, no letters, no people, no logos, no ruins or damaged buildings. Keep the palette strictly to the colours given (no green, purple or other tints), medium-low contrast with a calm area for text.`;
  if (provider === "google") { const r = await geminiImage(model, prompt, [], ar); return saveResult(userId, jobId, r.bytes, r.type, r.type.includes("png") ? "png" : "jpg"); }
  const [url] = falImages(await falRun(model.replace(/\/edit$/, ""), { prompt, num_images: 1, aspect_ratio: ar }));
  if (!url) throw new Error("no image");
  return (await saveFromUrl(userId, jobId, url)).path;
}
const TOOLS = ["free-post", "free-carousel", "free-ad", "free-invite", "free-card", "free-deck", "free-cv"];
const MAX_SAVES = 40; // free studio saves per design
const num = (v: unknown, d: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(Number(v)) ? Number(v) : d));
type Edits = { photoPos?: { x: number; y: number }; texts: Record<string, string>; hex: Record<string, string>; font?: string; els: ReturnType<typeof cleanEls>; adds?: ReturnType<typeof cleanPostAdds>; logo: { on: boolean; path?: string; box: { x: number; y: number; w: number }; per?: Record<string, { x: number; y: number; w: number; off?: boolean }> } | null };

/** What the studio may change: text pieces by their key, #rrggbb colours, a font of the library, strict element moves, and the customer's own logo. Never code, never a path outside his folder. */
function cleanEdits(raw: unknown, userId: string): Edits {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const texts: Record<string, string> = {};
  for (const [k, v] of Object.entries((o.texts && typeof o.texts === "object" ? o.texts : {}) as Record<string, unknown>).slice(0, 220)) if (/^t\d{1,3}$/.test(k) && typeof v === "string") texts[k] = v.replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 300);
  const hex: Record<string, string> = {};
  for (const [k, v] of Object.entries((o.hex && typeof o.hex === "object" ? o.hex : {}) as Record<string, unknown>).slice(0, 16)) if (/^#[0-9a-f]{6}$/i.test(k) && typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v)) hex[k.toLowerCase()] = v.toLowerCase();
  const lg = (o.logo && typeof o.logo === "object" ? o.logo : null) as Record<string, unknown> | null;
  // the logo's own place on each slide / side (a business card's front and back, a carousel's slides): slide number → box, or off
  const per: Record<string, { x: number; y: number; w: number; off?: boolean }> = {};
  if (lg?.per && typeof lg.per === "object") for (const [k, v] of Object.entries(lg.per as Record<string, Record<string, unknown>>).slice(0, 8)) {
    if (!/^[1-8]$/.test(k) || !v || typeof v !== "object") continue;
    const pn = (x: unknown, d: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(Number(x)) ? Number(x) : d));
    per[k] = { x: pn(v.x, 0.14, 0.03, 0.97), y: pn(v.y, 0.09, 0.03, 0.97), w: pn(v.w, 0.18, 0.06, 0.7), ...(v.off === true ? { off: true } : {}) };
  }
  const bx = (lg?.box && typeof lg.box === "object" ? lg.box : {}) as Record<string, unknown>;
  const path = typeof lg?.path === "string" && lg.path.startsWith(`${userId}/`) && !lg.path.includes("..") && lg.path.length < 300 ? lg.path : undefined;
  return {
    texts, hex, els: cleanEls(o.els).map((e) => (e.f && !FREE_FONTS.includes(e.f) ? { ...e, f: undefined } : e)),
    ...(o.photoPos && typeof o.photoPos === "object" ? { photoPos: { x: Math.round(num((o.photoPos as { x?: unknown }).x, 50, 0, 100)), y: Math.round(num((o.photoPos as { y?: unknown }).y, 50, 0, 100)) } } : {}),
    adds: cleanPostAdds(o.adds).map((x) => (x.font && !FREE_FONTS.includes(x.font) ? { ...x, font: undefined } : x)),
    ...(FREE_FONTS.includes(String(o.font)) ? { font: String(o.font) } : {}),
    logo: lg ? { on: lg.on !== false && !!path, ...(path ? { path } : {}), box: { x: num(bx.x, 0.14, 0.03, 0.97), y: num(bx.y, 0.09, 0.03, 0.97), w: num(bx.w, 0.18, 0.06, 0.7) }, ...(Object.keys(per).length ? { per } : {}) } : null,
  };
}
const uuid = (x: unknown) => (typeof x === "string" && /^[0-9a-f-]{36}$/i.test(x) ? x : "");

/**
 * «بوست / كاروسيل مبتكر». POST starts a new design, or an edit «by words» of a finished one (a new job; the original stays).
 * Everything the worker reads (mode, paths, sizes) is written here by the server; the request only brings the idea and simple choices.
 */
export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "سجّل دخولك أولاً." }, { status: 401 });
  const b = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const admin = createAdminClient();
  const from = uuid(b.from);
  // an edit stays in the tool of the design it edits; a new design names its tool (post or carousel)
  let src: { id: string; title: string | null; tool_id: string; input: unknown; credits_charged?: number | null } | null = null;
  if (from) {
    const r = await admin.from("jobs").select("id,title,tool_id,input,credits_charged").eq("id", from).eq("user_id", user.id).in("tool_id", TOOLS).eq("status", "done").maybeSingle();
    src = r.data;
    if (!src) return NextResponse.json({ error: "التصميم غير موجود." }, { status: 404 });
  }
  // ---- studio save (free): the same design drawn again with the customer's own edits. No AI, nothing charged. ----
  if (src && b.apply !== undefined && b.newPhoto === undefined) { // «🔄 غيّر الصورة» also sends his edits (apply): that request goes to its own branch below
    const inp = (src.input ?? {}) as Record<string, unknown> & { post?: { htmlPath?: string }; saves?: number; edits?: unknown };
    const hp = String(inp.post?.htmlPath ?? "");
    if (!hp.startsWith(`${user.id}/`) || hp.includes("..")) return NextResponse.json({ error: "التصميم غير موجود." }, { status: 404 });
    if ((Number(inp.saves) || 0) >= MAX_SAVES) return NextResponse.json({ error: "وصلت حد الحفظ لهذا التصميم. سوِّ تصميم جديد أو عدّل بالكلام." }, { status: 429 });
    const edits = cleanEdits(b.apply, user.id);
    { const bad = await guardContent(user.id, { text: [...Object.values(edits.texts), ...(edits.adds ?? []).map((x) => x.text)].join(" ") }, "free-post-studio"); if (bad) return bad; }
    // claimed only while it is «done», so two saves at the same moment cannot both start
    const { data: won } = await admin.from("jobs").update({ status: "queued", progress: 0, error: null, input: { ...inp, mode: "restyle", edits, prevEdits: inp.edits ?? null, saves: (Number(inp.saves) || 0) + 1 }, updated_at: new Date().toISOString() }).eq("id", src.id).eq("user_id", user.id).eq("status", "done").select("id");
    if (!won?.length) return NextResponse.json({ error: "التصميم قيد الرسم، لحظات." }, { status: 409 });
    return NextResponse.json({ jobId: src.id, cost: 0 });
  }
  // ---- «🔄 غيّر الصورة» (278): a new AI picture for a finished design (its photo, or one carousel slide's background), by the customer's description.
  //      One price (the unified AI picture price); nothing is charged if the drawing fails. The design is then drawn again with it (free), with his saved edits. ----
  if (src && b.newPhoto !== undefined) {
    const inp = (src.input ?? {}) as Record<string, unknown> & { post?: { htmlPath?: string; photoPath?: string; bgPaths?: string[]; phPaths?: string[] }; aspect?: string; idea?: string; edits?: unknown; colors?: { bg?: string; accent?: string } | null; slides?: number };
    const np = (b.newPhoto ?? {}) as { desc?: unknown; slide?: unknown; upload?: unknown; restore?: unknown; slot?: unknown };
    if (b.apply !== undefined) { const e0 = cleanEdits(b.apply, user.id); const bad = await guardContent(user.id, { text: [...Object.values(e0.texts), ...(e0.adds ?? []).map((x) => x.text)].join(" ") }, "free-post-studio"); if (bad) return bad; }
    const own = (p?: string | null) => !!p && p.startsWith(`${user.id}/`) && !p.includes("..");
    const slide = Math.round(Number(np.slide) || 0); // 0 = the design's photo; 1… = that carousel slide's picture (slot "ph") or background (slot "bg")
    const bgs = Array.isArray(inp.post?.bgPaths) ? inp.post!.bgPaths! : [];
    const phs = Array.isArray(inp.post?.phPaths) ? inp.post!.phPaths! : [];
    const inRange = slide >= 1 && slide <= 8;
    const isPh = inRange && np.slot === "ph" && own(phs[slide - 1]);
    const isBg = !isPh && inRange && np.slot !== "ph" && own(bgs[slide - 1]);
    if (!isBg && !isPh && !own(inp.post?.photoPath)) return NextResponse.json({ error: "هذا التصميم ما فيه صورة بالذكاء الاصطناعي نغيّرها." }, { status: 400 });
    const orig = { origPhoto: (inp as { origPhoto?: string | null }).origPhoto ?? inp.post?.photoPath ?? null, origBg: (inp as { origBg?: string[] }).origBg ?? bgs, origPh: (inp as { origPh?: string[] }).origPh ?? phs };
    const nowAt = isPh ? phs[slide - 1] : isBg ? bgs[slide - 1] : inp.post?.photoPath;
    const put = (path: string) => ({ ...(inp.post ?? {}), ...(isPh ? { phPaths: phs.map((x, i) => (i === slide - 1 ? path : x)) } : isBg ? { bgPaths: bgs.map((x, i) => (i === slide - 1 ? path : x)) } : { photoPath: path }) });
    const newEdits = { ...(b.apply !== undefined ? { edits: cleanEdits(b.apply, user.id) } : {}), saves: (Number((inp as { saves?: number }).saves) || 0) + 1 };
    if ((np.restore === true || np.upload !== undefined) && (Number((inp as { saves?: number }).saves) || 0) >= MAX_SAVES) return NextResponse.json({ error: "وصلت حد الحفظ لهذا التصميم. سوِّ تصميم جديد أو عدّل بالكلام." }, { status: 429 });
    // «↩️ رجّع الصورة الأصلية» (free): the picture the design was first made with
    if (np.restore === true) {
      const back = isPh ? orig.origPh[slide - 1] : isBg ? orig.origBg[slide - 1] : orig.origPhoto;
      if (!own(back)) return NextResponse.json({ error: "ما لقينا الصورة الأصلية." }, { status: 404 });
      if (back === nowAt) return NextResponse.json({ error: "هذي هي الصورة الأصلية أصلاً." }, { status: 400 });
      const post = put(back!);
      const { data: won } = await admin.from("jobs").update({ status: "queued", progress: 0, error: null, input: { ...inp, ...orig, post, mode: "restyle", prevEdits: inp.edits ?? null, prevPost: inp.post ?? null, photoCharge: 0, ...newEdits }, updated_at: new Date().toISOString() }).eq("id", src.id).eq("status", "done").select("id");
      if (!won?.length) return NextResponse.json({ error: "التصميم قيد الرسم، لحظات." }, { status: 409 });
      return NextResponse.json({ jobId: src.id, cost: 0 });
    }
    // «📷 ارفع صورتك»: his own picture replaces the AI one, free, no AI (copied from his uploads into the design's folder)
    const upPath = typeof np.upload === "string" && np.upload.startsWith(`${user.id}/`) && !np.upload.includes("..") && np.upload.length < 300 ? np.upload : "";
    if (np.upload !== undefined) {
      if (!upPath) return NextResponse.json({ error: "الصورة غير صالحة." }, { status: 400 });
      const d = await admin.storage.from("uploads").download(upPath);
      if (d.error || !d.data) return NextResponse.json({ error: "ما قدرنا نقرأ الصورة. ارفعها مرة ثانية." }, { status: 400 });
      const buf = Buffer.from(await d.data.arrayBuffer());
      const kind = d.data.type === "image/png" ? "png" : d.data.type === "image/webp" ? "webp" : d.data.type === "image/jpeg" ? "jpg" : "";
      if (!kind || buf.length > 15_000_000) return NextResponse.json({ error: "الصورة لازم تكون PNG أو JPG أو WEBP وأقل من 15 ميغا." }, { status: 400 });
      const dest = `${user.id}/${src.id}/own-${crypto.randomUUID()}.${kind}`;
      if ((await admin.storage.from("results").upload(dest, buf, { contentType: d.data.type })).error) return NextResponse.json({ error: "ما قدرنا نحفظ الصورة. جرّب مرة ثانية." }, { status: 502 });
      const post = put(dest);
      const { data: won } = await admin.from("jobs").update({ status: "queued", progress: 0, error: null, input: { ...inp, ...orig, post, mode: "restyle", prevEdits: inp.edits ?? null, prevPost: inp.post ?? null, photoCharge: 0, ...newEdits }, updated_at: new Date().toISOString() }).eq("id", src.id).eq("status", "done").select("id");
      if (!won?.length) return NextResponse.json({ error: "التصميم قيد الرسم، لحظات." }, { status: 409 });
      return NextResponse.json({ jobId: src.id, cost: 0 });
    }
    const desc = clean(np.desc, 3000);
    if (desc) { const bad = await guardContent(user.id, { idea: desc }, "free-post-photo"); if (bad) return bad; }
    const { data: imgTool } = await admin.from("tools").select("is_enabled").eq("id", "image").maybeSingle();
    if (!imgTool?.is_enabled) return NextResponse.json({ error: "صور الذكاء الاصطناعي متوقفة حالياً." }, { status: 400 });
    const since = new Date(Date.now() - 24 * 3600_000).toISOString();
    const { count } = await admin.from("jobs").select("id", { count: "exact", head: true }).eq("user_id", user.id).in("tool_id", TOOLS).gte("updated_at", since).not("input->>photoChanges", "is", null);
    if ((Number((inp as { photoChanges?: number }).photoChanges) || 0) >= 20 || (count ?? 0) >= DAILY) return NextResponse.json({ error: "وصلت حد تغيير الصور لهذا اليوم. جرّب بكرة." }, { status: 429 });
    const cost = Math.max(0, (await extraPricing()).ai_image_cost);
    const { data: prof } = await admin.from("profiles").select("credits").eq("id", user.id).maybeSingle();
    if ((prof?.credits ?? 0) < cost) return NextResponse.json({ error: "رصيدك ما يكفي." }, { status: 402 });
    setUsageCtx({ jobId: src.id, userId: user.id, toolId: src.tool_id });
    const about = desc || String(inp.idea ?? "").slice(0, 400);
    const asp = String(inp.aspect ?? "4:5");
    let path: string;
    try {
      if (isBg && src.tool_id !== "free-carousel") path = await drawPhoto(user.id, src.id, `${about} (a full-frame background photo with a calm, uncluttered area where text will be written on top)`, asp); // a post / ad's full background is a real photo
      else if (isBg) {
        const cc = inp.colors;
        path = await drawBackground(user.id, src.id, about, asp, slide - 1, Math.max(slide, Number(inp.slides) || bgs.length || 5), cc?.bg && cc?.accent ? `in the colours ${cc.bg} and ${cc.accent}` : "in refined deep colours");
      } else path = await drawPhoto(user.id, src.id, isPh ? `${about} (picture for slide ${slide} of a carousel)` : about, asp);
    } catch (e) { console.error("free-post new photo", e); return NextResponse.json({ error: "ما قدرنا نرسم الصورة الحين، وما انخصم شي. جرّب مرة ثانية." }, { status: 502 }); }
    const post = put(path);
    // claimed only while it is «done»: the design is drawn again (free) with the new picture and the edits he saved
    const { data: won } = await admin.from("jobs").update({ status: "queued", progress: 0, error: null, input: { ...inp, ...orig, post, mode: "restyle", prevEdits: inp.edits ?? null, prevPost: inp.post ?? null, photoCharge: cost, ...(b.apply !== undefined ? { edits: cleanEdits(b.apply, user.id) } : {}), photoChanges: (Number((inp as { photoChanges?: number }).photoChanges) || 0) + 1 }, updated_at: new Date().toISOString() }).eq("id", src.id).eq("status", "done").select("id");
    if (!won?.length) return NextResponse.json({ error: "التصميم قيد الرسم، لحظات." }, { status: 409 });
    if (cost > 0) {
      const { error: payErr } = await admin.rpc("spend_credits", { p_user: user.id, p_amount: cost, p_job: src.id });
      if (payErr) console.error("free-post new photo charge", payErr.message);
      // spend_credits writes this price on the job: the design keeps its own price (the picture is in the ledger with the job's id)
      else await admin.from("jobs").update({ credits_charged: Math.max(0, Number(src.credits_charged) || 0) }).eq("id", src.id);
    }
    return NextResponse.json({ jobId: src.id, cost });
  }
  const toolId = src ? src.tool_id : TOOLS.includes(String(b.tool)) ? String(b.tool) : "free-post";
  const { data: tool } = await admin.from("tools").select("credit_cost,edit_cost,is_enabled").eq("id", toolId).maybeSingle();
  if (!tool) return NextResponse.json({ error: "الأداة مو مضافة بعد (ملف SQL الخاص بالتحديث v235)." }, { status: 400 });
  if (!tool.is_enabled) return NextResponse.json({ error: await toolOffMessage(toolId) }, { status: 400 });

  const since = new Date(Date.now() - 24 * 3600_000).toISOString();
  const { count } = await admin.from("jobs").select("id", { count: "exact", head: true }).eq("user_id", user.id).in("tool_id", TOOLS).gte("created_at", since);
  if ((count ?? 0) >= DAILY) return NextResponse.json({ error: "وصلت الحد اليومي لهذي الأداة. جرّب بكرة." }, { status: 429 });
  const { count: busy } = await admin.from("jobs").select("id", { count: "exact", head: true }).eq("user_id", user.id).in("tool_id", TOOLS).in("status", ["queued", "running"]);
  if ((busy ?? 0) >= 2) return NextResponse.json({ error: "عندك تصميمين قيد التنفيذ. انتظر لين يخلصون." }, { status: 429 });

  let input: Record<string, unknown>, cost: number, title: string, newId: string | undefined;
  if (src) {
    // edit by words: only the instruction comes from the request; the design, size and identity come from the customer's own finished job
    const hp = String((src.input as { post?: { htmlPath?: string } } | null)?.post?.htmlPath ?? "");
    if (!hp.startsWith(`${user.id}/`) || hp.includes("..")) return NextResponse.json({ error: "التصميم غير موجود." }, { status: 404 });
    const instruction = clean(b.instruction, 3000);
    if (instruction.length < 3) return NextResponse.json({ error: "اكتب التعديل المطلوب." }, { status: 400 });
    { const bad = await guardContent(user.id, { instruction }, "free-post-edit"); if (bad) return bad; }
    input = { kind: "post", mode: "edit", fromJob: src.id, instruction };
    cost = Math.max(0, tool.edit_cost ?? 3);
    title = `تعديل: ${String(src.title ?? "تصميم مبتكر")}`.slice(0, 80);
  } else {
    const idea = clean(b.idea, toolId === "free-cv" || toolId === "free-deck" ? 4000 : 3000);
    if (idea.length < 10) return NextResponse.json({ error: "اكتب فكرتك بتفصيل أكثر (جملتين على الأقل)." }, { status: 400 });
    { const bad = await guardContent(user.id, { idea }, "free-post"); if (bad) return bad; }
    const card = toolId === "free-card"; // a business card: fixed print size, two sides (front + back), one price
    const deck = toolId === "free-deck", cvTool = toolId === "free-cv"; // a presentation: wide slides, 4 to 8. A CV: one A4 page.
    const aspect = card ? "card" : deck ? "16:9" : cvTool ? "a4" : ASPECTS.includes(String(b.aspect)) ? String(b.aspect) : "4:5";
    const slides = card ? 2 : deck ? Math.min(8, Math.max(4, Math.round(Number(b.slides)) || 6)) : cvTool ? 1 : toolId === "free-carousel" ? Math.min(8, Math.max(3, Math.round(Number(b.slides)) || 5)) : 1;
    // the customer's own identity (colours, font, logo, name) is read by the server from his brand kit, never from the request
    const { data: kit } = b.useBrand === false || toolId === "free-invite" || toolId === "free-cv" ? { data: null } // an invitation is personal: the business identity stays out of it
      : await admin.from("brand_kits").select("business_name,colors,font,logo_url,handle,instagram").eq("user_id", user.id).maybeSingle();
    const cols = ((kit?.colors ?? []) as unknown[]).map((c) => String(c ?? "")).filter((c) => /^#[0-9a-fA-F]{6}$/.test(c));
    const logo = String(kit?.logo_url ?? "");
    input = {
      kind: "post", mode: "new", idea, aspect, slides,
      brand: { name: clean(kit?.business_name, 60), contact: clean(kit?.handle, 60), instagram: clean(kit?.instagram, 120) }, // contact = his phone / handle from the brand kit, written into the design as it is
      // «ألوان هالتصميم» (287): his identity as saved (0), or one nearby look of the same brand, worked out here from his own brand kit
      ...((() => {
        // (302) the content plan's own colours («لون أختاره»): checked hex only; his logo, name and contact still come from his kit
        const own = (b.colors ?? null) as { bg?: unknown; accent?: unknown; ink?: unknown; soft?: unknown } | null;
        const hx = (v: unknown) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : "");
        if (own && hx(own.bg) && hx(own.accent) && hx(own.ink)) return { colors: cleanColors({ bg: hx(own.bg), accent: hx(own.accent), text: hx(own.ink) }), helpers: hx(own.soft) ? { soft: hx(own.soft) } : {} };
        if (cols.length < 2) return { colors: null, helpers: null };
        const vi = Math.round(Number(b.variant) || 0);
        const v = vi > 0 ? brandLooks(cols)[vi] : undefined;
        if (v) return { colors: cleanColors({ bg: v.colors.bg, accent: v.colors.accent, text: v.colors.ink }), helpers: { soft: v.colors.soft, ...(cols[4] ? { a2: cols[4] } : {}), ...(cols[5] ? { hl: cols[5] } : {}) }, variant: v.name };
        // (287) the palette's helpers: cards, a second accent and a light helper (only #rrggbb, from his own brand kit)
        return { colors: cleanColors({ bg: cols[0], accent: cols[1], text: cols[2] ?? "#FFFFFF" }), helpers: { ...(cols[3] ? { soft: cols[3] } : {}), ...(cols[4] ? { a2: cols[4] } : {}), ...(cols[5] ? { hl: cols[5] } : {}) } };
      })()),
      font: FREE_FONTS.includes(String(kit?.font)) ? String(kit?.font) : "Cairo",
      logoPath: b.useLogo !== false && logo.startsWith(`${user.id}/`) && !logo.includes("..") ? logo : null,
    };
    cost = Math.max(0, tool.credit_cost) * (card ? 1 : slides);
    title = idea.slice(0, 80);
    input.team_brief = await teamBriefFor(toolId, user.id, idea); // «فريق التوجيه»: the field, the skills of this tool and «تعليماتي»; the worker reads it
    if (b.useStyle !== false) { const st = await loadStyle(user.id); if (st) input.style = st; } // «أسلوبي»: his taste, reference pictures and video (his own files, read by the server)
    // «صورة للتصميم» (بوست وإعلان فقط): the customer's own uploaded picture, or one drawn now by the image tool (its price is added)
    if (PHOTO_TOOLS.includes(toolId) && b.photo === "upload") {
      const pp = String(b.photoPath ?? "");
      if (!pp.startsWith(`${user.id}/`) || pp.includes("..")) return NextResponse.json({ error: "ارفع الصورة مرة ثانية." }, { status: 400 });
      input.photoSrc = { bucket: "uploads", path: pp };
    } else if (PHOTO_TOOLS.includes(toolId) && b.photo === "ai") {
      const desc = clean(b.photoDesc, 400);
      if (desc) { const bad = await guardContent(user.id, { idea: desc }, "free-post-photo"); if (bad) return bad; }
      const { data: imgTool } = await admin.from("tools").select("credit_cost,is_enabled").eq("id", "image").maybeSingle();
      if (!imgTool?.is_enabled) return NextResponse.json({ error: "صور الذكاء الاصطناعي متوقفة حالياً. جرّب بدون صورة أو ارفع صورتك." }, { status: 400 });
      cost += Math.max(0, (await extraPricing()).ai_image_cost); // one price for every AI picture (admin → الأدوات → أسعار إضافية)
      const { data: prof } = await admin.from("profiles").select("credits").eq("id", user.id).maybeSingle();
      if ((prof?.credits ?? 0) < cost) return NextResponse.json({ error: "رصيدك ما يكفي." }, { status: 402 });
      newId = crypto.randomUUID();
      setUsageCtx({ jobId: newId, userId: user.id, toolId });
      try { input.photoSrc = { bucket: "results", path: await drawPhoto(user.id, newId, desc || idea.slice(0, 400), aspect) }; }
      catch (e) { console.error("free-post photo", e); return NextResponse.json({ error: "ما قدرنا نرسم الصورة الحين، وما انخصم شي. جرّب مرة ثانية أو ارفع صورتك." }, { status: 502 }); }    } else if ((toolId === "free-post" || toolId === "free-ad") && b.photo === "full") {
      // «🌄 خلفية كاملة والنص فوقها» (287, post / ad): one real photo fills the whole design and the texts sit on it; one AI picture price
      const desc = clean(b.photoDesc, 400);
      if (desc) { const bad = await guardContent(user.id, { idea: desc }, "free-post-photo"); if (bad) return bad; }
      const { data: imgTool } = await admin.from("tools").select("is_enabled").eq("id", "image").maybeSingle();
      if (!imgTool?.is_enabled) return NextResponse.json({ error: "صور الذكاء الاصطناعي متوقفة حالياً. جرّب بدون صورة أو ارفع صورتك." }, { status: 400 });
      cost += Math.max(0, (await extraPricing()).ai_image_cost);
      const { data: prof } = await admin.from("profiles").select("credits").eq("id", user.id).maybeSingle();
      if ((prof?.credits ?? 0) < cost) return NextResponse.json({ error: "رصيدك ما يكفي." }, { status: 402 });
      newId = crypto.randomUUID();
      setUsageCtx({ jobId: newId, userId: user.id, toolId });
      try { input.bgSrc = [await drawPhoto(user.id, newId, `${desc || idea.slice(0, 400)} (a full-frame background photo with a calm, uncluttered area where text will be written on top)`, aspect)]; }
      catch (e) { console.error("free-post full photo", e); return NextResponse.json({ error: "ما قدرنا نرسم الصورة الحين، وما انخصم شي. جرّب مرة ثانية أو ارفع صورتك." }, { status: 502 }); }
    } else if (toolId === "free-carousel" && b.photo === "slides" && Array.isArray(b.slidePics)) {
      // «صور الشرائح» (286): for each slide he chose, a picture inside the design (ph) or a full background (bg); one price each; nothing is charged if any fails
      const nS = Number(input.slides) || 5;
      const picks = Array.from({ length: nS }, (_, i) => { const v = (b.slidePics as unknown[])[i]; return v === "ph" || v === "bg" ? v : ""; });
      const nPics = picks.filter(Boolean).length;
      if (nPics) {
        const desc = clean(b.photoDesc, 400);
        if (desc) { const bad = await guardContent(user.id, { idea: desc }, "free-post-photo"); if (bad) return bad; }
        const { data: imgTool } = await admin.from("tools").select("is_enabled").eq("id", "image").maybeSingle();
        if (!imgTool?.is_enabled) return NextResponse.json({ error: "صور الذكاء الاصطناعي متوقفة حالياً. جرّب بدون صور." }, { status: 400 });
        cost += Math.max(0, (await extraPricing()).ai_image_cost) * nPics;
        const { data: prof } = await admin.from("profiles").select("credits").eq("id", user.id).maybeSingle();
        if ((prof?.credits ?? 0) < cost) return NextResponse.json({ error: "رصيدك ما يكفي." }, { status: 402 });
        newId = crypto.randomUUID();
        setUsageCtx({ jobId: newId, userId: user.id, toolId });
        const cc = input.colors as { bg?: string; accent?: string } | null;
        const colorsTxt = cc?.bg && cc?.accent ? `in the colours ${cc.bg} and ${cc.accent}` : "in refined deep colours";
        const about = desc || idea.slice(0, 400);
        try {
          const paths = await Promise.all(picks.map((k, i) => (k === "ph" ? drawPhoto(user.id, newId!, `${about} (picture for slide ${i + 1} of ${nS} of a carousel)`, aspect) : k === "bg" ? drawBackground(user.id, newId!, about, aspect, i, nS, colorsTxt) : Promise.resolve(""))));
          if (picks.includes("ph")) input.phSrc = paths.map((x, i) => (picks[i] === "ph" ? x : ""));
          if (picks.includes("bg")) input.bgSrc = paths.map((x, i) => (picks[i] === "bg" ? x : ""));
        } catch (e) { console.error("free-post slide pictures", e); return NextResponse.json({ error: "ما قدرنا نرسم الصور الحين، وما انخصم شي. جرّب مرة ثانية أو بدون صور." }, { status: 502 }); }
      }
    } else if (toolId === "free-carousel" && b.photo === "bg") {
      // «خلفيات كاملة بالذكاء الاصطناعي»: one background per slide, one price each; nothing is charged if any of them fails
      const desc = clean(b.photoDesc, 400);
      if (desc) { const bad = await guardContent(user.id, { idea: desc }, "free-post-photo"); if (bad) return bad; }
      const { data: imgTool } = await admin.from("tools").select("credit_cost,is_enabled").eq("id", "image").maybeSingle();
      if (!imgTool?.is_enabled) return NextResponse.json({ error: "صور الذكاء الاصطناعي متوقفة حالياً. جرّب بدون خلفيات." }, { status: 400 });
      const nBg = Number(input.slides) || 5;
      cost += Math.max(0, (await extraPricing()).ai_image_cost) * nBg;
      const { data: prof } = await admin.from("profiles").select("credits").eq("id", user.id).maybeSingle();
      if ((prof?.credits ?? 0) < cost) return NextResponse.json({ error: "رصيدك ما يكفي." }, { status: 402 });
      newId = crypto.randomUUID();
      setUsageCtx({ jobId: newId, userId: user.id, toolId });
      const cc = input.colors as { bg?: string; accent?: string } | null;
      const colorsTxt = cc?.bg && cc?.accent ? `in the colours ${cc.bg} and ${cc.accent}` : "in refined deep colours";
      try {
        const paths = await Promise.all(Array.from({ length: nBg }, (_, i) => drawBackground(user.id, newId!, desc || idea.slice(0, 400), aspect, i, nBg, colorsTxt)));
        input.bgSrc = paths;
      } catch (e) { console.error("free-post backgrounds", e); return NextResponse.json({ error: "ما قدرنا نرسم الخلفيات الحين، وما انخصم شي. جرّب مرة ثانية أو بدون خلفيات." }, { status: 502 }); }
    }
  }

  const { data: job, error } = await admin.from("jobs").insert({ ...(newId ? { id: newId } : {}), user_id: user.id, tool_id: toolId, title, status: "queued", progress: 0, input }).select("id").single();
  if (error || !job) return NextResponse.json({ error: "تعذّر إنشاء الطلب." }, { status: 500 });
  if (cost > 0) {
    const { error: payErr } = await admin.rpc("spend_credits", { p_user: user.id, p_amount: cost, p_job: job.id });
    if (payErr) {
      await admin.from("jobs").delete().eq("id", job.id);
      return NextResponse.json({ error: payErr.message.includes("INSUFFICIENT") ? "رصيدك من الريش ما يكفي." : "تعذّر خصم الرصيد." }, { status: 402 });
    }
  }
  return NextResponse.json({ jobId: job.id, cost });
}

/** Progress of one of the customer's own designs, and the pictures when it is ready. */
export async function GET(req: Request) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "سجّل دخولك أولاً." }, { status: 401 });
  const id = uuid(new URL(req.url).searchParams.get("job"));
  if (!id) return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  const admin = createAdminClient();
  const { data: job } = await admin.from("jobs").select("id,tool_id,status,progress,input,output,title,error").eq("id", id).eq("user_id", user.id).in("tool_id", TOOLS).maybeSingle();
  if (!job) return NextResponse.json({ error: "ما لقينا الطلب." }, { status: 404 });
  if (job.status === "failed") return NextResponse.json({ status: "failed", error: "ما قدرنا نكمل هذا التصميم، ورجّعنا لك الريش. جرّب تكتب الفكرة بشكل أبسط." });
  if (job.status !== "done") return NextResponse.json({ status: job.status, progress: job.progress ?? 0 });
  const out = (job.output ?? {}) as { files?: { path: string; type?: string }[]; expired?: boolean };
  if (out.expired) return NextResponse.json({ status: "expired" });
  const okPath = (p: string) => p.startsWith(`${user.id}/`) && !p.includes("..");
  const paths = (out.files ?? []).filter((f) => f.type !== "application/pdf").map((f) => String(f.path)).filter(okPath);
  const pdfPath = (out.files ?? []).filter((f) => f.type === "application/pdf").map((f) => String(f.path)).filter(okPath)[0];
  const pdfUrl = pdfPath ? (await admin.storage.from("results").createSignedUrl(pdfPath, 60 * 60 * 3, { download: true })).data?.signedUrl ?? "" : "";
  const [view, down] = await Promise.all([
    paths.length ? admin.storage.from("results").createSignedUrls(paths, 60 * 60 * 3) : Promise.resolve({ data: [] }),
    paths.length ? admin.storage.from("results").createSignedUrls(paths, 60 * 60 * 3, { download: true }) : Promise.resolve({ data: [] }),
  ]);
  const { data: tool } = await admin.from("tools").select("edit_cost").eq("id", job.tool_id).maybeSingle();
  const inp = (job.input ?? {}) as { aspect?: string; idea?: string; slides?: number; logoPath?: string | null; saves?: number; post?: { htmlPath?: string }; edits?: Edits | null };
  const mine = (p?: string | null) => !!p && p.startsWith(`${user.id}/`) && !p.includes("..");
  const htmlUrl = mine(inp.post?.htmlPath) ? (await admin.storage.from("results").createSignedUrl(inp.post!.htmlPath!, 60 * 60 * 3)).data?.signedUrl ?? "" : "";
  // the logo the design shows now: the studio's choice if there is one, otherwise the brand-kit logo it was made with
  const ed = inp.edits ?? null;
  const lp = ed?.logo ? (ed.logo.on && mine(ed.logo.path) ? ed.logo.path! : "") : mine(inp.logoPath) ? inp.logoPath! : "";
  const php = (inp.post as { photoPath?: string } | undefined)?.photoPath;
  const photoUrl = mine(php) ? (await admin.storage.from("results").createSignedUrl(php!, 60 * 60 * 3)).data?.signedUrl ?? "" : "";
  // the carousel's own pictures, so the studio preview shows them (backgrounds bgN, pictures inside the design phN)
  const signList = async (l?: string[]) => Promise.all((l ?? []).slice(0, 8).map(async (x) => (mine(x) ? (await admin.storage.from("results").createSignedUrl(x, 60 * 60 * 3)).data?.signedUrl ?? "" : "")));
  const pst = (inp.post ?? {}) as { bgPaths?: string[]; phPaths?: string[] };
  const [bgUrls, phUrls] = await Promise.all([signList(pst.bgPaths), signList(pst.phPaths)]);
  const logoUrl = lp ? (await admin.storage.from("uploads").createSignedUrl(lp, 60 * 60 * 3)).data?.signedUrl ?? "" : "";
  return NextResponse.json({
    status: "done", title: job.title, aspect: inp.aspect ?? "4:5", editCost: tool?.edit_cost ?? 3, redrawFailed: (job as { error?: string | null }).error === "RESTYLE_FAILED",
    // «🔄 غيّر الصورة»: the design has an AI picture (or carousel backgrounds) the customer can change, and the price of one picture
    photoBack: (() => { const o = inp as { origPhoto?: string | null; origBg?: string[]; origPh?: string[]; post?: { photoPath?: string; bgPaths?: string[]; phPaths?: string[] } }; const bp = o.post?.bgPaths ?? [], pp = o.post?.phPaths ?? []; return { photo: !!o.origPhoto && mine(o.origPhoto) && o.origPhoto !== o.post?.photoPath, bg: (o.origBg ?? []).map((x, i) => !!x && mine(x) && x !== bp[i]), ph: (o.origPh ?? []).map((x, i) => !!x && mine(x) && x !== pp[i]) }; })(),
    bgUrls, phUrls,
    // «صورة لكل شريحة»: what each slide carries (a picture inside the design, a full background, or none)
    slidePics: Array.from({ length: Math.min(8, Math.max(1, Math.round(Number(inp.slides) || 1))) }, (_, i) => (mine(((inp.post as { phPaths?: string[] } | undefined)?.phPaths ?? [])[i]) ? "ph" : mine(((inp.post as { bgPaths?: string[] } | undefined)?.bgPaths ?? [])[i]) ? "bg" : "")),
    bgSlides: ((inp.post as { bgPaths?: string[] } | undefined)?.bgPaths ?? []).filter((x) => mine(x)).length, photoCost: Math.max(0, (await extraPricing()).ai_image_cost),
    slides: Math.min(8, Math.max(1, Math.round(Number(inp.slides) || 1))), htmlUrl, pdfUrl, photoUrl, savesLeft: Math.max(0, MAX_SAVES - (Number(inp.saves) || 0)),
    edits: ed ? { texts: ed.texts ?? {}, hex: ed.hex ?? {}, font: ed.font ?? null, els: ed.els ?? [], adds: ed.adds ?? [], photoPos: ed.photoPos ?? null } : null,
    logo: lp && logoUrl ? { path: lp, url: logoUrl, box: ed?.logo?.box ?? { x: 0.14, y: 0.09, w: 0.18 }, per: ed?.logo?.per ?? {} } : null,
    images: paths.map((_, i) => ({ url: view.data?.[i]?.signedUrl ?? "", download: down.data?.[i]?.signedUrl ?? "" })).filter((x) => x.url),
  });
}
