"use client";
import { L } from "@/lib/i18n/ui";

/**
 * «استوديو الهاتف» (279): on a phone a video studio is laid out like the big mobile editors.
 *  - the video stays on screen at the top, as big as the space allows;
 *  - under it a small control bar: «⏱ الخط الزمني» shows or hides the timeline, «⚙️ الخصائص» opens the chosen element's settings;
 *  - the tools are a strip at the bottom («شريط الأدوات»); a tool opens its panel as a sheet that slides up from the bottom
 *    («اللوحة المنبثقة»), with a handle and ✕, so the video is never pushed out of sight.
 * On a laptop (lg and up) none of these classes do anything: the four-column studio stays as it is.
 */
export const M_GRID = "max-lg:flex max-lg:min-h-0 max-lg:flex-1 max-lg:flex-col";
export const M_PREVIEW = "max-lg:min-h-0 max-lg:flex-1 max-lg:!p-2";
export const M_NAV = "max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-30 max-lg:h-[72px] max-lg:!py-1.5";
/** keeps the last line of the studio clear of the fixed tool strip on a phone */
export const MSpacer = () => <div aria-hidden className="h-[72px] shrink-0 lg:hidden" />;
export const mSheet = (open: boolean) =>
  `${open ? "" : "max-lg:hidden"} max-lg:fixed max-lg:inset-x-0 max-lg:bottom-[72px] max-lg:z-40 max-lg:max-h-[46dvh] max-lg:overflow-y-auto max-lg:overscroll-contain max-lg:rounded-t-3xl max-lg:border-t max-lg:!pt-1 max-lg:shadow-[0_-14px_40px_rgba(0,0,0,.45)]`;
export const mTimeline = (open: boolean) => `${open ? "" : "max-lg:hidden"} max-lg:max-h-[36dvh] max-lg:overflow-y-auto`;

/** the sheet's top on a phone: a handle to show it can close, its name, and ✕ */
export function SheetHead({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div className="sticky top-0 z-10 -mx-3.5 mb-1 flex items-center gap-2 bg-[var(--st-panel)] px-3.5 pb-2 pt-1 lg:hidden">
      <span aria-hidden className="absolute left-1/2 top-1 h-1 w-10 -translate-x-1/2 rounded-full bg-[var(--st-line)]" />
      <span className="mt-2 text-[14px] font-bold text-[var(--st-gold)]">{title}</span>
      <button type="button" onClick={onClose} aria-label={L("إغلاق اللوحة")} className="ms-auto mt-2 flex h-9 w-9 items-center justify-center rounded-full border border-[var(--st-line)] text-[16px] text-[var(--st-text)]">✕</button>
    </div>
  );
}

/** the phone's control bar under the video */
export function MobileBar({ tlOpen, onTl, propsOn, onProps }: { tlOpen: boolean; onTl: () => void; propsOn: boolean; onProps: () => void }) {
  const b = (on: boolean) => `flex min-h-[40px] items-center gap-1.5 rounded-full border px-3.5 text-[12.5px] font-bold ${on ? "border-[var(--st-gold)] bg-[var(--st-on-bg)] text-[var(--st-gold)]" : "border-[var(--st-line)] text-[var(--st-text)]"}`;
  return (
    <div className="order-5 flex shrink-0 items-center justify-center gap-2 border-t border-[var(--st-line)] bg-[var(--st-panel)] px-2 py-1.5 lg:hidden">
      <button type="button" aria-pressed={tlOpen} onClick={onTl} className={b(tlOpen)}>⏱ {L(tlOpen ? "إخفاء الخط الزمني" : "الخط الزمني")}</button>
      <button type="button" onClick={onProps} className={b(propsOn)}>⚙️ {L("الخصائص")}</button>
    </div>
  );
}
