"use client";
import { L } from "@/lib/i18n/ui";
import { PALETTES, onColor, mix } from "@/design/spec";

/** Brand colours in one place: ready palettes, one colour per part, and three sample posts (any field) that change live. No AI, no cost. */
const MORE: { name: string; bg: string; accent: string; ink: string; soft: string }[] = [
  { name: "بنفسجي ملكي", bg: "#2A1B4D", accent: "#D9B45B", ink: "#FFFFFF", soft: "#3A2766" },
  { name: "أخضر غامق", bg: "#0F3D2E", accent: "#E3C26A", ink: "#FFFFFF", soft: "#175040" },
  { name: "بترولي", bg: "#0E3B43", accent: "#F2A65A", ink: "#FFFFFF", soft: "#155260" },
  { name: "خمري", bg: "#4A1626", accent: "#E8C07D", ink: "#FFFFFF", soft: "#5E2033" },
  { name: "رمادي فحمي", bg: "#1F2328", accent: "#4CC2B0", ink: "#F4F6F8", soft: "#2B3037" },
  { name: "كريمي", bg: "#FAF6EE", accent: "#8A5A2B", ink: "#2B2118", soft: "#FFFFFF" },
  { name: "أزرق سماوي", bg: "#EAF3FC", accent: "#1F6FD1", ink: "#0E2238", soft: "#FFFFFF" },
  { name: "وردي دافئ", bg: "#FFF1F0", accent: "#E4572E", ink: "#3A1D1A", soft: "#FFFFFF" },
  { name: "ليموني", bg: "#FFFBE6", accent: "#2F7D32", ink: "#1E2A14", soft: "#FFFFFF" },
  { name: "برتقالي حيوي", bg: "#FF7A1A", accent: "#1B1B1B", ink: "#FFFFFF", soft: "#E86A0D" },
  { name: "بنفسجي فاتح", bg: "#F3EEFF", accent: "#6C3FD1", ink: "#241A3D", soft: "#FFFFFF" },
  { name: "أسود وفضي", bg: "#0B0B0D", accent: "#C9CED6", ink: "#FFFFFF", soft: "#17181B" },
  { name: "أزرق ملكي", bg: "#13296B", accent: "#F4C542", ink: "#FFFFFF", soft: "#1C3A8C" },
  { name: "أزرق ثلجي", bg: "#F2F7FF", accent: "#0B5FFF", ink: "#0A1A33", soft: "#FFFFFF" },
  { name: "أخضر نعناعي", bg: "#E8F7F0", accent: "#12A06B", ink: "#0C2B20", soft: "#FFFFFF" },
  { name: "أخضر زمردي", bg: "#064E3B", accent: "#6EE7B7", ink: "#FFFFFF", soft: "#0B6B52" },
  { name: "تراب وخزامى", bg: "#EFE6DD", accent: "#7B5EA7", ink: "#2A2230", soft: "#FAF6F1" },
  { name: "ذهبي فاخر", bg: "#14110A", accent: "#D4AF37", ink: "#F7F1DF", soft: "#221D10" },
  { name: "فضي أنيق", bg: "#EEF0F3", accent: "#3D4756", ink: "#171B22", soft: "#FFFFFF" },
  { name: "كحلي وبرتقالي", bg: "#0F2740", accent: "#FF7A1A", ink: "#FFFFFF", soft: "#173659" },
  { name: "كحلي ووردي", bg: "#1B1F4B", accent: "#FF6FA1", ink: "#FFFFFF", soft: "#262B66" },
  { name: "أسود وليموني", bg: "#0C0C0C", accent: "#C6F135", ink: "#FFFFFF", soft: "#181818" },
  { name: "أسود وأحمر", bg: "#101010", accent: "#E63946", ink: "#FFFFFF", soft: "#1C1C1C" },
  { name: "أبيض وأسود", bg: "#FFFFFF", accent: "#111111", ink: "#111111", soft: "#F2F2F2" },
  { name: "خوخي", bg: "#FFE9DD", accent: "#E4572E", ink: "#3B1D12", soft: "#FFFFFF" },
  { name: "أصفر مشرق", bg: "#FFD84D", accent: "#1B1B1B", ink: "#1B1B1B", soft: "#FFE790" },
  { name: "عنابي وكريمي", bg: "#6B1F3A", accent: "#F3E3C3", ink: "#FFFFFF", soft: "#82304F" },
  { name: "بحري وأبيض", bg: "#0A3D62", accent: "#60A3D9", ink: "#FFFFFF", soft: "#0F4F7E" },
  { name: "أرجواني", bg: "#4B1D6E", accent: "#F78FB3", ink: "#FFFFFF", soft: "#5E2A87" },
  { name: "زهري وذهبي", bg: "#FCE4EC", accent: "#B8860B", ink: "#3A1F2A", soft: "#FFFFFF" },
  { name: "رمادي دافئ", bg: "#E7E2DC", accent: "#A0522D", ink: "#26211C", soft: "#F6F3EF" },
  { name: "تيل وكريمي", bg: "#0F5257", accent: "#F4E2B8", ink: "#FFFFFF", soft: "#17696F" },
  { name: "كاكي", bg: "#CDC6A5", accent: "#4B5320", ink: "#1E2210", soft: "#E3DEC6" },
  { name: "سماوي وبرتقالي", bg: "#D7F0FA", accent: "#F26B21", ink: "#0B2B3A", soft: "#FFFFFF" },
  { name: "ليلكي", bg: "#EDE7F6", accent: "#512DA8", ink: "#1E1533", soft: "#FFFFFF" },
  { name: "موف وذهبي", bg: "#3B2A4D", accent: "#E6C55F", ink: "#FFFFFF", soft: "#4B3763" },
];
const ALL = [...PALETTES.map((p) => ({ name: p.name, ...p.colors })), ...MORE];

