// «Claude المصمم»: the same job as geminiHtml (one full HTML page of the graphics layer), written by Claude.
// Streamed, so a long answer never hits Node's 5-minute "waiting for headers" limit.
import { modelFor } from "./models.mjs";

export async function claudeHtml({ system, user, model: pick }) {
  const model = await modelFor(/^claude-[a-z0-9.-]{2,40}$/.test(String(pick ?? "")) ? pick : process.env.FX_DESIGN_MODEL || "claude-sonnet-5-5");
  let res;
  // the biggest answer room the model allows (128k by default, or FX_DESIGN_MAXTOK); a model with a smaller limit is asked again at 64k, then 32k
  const want = Math.max(16000, Math.min(128000, Number(process.env.FX_DESIGN_MAXTOK) || 128000));
  for (const maxTok of [...new Set([want, 64000, 32000])].filter((n) => n <= want)) {
    try {
      res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST", signal: AbortSignal.timeout(1_200_000),
        headers: { "x-api-key": process.env.ANTHROPIC_API_KEY ?? "", "anthropic-version": "2023-06-01", "content-type": "application/json" },
        body: JSON.stringify({ model, max_tokens: maxTok, stream: true, system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }], messages: [{ role: "user", content: user }] }),
      });
    } catch (e) { throw new Error(`claude اتصال فشل (النموذج: ${model}): ${String(e?.cause?.code ?? e?.message ?? e).slice(0, 160)}`); }
    if (res.ok) break;
    const t = (await res.text()).slice(0, 300);
    if (res.status === 400 && /max_tokens/i.test(t) && maxTok > 32000) continue; // this model allows less room: ask again smaller
    throw new Error(`claude ${res.status} (النموذج: ${model}): ${t.slice(0, 220)}`);
  }
  if (!res?.ok) throw new Error(`claude (النموذج: ${model}): no answer room accepted`);
  let txt = "", stop = "", inTok = 0, outTok = 0, buf = "";
  try {
    const dec = new TextDecoder();
    for await (const chunk of res.body) {
      buf += dec.decode(chunk, { stream: true });
      let i;
      while ((i = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line.startsWith("data:")) continue;
        let j; try { j = JSON.parse(line.slice(5)); } catch { continue; }
        if (j.type === "content_block_delta" && j.delta?.type === "text_delta") txt += j.delta.text ?? "";
        else if (j.type === "message_start") inTok = j.message?.usage?.input_tokens ?? 0;
        else if (j.type === "message_delta") { stop = j.delta?.stop_reason ?? stop; outTok = j.usage?.output_tokens ?? outTok; }
        else if (j.type === "error") throw new Error(j.error?.message ?? "stream error");
        if (txt.length > 900_000) throw new Error("claude: الرد أطول من المسموح");
      }
    }
  } catch (e) { throw new Error(`claude انقطع أثناء الاستلام (النموذج: ${model}): ${String(e?.message ?? e).slice(0, 160)}`); }
  if (stop === "max_tokens") throw new Error("claude: الرد انقطع (طويل أكثر من اللازم)");
  const fence = /```(?:html)?\s*([\s\S]*?)```/i.exec(txt);
  let html = fence ? fence[1] : txt;
  const s = html.search(/<!doctype html|<html/i); if (s > 0) html = html.slice(s);
  const e = html.toLowerCase().lastIndexOf("</html>"); if (e > 0) html = html.slice(0, e + 7);
  if (!/<html|<body|<div|<section/i.test(html) || html.length < 800) throw new Error("claude: ما رجع كود HTML صالح");
  if (html.length > 400_000) throw new Error("claude: الكود أكبر من المسموح");
  return { html, usage: { promptTokenCount: inTok, candidatesTokenCount: outTok }, model };
}
