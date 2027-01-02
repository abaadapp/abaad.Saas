/* eslint-disable */
// قرارُ المالك 2027-01-01: التاجرُ يُكمل وحده — يضيف بطاقته عند Meta ويعود فيعمل رقمُه بلا انتظار مراجعةٍ من أبعاد. في Node وحده.
//
// القفلُ نفسُه لا طريقٌ حوله: يُسأل Meta ما يُسأل عند المراجعة اليدويّة (WhatsAppBillingLock::confirm)، وما نقضته يقف: حسابٌ لأبعاد أو
// لشريك، أو بلا بطاقة. ويعمل لكلّ تاجرٍ بلا فتحٍ من أبعاد. ولا يبقى لها إلّا ما أوقفته بيدها، وما أخفت Meta كلفته (قد تكون على غيره).
// وبعد الفتح: رسالةٌ تردّها Meta للدفع تقفل هذا الرقم وحده، كسائر الأرقام المثبتة.
import { Activity } from './Activity.js'
import { Setting } from './Setting.js'
import { WhatsAppBillingLock } from './WhatsAppBillingLock.js'
import { WhatsAppOwnApp } from './WhatsAppOwnApp.js'
import { WhatsAppPrices } from './WhatsAppPrices.js'
import { WhatsAppBillingTrials } from './WhatsAppBillingTrials.js'
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { R, F, DB, Cache } from '../../runtime/index.js'

export class WhatsAppBillingSelf {
  static fqcn = "App\\Support\\WhatsAppBillingSelf"
  static get KEY(): any { return "whatsapp_billing_self" }
  /** نوعُ الدليل كما يُقرأ في مراجعة المنصّة: تأكيدُ التاجر لا فاتورة */
  static get KIND(): any { return "أكّده التاجر بنفسه — لم تُراجع فاتورة" }
  /** قرارُ المالك 2027-01-02: لا يُطلب من التاجر زرّ. Meta نفسُها قالت إنّ على حسابه وسيلةَ دفع (`WhatsAppBillingLock.cardByHealth`)، فيُفتح وحده */
  static get SEEN(): any { return "قالت Meta إن على الحساب وسيلة دفع — تحقّق تلقائي" }
  /** ما لا يُعدّ إثباتًا من أبعاد: لا يرفع ما أوقفته بيدها */
  static get KINDS(): any { return [this.KIND, this.SEEN] }
  /** أسبابٌ لا يرفعها التاجرُ عن نفسه، ولو طلب التحقّق بعدها */
  static get REVIEWED(): any { return [WhatsAppBillingLock.REVOKED, WhatsAppBillingLock.COST_HIDDEN] }

  /** مفتوحٌ لكلّ تاجرٍ ما لم توقفه المنصّة */
  static async on(): Promise<boolean> { return !R.same((await R.call(R.call(R.call(Setting.query().whereNull("business_id"), "where", ["key", this.KEY]), "orderByDesc", ["id"]), "value", ["value"])), "0") }

  static async set($on: any): Promise<any> {
return (await DB.transaction((async () => {
// لا مفتاحَ فريدٌ على settings: ضغطتان معًا تكتبان صفّين، فيُغلق أحدُهما ويبقى الآخر. فواحدٌ في كلّ مرّة، والكتابةُ على كلّ ما وُجد
(await DB.select("select pg_advisory_xact_lock(hashtext('whatsapp-billing-self'))"));
if ((await this.on()) === $on) return R.m(["ok", true], ["changed", false], ["message", null]);
(await R.call(R.call(Setting.query().whereNull("business_id"), "where", ["key", this.KEY]), "update", [R.m(["value", $on ? "1" : "0"])]));
const $row = (await R.call(R.call(R.call(Setting.query().whereNull("business_id"), "where", ["key", this.KEY]), "orderByDesc", ["id"]), "first", [])) ?? (await Setting.query().create(R.m(["business_id", null], ["key", this.KEY], ["value", $on ? "1" : "0"])));
(await Activity.log("settings", ($on ? "واتساب — فُتح تفعيل الفوترة للتاجر بنفسه بعد إضافة بطاقته" : "واتساب — أُقفل تفعيل الفوترة للتاجر بنفسه، وعادت المراجعة لأبعاد"), R.m(["subject_type", "App\\Models\\Setting"], ["subject_id", R.prop($row, "id")])));
return R.m(["ok", true], ["changed", true], ["message", null]); })));
  }

