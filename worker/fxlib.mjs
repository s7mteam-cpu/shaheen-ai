/** «مكتبة القطع الثابتة»: the shared design system of every «مونتاج مبتكر», written by hand and tested, not by the model.
 * The colours, fonts and the size scale come from this video's plan; the shapes, sizes, spacing and motion are always the same,
 * so cards never come out too big, unreadable, crooked or different from piece to piece. The designer builds with these classes
 * (and may add his own drawings and special moments on top). Same class names as the old generated kit, plus new parts. */

const hex = (c, d) => (/^#[0-9a-f]{6}$/i.test(String(c)) ? String(c).toLowerCase() : d);
const lum = (c) => { const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
/** the text colour that reads on a background: the wanted one when it reads (4.5:1), else near-black or white */
const inkOn = (bg, want) => (want && contrast(bg, want) >= 4.5 ? want : contrast(bg, "#111111") >= contrast(bg, "#ffffff") ? "#111111" : "#ffffff");

export function fixedKit({ palette = [], fonts = {}, aspect = "9:16" } = {}) {
  const p = Array.isArray(palette) ? palette : [];
  const dark = hex(p[0], "#1b1b1f"), light = hex(p[1], "#fbf7ee"), acc = hex(p[2], "#c9a45c"), acc2 = hex(p[3], acc), onAcc = hex(p[4], "#111111");
  const k = aspect === "16:9" ? 0.5 : aspect === "1:1" ? 0.7 : aspect === "4:5" ? 0.8 : 1;
  const v = (x) => `${+(x * k).toFixed(2)}vw`;
  const head = String(fonts.head || "Cairo").replace(/["'<>;{}]/g, ""), body = String(fonts.body || fonts.head || "Cairo").replace(/["'<>;{}]/g, "");
  const cardBg = light, cardInk = inkOn(light, dark), accInk = inkOn(acc, onAcc), darkInk = inkOn(dark, light), acc2Ink = inkOn(acc2, onAcc);
  // a title with no card sits straight on the video: white or near-black with a soft dark/light halo so it reads on any picture
  const bare = "#ffffff", bareHalo = "0 .04em .02em rgba(0,0,0,.55), 0 .1em .5em rgba(0,0,0,.45)";
  return `/*fxlib1*/:root{--fx-c1:${dark};--fx-c2:${light};--fx-c3:${acc};--fx-c4:${acc2};--fx-c5:${onAcc};--fx-radius:${v(2.2)};--fx-shadow:0 ${v(0.8)} ${v(2.6)} rgba(0,0,0,.28);--fx-stroke:${v(0.45)};--fx-ease:cubic-bezier(.2,.8,.2,1);--fx-ease-out:cubic-bezier(.16,1,.3,1);--fx-dur:.45s;--fx-head:'${head}',Cairo,sans-serif;--fx-body:'${body}',Cairo,sans-serif;--s:0s;--e:600s}
.fx-card,.fx-title,.fx-tag,.fx-num,.fx-quote,.fx-lower,.fx-cta,.fx-list{box-sizing:border-box;direction:rtl;text-align:center;text-wrap:balance;overflow-wrap:break-word;-webkit-font-smoothing:antialiased}
.fx-card{display:inline-block;width:fit-content;max-width:${v(50)};padding:.3em .6em;border-radius:var(--fx-radius);background:${cardBg};color:${cardInk};box-shadow:var(--fx-shadow);font-family:var(--fx-head);font-weight:800;font-size:${v(6.5)};line-height:1.28}
.fx-card.fx-accent{background:${acc};color:${accInk}}.fx-card.fx-dark{background:${dark};color:${darkInk}}.fx-card.fx-accent2{background:${acc2};color:${acc2Ink}}
.fx-card.fx-line{background:transparent;box-shadow:none;color:${bare};text-shadow:${bareHalo};border-radius:0;padding:0 .1em;text-decoration:underline;text-decoration-color:${acc};text-decoration-thickness:var(--fx-stroke);text-underline-offset:.28em;text-decoration-skip-ink:none}
.fx-hero{font-size:${v(15)};max-width:88vw;line-height:1.12}.fx-big{font-size:${v(9.5)};max-width:${v(62)}}.fx-mid{font-size:${v(6.5)};max-width:${v(50)}}.fx-small{font-size:${v(4.6)};max-width:${v(40)};padding:.25em .55em}
.fx-title{display:inline-block;width:fit-content;max-width:88vw;font-family:var(--fx-head);font-weight:900;font-size:${v(9.5)};line-height:1.15;color:${bare};text-shadow:${bareHalo}}
.fx-title.fx-hero{font-size:${v(15)}}.fx-title.fx-accent{color:${acc};text-shadow:0 .04em .02em rgba(0,0,0,.6),0 .1em .5em rgba(0,0,0,.5)}
.fx-sub{display:block;font-family:var(--fx-body);font-weight:600;font-size:.62em;line-height:1.35;opacity:.88;margin-top:.15em}
.fx-tag{display:inline-block;width:fit-content;padding:.2em .7em;border-radius:999px;background:${acc};color:${accInk};font-family:var(--fx-body);font-weight:700;font-size:${v(3.6)};line-height:1.3;box-shadow:var(--fx-shadow)}
.fx-num{display:inline-flex;flex-direction:column;align-items:center;font-family:var(--fx-head);font-weight:900;font-size:${v(15)};line-height:1;color:${acc};text-shadow:0 .03em .02em rgba(0,0,0,.5),0 .08em .4em rgba(0,0,0,.35);font-variant-numeric:tabular-nums}
.fx-num .fx-sub{font-size:${v(4.2)};color:${bare};opacity:1;margin-top:.3em;text-shadow:${bareHalo}}
.fx-quote{display:inline-block;width:fit-content;max-width:${v(66)};padding:.45em .8em .45em .8em;border-radius:var(--fx-radius);background:${dark};color:${darkInk};box-shadow:var(--fx-shadow);font-family:var(--fx-body);font-weight:700;font-size:${v(5.2)};line-height:1.45;border-inline-start:var(--fx-stroke) solid ${acc}}
.fx-quote::before{content:"”";display:block;font-family:Georgia,serif;font-size:2em;line-height:.6;color:${acc};text-align:start}
.fx-mark{position:relative;display:inline;padding:0 .12em;background-image:linear-gradient(${acc},${acc});background-repeat:no-repeat;background-position:100% 94%;background-size:0% .2em;animation:fxMark .5s var(--fx-ease-out) calc(var(--s) + .25s) forwards}
.fx-card .fx-mark{background-image:linear-gradient(color-mix(in srgb,${acc} 55%,transparent),color-mix(in srgb,${acc} 55%,transparent))}
.fx-rule{display:block;width:${v(18)};height:var(--fx-stroke);margin:.25em auto;border-radius:9px;background:${acc};transform-origin:right center;animation:fxRule .5s var(--fx-ease-out) calc(var(--s) + .15s) both}
.fx-list{display:inline-flex;flex-direction:column;gap:${v(1.6)};list-style:none;margin:0;padding:0;align-items:stretch;max-width:${v(66)}}
.fx-list>li{display:flex;align-items:center;gap:.5em;padding:.3em .7em;border-radius:var(--fx-radius);background:${cardBg};color:${cardInk};box-shadow:var(--fx-shadow);font-family:var(--fx-head);font-weight:800;font-size:${v(5.4)};line-height:1.3;text-align:start;animation:fxInSide .45s cubic-bezier(.16,1,.3,1) calc(var(--s) + var(--i,0) * .35s) both}
.fx-list>li::before{content:"";flex:none;width:.5em;height:.5em;border-radius:50%;background:${acc}}
.fx-lower{display:inline-flex;flex-direction:column;align-items:flex-start;width:fit-content;max-width:${v(70)};padding:.35em .9em .4em;border-radius:var(--fx-radius);background:${dark};color:${darkInk};box-shadow:var(--fx-shadow);border-inline-start:${v(1.4)} solid ${acc};text-align:start;font-family:var(--fx-head);font-weight:800;font-size:${v(5.4)};line-height:1.25}
.fx-lower .fx-sub{font-size:.66em;color:${acc};opacity:1}
.fx-cta{display:inline-flex;flex-direction:column;align-items:center;gap:${v(1.6)};width:fit-content;max-width:${v(78)};padding:.6em 1em;border-radius:var(--fx-radius);background:${dark};color:${darkInk};box-shadow:var(--fx-shadow);font-family:var(--fx-head);font-weight:800;font-size:${v(6.2)};line-height:1.3}
.fx-link,.fx-cta .fx-big{direction:ltr;unicode-bidi:isolate;white-space:nowrap;font-variant-numeric:tabular-nums}.fx-link{display:inline-block;font-family:var(--fx-body);font-weight:700;font-size:.72em;letter-spacing:.01em}
.fx-cta .fx-tag{font-size:${v(4.6)}}.fx-cta .fx-big{font-size:${v(9)};color:${acc};direction:ltr;font-variant-numeric:tabular-nums}
.fx-sticker{display:inline-grid;place-items:center;width:${v(30)};aspect-ratio:1}.fx-sticker.fx-small{width:${v(20)}}.fx-sticker.fx-big{width:${v(40)}}
.fx-sticker svg,.fx-sticker img{width:100%;height:100%;object-fit:contain}
.fx-draw path,.fx-draw line,.fx-draw polyline,.fx-draw circle,.fx-draw rect{fill:none;stroke:${acc};stroke-width:6;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:1;stroke-dashoffset:1;animation:fxDraw .7s var(--fx-ease) calc(var(--s) + var(--i,0) * .15s) forwards}
.fx-arrow{display:inline-block;width:${v(20)};height:auto;color:${acc}}
.fx-auto{animation:fxIn .45s cubic-bezier(.16,1,.3,1) calc(var(--s) + var(--i,0) * .12s) both,fxOut .3s ease-in calc(var(--e) - .3s) forwards}
.fx-auto-side{animation:fxInSide .45s cubic-bezier(.16,1,.3,1) calc(var(--s) + var(--i,0) * .12s) both,fxOut .3s ease-in calc(var(--e) - .3s) forwards}
.fx-auto-pop{animation:fxPop .5s cubic-bezier(.3,1.5,.5,1) calc(var(--s) + var(--i,0) * .12s) both,fxOut .3s ease-in calc(var(--e) - .3s) forwards}
.fx-auto-up{animation:fxUp .45s cubic-bezier(.16,1,.3,1) calc(var(--s) + var(--i,0) * .12s) both,fxOut .3s ease-in calc(var(--e) - .3s) forwards}
.fx-auto-wipe{animation:fxWipe .55s var(--fx-ease-out) calc(var(--s) + var(--i,0) * .12s) both,fxOut .3s ease-in calc(var(--e) - .3s) forwards}
.fx-ring{position:relative;display:inline-block;margin-inline:.22em}.fx-ring>svg{position:absolute;inset:-.35em -.5em;width:calc(100% + 1em);height:calc(100% + .7em);overflow:visible;pointer-events:none}
.fx-burst{display:inline-block;width:${v(22)};aspect-ratio:1}.fx-burst line{stroke:${acc};stroke-width:5;stroke-linecap:round;transform-origin:50px 50px;animation:fxBurst .6s cubic-bezier(.2,.8,.2,1) calc(var(--s) + var(--i,0) * .1s) both}
.fx-ok path{stroke:#2fbf71!important}.fx-no path{stroke:#e5484d!important}
.fx-lottie{display:inline-block;width:${v(24)};aspect-ratio:1;line-height:0}.fx-lottie.fx-small{width:${v(16)}}.fx-lottie.fx-big{width:${v(34)}}.fx-lottie.fx-hero{width:${v(48)}}
.fx-lottie svg path,.fx-lottie svg line,.fx-lottie svg circle,.fx-lottie svg rect,.fx-lottie svg polyline,.fx-lottie svg polygon,.fx-lottie svg ellipse{stroke:${acc}!important}.fx-lottie.fx-light svg *{stroke:#ffffff!important}.fx-lottie.fx-dark svg *{stroke:${dark}!important}.fx-lottie svg{filter:drop-shadow(0 .4vw .8vw rgba(0,0,0,.35))}
.fx-card .fx-lottie,.fx-lower .fx-lottie,.fx-tag .fx-lottie{width:1.2em;vertical-align:middle;margin-inline-end:.25em;filter:none}
@keyframes fxBurst{0%{opacity:0;scale:.2}40%{opacity:1}100%{opacity:0;scale:1.25}}
@keyframes fxIn{from{opacity:0;translate:0 .35em;scale:.96}to{opacity:1;translate:0 0;scale:1}}
@keyframes fxInSide{from{opacity:0;translate:-1.2em 0}to{opacity:1;translate:0 0}}
@keyframes fxUp{from{opacity:0;translate:0 1em}to{opacity:1;translate:0 0}}
@keyframes fxPop{0%{opacity:0;scale:.6}70%{opacity:1;scale:1.06}100%{opacity:1;scale:1}}
@keyframes fxWipe{from{opacity:1;clip-path:inset(0 0 0 100%)}to{opacity:1;clip-path:inset(0 0 0 0)}}
@keyframes fxOut{from{opacity:1}to{opacity:0;translate:0 -.2em}}
@keyframes fxIdle{from{translate:0 0}to{translate:0 0}}
@keyframes fxDraw{to{stroke-dashoffset:0}}
@keyframes fxMark{to{background-size:100% .2em}}
@keyframes fxRule{from{scale:0 1}to{scale:1 1}}`;
}

/** the guide the designer reads: what each part is and its exact markup (Arabic, same voice as the other rules) */
export const FXLIB_GUIDE = `مكتبة القطع الثابتة (محقونة تلقائياً بكل صفحة داخل <style id="fxkit">، مجرّبة ومضبوطة المقاسات والألوان والتباين؛ لا تعيد كتابتها ولا تغيّر قيمها):
- ابنِ كل عنصر من هذه القطع. القطعة تحدد الشكل والمقاس واللون والحركة، وأنت تحدد المكان فقط (position:absolute مع left/right/top داخل الهامش الآمن) والكلمات. رسماتك الخاصة (SVG، أشكال، صور) ولحظاتك المميزة مسموحة فوقها، بنفس ألوان المكتبة (var(--fx-c1) إلى var(--fx-c5)).
- التوقيت تلقائي: كل .cue يأخذ --s و--e من data-start و data-end. أضف صنف حركة جاهز للقطعة: fx-auto (دخول ناعم)، fx-auto-side (من الجنب)، fx-auto-up (من تحت)، fx-auto-pop (نبضة، للأرقام والكلمات القوية فقط)، fx-auto-wipe (مسح). يدخل عند بداية العنصر ويخرج قبل نهايته وحده. لعناصر متتالية داخل نفس العنصر ضع style="--i:1" ثم 2… لتأخير بسيط. لا تكتب animation بنفسك لهذه القطع إلا للحظة خاصة.
- التوسيط: لا تضع قطعة بـ left:50% مع translate (يضيق عرضها لنص الشاشة وتنكسر كلماتها)؛ للتوسيط ضع العنصر في حاوية position:absolute;left:5vw;right:5vw;display:flex;justify-content:center.
- المقاس من سلّم المقاسات بصنف واحد: fx-hero أو fx-big أو fx-mid أو fx-small (لا تكتب font-size لهذه القطع).
القطع:
1. بطاقة كلمة: <div class="fx-card fx-mid fx-auto">الكلمة</div> — ألوانها: (بدون صنف) فاتحة، fx-accent بلون المميّز، fx-dark غامقة، fx-accent2، fx-line (بلا بطاقة: كلمة بيضاء بخط مميّز تحتها). سطر ثانٍ صغير داخلها: <span class="fx-sub">…</span>.
2. عنوان بلا بطاقة فوق الفيديو: <div class="fx-title fx-big fx-auto-up">…</div> (fx-accent للونه المميّز). للكلمة الأقوى: fx-title fx-hero.
3. رقم كبير: <div class="fx-num fx-auto-pop">70%<span class="fx-sub">من الناس</span></div>.
4. شارة صغيرة: <div class="fx-tag fx-auto">الخطوة ١</div>.
5. اقتباس: <div class="fx-quote fx-auto-side">نص الاقتباس</div>.
6. تمييز كلمة داخل أي نص: <span class="fx-mark">الكلمة</span> (يُرسم تحتها خط بلون المميّز وحده).
7. خط زخرفي مستقيم: <span class="fx-rule"></span>.
8. قائمة نقاط تظهر واحدة بعد الثانية: <ul class="fx-list"><li style="--i:0">…</li><li style="--i:1">…</li></ul> (حتى 4 نقاط قصيرة).
9. شريط اسم/عنوان (lower third): <div class="fx-lower fx-auto-side">الاسم<span class="fx-sub">الصفة</span></div>.
10. بطاقة الختام: <div class="fx-cta fx-auto-up"><span class="fx-tag">للحجز والاستفسار</span><span>النص</span><span class="fx-big">الرقم</span></div>.
10ب. رابط موقع أو حساب أو بريد أو رقم: دائماً داخل <span class="fx-link">www.example.com</span> حتى لا ينكسر على سطرين ولا تنقلب أجزاؤه.
11. حاوية رسمة أو أيقونة: <div class="fx-sticker fx-mid fx-auto-pop"><svg …>…</svg></div>؛ ولرسم خطوط SVG تدريجياً ضع صنف fx-draw على الـsvg مع pathLength="1" على كل path (يُرسم بلون المميّز).
12. سهم: <svg class="fx-arrow fx-draw" viewBox="0 0 100 60"><path pathLength="1" d="M5 30 H85 M65 10 L88 30 L65 50"/></svg>.
13. دائرة مرسومة حول كلمة: <span class="fx-ring">الكلمة<svg class="fx-draw" viewBox="0 0 100 40" preserveAspectRatio="none"><path pathLength="1" d="M88 8 C70 -2 20 0 8 14 C-2 28 30 38 60 36 C88 34 100 20 90 8"/></svg></span>.
14. علامة صح أو غلط ترسم نفسها: <svg class="fx-sticker fx-small fx-draw fx-ok" viewBox="0 0 100 100"><path pathLength="1" d="M18 52 L42 76 L84 26"/></svg> و fx-no مع <path pathLength="1" d="M24 24 L76 76 M76 24 L24 76"/>.
15. انفجار احتفالي خفيف حول رقم أو كلمة: <svg class="fx-burst" viewBox="0 0 100 100"><line x1="50" y1="8" x2="50" y2="22"/><line x1="92" y1="50" x2="78" y2="50"/><line x1="50" y1="92" x2="50" y2="78"/><line x1="8" y1="50" x2="22" y2="50"/><line x1="80" y1="20" x2="70" y2="30"/><line x1="20" y1="20" x2="30" y2="30"/><line x1="80" y1="80" x2="70" y2="70"/><line x1="20" y1="80" x2="30" y2="70"/></svg> (مرة أو مرتين بالفيديو كله).
16. أيقونة متحركة (Lottie، ترسم نفسها بحركة احترافية بلون المميّز): <div class="fx-lottie fx-mid fx-auto-pop" data-lottie="check"></div> — fx-light للأبيض، fx-dark للغامق، data-loop لتكرار حركتها (للتحميل والانتظار فقط). داخل بطاقة أو شريط: <div class="fx-card fx-mid fx-auto"><span class="fx-lottie" data-lottie="phone"></span>اتصل الآن</div>. الأسماء المتاحة فقط: activity, alertCircle, alertTriangle, arrowDown, arrowDownRight, arrowLeft, arrowRight, arrowUp, arrowUpRight, award, barChart, barChart2, book, bookOpen, bookmark, briefcase, calendar, camera, check, checkBox, checkCircle, checkmark, clock, coffee, dollarSign, download, edit, flag, frown, gift, globe, heart, heart2, help, home, image, infinity, info, key, loading, lock, mail, mapPin, meh, microphone, moon, notification, percent, phone, phoneCall, pieChart, plusCircle, send, settings, share, shield, shoppingBag, shoppingCart, smile, star, sun, tag, target, thermometer, thumbUp, thumbsDown, trash2, trendingDown, trendingUp, truck, umbrella, upload, user, userCheck, userPlus, users, video, watch, xOctagon, zap. أيقونة واحدة أو اثنتين بالمقطع حيث تخدم المعنى (هاتف عند ذكر التواصل، صح عند الإنجاز، سهم صاعد عند النمو…)، لا تزيين بلا معنى.
ممنوع: تكبير هذه القطع خارج سلّم المقاسات، تغيير ألوان خلفيتها أو نصها، أو وضع خلفية أو تعتيم بملء الشاشة.`;

/** every .cue gets its own times as CSS variables (--s, --e) written into its tag, so the library's ready motions start and end with it */
export function cueVars(html) {
  return String(html).replace(/<([a-z0-9]+)(\s[^>]*\bclass\s*=\s*["'][^"']*\bcue\b[^"']*["'][^>]*)>/gi, (tag, name, attrs) => {
    const s = /\bdata-start\s*=\s*["']?(-?\d+(?:\.\d+)?)/i.exec(attrs)?.[1], e = /\bdata-end\s*=\s*["']?(-?\d+(?:\.\d+)?)/i.exec(attrs)?.[1];
    if (s === undefined) return tag;
    const vars = `--s:${Math.max(0, +s)}s;--e:${e !== undefined ? Math.max(+s + 0.3, +e) : +s + 3}s;`;
    if (/--s:/.test(attrs)) return tag;
    if (/\sstyle\s*=\s*"/i.test(attrs)) return `<${name}${attrs.replace(/\sstyle\s*=\s*"/i, (m) => `${m}${vars}`)}>`;
    if (/\sstyle\s*=\s*'/i.test(attrs)) return `<${name}${attrs.replace(/\sstyle\s*=\s*'/i, (m) => `${m}${vars}`)}>`;
    return `<${name}${attrs} style="${vars}">`;
  });
}
