"use client";
import { useState } from "react";
import { ARAB_DIALECTS } from "@/lib/countries";
import { TONES } from "@/lib/voiceMatch";
import { saveVoiceEngine } from "./engineActions";

type Eng = { engine: "gemini" | "elevenlabs"; model: string; map: Record<string, string> };
type V = { id: string; name: string; note?: string; gender?: string };

const MODEL_LABEL: Record<string, string> = { "gemini-3.8-flash-tts": "Gemini 3.8 Flash TTS (الأقوى)", "gemini-3.8-flash-lite-tts": "Gemini 3.8 Flash-Lite TTS (أسرع وأرخص)", "gemini-3.1-flash-tts-preview": "Gemini 3.1 Flash TTS (القديم)" };

/** (306) «محرك الصوت»: who reads the narration, the Gemini model, the Gemini voice behind each registered voice, and a quick listen. */
export function VoiceEngine({ initial, voices, models, gvoices }: { initial: Eng; voices: V[]; models: string[]; gvoices: [string, string, "m" | "f"][] }) {
  const [eng, setEng] = useState<Eng>(initial);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [t, setT] = useState({ text: "هلا والله! تبي تصاميم تشد الانتباه؟ شاهين يسوي لك بوستاتك وفيديوهاتك بدقايق، وبهويتك أنت.", voice: "Charon", dialect: "kuwaiti", tone: "energetic", age: "adult" });
  const [audio, setAudio] = useState("");
  const isF = (v: V) => v.gender === "f" || /نسائي|امرأة|شابة/.test(`${v.name} ${v.note ?? ""}`);
  const gFor = (v: V) => eng.map[v.id] ?? (isF(v) ? "Kore" : "Charon");
  const opt = (g: "m" | "f") => gvoices.filter((x) => x[2] === g).map(([n, d]) => <option key={n} value={n}>{n} · {d}</option>);

  async function save() {
    setBusy(true); setMsg("");
    const r = await saveVoiceEngine(eng);
    setBusy(false);
    setMsg(r.ok ? "✓ انحفظ. الفيديوهات الجديدة بتطلع بهالإعداد (خلال دقيقة)." : r.error ?? "تعذّر الحفظ.");
  }
  async function listen() {
    setBusy(true); setMsg(""); setAudio("");
    const r = await fetch("/api/admin/voice-test", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...t, model: eng.model }) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok || !d.audio) { setMsg(d.error ?? "ما طلع صوت."); return; }
    setAudio(d.audio);
  }
  const chip = (on: boolean) => `rounded-full border px-4 py-2 text-sm font-semibold ${on ? "border-navy-800 bg-navy-800 text-white" : "border-field bg-white"}`;

  return (
    <div className="card flex flex-col gap-4 p-5">
      <div><h2 className="text-lg font-bold">🎙️ محرك الصوت</h2>
        <p className="mt-1 text-[14px] text-muted">مين يقرأ التعليق الصوتي بكل الأدوات. العميل يختار اللهجة ونوع الصوت والنبرة مثل قبل، والمحرك يقرأ بها. إذا Gemini فشل بأي مرة، ElevenLabs يقرأ تلقائياً (احتياط) وما يوقف فيديو العميل.</p></div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setEng({ ...eng, engine: "gemini" })} className={chip(eng.engine === "gemini")}>Gemini (والاحتياط ElevenLabs)</button>
        <button type="button" onClick={() => setEng({ ...eng, engine: "elevenlabs" })} className={chip(eng.engine === "elevenlabs")}>ElevenLabs بس</button>
      </div>
      <label className="flex flex-col gap-1 text-[14px]"><b>نموذج Gemini</b>
        <select value={eng.model} onChange={(e) => setEng({ ...eng, model: e.target.value })} className="field max-w-md bg-white">{models.map((m) => <option key={m} value={m}>{MODEL_LABEL[m] ?? m}</option>)}</select></label>

      <div className="flex flex-col gap-2">
        <b className="text-[14px]">صوت Gemini لكل صوت مسجّل</b>
        <p className="-mt-1 text-[13px] text-subtle">الصوت المسجّل هو اللي يختاره العميل (حسب لهجته ونوعه)، وهون تحدد أي صوت Gemini يقرأ مكانه. اللهجة والعمر يجون من بيانات الصوت المسجّل.</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {voices.map((v) => (
            <label key={v.id} className="flex items-center justify-between gap-2 rounded-xl border border-line bg-white px-3 py-2 text-[14px]">
              <span className="min-w-0 truncate">{v.name}{v.note ? <span className="text-subtle"> · {v.note}</span> : null}</span>
              <select value={gFor(v)} onChange={(e) => setEng({ ...eng, map: { ...eng.map, [v.id]: e.target.value } })} className="rounded-lg border border-line bg-white px-2 py-1 text-[13px]">
                <optgroup label="رجالي">{opt("m")}</optgroup><optgroup label="نسائي">{opt("f")}</optgroup>
              </select>
            </label>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2 rounded-2xl bg-tint p-4">
        <b className="text-[14px]">▶️ اسمع قبل ما تختار (مجاني، ما ينحفظ شي)</b>
        <textarea rows={3} value={t.text} onChange={(e) => setT({ ...t, text: e.target.value })} maxLength={600} className="field bg-white leading-7" data-novoice />
        <div className="flex flex-wrap gap-2 text-[13px]">
          <select value={t.voice} onChange={(e) => setT({ ...t, voice: e.target.value })} className="rounded-lg border border-line bg-white px-2 py-1.5"><optgroup label="رجالي">{opt("m")}</optgroup><optgroup label="نسائي">{opt("f")}</optgroup></select>
          <select value={t.dialect} onChange={(e) => setT({ ...t, dialect: e.target.value })} className="rounded-lg border border-line bg-white px-2 py-1.5">{ARAB_DIALECTS.map(([id, ar]) => <option key={id} value={id}>{ar}</option>)}</select>
          <select value={t.tone} onChange={(e) => setT({ ...t, tone: e.target.value })} className="rounded-lg border border-line bg-white px-2 py-1.5">{TONES.filter(([id]) => id !== "auto").map(([id, l]) => <option key={id} value={id}>{l}</option>)}</select>
          <select value={t.age} onChange={(e) => setT({ ...t, age: e.target.value })} className="rounded-lg border border-line bg-white px-2 py-1.5"><option value="young">شاب</option><option value="adult">عمر متوسط</option><option value="senior">كبير بالعمر</option></select>
          <button type="button" onClick={listen} disabled={busy} className="btn btn-primary px-4 py-1.5 text-[13px] disabled:opacity-50">{busy ? "لحظة..." : "▶ اسمع"}</button>
        </div>
        {audio && <audio src={audio} controls autoPlay className="w-full" />}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={save} disabled={busy} className="btn btn-gold px-6 py-2.5 font-bold disabled:opacity-50">احفظ</button>
        {msg && <span role="status" className="text-sm font-semibold text-navy-900">{msg}</span>}
      </div>
    </div>
  );
}