  /**
   * أوقفه ما يلزمه نظرُ أبعاد ولم تنظر بعد؟ — السبب. يُقرأ من السجلّ لا من رمز الصفّ: سببٌ لاحقٌ (بطاقةٌ أُزيلت) يكتب فوق الرمز،
   * ثمّ يزول فيبدو كأنّ الأوّل لم يكن. ولا يرفعه إلّا إثباتٌ من أبعاد بعده، لا تأكيدُ التاجر
   */
  static async held($row: any, $alone: boolean = false): Promise<string | null> {
if ($row == null) return null;
// وإن أوقفت المنصّةُ إكمالَ التاجر وحده عاد إليها كلُّ ما يلزمه نظر
// وبلا ضغطةٍ من أحدٍ كذلك: تبدّل المالكُ أو دخل شريكٌ أو تبدّلت البطاقة، فلا يعود وحده
const $codes = (await this.on()) && !$alone ? this.REVIEWED : [...this.REVIEWED, WhatsAppBillingLock.OWNER_CHANGED, WhatsAppBillingLock.PARTNER_ADDED, WhatsAppOwnApp.FUNDING_CHANGED];
if ($codes.includes(R.prop($row, "code"))) return R.s(R.prop($row, "code"));
const $last = (await DB.select("select event, code from whatsapp_billing_events where business_id = ? and waba_id = ? and ((event in ('recheck', 'problem') and code = any(string_to_array(?, ','))) or (event = 'confirmed' and not coalesce(data->>'kind', '') = any(string_to_array(?, '|')))) order by id desc limit 1", R.l(R.prop($row, "business_id"), R.prop($row, "waba_id"), $codes.join(","), this.KINDS.join("|"))));
const $one = R.at($last, 0) ?? null;
return $one != null && !R.same(R.prop($one, "event"), "confirmed") ? R.s(R.prop($one, "code")) : null;
  }

  /** حالُه بكلامه: ما أكّده التاجرُ لا يُقال عنه «مثبتة» */
  static confirmedBy($row: any): boolean { return R.same(R.prop($row, "state"), WhatsAppBillingLock.PROVEN) && this.KINDS.includes(R.at(R.arr(R.prop($row, "evidence")), "kind") ?? null) }
  /** قرأ أبعاد البطاقةَ عند Meta ولم يُسأل عنها التاجر */
  static seenBy($row: any): boolean { return this.confirmedBy($row) && R.same(R.at(R.arr(R.prop($row, "evidence")), "kind"), this.SEEN) }
  static label($row: any, $label: any): any { return this.seenBy($row) ? F.__("يعمل — بطاقتك مضافة عند Meta") : this.confirmedBy($row) ? F.__("يعمل بتأكيد التاجر") : $label }

  /** أيُكمل هذا الرقمُ وحده؟ — الحالُ وسببُه */
  static async mayFinish($row: any): Promise<boolean> {
return (await this.held($row)) == null && F.in_array(R.s((R.prop($row, "state") ?? WhatsAppBillingLock.UNVERIFIED)), R.l(WhatsAppBillingLock.UNVERIFIED, WhatsAppBillingLock.PENDING, WhatsAppBillingLock.RECHECK), true) && !R.same((R.at(R.at(R.arr(R.prop($row, "facts")), "estimate"), "state") ?? null), WhatsAppPrices.COST_HIDDEN) && (await this.on());
  }

