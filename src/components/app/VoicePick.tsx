"use client";
import { useEffect, useRef, useState } from "react";
import { L } from "@/lib/i18n/ui";
import { myDialect } from "@/lib/countries";
import { TONES, VOICE_TYPES, pickVoiceVaried, typeOfVoice, typeToGA, type VoiceItem } from "@/lib/voiceMatch";

/**
 * (322) The customer never sees the voices' names: he picks a kind of voice (man, woman, young man, young woman, older man/woman)
 * and, where the tool takes it, a tone (or «تلقائي»: the tone that fits the post). The dialect comes from his identity.
 * Behind it, one of the registered voices of that kind that speaks his dialect is chosen (a different one now and then).
 * value / onChange stay the voice id, as before, so every tool keeps sending what it sent.
 */
export function VoicePick({ voices, value, onChange, auto = "تلقائي (الأنسب)", dialect, tone, onTone }: { voices: VoiceItem[]; dialect?: string; value: string; onChange: (id: string) => void; auto?: string; tone?: string; onTone?: (t: string) => void }) {
  const [kind, setKind] = useState(() => (value ? typeOfVoice(voices.find((v) => v.id === value)) : "auto"));
  const pick = (t: string) => {
    setKind(t);
    if (t === "auto") { onChange(""); return; }
    const { gender, age } = typeToGA(t);
    const v = pickVoiceVaried(voices, { dialect: dialect || myDialect(), gender, age });
    onChange(v?.id ?? "");
  };
  // a new dialect: the same kind of voice, one that speaks it
  const lastD = useRef(dialect);
  useEffect(() => { if (lastD.current !== dialect) { lastD.current = dialect; if (kind !== "auto") pick(kind); } }, [dialect]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!voices.length) return null;
  const kinds = VOICE_TYPES.filter(([t]) => t === "auto" || voices.some((v) => typeOfVoice(v) === t));
  const chip = (on: boolean) => `rounded-full border px-3.5 py-2 text-[13px] font-semibold transition ${on ? "border-navy-800 bg-navy-800 text-white" : "border-line bg-white text-navy-900 hover:border-gold-500"}`;
  return (
    <div className="flex flex-col gap-3">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-[13px] font-semibold text-subtle">{L("🎙 نوع الصوت")}</legend>
        <div className="flex flex-wrap gap-2">
          {kinds.map(([t, label]) => <button key={t} type="button" aria-pressed={kind === t} onClick={() => pick(t)} className={chip(kind === t)}>{t === "auto" ? L(auto) : L(label)}</button>)}
        </div>
      </fieldset>
      {onTone && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-[13px] font-semibold text-subtle">{L("نبرة الصوت")}</legend>
          <div className="flex flex-wrap gap-2">
            {TONES.map(([t, label]) => <button key={t} type="button" aria-pressed={(tone || "auto") === t} onClick={() => onTone(t)} className={chip((tone || "auto") === t)}>{L(label)}</button>)}
          </div>
        </fieldset>
      )}
    </div>
  );
}
