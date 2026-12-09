import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/server/auth";
import { geminiTts } from "@/lib/providers/google";
import { GEMINI_TTS_MODELS, GEMINI_VOICES, styleFor } from "@/lib/server/gvoice";
import { TONES, withTone } from "@/lib/voiceMatch";
import { ARAB_DIALECTS } from "@/lib/countries";

export const maxDuration = 120;

/** (306) the admin listens to a Gemini voice before choosing it: his text, a voice, a dialect and a tone → WAV (nothing is saved, nothing is charged) */
export async function POST(req: Request) {
  if (!(await requireAdmin("voices"))) return NextResponse.json({ error: "غير مصرّح." }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const text = String(b.text ?? "").trim().slice(0, 600);
  if (text.length < 3) return NextResponse.json({ error: "اكتب جملة للتجربة." }, { status: 400 });
  const voice = GEMINI_VOICES.find((v) => v[0] === b.voice)?.[0] ?? "Charon";
  const model = GEMINI_TTS_MODELS.includes(String(b.model)) ? String(b.model) : GEMINI_TTS_MODELS[0];
  const dialect = ARAB_DIALECTS.some((x) => x[0] === b.dialect) ? String(b.dialect) : "kuwaiti";
  const age = b.age === "young" || b.age === "senior" ? String(b.age) : "adult";
  try {
    const wav = await geminiTts(model, text, voice, styleFor({ id: "test", dialects: [dialect], age }, TONES.some(([t]) => t === b.tone && t !== "auto") ? withTone(undefined, String(b.tone)) : undefined));
    return NextResponse.json({ audio: `data:audio/wav;base64,${wav.toString("base64")}` });
  } catch (e) {
    return NextResponse.json({ error: `ما طلع صوت: ${String(e instanceof Error ? e.message : e).slice(0, 200)}` }, { status: 502 });
  }
}
