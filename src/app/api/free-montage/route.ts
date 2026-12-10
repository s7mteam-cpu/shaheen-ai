import { toolOffMessage } from "@/lib/toolPause";
import { cleanOcol, cleanOpusCuts, cleanOpusItems, opusWords } from "@/remotion/opusLayerData";
import { NextResponse } from "next/server";
import { teamBriefFor } from "@/lib/server/teamBrief";
import { extraPricing } from "@/lib/server/pricing";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireUser, adminAccess } from "@/lib/server/auth";
import { guardContent } from "@/lib/server/moderation";
import { getFreeEngine } from "@/lib/server/freeEngine";
import { FX_IDS } from "@/lib/fxStyles";
import { cleanEls, cleanAdds } from "@/lib/htmlKit";
import { LIB_FONT_IDS } from "@/lib/fonts";
const CAP_SKINS = ["bold", "punch", "clean", "highlight", "pill", "gradient", "neon", "editorial", "wipe", "weight", "blend", "glitch", "sparks", "squeeze", "texture", "camera", "depth", "slam", "tiktok", "box", "karaoke", "outline", "bounce", "reveal", "shadow3d", "duo", "marker", "zoom"];
import { config } from "@/lib/tools/run";
const SFX_FILE = /^(kit\/[a-z0-9-]+|ui\/[a-z0-9-]+\/[a-z0-9-]+)\.mp3$/; // a sound of our own library, never a path of the customer's choosing

