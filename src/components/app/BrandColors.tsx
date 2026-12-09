"use client";
import { L } from "@/lib/i18n/ui";
import { onColor, mix } from "@/design/spec";
import { BRAND_PALETTES, type BrandPal } from "@/design/brandPalettes";
import { useState } from "react";

/** Brand colours in one place: ready palettes (background, accent, text, cards), one colour per part, and three sample posts (any field) that change live. No AI, no cost.
 *  (302) back to the four colours of each palette; the list shows three rows and the rest opens with «المزيد». */
const ALL = BRAND_PALETTES;

/** colours array of the brand kit: [background, accent, text, cards, …] (the first three are what the design tools read). */
const part = (c: string[], i: number, d: string) => (/^#[0-9a-f]{6}$/i.test(c[i] ?? "") ? c[i] : d);
const PARTS: [string, number][] = [["الخلفية", 0], ["اللون المميز", 1], ["النصوص", 2], ["البطاقات", 3]];

export function BrandColors({ colors, setColors }: { colors: string[]; setColors: (c: string[]) => void }) {
  const bg = part(colors, 0, "#0B2A4A"), accent = part(colors, 1, "#C9A45C"), ink = part(colors, 2, "#FFFFFF");
  const soft = part(colors, 3, mix(bg, ink, 0.1));
  const set = (i: number, v: string) => { const a = [bg, accent, ink, soft]; a[i] = v; setColors(a); };
  const pick = (p: BrandPal) => setColors([p.bg, p.accent, p.ink, p.soft]);
  const isOn = (p: BrandPal) => p.bg.toLowerCase() === bg.toLowerCase() && p.accent.toLowerCase() === accent.toLowerCase() && p.ink.toLowerCase() === ink.toLowerCase();
  const [more, setMore] = useState(false); // always folded when he opens the page
  const [first] = useState(() => ALL.find(isOn)?.name); // his own palette stays first, so it shows even when the list is folded
  const shown = first ? [ALL.find((p) => p.name === first)!, ...ALL.filter((p) => p.name !== first)] : ALL;
  const onAcc = onColor(accent);
  const muted = mix(ink, bg, 0.35);
  const line = mix(bg, ink, 0.18);
  const card = { background: soft, border: `1px solid ${line}` } as const;
  const frame = "relative flex aspect-[4/5] w-[210px] shrink-0 flex-col overflow-hidden rounded-2xl p-4 shadow-sm ring-1 ring-black/10";

  return (
    <div className="flex flex-col gap-3">
      <span className="label">{L("ألوان الهوية")}</span>

      <span className="text-[13px] font-semibold text-muted">{L("لوحات جاهزة")}</span>
      <div className={`flex flex-wrap gap-2 p-0.5 ${more ? "" : "max-h-[122px] overflow-hidden"}`}>
        {shown.map((p) => {
          const on = isOn(p);
          return (
            <button key={p.name} type="button" onClick={() => pick(p)} aria-pressed={on} title={L(p.name)} className={`flex items-center gap-1.5 rounded-full border bg-white py-1 pe-3 ps-1 text-[13px] ${on ? "border-navy-700 ring-2 ring-navy-700/20" : "border-line"}`}>
              <span className="flex overflow-hidden rounded-full">{[p.bg, p.accent, p.ink].map((c, i) => <span key={i} className="h-6 w-4" style={{ background: c }} />)}</span>{L(p.name)}
            </button>
          );
        })}
      </div>
      <button type="button" onClick={() => setMore(!more)} className="w-fit rounded-full border border-dashed border-navy-700/40 px-4 py-1.5 text-[13px] font-semibold text-navy-700">{more ? L("أقل ▲") : `${L("المزيد من الألوان")} (${ALL.length}) ▼`}</button>

      <span className="text-[13px] font-semibold text-muted">{L("لون كل جزء")}</span>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {PARTS.map(([name, i]) => (
          <label key={i} className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-line bg-white px-3 py-2.5 text-[14px]">
            {L(name)}
            <input type="color" value={[bg, accent, ink, soft][i]} onChange={(e) => set(i, e.target.value)} aria-label={L(name)} className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent p-0" />
          </label>
        ))}
      </div>

      <span className="text-[13px] font-semibold text-muted">{L("هيك تظهر ألوانك على تصاميمك (عيّنات، جرّب أي لوحة)")}</span>
      <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-2">
        {/* 1: poster */}
        <div className={frame} style={{ background: bg, color: ink }} aria-hidden>
          <span className="absolute -left-10 -top-10 h-32 w-32 rounded-full" style={{ background: soft }} />
          <span className="absolute -bottom-12 -right-12 h-36 w-36 rounded-full" style={{ background: accent, opacity: 0.18 }} />
          <span className="relative w-fit rounded-full px-2.5 py-1 text-[10px] font-bold" style={{ background: accent, color: onAcc }}>{L("عرض خاص")}</span>
          <div className="relative mt-auto flex flex-col gap-2">
            <b className="text-[24px] leading-[1.25]">{L("عنوان قوي")} <span style={{ color: accent }}>{L("يشدّ الانتباه")}</span></b>
            <span className="text-[11px] leading-5" style={{ color: muted }}>{L("سطر قصير يشرح الفكرة بوضوح للعميل.")}</span>
            <span className="mt-1 w-fit rounded-full px-4 py-2 text-[12px] font-bold" style={{ background: accent, color: onAcc }}>{L("تواصل معنا")}</span>
          </div>
        </div>
        {/* 2: list */}
        <div className={frame} style={{ background: bg, color: ink }} aria-hidden>
          <b className="text-[18px] leading-tight">{L("ليش تختارنا؟")}</b>
          <span className="mb-3 mt-1.5 h-1 w-10 rounded-full" style={{ background: accent }} />
          <div className="flex flex-col gap-2">
            {["جودة عالية", "سرعة بالتنفيذ", "أسعار واضحة", "دعم مستمر"].map((t, i) => (
              <div key={t} className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-[11px] font-semibold" style={card}>
                <span className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold" style={{ background: accent, color: onAcc }}>{i + 1}</span>{L(t)}
              </div>
            ))}
          </div>
          <span className="mt-auto text-[10px]" style={{ color: muted }}>www.example.com</span>
        </div>
        {/* 3: quote on the accent colour */}
        <div className={frame} style={{ background: accent, color: onAcc }} aria-hidden>
          <span className="text-[56px] font-black leading-none opacity-40">“</span>
          <b className="text-[19px] leading-[1.45]">{L("الجودة ما تحتاج شرح، تنشاف من أول نظرة.")}</b>
          <div className="mt-auto flex items-center gap-2 rounded-xl px-3 py-2 text-[11px] font-bold" style={{ background: bg, color: ink }}>
            <span className="h-2 w-2 rounded-full" style={{ background: accent }} />{L("اسم نشاطك")}
          </div>
        </div>
      </div>
      <p className="text-[12px] text-subtle">{L("اللي تختاره يُحفظ مع هويتك ويطبّق على كل بوستاتك، والعيّنات مجانية.")}</p>
    </div>
  );
}
