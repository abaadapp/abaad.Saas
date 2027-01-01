/* eslint-disable */
// قرارُ المالك 2027-01-01: «بداية مجانيّة» — رقمٌ رُبط ولا بطاقةَ له يردّ على من كتب إليه، ما دامت ردودُ الشهر مجانيّةً عند Meta
// (أوّلُ 1000 ردّ خدمةٍ لكلّ رقم). في Node وحده، ومغلقةٌ حتى يفتحها مدير المنصّة.
//
// الردودُ وحدها: نصٌّ حرٌّ داخل 24 ساعة من رسالة العميل. والقالبُ (إشعارُ طلبٍ وفاتورةٍ وعرض) محتسبٌ من أوّل رسالة، فيبقى على القفل كما كان.
// ويقف العدّاد قبل الألف: رسالةٌ زائدةٌ ليست مجانيّة. والحجزُ قبل النداء وفي أمرٍ واحد، فلا يتجاوزه رَدّان معًا.
import { Activity } from './Activity.js'
import { Setting } from './Setting.js'
import { WhatsAppBillingLock } from './WhatsAppBillingLock.js'
import { WhatsAppBillingSelf } from './WhatsAppBillingSelf.js'
import { WhatsAppBillingTrials } from './WhatsAppBillingTrials.js'
import { WhatsAppOwnApp } from './WhatsAppOwnApp.js'
import { R, F, DB } from '../../runtime/index.js'

export class WhatsAppBillingFree {
  static fqcn = "App\\Support\\WhatsAppBillingFree"
  static get KEY(): any { return "whatsapp_billing_free" }
  static get MONTHLY(): any { return 1000 }
  static get STOP_AT(): any { return 950 }
  static get SPENT(): any { return "billing_free_spent" }

  static async on(): Promise<boolean> { return R.same((await R.call(R.call(R.call(Setting.query().whereNull("business_id"), "where", ["key", this.KEY]), "orderByDesc", ["id"]), "value", ["value"])), "1") }
  static async set($on: any): Promise<boolean> {
return (await DB.transaction((async () => {
(await DB.select("select pg_advisory_xact_lock(hashtext('whatsapp-billing-free'))"));
if ((await this.on()) === $on) return false;
(await R.call(R.call(Setting.query().whereNull("business_id"), "where", ["key", this.KEY]), "update", [R.m(["value", $on ? "1" : "0"])]));
const $row = (await R.call(R.call(R.call(Setting.query().whereNull("business_id"), "where", ["key", this.KEY]), "orderByDesc", ["id"]), "first", [])) ?? (await Setting.query().create(R.m(["business_id", null], ["key", this.KEY], ["value", $on ? "1" : "0"])));
(await Activity.log("settings", ($on ? "واتساب — فُتحت البداية المجانية: ردودٌ بلا بطاقة حتى حدّها الشهري" : "واتساب — أُقفلت البداية المجانية"), R.m(["subject_type", "App\\Models\\Setting"], ["subject_id", R.prop($row, "id")])));
return true; })));
  }

  /**
   * أله أن يردّ بلا بطاقة؟ — رقمُ التاجر على تطبيق أبعاد، وقالت Meta إنّ الحساب له لا لأبعاد ولا لشريك، ولم يوقفه أبعاد، ولم تردّ Meta
   * رسالةً منه بسبب الدفع. و«بلا بطاقة» سببُ وقفٍ عند غيره، وهو هنا الحالُ المقصودة
   */
  static async allows($c: any): Promise<boolean> {
if (!(await this.on()) || !R.t((await WhatsAppBillingLock.applies($c))) || !R.t(R.call($c, "isConnected", []))) return false;
if (F.in_array(R.prop($c, "link_problem"), WhatsAppBillingLock.LINK_BROKEN, true)) return false;
const $row = (await WhatsAppBillingLock.row($c)), $state = R.s(R.prop($row, "state") ?? ""), $facts = R.arr(R.prop($row, "facts"));
if (!(F.in_array($state, R.l(WhatsAppBillingLock.UNVERIFIED, WhatsAppBillingLock.PENDING), true) || (R.same($state, WhatsAppBillingLock.PROBLEM) && R.same(R.prop($row, "code"), WhatsAppOwnApp.NO_PAYMENT_METHOD)))) return false;
if (!R.t(WhatsAppBillingLock.known($row)) || (R.at($facts, "abaad_access") ?? null) === "owned" || (R.at($facts, "partner_owned") ?? false) === true || (R.at($facts, "token_sends") ?? null) === false || (R.at($facts, "phone_in_account") ?? null) === false) return false;
return (await WhatsAppBillingSelf.held($row)) == null && (await WhatsAppBillingTrials.of($c)) == null;
  }
  /** أعلى الطريق المجانيّ هو الآن؟ — من ثبتت رسومُه أو فُتحت له تجربةٌ فعلى طريقه */
  static async using($c: any): Promise<boolean> { return (await WhatsAppBillingLock.stop($c)) != null && (await this.allows($c)) }

  // ── العدّاد ── صفٌّ لكلّ رقم: «الشهر:العدد». والشهرُ يتأخّر نصفَ يوم: قد يبدأ عند Meta بعد مسقط، فلا يُفتح عدٌّ جديدٌ على شهرها القديم
  static month(): string { return R.s(R.call(R.call(F.now(), "subHours", [12]), "format", ["Y-m"])) }
  static at($c: any): any { const $id = R.s(R.prop($c, "phone_number_id")); return /^\d{1,18}$/.test($id) ? $id : R.s(R.prop($c, "id")) }
  static async used($c: any): Promise<number> {
const $row = (await DB.select("select value from whatsapp_flow_marks where business_id = ? and kind = 'free' and subject_id = ?", R.l(R.prop($c, "business_id"), this.at($c)))), [$month, $n] = R.s(R.prop(R.at($row, 0) ?? null, "value") ?? "").split(":");
return $month === this.month() ? Number($n) : 0;
  }
  static async spent($c: any): Promise<boolean> { return (await this.used($c)) >= this.STOP_AT }
  /** ردٌّ واحدٌ يُحجز. false: بلغ الحدّ فلا يخرج */
  static async take($c: any): Promise<boolean> {
const $m = this.month();
return F.count((await DB.select("insert into whatsapp_flow_marks as m (business_id, kind, subject_id, value, updated_at) values (?, 'free', ?, ? || ':1', ?) on conflict (business_id, kind, subject_id) do update set value = ? || ':' || (case when split_part(m.value, ':', 1) = ? then split_part(m.value, ':', 2)::int else 0 end + 1), updated_at = excluded.updated_at where split_part(m.value, ':', 1) <> ? or split_part(m.value, ':', 2)::int < ? returning value", R.l(R.prop($c, "business_id"), this.at($c), $m, R.s(R.call(F.now(), "toDateTimeString", [])), $m, $m, $m, this.STOP_AT)))) === 1;
  }
  /** ما يراه التاجرُ من عدّاده؛ null لمن ليس عليه */
  static async view($c: any): Promise<any> { return (await this.using($c)) ? R.m(["used", (await this.used($c))], ["limit", this.MONTHLY], ["stop_at", this.STOP_AT]) : null }
}
R.register(WhatsAppBillingFree)
