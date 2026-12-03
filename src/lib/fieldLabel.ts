import { INDUSTRIES } from "@/design/industries";
import { MORE_FIELDS } from "@/design/moreFields";

/** a customer's field is saved in brand_kits.industry: a main field id («education»), or «custom:<name>» when he picked a sub-field by name or typed his own. */
export function mainFieldId(industry: string | null | undefined): string | null {
  const f = String(industry ?? "").trim();
  if (!f) return null;
  if (INDUSTRIES.some((i) => i.id === f)) return f;
  if (f.startsWith("custom:")) return MORE_FIELDS.find((m) => m.label === f.slice(7).trim())?.parent ?? null;
  return null;
}
/** the name the owner reads: the sub-field he picked (or typed), otherwise the main field */
export function fieldLabel(industry: string | null | undefined): string {
  const f = String(industry ?? "").trim();
  if (!f) return "—";
  if (f.startsWith("custom:")) return f.slice(7).trim() || "—";
  return INDUSTRIES.find((i) => i.id === f)?.label ?? "—";
}
