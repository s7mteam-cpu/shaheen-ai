/** Gender of a narrator voice: the admin can set "gender": "m" | "f" on a voice, otherwise it is read from the name or note. */
export function voiceGender(v?: { name?: string; note?: string; gender?: string } | null): "m" | "f" | null {
  if (!v) return null;
  if (v.gender === "m" || v.gender === "f") return v.gender;
  const t = `${v.name ?? ""} ${v.note ?? ""}`.toLowerCase();
  if (/(نسائ|نساء|امرأ|إمرأ|حرم|بنت|انثى|أنثى|female|woman|girl|lady)/.test(t)) return "f";
  if (/(رجال|رجل|ولد|ذكر|\bmale\b|\bman\b|\bboy\b)/.test(t)) return "m";
  // (306) no word in the note: the first name decides (سلمى, حنان… are women; ناصر, فهد… are men)
  const first = String(v.name ?? "").trim().split(/[\s—–-]+/)[0];
  if (FEMALE.has(first)) return "f";
  if (MALE.has(first)) return "m";
  return null;
}

const FEMALE = new Set("سلمى سلمي حنان غيدا ليلى ليلي لينا هالة هاله سارة ساره ياسمين فاطمة فاطمه نورة نوره نور مريم ريم دانة دانه شهد لطيفة منى مها هيا هند جود رغد لمى لما رنا رهف دلال عائشة عايشة أمل امل هدى سعاد نادية ناديه رشا رانيا دينا شيماء سمر عبير وعد بشاير غادة غاده أسماء اسماء زينب خديجة آمنة جنى ميرا ليان سلوى نجلاء".split(" "));
const MALE = new Set("ناصر فهد مازن محمد محمود أحمد احمد علي خالد سعد سعود عبدالله عبدالرحمن يوسف عمر بلال حامد إلياس الياس وجدي عرفات حسن حسين فيصل بدر ماجد سالم راشد طارق زياد كريم هادي سامي وليد مشعل نايف تركي سلطان جاسم بندر عادل إبراهيم ابراهيم".split(" "));
