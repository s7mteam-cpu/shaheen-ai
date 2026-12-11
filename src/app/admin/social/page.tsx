import { guardPage } from "@/lib/server/auth";
import { getL } from "@/lib/server/lang";
import { PLATFORMS, flagOn } from "@/lib/server/flags";
import { togglePlatform } from "./actions";

export const dynamic = "force-dynamic";

/** (339) «ربط وسائل التواصل»: each platform shown or hidden for customers. Hidden = its buttons disappear for customers;
 *  full admins still see it (to test). Facebook also needs Meta's approval before customers' links can work. */
export default async function Social() {
  await guardPage("social");
  const L = await getL();
  const rows = await Promise.all(PLATFORMS.map(async (p) => ({ ...p, on: p.soon ? false : await flagOn(p.key, p.dflt) })));
  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <div>
        <h1 className="text-[26px] font-bold text-navy-900">{L("ربط وسائل التواصل")}</h1>
        <p className="mt-1 text-sm text-subtle">{L("أظهر أو أخفِ كل منصة عن العملاء. المخفية تختفي أزرارها عندهم، وانت كإدارة كاملة بتضل تشوفها عشان تجرّب.")}</p>
      </div>
      <div className="flex flex-col gap-3">
        {rows.map((p) => (
          <form key={p.key} action={togglePlatform} className={`card flex flex-wrap items-center justify-between gap-3 p-4 ${p.soon ? "opacity-60" : ""}`}>
            <input type="hidden" name="key" value={p.key} />
            <input type="hidden" name="on" value={p.on ? "0" : "1"} />
            <div className="flex flex-col gap-0.5">
              <b className="text-[15px] text-navy-900">{p.icon} {L(p.name)}</b>
              <span className="text-[12.5px] text-subtle">{L(p.what)}</span>
            </div>
            {p.soon ? <span className="rounded-full bg-tint px-3 py-1 text-[12.5px] font-bold text-subtle">{L("قريباً")}</span>
              : <div className="flex items-center gap-2">
                <span className={`rounded-full px-3 py-1 text-[12.5px] font-bold ${p.on ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900"}`}>{p.on ? L("ظاهر للعملاء") : L("مخفي عن العملاء")}</span>
                <button type="submit" className={`btn px-4 py-2 text-[13px] ${p.on ? "btn-outline" : "btn-gold"}`}>{p.on ? L("أخفِه") : L("أظهره")}</button>
              </div>}
          </form>
        ))}
      </div>
      <p className="rounded-xl bg-amber-50 p-3 text-[12.5px] text-amber-900">{L("فيسبوك: العملاء بيشوفوا الزر، بس الربط والإعلانات ما بيشتغلوا عندهم إلا بعد موافقة ميتا (التحقق من النشاط ومراجعة التطبيق).")}</p>
    </div>
  );
}
