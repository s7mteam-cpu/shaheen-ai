import Link from "next/link";
import { Icon } from "@/components/Icon";
import { toolCover } from "@/lib/video";
import { templateIdOf } from "@/lib/toolPairs";
import type { Tool } from "@/lib/defaults";

/** «الأدوات» on the home page: a row of small cards the customer swipes sideways (the tools in the same order as the tools page), ending with «كل الأدوات». */
export function ToolsStrip({ tools, L, aiX = 1, fxMin = 0 }: { tools: Tool[]; L: (s: string) => string; aiX?: number; fxMin?: number }) {
  if (!tools.length) return null;
  return (
    <section aria-labelledby="ts" className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between">
        <h2 id="ts" className="text-[20px] font-bold text-navy-900">{L("الأدوات")}</h2>
        <Link href="/app/tools#tools-top" className="text-sm font-semibold text-navy-700">{L("كل الأدوات")}</Link>
      </div>
      <ul className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] sm:mx-0 sm:px-0 lg:gap-4 items-start [&::-webkit-scrollbar]:hidden">
        {tools.map((t) => {
          const tid = templateIdOf(t.id);
          const pic = toolCover(t) ?? (tid ? toolCover({ id: tid }) : null);
          return (
            <li key={t.id} className="w-[150px] shrink-0 snap-start sm:w-[180px] lg:w-[210px]">
              <Link href={`/app/tools/${t.id}`} className="card flex flex-col overflow-hidden rounded-2xl p-0 transition hover:-translate-y-0.5 hover:border-gold-500">
                <span className="relative block aspect-[4/3] overflow-hidden bg-navy-800 lg:aspect-[16/10]">
                  {pic
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={pic} alt="" loading="lazy" className="h-full w-full object-cover" />
                    : <span className="absolute inset-0 flex items-center justify-center bg-[radial-gradient(circle_at_50%_35%,#1B4C7E,#0A1E36)] text-gold-500"><Icon name={t.icon} size={30} /></span>}
                </span>
                <span className="flex flex-col gap-0.5 px-3 pb-2.5 pt-2">
                  <b title={t.name} className="line-clamp-2 text-[14px] leading-5 text-navy-900 sm:text-[15px]">{t.name}</b>
                  <span className="text-[12px] font-semibold text-[#8a6a2a]">{t.id === "free-montage" && fxMin > t.credit_cost ? `${L("من")} ${fxMin}` : t.id === "real-scenes" ? t.credit_cost * aiX : t.credit_cost} {L("ريشة")}</span>
                </span>
              </Link>
            </li>
          );
        })}
        <li className="w-[110px] shrink-0 snap-start self-stretch sm:w-[130px]">
          <Link href="/app/tools#tools-top" className="card flex h-full min-h-[120px] flex-col items-center justify-center gap-2 rounded-2xl p-3 text-center text-[14px] font-bold text-navy-900 hover:border-gold-500">
            <Icon name="arrow" size={20} className="text-gold-500 ltr:rotate-180" />{L("كل الأدوات")}
          </Link>
        </li>
      </ul>
    </section>
  );
}
