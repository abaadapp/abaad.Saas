// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class WhatsAppStatus {
  static fqcn = "App\\Support\\WhatsAppStatus"
  static get BUCKETS(): any { return R.once(this, 'BUCKETS', () => R.m(["pending", R.l(WhatsAppStatus.QUEUED, WhatsAppStatus.SENT)], ["arrived", R.l(WhatsAppStatus.DELIVERED, WhatsAppStatus.READ)], ["failed", R.l(WhatsAppStatus.FAILED)], ["not_sent", R.l(WhatsAppStatus.SKIPPED, WhatsAppStatus.QUOTA_EXCEEDED)])) }
  static get FAILED(): any { return R.once(this, 'FAILED', () => "failed") }
  static get QUEUED(): any { return R.once(this, 'QUEUED', () => "queued") }
  static get SKIPPED(): any { return R.once(this, 'SKIPPED', () => "skipped") }
  static get SKIP_NO_CONNECTION(): any { return R.once(this, 'SKIP_NO_CONNECTION', () => "no_connection") }
  static get QUOTA_EXCEEDED(): any { return R.once(this, 'QUOTA_EXCEEDED', () => "quota_exceeded") }
  static get SKIP_QUOTA(): any { return R.once(this, 'SKIP_QUOTA', () => "quota_exceeded") }
  static get SKIP_NO_SUBJECT(): any { return R.once(this, 'SKIP_NO_SUBJECT', () => "no_subject") }
  static get SENT(): any { return R.once(this, 'SENT', () => "sent") }
  static get DELIVERED(): any { return R.once(this, 'DELIVERED', () => "delivered") }
  static get READ(): any { return R.once(this, 'READ', () => "read") }
  static get TERMINAL(): any { return R.once(this, 'TERMINAL', () => R.l(WhatsAppStatus.FAILED, WhatsAppStatus.SKIPPED, WhatsAppStatus.QUOTA_EXCEEDED)) }
  static get SKIP_NO_RECIPIENT(): any { return R.once(this, 'SKIP_NO_RECIPIENT', () => "no_recipient") }
  static get SKIP_NO_TEMPLATE(): any { return R.once(this, 'SKIP_NO_TEMPLATE', () => "no_template") }
  static get SKIP_BILLING(): any { return R.once(this, 'SKIP_BILLING', () => "billing_stopped") }
  static get SKIP_AUTOMATION_OFF(): any { return R.once(this, 'SKIP_AUTOMATION_OFF', () => "automation_disabled") }
  static get SKIP_PLAN(): any { return R.once(this, 'SKIP_PLAN', () => "plan_excluded") }
  static get SKIP_DEMO(): any { return R.once(this, 'SKIP_DEMO', () => "demo_shop") }
  static get SKIP_OWN_NOT_ALLOWED(): any { return R.once(this, 'SKIP_OWN_NOT_ALLOWED', () => "own_mode_not_entitled") }
  static get BUCKET_LABELS(): any { return R.once(this, 'BUCKET_LABELS', () => R.m(["pending", "في الطريق"], ["arrived", "وصلت"], ["failed", "لم تصل"], ["not_sent", "لم تُرسَل"])) }
  static get LABELS(): any { return R.once(this, 'LABELS', () => R.m([WhatsAppStatus.QUEUED, "في الانتظار"], [WhatsAppStatus.SENT, "خرجت إلى واتساب"], [WhatsAppStatus.DELIVERED, "وصلت جهاز الزبون"], [WhatsAppStatus.READ, "قرأها الزبون"], [WhatsAppStatus.FAILED, "لم تصل"], [WhatsAppStatus.SKIPPED, "لم تُرسَل"], [WhatsAppStatus.QUOTA_EXCEEDED, "نفدت الحصّة"])) }
  static get SKIP_REASONS(): any { return R.once(this, 'SKIP_REASONS', () => R.m([WhatsAppStatus.SKIP_AUTOMATION_OFF, "إشعارات واتساب مُطفأةٌ لمتجرك — تُشعَل من «التطبيقات التكاملية ‹ واتساب»."], [WhatsAppStatus.SKIP_EVENT_OFF, "هذا الحدث مُطفأٌ في «إشعارات واتساب» — أشعِله ليُرسَل مستقبلًا."], [WhatsAppStatus.SKIP_NO_RECIPIENT, "لا رقم هاتفٍ لهذا الزبون — أضِفه في بطاقته."], [WhatsAppStatus.SKIP_INVALID_PHONE, "رقم الزبون غير صالحٍ للواتساب — راجِعه في بطاقته."], [WhatsAppStatus.SKIP_NO_CONNECTION, "لا وصلةَ واتساب صالحةٍ وقتَ الإرسال — راجِع شاشة الربط."], [WhatsAppStatus.SKIP_BILLING, "رقم متجرك لا يُرسل حتى تثبت جهة رسومه عند Meta — راجِع «التطبيقات التكاملية ‹ واتساب»."], [WhatsAppStatus.SKIP_NO_TEMPLATE, "لا قالبَ معتمَدٌ لهذا الحدث عند واتساب — العطب عند أبعاد، ونحن نعالجه."], [WhatsAppStatus.SKIP_NO_SUBJECT, "لا طلبَ ولا فاتورةَ تتحدّث عنها الرسالة — العطب عند أبعاد، ونحن نعالجه."], [WhatsAppStatus.SKIP_DUPLICATE, "أُرسلت رسالةٌ لهذا الحدث من قبل — ولا تُرسَل مرّتين."], [WhatsAppStatus.SKIP_QUOTA, "نفدت حصّةُ رسائل الشهر — تتجدّد أوّل الشهر القادم."], [WhatsAppStatus.SKIP_OWN_NOT_ALLOWED, "متجرك في وضع «رقم المتجر» بلا صلاحيةٍ لذلك — راجِع أبعاد."], [WhatsAppStatus.SKIP_PLAN, "باقتُك لا تشمل إشعارات واتساب — راجِع أبعاد للترقية."], [WhatsAppStatus.SKIP_DEMO, "المتجر التجريبي لا يرسل من رقم أبعاد — رسائله من رقمه أثناء تجربة الفوترة فقط."])) }
  static get SKIP_EVENT_OFF(): any { return R.once(this, 'SKIP_EVENT_OFF', () => "event_disabled") }
  static get SKIP_INVALID_PHONE(): any { return R.once(this, 'SKIP_INVALID_PHONE', () => "invalid_phone") }
  static get SKIP_DUPLICATE(): any { return R.once(this, 'SKIP_DUPLICATE', () => "duplicate") }

  static bucket($name: any): any {
$name = R.s($name); 
return (R.at(WhatsAppStatus.BUCKETS, $name) ?? R.l());
  }

  static label($status: any): any {
$status = R.s($status); 
return F.__((R.at(WhatsAppStatus.LABELS, $status) ?? $status));
  }

  static reason($code: any): any {
let $text: any; if ($code != null) $code = R.s($code); 
if (($code == null)) {
return null;
}
$text = (R.at(WhatsAppStatus.SKIP_REASONS, F.trim($code)) ?? null);
return (($text == null) ? null : F.__($text));
  }
}
R.register(WhatsAppStatus)
