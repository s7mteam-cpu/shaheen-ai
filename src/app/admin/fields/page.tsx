import Link from "next/link";
import { guardPage } from "@/lib/server/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { getL } from "@/lib/server/lang";
import { INDUSTRIES, customField } from "@/design/industries";
import { FIELD_IDENTITIES, identitiesOf } from "@/design/fieldIdentities";

export const dynamic = "force-dynamic";

/** «المجالات»: every field, how many identities and posts it has, and how many customers are in it. */
export default async function Fields() {
  const L = await getL();
  await guardPage("fields");
  const { data } = await createAdminClient().from("brand_kits").select("industry").limit(20000);
  const byField: Record<string, number> = {};
  let own = 0;
  for (const k of (data ?? []) as { industry: string | null }[]) {
    if (!k.industry) continue;
    if (customField(k.industry)) own++; else byField[k.industry] = (byField[k.industry] ?? 0) + 1;
  }
  const groups = [...new Set(INDUSTRIES.filter((i) => i.id !== "other").map((i) => i.group))];
  const withIdentity = new Set(FIELD_IDENTITIES.map((x) => x.field)).size;
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">{L("المجالات")}</h1>
        <p className="mt-1 text-[14px] leading-7 text-subtle">{L(`لكل مجال هويات، ولكل هوية بوستاتها. العميل ياخذ هوية واحدة من مجاله (الأقل استخداماً). مجالات لها هويات الآن: ${withIdentity} من ${INDUSTRIES.length - 1}. عملاء كتبوا مجالهم بأنفسهم: ${own}.`)}</p>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-line bg-white">
        <table className="w-full min-w-[640px] text-[14px]">
          <thead className="bg-tint text-navy-900"><tr><th className="p-3 text-start">{L("المجال")}</th><th className="p-3 text-center">{L("الهويات")}</th><th className="p-3 text-center">{L("البوستات")}</th><th className="p-3 text-center">{L("العملاء")}</th></tr></thead>
          <tbody>
            {groups.map((g) => [
              <tr key={g} className="bg-canvas"><td colSpan={4} className="px-3 py-2 text-[13px] font-bold text-subtle">{L(g)}</td></tr>,
              ...INDUSTRIES.filter((i) => i.group === g && i.id !== "other").map((i) => {
                const ids = identitiesOf(i.id);
                return (
                  <tr key={i.id} className="border-t border-line">
                    <td className="p-3 font-semibold text-navy-900"><Link href={`/admin/fields/${i.id}`} className="underline-offset-2 hover:underline">{L(i.label)}</Link></td>
                    <td className="p-3 text-center font-latin">{ids.length || "—"}</td>
                    <td className="p-3 text-center font-latin">{ids.reduce((n, x) => n + x.posts.length, 0) || "—"}</td>
                    <td className="p-3 text-center font-latin">{byField[i.id] ?? 0}</td>
                  </tr>
                );
              }),
            ])}
          </tbody>
        </table>
      </div>
    </div>
  );
}
