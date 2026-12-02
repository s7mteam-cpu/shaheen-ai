"use client";
import { useEffect } from "react";

// Under every long text box (a textarea, or a text input that allows 100+ characters) shows «typed / allowed».
// One global component, so every tool gets it without touching each field. Short boxes (names, one word) are left alone.
const MIN_LIMIT = 100;

function target(el: Element): el is HTMLTextAreaElement | HTMLInputElement {
  if (el instanceof HTMLTextAreaElement) return el.maxLength >= MIN_LIMIT;
  if (el instanceof HTMLInputElement) return (el.type === "text" || el.type === "") && el.maxLength >= MIN_LIMIT;
  return false;
}

function paint(el: HTMLTextAreaElement | HTMLInputElement) {
  const max = el.maxLength, n = el.value.length;
  let box = el.nextElementSibling as HTMLElement | null;
  if (!box || box.dataset.cc !== "1") {
    box = document.createElement("div");
    box.dataset.cc = "1";
    box.setAttribute("aria-live", "off");
    box.style.cssText = "font-size:12px;line-height:1.2;margin-top:4px;opacity:.75;text-align:start;";
    el.insertAdjacentElement("afterend", box);
  }
  const txt = `${n.toLocaleString("en")} / ${max.toLocaleString("en")}`;
  if (box.textContent !== txt) box.textContent = txt; // only when it changed, so our own write does not wake the observer again
  box.style.color = n >= max ? "#c0392b" : n >= max * 0.9 ? "#b9770e" : "";
  box.style.opacity = n >= max * 0.9 ? "1" : ".75";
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