export const maxDuration = 30;
const TOOL = "free-montage";
const clean = (v: unknown, n: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
/** what the customer reads when the worker stops a job (the feathers are already back) */
const WHY: Record<string, string> = {
  FX_NO_VIDEO: "ما قدرنا نقرأ الفيديو. ارفعه مرة ثانية بصيغة MP4.",
  FX_BAD_FILE: "الفيديو المرفوع صورته أقصر من صوته (غالباً انضغط غلط قبل الرفع)، فما كمّلنا عشان ما يطلع الصوت متأخر. ارفعه مرة ثانية.",
  FX_TOO_LONG: "الفيديو أطول من الحد المسموح حالياً.",
  FX_DURATION_MISMATCH: "مدة الفيديو أطول من اللي انحسب سعرها. ارفعه مرة ثانية.",
  FX_NO_SPEECH: "ما لقينا كلام واضح بالفيديو. المونتاج المبتكر يعتمد على كلام المتحدث.",
  FX_NO_PLAN: "ما قدرنا نطلع خطة مونتاج من هذا الفيديو. جرّب وصف أوضح.",
  FX_QUALITY: "الغرافيكس ما طلع بجودة كافية بعد محاولتين، فما سلّمناه.",
  FX_BG_FAILED: "ما قدرنا نغيّر الخلفية هالمرة، فما كمّلنا ورجعت لك ريشك. جرّب مرة ثانية أو بوصف ثاني للخلفية.",
  FX_CUT_FAILED: "خدمة قص المتحدث من الخلفية ما اشتغلت هالمرة، فما كمّلنا. جرّب مرة ثانية أو بدون خيار «ورا المتحدث».",
  FX_CUT_NOKEY: "خيار «ورا المتحدث» غير مفعّل بالنظام حالياً.",
  FX_NO_SOURCE: "ما لقينا المونتاج الأصلي.",
  FX_SOURCE_GONE: "الفيديو الأصلي انحذف بعد مدة الحفظ، فما نقدر نعيد تصديره. ارفعه بمونتاج جديد.",
  FX_EDIT_FAILED: "المصمم ما قدر يطبّق طلبك على هذا المقطع. جرّب صياغة أوضح.",
  FX_CANCELLED: "ألغيت الطلب.",
  WORKER_RESTARTED: "توقف التنفيذ بسبب تحديث بالنظام. ابدأ من جديد.",
};

/** «مونتاج مبتكر»: the customer's own video + his wishes become a job; the video worker listens, plans, writes the graphics layer and draws it over the video. */
export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "سجّل دخولك أولاً." }, { status: 401 });
  const b = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const admin = createAdminClient();
  const { data: tool } = await admin.from("tools").select("credit_cost,is_enabled").eq("id", TOOL).maybeSingle();
  if (!tool?.is_enabled) return NextResponse.json({ error: await toolOffMessage(TOOL) }, { status: 400 });
  // SECURITY: only a file of his own folder in the private uploads bucket (the worker checks again)
  const video = String(b.video ?? "");
  if (!/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(mp4|mov|webm)$/i.test(video) || !video.startsWith(`${user.id}/`) || video.includes("..")) return NextResponse.json({ error: "ارفع الفيديو أولاً." }, { status: 400 });
  const secs = Math.ceil(Number(b.seconds));
  if (!Number.isFinite(secs) || secs < 5) return NextResponse.json({ error: "الفيديو قصير جداً (أقل من 5 ثواني)." }, { status: 400 });
  const eng = await getFreeEngine();
  const maxSeconds = eng.fxMaxMin * 60; // the admin's limit («إعدادات المحرك»)
  if (secs > maxSeconds) return NextResponse.json({ error: `الحد الأقصى حالياً ${eng.fxMaxMin} دقائق للفيديو.` }, { status: 400 });
  // the length the customer chose (30 s … 5 min, never above the admin's limit): a longer file is cut there, and only the cut length is priced
  const lim = Math.floor(Number(b.limit));
  const limit = [30, 60, 120, 180, 240, 300].includes(lim) && lim <= maxSeconds ? lim : 0;
  const bsecs = limit ? Math.min(secs, limit) : secs;
  // one or two ready styles (merged into one look), and/or the customer's own description of the style
  const styles = [...new Set((Array.isArray(b.styles) ? b.styles : [b.style]).map((x) => String(x ?? "")).filter((x) => FX_IDS.includes(x)))].slice(0, 2);
  const styleDesc = clean(b.styleDesc, 3000);
  if (!styles.length && styleDesc.length < 15) return NextResponse.json({ error: "اختر ستايل، أو اكتب وصف الستايل بتفصيل (جملة أو جملتين)." }, { status: 400 });
  const depth = b.depth === "2d" || b.depth === "2.5d" || b.depth === "3d" ? b.depth : "auto";
  const fx = styles[0] ?? "desc";
  const notes = clean(b.notes, 3000);
  const blocked = await guardContent(user.id, `${notes} ${styleDesc}`, TOOL);
  if (blocked) return blocked;
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count: today } = await admin.from("jobs").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("tool_id", TOOL).is("input->>fromJob", null).gte("created_at", since);
  if ((today ?? 0) >= eng.dailyCap && !(await adminAccess())) return NextResponse.json({ error: "وصلت الحد اليومي لعدد المونتاجات، جرّب بكرة." }, { status: 429 });
  const { count: busy } = await admin.from("jobs").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("tool_id", TOOL).in("status", ["queued", "running"]);
  if ((busy ?? 0) >= 1) return NextResponse.json({ error: "عندك مونتاج قيد التنفيذ. انتظر يخلص ثم ابدأ الثاني." }, { status: 429 });
  let colors: string[] = [];
  if (b.useIdentity !== false) {
    const { data: kit } = await admin.from("brand_kits").select("colors").eq("user_id", user.id).maybeSingle();
    colors = ((kit?.colors ?? []) as unknown[]).map((c) => String(c ?? "")).filter((c) => /^#[0-9a-fA-F]{6}$/.test(c)).slice(0, 4);
  }
  // «صور العميل»: up to 3 of his own pictures, each inside his own folder (the worker checks again and re-encodes them)
  const photos = (Array.isArray(b.photos) ? b.photos : []).slice(0, 3).flatMap((x) => {
    const o = (x ?? {}) as Record<string, unknown>, path = String(o.path ?? "");
    return /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(png|jpe?g|webp)$/i.test(path) && path.startsWith(`${user.id}/`) && !path.includes("..") ? [{ path, note: clean(String(o.note ?? "").replace(/[<>`]/g, ""), 80) }] : [];
  });
  // «مقاطعك»: up to 3 of his own video clips, each inside his own folder (the worker checks again and re-encodes them, picture only)
  const myClips = (Array.isArray(b.myClips) ? b.myClips : []).slice(0, 4).flatMap((x) => {
    const o = (x ?? {}) as Record<string, unknown>, path = String(o.path ?? "");
    return /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(mp4|mov|webm)$/i.test(path) && path.startsWith(`${user.id}/`) && !path.includes("..") ? [{ path, note: clean(String(o.note ?? "").replace(/[<>`]/g, ""), 80) }] : [];
  });
  // «فيديو مرجعي»: a video he likes the editing of, inside his own folder (only its style is read)
  const rv = String(b.refVideo ?? "");
  const refVideo = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(mp4|mov|webm)$/i.test(rv) && rv.startsWith(`${user.id}/`) && !rv.includes("..") ? rv : "";
  const hold = [2, 3, 5].includes(Number(b.hold)) ? Number(b.hold) : 0; // «ثبّت آخر لقطة»
  // «موسيقتك»: the customer's own sound file, inside his own folder (the worker checks again and re-encodes it)
  const mf = String(b.musicFile ?? "");
  const musicFile = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(mp3|m4a|wav|ogg|aac|flac|opus)$/i.test(mf) && mf.startsWith(`${user.id}/`) && !mf.includes("..") ? mf : "";
  const noteBlock = [...photos, ...myClips].map((x) => x.note).join(" ").trim();
  if (noteBlock) { const blockedN = await guardContent(user.id, noteBlock, TOOL); if (blockedN) return blockedN; }
  const behind = b.behind === true && eng.fxBehind; // «عناصر ورا المتحدث»: only when the admin offers it
  // «صور مولّدة»: only when the admin offers it; the model is the image tool's own (the admin's choice), never the customer's
  const aiImg = b.aiImages === true && eng.fxImages ? await config("image").catch(() => null) : null;
  const img = aiImg && (aiImg.provider === "google" || aiImg.provider === "fal") && aiImg.model ? { provider: aiImg.provider, model: aiImg.model } : null;
  // «غيّر خلفيتي»: needs the cut-out service and the image tool's model, so it is offered only when the admin offers both
  const bgText = clean(String(b.bg ?? "").replace(/[<>`]/g, ""), 200);
  const bgCfg = bgText.length >= 3 && eng.fxBehind && eng.fxImages ? (aiImg ?? await config("image").catch(() => null)) : null;
  const bgImg = bgCfg && (bgCfg.provider === "google" || bgCfg.provider === "fal") && bgCfg.model ? { provider: bgCfg.provider, model: bgCfg.model } : null;
  if (bgImg) { const blockedB = await guardContent(user.id, bgText, TOOL); if (blockedB) return blockedB; }
  const music = false; // v302: no AI background music (the customer uploads their own); was: !musicFile && b.music === true && eng.fxMusic; // «موسيقى خلفية»: only when the admin offers it (it calls a paid music service)
  // v295: the AI pictures are priced like every AI picture (one price each). The worker draws round(seconds / 8) of them, 1 to 8 per video (see fxflow.mjs).
  // the customer may choose how many pictures (1 to 8, at most one every 4 seconds); otherwise one every 8 seconds
  const maxPics = Math.max(1, Math.min(8, Math.ceil(bsecs / 4)));
  const picCount = img ? Math.max(1, Math.min(maxPics, Number.isInteger(b.picN) ? Number(b.picN) : Math.round(bsecs / 8))) : 0;
  const xp = await extraPricing();
  const picsCost = picCount * xp.ai_image_cost;
  const clips = b.clips === true && !!img; // «لقطات تغطية متحركة»: each picture can become a moving Google clip, priced as «ai_clip_x» pictures
  const clipN = clips ? Math.max(1, Math.min(picCount, Number.isInteger(b.clipN) ? Number(b.clipN) : picCount)) : 0; // how many of the pictures move
  const clipsCost = clipN * xp.fx_clip_cost; // its own price in «أسعار إضافية»
  const cost = Math.ceil((bsecs * tool.credit_cost) / 30) + Math.ceil((bsecs * ((behind || bgImg ? eng.fxBehindCost : 0) + (music ? eng.fxMusicCost : 0))) / 60) + picsCost + clipsCost;
  const input = { kind: "fx", mode: "new", video, seconds: bsecs, ...(limit ? { limit } : {}), notes, fx, styles, depth, ...(styleDesc ? { styleDesc } : {}), captions: b.captions !== false, model: eng.model, ...(eng.fxDesigner === "claude" ? { designer: "claude" } : {}), maxSeconds, ...(eng.fxReview ? { review: true } : {}), ...(behind ? { behind: true, behindUnit: eng.fxBehindCost } : {}), ...(img ? { img, pics: picCount, picUnit: xp.ai_image_cost, ...(clips ? { clipUnit: xp.fx_clip_cost, clipN } : {}) } : {}), ...(clips ? { clips: true } : {}), ...(music ? { music: true } : {}), ...(bgImg ? { bg: bgText, bgImg } : {}), ...(musicFile ? { musicFile } : {}), ...(b.tight === true ? { tight: true } : {}), ...(b.sfx === false ? { sfx: false } : {}), ...(b.moves === false ? { moves: false } : {}), ...(photos.length ? { photos } : {}), ...(myClips.length ? { myClips } : {}), ...(refVideo ? { refVideo } : {}), ...(hold ? { hold } : {}), ...(b.cleanVoice === true ? { cleanVoice: true } : {}), ...(colors.length ? { colors } : {}) };
  Object.assign(input, { team_brief: await teamBriefFor("free-montage", user.id, notes) }); // «فريق التوجيه»
  const { data: job, error } = await admin.from("jobs").insert({ user_id: user.id, tool_id: TOOL, title: (notes || "مونتاج مبتكر").slice(0, 60), status: "queued", progress: 0, input }).select("id").single();
  if (error || !job) return NextResponse.json({ error: "تعذّر بدء المونتاج." }, { status: 500 });
  const { error: payErr } = await admin.rpc("spend_credits", { p_user: user.id, p_amount: cost, p_job: job.id });
  if (payErr) { await admin.from("jobs").delete().eq("id", job.id); return NextResponse.json({ error: "رصيدك ما يكفي." }, { status: 402 }); }
  return NextResponse.json({ jobId: job.id });
}

/** Polled by the page: the step and the progress while the montage is made, then the video. */
export async function GET(req: Request) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "سجّل دخولك أولاً." }, { status: 401 });
  const id = new URL(req.url).searchParams.get("job") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  const admin = createAdminClient();
  const { data: job } = await admin.from("jobs").select("id,status,progress,error,input,output,title").eq("id", id).eq("user_id", user.id).eq("tool_id", TOOL).maybeSingle();
  if (!job) return NextResponse.json({ error: "ما لقينا الطلب." }, { status: 404 });
  if (job.status === "failed" && String(job.error ?? "").startsWith("FX_SYNC")) return NextResponse.json({ status: "failed", error: `وقّفنا المونتاج لأن طول الفيديو تغيّر أثناء التجهيز، وما نسلّم فيديو صوته مو مع صورته. صوّر هذي الرسالة وأرسلها للدعم: [${String(job.error).slice(0, 180)}]` });
  if (job.status === "failed" && String(job.error ?? "").startsWith("FX_CUT_FAILED")) {
    // the customer reads a plain sentence; the admin also sees which step failed and the service's own words
    const isAdmin = !!(await adminAccess());
    return NextResponse.json({ status: "failed", error: WHY.FX_CUT_FAILED + (isAdmin ? ` [للأدمن: ${String(job.error).slice(14, 240)}]` : "") });
  }
  if (job.status === "failed") { const code = String(job.error ?? ""); return NextResponse.json({ status: "failed", error: WHY[code] ?? (/scribe|quota|429/i.test(code) ? "خدمة تفريغ الصوت غير متاحة حالياً. جرّب بعد شوي." : "ما اكتمل المونتاج.") }); }
  if (job.status !== "done") return NextResponse.json({ status: job.status, progress: job.progress ?? 0, step: job.status === "running" ? String(job.title ?? "") : "" });
  const path = String((job.output as { files?: { path?: string }[] } | null)?.files?.[0]?.path ?? "");
  // SECURITY: only a result inside his own folder is ever signed
  if (!path.startsWith(`${user.id}/`) || path.includes("..")) return NextResponse.json({ status: "failed", error: "ما لقينا الفيديو." });
  const [play, dl] = await Promise.all([admin.storage.from("results").createSignedUrl(path, 60 * 60 * 6), admin.storage.from("results").createSignedUrl(path, 60 * 60 * 6, { download: "shaheen-montage.mp4" })]);
  const inp = (job.input ?? {}) as { aspect?: string; cseconds?: number; video?: string; captions?: boolean; colors?: string[]; fxr?: { mine?: unknown[]; spec?: { captions?: string }; capFont?: string; logo?: { path?: string; box?: { x?: number; y?: number; w?: number } } | null; missing?: number; note?: string; review?: { score?: number | null; summary?: string; issues?: number; redone?: number[] } | null; timings?: Record<string, number>; cues?: unknown[]; photos?: { id?: string; path?: string }[]; matte?: string | null; wordsPath?: string; pages?: { a?: number; b?: number; path?: string | null; els?: unknown }[]; pv?: string | null; voice?: string | null; music?: string | null; sfx?: unknown[]; gains?: { sfx?: number; music?: number } } };
  if (new URL(req.url).searchParams.get("studio") === "1") {
    // «استوديو المونتاج»: the saved pieces, the word times and the customer's own video. Every path is checked to sit inside his folder before it is read or signed.
    const mine = (p: unknown): p is string => typeof p === "string" && p.startsWith(`${user.id}/`) && !p.includes("..");
    const fr = inp.fxr;
    if (!fr || !Array.isArray(fr.pages) || !mine(inp.video)) return NextResponse.json({ error: "هذا المونتاج ما ينفتح بالاستوديو." }, { status: 400 });
    const read = async (p: unknown) => { if (!mine(p)) return ""; const r = await admin.storage.from("results").download(p); return r.error ? "" : await r.data.text(); };
    const [srcUrl, wordsTxt, pages, tl] = await Promise.all([
      // the studio plays the montage's own prepared copy when it has one (same cuts, zooms and sound as the result); the uploaded video otherwise
      mine(fr.pv) ? admin.storage.from("results").createSignedUrl(fr.pv, 60 * 60 * 3) : admin.storage.from("uploads").createSignedUrl(inp.video, 60 * 60 * 3),
      read(fr.wordsPath),
      Promise.all(fr.pages.slice(0, 12).map(async (p) => ({ a: Number(p.a) || 0, b: Number(p.b) || 0, html: await read(p.path), els: cleanEls(p.els) }))),
      admin.from("tools").select("edit_cost").eq("id", TOOL).maybeSingle(),
    ]);
    const photos: Record<string, string> = {};
    for (const ph of Array.isArray(fr.photos) ? fr.photos.slice(0, 12) : []) {
      if (!/^(p[1-3]|g[1-9])$/.test(String(ph?.id)) || !mine(ph?.path)) continue;
      const r = await admin.storage.from("results").download(ph.path);
      if (!r.error) photos[String(ph.id)] = `data:image/${ph.path.endsWith(".png") ? "png" : "jpeg"};base64,${Buffer.from(await r.data.arrayBuffer()).toString("base64")}`;
    }
    // «الشعار»: the one already on this montage, and his brand-kit logo to pick (both only from his own folder, signed here)
    const logoPath = mine(fr.logo?.path) ? fr.logo!.path! : "";
    const kitLogo = String((await admin.from("brand_kits").select("logo_url").eq("user_id", user.id).maybeSingle()).data?.logo_url ?? "");
    const signUp = async (p: string) => (mine(p) ? ((await admin.storage.from("uploads").createSignedUrl(p, 60 * 60 * 3)).data?.signedUrl ?? "") : "");
    const logo = logoPath ? { path: logoPath, url: await signUp(logoPath), box: { x: Number(fr.logo?.box?.x ?? 0.85), y: Number(fr.logo?.box?.y ?? 0.09), w: Number(fr.logo?.box?.w ?? 0.18) } } : null;
    const brandLogo = mine(kitLogo) ? { path: kitLogo, url: await signUp(kitLogo) } : null;
    // «معاينة الصوت المباشرة»: his voice alone and the music alone, so the studio plays every sound change live (the effects are played from /sfx)
    const signR = async (p: unknown) => (mine(p) ? ((await admin.storage.from("results").createSignedUrl(p, 60 * 60 * 3)).data?.signedUrl ?? "") : "");
    const [voiceUrl, musicUrl] = await Promise.all([signR(fr.voice), signR(fr.music)]);
    // «مقاطعك» live in the studio: each clip's own file (signed), when the preview video was made without them
    const pvNoMine = (fr as { pvNoMine?: boolean }).pvNoMine === true;
    const mineUrls: Record<string, string> = {};
    if (pvNoMine) for (const m of (Array.isArray(fr.mine) ? fr.mine : []).slice(0, 4)) { const x = (m ?? {}) as { id?: unknown; path?: unknown }; if (typeof x.id === "string" && /^m[1-4]$/.test(x.id)) { const u = await signR(x.path); if (u) mineUrls[x.id] = u; } }
    const matteUrl = mine(fr.matte) ? ((await admin.storage.from("results").createSignedUrl(fr.matte, 60 * 60 * 3)).data?.signedUrl ?? "") : "";
    let words: unknown = []; try { words = JSON.parse(wordsTxt || "[]"); } catch { words = []; }
    return NextResponse.json({ status: "studio", opus: cleanOpusItems((fr as { opus?: unknown }).opus, Number(inp.cseconds) || 1800), ocuts: cleanOpusCuts((fr as { ocuts?: unknown }).ocuts, Number(inp.cseconds) || 1800), title: job.title, aspect: inp.aspect ?? "9:16", seconds: inp.cseconds ?? 0, srcUrl: srcUrl.data?.signedUrl ?? "", pages, words, photos, matteUrl, sound: mine(fr.voice) ? { sfx: Array.isArray(fr.sfx) && fr.sfx.length > 0, list: (Array.isArray(fr.sfx) ? fr.sfx : []).slice(0, 60).flatMap((raw: unknown) => { const x = (raw ?? {}) as { t?: unknown; f?: unknown; k?: unknown; v?: unknown }; const t = Number(x?.t); const f = typeof x?.f === "string" && SFX_FILE.test(x.f) ? x.f : ""; const k = typeof x?.k === "string" && /^(whoosh|pop|ding)$/.test(x.k) ? x.k : ""; return Number.isFinite(t) && (f || k) ? [{ t: Math.round(t * 100) / 100, ...(f ? { f } : { k }), v: Number.isFinite(Number(x?.v)) ? Number(x.v) : 0.3 }] : []; }), music: mine(fr.music), gSfx: Number(fr.gains?.sfx ?? 1), gMusic: Number(fr.gains?.music ?? 1) } : null, hold: [2, 3, 5].includes(Number((fr as { hold?: unknown }).hold)) ? Number((fr as { hold?: unknown }).hold) : 0, logo, brandLogo, voiceUrl, musicUrl, mineUrls, mine: (Array.isArray(fr.mine) ? fr.mine : []).slice(0, 4).flatMap((m: unknown) => { const x = (m ?? {}) as { id?: unknown; s?: unknown; e?: unknown; mode?: unknown; note?: unknown; seconds?: unknown; pos?: unknown; size?: unknown; side?: unknown; motion?: unknown; from?: unknown; phase?: unknown; cx?: unknown; cy?: unknown }; return typeof x.id === "string" && /^m[1-4]$/.test(x.id) && Number.isFinite(Number(x.s)) ? [{ id: x.id, s: Number(x.s), e: Number(x.e), mode: x.mode === "full" ? "full" : "side", pos: String(x.pos ?? x.side ?? "right"), size: String(x.size ?? "m"), motion: String(x.motion ?? "slide"), from: Number(x.from) || 0, phase: Number(x.phase) || 0, cx: Number(x.cx) || 0.5, cy: Number(x.cy) || 0.4, note: String(x.note ?? "").slice(0, 80), seconds: Number(x.seconds) || 4 }] : []; }), captions: inp.captions !== false, capSkin: typeof fr.spec?.captions === "string" ? fr.spec.captions : "", capFont: typeof fr.capFont === "string" ? fr.capFont : "", accent: (Array.isArray(inp.colors) && inp.colors[1]) || "#ffd400", editCost: tl.data?.edit_cost ?? 8 });
  }
  // for the admin only: how long each step took, and what the final screening said
  const adminView = (inp.fxr?.timings || inp.fxr?.review) && (await adminAccess()) ? { timings: inp.fxr?.timings ?? null, review: inp.fxr?.review ?? null } : null;
  return NextResponse.json({ status: "done", adminView, title: job.title, aspect: inp.aspect ?? "9:16", seconds: inp.cseconds ?? 0, cues: Array.isArray(inp.fxr?.cues) ? inp.fxr!.cues!.length : 0, missing: inp.fxr?.missing ?? 0, note: String(inp.fxr?.note ?? "").slice(0, 220), videoUrl: play.data?.signedUrl ?? "", downloadUrl: dl.data?.signedUrl ?? "" });
}

/** «استوديو المونتاج»: the edits become a NEW job (the montage it edits stays as it is). Drawing again with the customer's own edits is free (limited per day); a request in words for one piece costs the tool's edit price. */
export async function PUT(req: Request) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "سجّل دخولك أولاً." }, { status: 401 });
  const b = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const from = String(b.job ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(from)) return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  const admin = createAdminClient();
  const [{ data: tool }, { data: src }] = await Promise.all([
    admin.from("tools").select("edit_cost,is_enabled").eq("id", TOOL).maybeSingle(),
    admin.from("jobs").select("id,title,input").eq("id", from).eq("user_id", user.id).eq("tool_id", TOOL).eq("status", "done").maybeSingle(),
  ]);
  if (!tool?.is_enabled) return NextResponse.json({ error: await toolOffMessage(TOOL) }, { status: 400 });
  const n = Array.isArray((src?.input as { fxr?: { pages?: unknown[] } } | null)?.fxr?.pages) ? (src!.input as { fxr: { pages: unknown[] } }).fxr.pages.length : 0;
  if (!src || !n) return NextResponse.json({ error: "ما لقينا المونتاج." }, { status: 404 });
  // only clean, bounded values travel to the worker (which cleans them again)
  const e = (b.edit && typeof b.edit === "object" ? b.edit : {}) as Record<string, unknown>;
  const chunks: Record<string, { texts: Record<string, string>; hex: Record<string, string>; els: ReturnType<typeof cleanEls>; adds: ReturnType<typeof cleanAdds> }> = {};
  for (const [k, v] of Object.entries(e.chunks && typeof e.chunks === "object" ? (e.chunks as Record<string, unknown>) : {})) {
    const i = Number(k); if (!Number.isInteger(i) || i < 0 || i >= n || !v || typeof v !== "object") continue;
    const o = v as Record<string, unknown>, texts: Record<string, string> = {}, hex: Record<string, string> = {};
    for (const [tk, tv] of Object.entries(o.texts && typeof o.texts === "object" ? (o.texts as Record<string, unknown>) : {}).slice(0, 200)) if (/^t\d{1,3}$/.test(tk) && typeof tv === "string") texts[tk] = clean(tv.replace(/[<>`]/g, ""), 300);
    for (const [hk, hv] of Object.entries(o.hex && typeof o.hex === "object" ? (o.hex as Record<string, unknown>) : {}).slice(0, 12)) if (/^#[0-9a-f]{6}$/i.test(hk) && /^#[0-9a-f]{6}$/i.test(String(hv))) hex[hk] = String(hv);
    chunks[String(i)] = { texts, hex, els: cleanEls(o.els), adds: cleanAdds(o.adds) };
  }
  // «الشعار»: only a picture inside his own folder; undefined = keep, null = remove
  const num = (v: unknown, d: number) => { const x = Number(v); return Number.isFinite(x) ? x : d; };
  let logo: { path: string; box: { x: number; y: number; w: number } } | null | undefined = undefined;
  if (e.logo === null) logo = null;
  else if (e.logo && typeof e.logo === "object") {
    const l = e.logo as { path?: unknown; box?: { x?: unknown; y?: unknown; w?: unknown } };
    if (typeof l.path === "string" && l.path.startsWith(`${user.id}/`) && !l.path.includes("..")) logo = { path: l.path, box: { x: num(l.box?.x, 0.85), y: num(l.box?.y, 0.09), w: num(l.box?.w, 0.18) } };
  }
  // «مقاطعك»: which of his clips he removed, and new seconds for the ones he moved (ids m1…m3 only)
  const mineOff = (Array.isArray(e.mineOff) ? e.mineOff : []).map(String).filter((x) => /^m[1-4]$/.test(x)).slice(0, 4);
  const mineAt: Record<string, { s: number; e: number; pos?: string; size?: string; mode?: string; motion?: string }> = {};
  for (const [k, v] of Object.entries(e.mineAt && typeof e.mineAt === "object" ? (e.mineAt as Record<string, unknown>) : {}).slice(0, 4)) { const o = (v ?? {}) as { s?: unknown; e?: unknown; pos?: unknown; size?: unknown; mode?: unknown; motion?: unknown }; const s0 = Number(o.s), e0 = Number(o.e); if (/^m[1-4]$/.test(k) && Number.isFinite(s0) && Number.isFinite(e0) && e0 > s0 && s0 >= 0 && e0 - s0 <= 60) mineAt[k] = { s: Math.round(s0 * 100) / 100, e: Math.round(e0 * 100) / 100, ...(["left", "right", "center", "top", "bottom", "tl", "tr", "bl", "br"].includes(String(o.pos)) ? { pos: String(o.pos) } : {}), ...(["s", "m", "l"].includes(String(o.size)) ? { size: String(o.size) } : {}), ...(["side", "full"].includes(String(o.mode)) ? { mode: String(o.mode) } : {}), ...(["slide", "orbit", "float"].includes(String(o.motion)) ? { motion: String(o.motion) } : {}) }; }
  const words: Record<string, string> = {};
  for (const [k, v] of Object.entries(e.words && typeof e.words === "object" ? (e.words as Record<string, unknown>) : {}).slice(0, 3000)) if (/^\d{1,5}$/.test(k) && typeof v === "string") words[k] = clean(v.replace(/[<>`]/g, ""), 40);
  const askRaw = (b.ask && typeof b.ask === "object" ? b.ask : null) as Record<string, unknown> | null;
  const askText = askRaw ? clean(askRaw.text, 3000) : "";
  const askChunk = askRaw ? Number(askRaw.chunk) : -1;
  const ask = askText.length >= 4 && Number.isInteger(askChunk) && askChunk >= 0 && askChunk < n ? { chunk: askChunk, text: askText } : null;
  // (313) «حركات وانتقالات Opus»: undefined = keep the ones of the last version
  const oSecs = Number((src.input as { cseconds?: unknown } | null)?.cseconds) || 1800;
  const opusIn = Array.isArray(e.opus) ? cleanOpusItems(e.opus, oSecs) : undefined, ocutsIn = Array.isArray(e.ocuts) ? cleanOpusCuts(e.ocuts, oSecs) : undefined, ocolIn = cleanOcol(e.ocol);
  const blocked = await guardContent(user.id, `${opusIn ? opusWords(opusIn) : ""} ${askText} ${Object.values(chunks).flatMap((c) => [...Object.values(c.texts), ...c.adds.map((x) => `${x.text} ${x.sub ?? ""}`)]).join(" ")} ${Object.values(words).join(" ")}`.slice(0, 6000), TOOL);
  if (blocked) return blocked;
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count: today } = await admin.from("jobs").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("tool_id", TOOL).not("input->>fromJob", "is", null).gte("created_at", since);
  if ((today ?? 0) >= 15) return NextResponse.json({ error: "وصلت الحد اليومي لعدد مرات التصدير من الاستوديو، جرّب بكرة." }, { status: 429 });
  const { count: busy } = await admin.from("jobs").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("tool_id", TOOL).in("status", ["queued", "running"]);
  if ((busy ?? 0) >= 1) return NextResponse.json({ error: "عندك مونتاج قيد التنفيذ. انتظر يخلص." }, { status: 429 });
  const sRaw = (e.sound && typeof e.sound === "object" ? e.sound : null) as Record<string, unknown> | null;
  // «أصوات الاستوديو»: the customer's own list of effects (any removed, any added from the library), checked here and again by the worker
  const srcSecs = Number((src.input as { cseconds?: unknown } | null)?.cseconds) || 1800;
  const sfxEdit = Array.isArray(e.sfxList) ? (e.sfxList as unknown[]).slice(0, 60).flatMap((x) => { const o = (x ?? {}) as Record<string, unknown>; const t = Number(o.t); const f = typeof o.f === "string" && SFX_FILE.test(o.f) ? o.f : ""; const k = typeof o.k === "string" && /^(whoosh|pop|ding)$/.test(o.k) ? o.k : ""; const v = Number(o.v); return Number.isFinite(t) && t >= 0 && t <= srcSecs && (f || k) ? [{ t: Math.round(t * 100) / 100, ...(f ? { f } : { k }), v: Number.isFinite(v) ? Math.min(1, Math.max(0.05, v)) : 0.3 }] : []; }) : null;
  const vol = (v: unknown) => { const x = Number(v); return Number.isFinite(x) ? Math.min(2, Math.max(0, Math.round(x * 100) / 100)) : 1; };
  const input = { kind: "fx", mode: "export", fromJob: from, edit: { chunks, words, ...(opusIn ? { opus: opusIn } : {}), ...(ocutsIn ? { ocuts: ocutsIn } : {}), ...(ocolIn ? { ocol: ocolIn } : {}), ...([0, 2, 3, 5].includes(Number(e.hold)) && e.hold !== undefined ? { hold: Number(e.hold) } : {}), ...(mineOff.length ? { mineOff } : {}), ...(Object.keys(mineAt).length ? { mineAt } : {}), ...(logo !== undefined ? { logo } : {}), captions: e.captions !== false, ...(CAP_SKINS.includes(String(e.capSkin)) ? { capSkin: String(e.capSkin) } : {}), ...(LIB_FONT_IDS.includes(String(e.capFont)) ? { capFont: String(e.capFont) } : {}), ...(sRaw ? { sound: { sfx: vol(sRaw.sfx), music: vol(sRaw.music) } } : {}), ...(sfxEdit ? { sfx: sfxEdit } : {}) }, ...(ask ? { ask } : {}) };
  const { data: job, error } = await admin.from("jobs").insert({ user_id: user.id, tool_id: TOOL, title: String(src.title ?? "مونتاج مبتكر").slice(0, 60), status: "queued", progress: 0, input }).select("id").single();
  if (error || !job) return NextResponse.json({ error: "تعذّر بدء التصدير." }, { status: 500 });
  if (ask) {
    const { error: payErr } = await admin.rpc("spend_credits", { p_user: user.id, p_amount: tool.edit_cost ?? 8, p_job: job.id });
    if (payErr) { await admin.from("jobs").delete().eq("id", job.id); return NextResponse.json({ error: "رصيدك ما يكفي." }, { status: 402 }); }
  }
  return NextResponse.json({ jobId: job.id });
}

/** «إلغاء الطلب»: the customer stops his own waiting or running montage. The feathers come back once (only the request that really changed the job refunds it); the worker sees it and stops. */
export async function DELETE(req: Request) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "سجّل دخولك أولاً." }, { status: 401 });
  const id = new URL(req.url).searchParams.get("job") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  const admin = createAdminClient();
  const { data: changed } = await admin.from("jobs").update({ status: "failed", error: "FX_CANCELLED", updated_at: new Date().toISOString() }).eq("id", id).eq("user_id", user.id).eq("tool_id", TOOL).in("status", ["queued", "running"]).select("id");
  if (!changed?.length) return NextResponse.json({ error: "الطلب خلص أو توقف قبل الإلغاء." }, { status: 409 });
  await admin.rpc("refund_job", { p_job: id });
  return NextResponse.json({ ok: true });
}