  /** أيُعرض له الزرّ؟ — ومن قالت Meta إنّ حسابه بلا بطاقة يضيفها ويعود: تُقرأ من جديد ثمّ يُكمل */
  static async offers($row: any): Promise<boolean> {
return (await this.mayFinish($row)) || (R.same(R.prop($row, "state"), WhatsAppBillingLock.PROBLEM) && R.same(R.prop($row, "code"), WhatsAppOwnApp.NO_PAYMENT_METHOD) && (await this.held($row)) == null && (await this.on()));
  }

  /** بعد أن سُئلت Meta وكُتب جوابُها (WhatsAppBillingLock::request). null: يبقى لمراجعة أبعاد كما كان */
  static async finish($row: any, $c: any, $by: any, $auto: any = null): Promise<any> {
if (!(await this.mayFinish($row))) return null;
const $read = $auto != null ? (await WhatsAppBillingLock.proofOf($c, $auto)) : (await WhatsAppBillingLock.readForProof($c));
// لم تُجب Meta عمّن يملك الحساب: لا يُفتح على غير علم، ولا يُحال إلى أبعاد. يعيد التاجرُ الضغط بعد قليل
if (F.in_array(R.at($read, "refuted"), R.l(WhatsAppBillingLock.OWNER_UNKNOWN, WhatsAppBillingLock.ABAAD_UNKNOWN), true)) return R.m(["ok", false], ["message", F.__("لم تجب Meta عن حسابك الآن — انتظر دقائق ثم اضغط الزر من جديد.")]);
if (R.at($read, "refuted") != null) return null;
// وبلا زرٍّ من التاجر لا يكفي أنّ Meta لم تنفِ: يلزم أن تقول إنّ البطاقة هناك
if ($auto != null && !R.same(R.at(R.at(R.at($read, "billing"), "facts"), "funding"), "present")) return null;
// سؤالُ Meta ثوانٍ: ما أوقفته أبعاد أو رُدّ فيها يُقرأ من جديدٍ والصفُّ مقفل، فلا يُكتب فوقه
if ((await WhatsAppBillingLock.prove($row, $c, R.at($read, "billing"), $by, R.m(["kind", $auto != null ? this.SEEN : this.KIND], ["reference", null]), null, (async ($now: any) => (await this.mayFinish($now)) && ($auto == null || (await this.alone($now, $c)))))) == null) return null;
return R.m(["ok", true], ["message", F.__("اكتمل الربط — يرسل رقمك الآن. إن ردّت Meta رسالة بسبب البطاقة يتوقف حتى تصلحها.")]);
  }

  // ── بلا زرّ ── Meta لا ترسل إشعارًا حين تُضاف البطاقة ولا تعيد التاجرَ من صفحة الدفع، فيُسأل عنها: حين يعود إلى الصفحة، وفي الخلفيّة بعده.
  static get EVERY_SECONDS(): any { return 20 }
  /** من فُتحت صفحتُه يُسأل عنه كلَّ عشر دقائق يومًا كاملًا، ومن لم تُفتح فكلَّ ست ساعاتٍ أسبوعين من ربطه ثمّ كلَّ يوم */
  static get BATCH(): any { return 10 }
  static hot($c: any): string { return "whatsapp-billing-hot:" + R.s(R.prop($c, "id")) }

  /** أيعمل وحده إن ظهرت بطاقتُه؟ — لمن لم يبقَ له غيرُها: لا لمن أوقفه تبدّلُ مالكٍ أو شريكٍ أو بطاقة، ولا لمن في تجربةٍ بحدّ رسائل */
  static async alone($row: any, $c: any): Promise<boolean> {
if (!R.t((await WhatsAppBillingLock.applies($c))) || !R.t(R.call($c, "isConnected", [])) || F.in_array(R.prop($c, "link_problem"), WhatsAppBillingLock.LINK_BROKEN, true)) return false;
if (F.in_array(R.prop($row, "state") ?? null, R.l(WhatsAppBillingLock.RECHECK, WhatsAppBillingLock.PROVEN), true) || !(await this.offers($row))) return false;
return (await this.held($row, true)) == null && (await WhatsAppBillingTrials.of($c)) == null;
  }