/** colours array of the brand kit: [background, accent, text, cards, …] (the first three are what the design tools read). */
const part = (c: string[], i: number, d: string) => (/^#[0-9a-f]{6}$/i.test(c[i] ?? "") ? c[i] : d);
const PARTS: [string, number][] = [["الخلفية", 0], ["اللون المميز", 1], ["النصوص", 2], ["البطاقات", 3]];

export function BrandColors({ colors, setColors }: { colors: string[]; setColors: (c: string[]) => void }) {
  const bg = part(colors, 0, "#0B2A4A"), accent = part(colors, 1, "#C9A45C"), ink = part(colors, 2, "#FFFFFF");
  const soft = part(colors, 3, mix(bg, ink, 0.1));
  const set = (i: number, v: string) => { const a = [bg, accent, ink, soft, ...colors.slice(4)]; a[i] = v; setColors(a); };
  const pick = (p: { bg: string; accent: string; ink: string; soft: string }) => setColors([p.bg, p.accent, p.ink, p.soft, ...colors.slice(4)]);
  const onAcc = onColor(accent);
  const muted = mix(ink, bg, 0.35);
  const line = mix(bg, ink, 0.18);
  const card = { background: soft, border: `1px solid ${line}` } as const;
  const frame = "relative flex aspect-[4/5] w-[210px] shrink-0 flex-col overflow-hidden rounded-2xl p-4 shadow-sm ring-1 ring-black/10";

  return (
    <div className="flex flex-col gap-3">
      <span className="label">{L("ألوان الهوية")}</span>

      <span className="text-[13px] font-semibold text-muted">{L("لوحات جاهزة")}</span>
      <div className="flex flex-wrap gap-2">
        {ALL.map((p) => {
          const on = p.bg.toLowerCase() === bg.toLowerCase() && p.accent.toLowerCase() === accent.toLowerCase() && p.ink.toLowerCase() === ink.toLowerCase();
          return (
            <button key={p.name} type="button" onClick={() => pick(p)} aria-pressed={on} title={L(p.name)} className={`flex items-center gap-1.5 rounded-full border bg-white py-1 pe-3 ps-1 text-[13px] ${on ? "border-navy-700 ring-2 ring-navy-700/20" : "border-line"}`}>
              <span className="flex overflow-hidden rounded-full">{[p.bg, p.accent, p.ink].map((c, i) => <span key={i} className="h-6 w-4" style={{ background: c }} />)}</span>{L(p.name)}
            </button>
          );
        })}
      </div>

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
