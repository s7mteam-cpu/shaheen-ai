/** «مونتاج مبتكر»: graphics styles drawn by code over the customer's own video. The ids must match worker/fxstyles.mjs. "desc" = «من وصفي». */
export const FX_STYLES = [
  { id: "reels", icon: "🔥", name: "ريلز احترافي", hint: "لقطات تغطية وكلمات ضخمة حول المتحدث (شغّل «صور بالذكاء الاصطناعي» و«خلف المتحدث»)" },
  { id: "paper", icon: "✂️", name: "قصاصات ورق", hint: "كولاج ورق ممزق وشريط لاصق" },
  { id: "news", icon: "📰", name: "قصاصات جرائد", hint: "عناوين على ورق جرائد وتمييز بقلم" },
  { id: "doc", icon: "🗺️", name: "وثائقي تحليلي", hint: "خرائط وأسهم ودوائر حمراء" },
  { id: "bold", icon: "💥", name: "ريلز جريء", hint: "كلمات ضخمة وأرقام وإيقاع سريع" },
  { id: "clean", icon: "🤍", name: "مينيمال أنيق", hint: "شريط اسم وبطاقات زجاجية هادئة" },
  { id: "sketch", icon: "✏️", name: "خربشات يدوية", hint: "أسهم ودوائر تنرسم بقلم" },
  { id: "comic", icon: "💬", name: "كوميكس", hint: "فقاعات ومؤثرات مرسومة" },
  { id: "neon", icon: "🌃", name: "نيون", hint: "كلمات وأشكال مضيئة" },
  { id: "tech", icon: "🛰️", name: "تقني HUD", hint: "بطاقات بيانات وخطوط استهداف" },
  { id: "luxe", icon: "👑", name: "فاخر ذهبي", hint: "خطوط ذهبية وزخارف راقية" },
  { id: "retro", icon: "📼", name: "ريترو VHS", hint: "ألوان السبعينات وتشويش خفيف" },
  { id: "pop", icon: "🎉", name: "مرح ملوّن", hint: "ستيكرات وكونفيتي وحركة مطاطية" },
  { id: "podcast", icon: "🎙️", name: "بودكاست", hint: "شريط اسم وبطاقات اقتباس" },
  { id: "edu", icon: "📚", name: "شرح تعليمي", hint: "نقاط مرقمة وتوضيحات" },
  { id: "biennale-yellow", icon: "🌞", name: "بينالي أصفر", hint: "ورق دافئ وحبر نيلي وأصفر شمسي" },
  { id: "blockframe", icon: "🧱", name: "حدود سميكة", hint: "حواف سوداء وظلال حادة وباستيل" },
  { id: "blue-professional", icon: "💼", name: "أزرق احترافي", hint: "كريمي وأزرق كوبالت، طابع شركات" },
  { id: "bold-poster", icon: "🎞️", name: "ملصق جريء", hint: "أحمر طماطم وعنوان ضخم مائل" },
  { id: "broadside", icon: "🔥", name: "منشور ناري", hint: "أسود وبرتقالي وكلمات ضخمة" },
  { id: "capsule", icon: "💊", name: "كبسولات", hint: "أشكال دائرية بحدود وألوان حلوة" },
  { id: "cartesian", icon: "📐", name: "هندسي هادي", hint: "درجات حجرية وخطوط رفيعة ودوائر" },
  { id: "cobalt-grid", icon: "📘", name: "شبكة كوبالت", hint: "ورق بشبكة رسم وحبر كوبالت" },
  { id: "code-editorial", icon: "🖋️", name: "تحريري هادئ", hint: "كريمي ومرجاني نادر وخطوط رفيعة" },
  { id: "coral", icon: "🪸", name: "مرجاني", hint: "مرجاني وأسود وكريمي بتظليل قطري" },
  { id: "creative-mode", icon: "🎨", name: "الوضع الإبداعي", hint: "كريمي بحدود حبر وعناوين عريضة" },
  { id: "daisy-days", icon: "🌼", name: "أيام الأقحوان", hint: "باستيل حديقة مشمسة ومرح" },
  { id: "editorial-forest", icon: "🌿", name: "غابة تحريرية", hint: "أخضر ووردي وكريمي أنيق" },
] as const;
export const FX_IDS: string[] = FX_STYLES.map((s) => s.id);
/** the longest video the tool takes, in seconds, and the lengths shown to the customer */
export const FX_MAX_SECONDS = 300;
