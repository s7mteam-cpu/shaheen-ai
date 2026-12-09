"use client";
import { L } from "@/lib/i18n/ui";
import { useMemo, useState, useEffect } from "react";
import { brandLooks, lookMap } from "@/design/brandVariants";
import { useBrandColors } from "@/lib/useBrandColors";
import { LookCard } from "./LookCard";

/** «ألوان هويتك» in any studio: 4 cards (his identity, then 3 changes of it); a click recolours the page colours at once (old → new) */
export function LookRow({ pageColors, onApply }: { pageColors: string[]; onApply: (map: Record<string, string>) => void }) {
  const brand = useBrandColors();
  const looks = useMemo(() => brandLooks(brand), [brand]);
  const [on, setOn] = useState<number | null>(null);
  if (looks.length < 2 || !pageColors.length) return null;
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-[12.5px] text-subtle">{L("الأولى ألوان هويتك، والباقي تغييرات من نفس الهوية. وتحت تقدر تغيّر كل لون لحاله.")}</p>
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {looks.map((v, i) => <LookCard key={v.name} name={i === 0 ? "ألوان هويتك" : v.name} colors={v.colors} on={on === i} onClick={() => { onApply(lookMap(pageColors, v.colors)); setOn(i); }} />)}
      </div>
    </div>
  );
}

/** a colour by its code: type #1A2B3C (or without #); it applies once the code is complete */
export function HexBox({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [t, setT] = useState(value.toUpperCase());
  useEffect(() => { setT(value.toUpperCase()); }, [value]);
  return <input dir="ltr" value={t} maxLength={7} spellCheck={false} aria-label="HEX" className="w-full rounded-md border border-line bg-transparent px-1.5 py-1 text-center font-mono text-[12px]"
    onChange={(e) => { const v = e.target.value.trim(); setT(v); const h = v.startsWith("#") ? v : `#${v}`; if (/^#[0-9a-f]{6}$/i.test(h)) onChange(h.toLowerCase()); }}
    onBlur={() => setT(value.toUpperCase())} />;
}