  /**
   * أضاف بطاقته؟ — تسأل Meta وتُشغّل الرقمَ إن قالت نعم. والجوابُ: هل تغيّر ما يراه. ولا تُسأل Meta أكثر من مرّةٍ كلَّ 20 ثانية لرقم،
   * ولا يُفتح بها ما أوقفته أبعاد أو ردّته Meta بسبب الدفع: ذاك لا يُعرف أنّه صلح إلّا بمحاولة، وزرُّها باقٍ
   */
  static async check($c: any, $by: any = null): Promise<string> {
const $was = (await WhatsAppBillingLock.row($c));
if (R.same(R.prop($was, "state"), WhatsAppBillingLock.PROVEN)) return "ready";
if (!(await this.alone($was, $c)) || !R.t(WhatsAppBillingLock.reviewable($c))) return "none";
if (!R.t((await Cache.add("whatsapp-billing-check:" + R.s(R.prop($c, "id")), 1, this.EVERY_SECONDS)))) return "waiting";
const $billing = (await WhatsAppBillingLock.ask($c)), $row = (await WhatsAppBillingLock.settle((await WhatsAppBillingLock.open($c)), $c, $billing));
return R.same(R.prop($row, "state"), WhatsAppBillingLock.PROVEN) || ((await this.alone($row, $c)) && R.t(R.at((await this.finish($row, $c, $by, $billing)) ?? R.l(), "ok"))) ? "ready" : "waiting";
  }
  static async opened($c: any): Promise<void> { (await Cache.put(this.hot($c), 1, 86400)) }

  static async candidates(): Promise<any> {
return (await DB.select(`select c.id, extract(epoch from (?::timestamp - b.checked_at)) / 60 as checked, extract(epoch from (?::timestamp - c.connected_at)) / 60 as linked from whatsapp_connections c left join whatsapp_billings b on b.business_id = c.business_id and b.waba_id = c.waba_id
where c.owner_type = 'business' and c.status = 'active' and coalesce(c.billing_exempt, false) = false and coalesce(c.waba_id, '') <> '' and coalesce(b.state, 'unverified') <> 'proven' and (coalesce(b.state, '') <> 'problem' or b.code = ?)
order by b.checked_at asc nulls first, c.id limit 200`, R.l(R.s(R.call(F.now(), "toDateTimeString", [])), R.s(R.call(F.now(), "toDateTimeString", [])), WhatsAppOwnApp.NO_PAYMENT_METHOD)));
  }
  static async waiting(): Promise<boolean> {
try { return (await this.on()) && F.count((await this.candidates())) > 0; } catch (err: any) { R.fatal(err); return false; }
  }
  static async sweep(): Promise<any> {
let $asked = 0, $ready = 0;
if (!(await this.on())) return R.m(["asked", 0], ["ready", 0]);
for (const [, $r] of R.each((await this.candidates()))) {
if ($asked >= this.BATCH) break;
const $c = (await WhatsAppConnection.query().find(R.prop($r, "id")));
if ($c == null) continue;
const $age = (m: any): number => m == null ? Infinity : Number(m);
const $gap = (await Cache.get(this.hot($c))) != null ? 9 : $age(R.prop($r, "linked")) < 14 * 1440 ? 6 * 60 : 23 * 60;
if ($age(R.prop($r, "checked")) < $gap) continue;
// ما لا يُكمل وحده لا يُسأل عنه: لا يُحجز له مكانٌ في الدفعة
if (!(await this.alone((await WhatsAppBillingLock.row($c)), $c))) continue;
$asked++;
try { if ((await this.check($c)) === "ready") $ready++; } catch (err: any) { R.fatal(err); F.report(err); }
}
return R.m(["asked", $asked], ["ready", $ready]);
  }
}
R.register(WhatsAppBillingSelf)
