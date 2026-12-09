"use client";
import { useEffect } from "react";
import { voiceButtons } from "@/components/app/voiceMic";

// Under every long text box (a textarea, or a text input that allows 100+ characters) shows «typed / allowed».
// One global component, so every tool gets it without touching each field. Short boxes (names, one word) are left alone.
const MIN_LIMIT = 100;

function target(el: Element): el is HTMLTextAreaElement | HTMLInputElement {
  if (el instanceof HTMLTextAreaElement) return el.maxLength >= MIN_LIMIT;
  if (el instanceof HTMLInputElement) return (el.type === "text" || el.type === "") && el.maxLength >= MIN_LIMIT;
  return false;
}

// each box has ONE counter: remembered per box, and put back right under it when React moved things around (it was showing twice)
const mine = new WeakMap<Element, HTMLElement>();
function paint(el: HTMLTextAreaElement | HTMLInputElement) {
  const max = el.maxLength, n = el.value.length;
  let box = mine.get(el) ?? null;
  if (box && box.isConnected && el.nextElementSibling !== box) el.insertAdjacentElement("afterend", box);
  if (!box || !box.isConnected) {
    const near = el.nextElementSibling as HTMLElement | null;
    box = near?.dataset.cc === "1" ? near : null;
  }
  if (box) mine.set(el, box);
  if (!box || box.dataset.cc !== "1") {
    box = document.createElement("div");
    box.dataset.cc = "1";
    box.setAttribute("aria-live", "off");
    box.style.cssText = "font-size:12px;line-height:1.2;margin-top:4px;text-align:start;display:flex;align-items:center;gap:10px;flex-wrap:wrap;";
    const count = document.createElement("span"); count.dataset.n = "1"; count.style.opacity = ".75"; box.appendChild(count);
    // «سجّل بصوتك»: the long boxes (descriptions) can be spoken instead of typed; a box can opt out with data-novoice
    if (el instanceof HTMLTextAreaElement && el.dataset.novoice === undefined) box.append(...voiceButtons(el));
    el.insertAdjacentElement("afterend", box);
    mine.set(el, box);
  }
  const count = box.querySelector<HTMLElement>("[data-n]") ?? box;
  const txt = `${n.toLocaleString("en")} / ${max.toLocaleString("en")}`;
  if (count.textContent !== txt) count.textContent = txt; // only when it changed, so our own write does not wake the observer again
  count.style.color = n >= max ? "#c0392b" : n >= max * 0.9 ? "#b9770e" : "";
  count.style.opacity = n >= max * 0.9 ? "1" : ".75";
}

function scan(root: ParentNode) {
  root.querySelectorAll("textarea,input").forEach((el) => { if (target(el)) paint(el as HTMLTextAreaElement); });
}

export function CharCounter() {
  useEffect(() => {
    scan(document);
    const onInput = (e: Event) => { const t = e.target as Element | null; if (t && target(t)) paint(t as HTMLTextAreaElement); };
    document.addEventListener("input", onInput, true);
    let timer = 0;
    const mo = new MutationObserver(() => { window.clearTimeout(timer); timer = window.setTimeout(() => scan(document), 150); });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => { document.removeEventListener("input", onInput, true); mo.disconnect(); window.clearTimeout(timer); };
  }, []);
  return null;
}
