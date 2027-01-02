/* eslint-disable */
// الربطُ من الهاتف — مكتوبٌ بيد، في Node وحده (طلبُ المالك 2027-01-01).
//
// أداةُ Meta (`FB.login`) تفتح «نافذة» تصير على الهاتف تبويبًا يفقد صلته بأبعاد في منتصف الخطوات، فلا يعود منه الرمز. وMeta توثّق طريقًا
// ثانيًا للإعداد نفسِه (`config_id`): يُفتح عنوانُ الدخول في التبويب نفسه، ويعود إلى `redirect_uri` ومعه `code` و`state`
// (Facebook Login for Business › Build a manual login flow). والتطبيقُ والإعدادُ والفحوصُ بعد الرمز هي هي: `WhatsAppOnboarding.connect`.
//
// ويلزمه أن يُكتب عنوانُ الرجوع في «Valid OAuth Redirect URIs» بلوحة Meta، وإلّا ردّته. فيبقى مقفلًا حتى يفتحه المالك بعدها.
import { Activity } from './Activity.js'
import { Setting } from './Setting.js'
import { WhatsAppMerchantLink } from './WhatsAppMerchantLink.js'
import { WhatsAppOnboarding } from './WhatsAppOnboarding.js'
import { R, F, DB, Cache, Str } from '../../runtime/index.js'

export class WhatsAppPhoneLink {
  static fqcn = "App\\Support\\WhatsAppPhoneLink"
  static get KEY(): any { return "whatsapp_phone_link" }
  /**
   * عنوانُ الهاتف `m.` لا `www.`: مع `www.` تدور صفحةُ الدخول عند Meta بين العنوانين على iPhone («Too many redirects»)، ومع `m.` وصل المالكُ
   * من Safari على هاتفه إلى صفحة الربط (2027-01-02). وتوصي به Meta لمتصفّح الهاتف في Business Login (Meta Business Extension › Mobile).
   */
  static get DIALOG(): any { return "https://m.facebook.com" }
  /**
   * طريقةُ العرض. بلا `display` تعيد Meta الهاتفَ إلى `page`: صفحةُ سطح المكتب بإطارها، وزرُّ المتابعة قد لا يُبلغ. و`popup` هو ما تفتح به أداتُها
   * على الكمبيوتر وما في مثالها لإنستقرام، ويبقى إلى صفحة الدخول على iPhone وiPad وAndroid. و`touch` يُسقط iPad إلى الصفحة الرئيسيّة (قُرئ من Meta 2027-01-02)
   */
  static get DISPLAY(): any { return "popup" }
  /** عنوانُ الدخول نفسُه، لهاتف */
  static onPhone($url: any): string { return R.s($url).replace(/^https:\/\/www\.facebook\.com\//, this.DIALOG + "/") + "&display=" + this.DISPLAY }
  /** ما يمهله التاجرُ في صفحات Meta. والرمزُ يُبدَّل فورَ رجوعه */
  static get STATE_MINUTES(): any { return 20 }

  static async row(): Promise<any> { return (await R.call(R.call(R.call(Setting.query().whereNull("business_id"), "where", ["key", this.KEY]), "orderByDesc", ["id"]), "first", [])) }
  static async open(): Promise<boolean> { return R.same(R.prop((await this.row()), "value"), "1") }
  static async set($on: boolean): Promise<boolean> {
return (await DB.transaction((async () => {
(await DB.select("select pg_advisory_xact_lock(hashtext('whatsapp-phone-link'))"));
if ((await this.open()) === $on) return false;
const $row = (await WhatsAppMerchantLink.write((await this.row()), this.KEY, ($on ? "1" : "0")));
(await Activity.log("settings", ($on ? "واتساب — فُتح الربط من الهاتف" : "واتساب — أُقفل الربط من الهاتف"), R.m(["subject_type", "App\\Models\\Setting"], ["subject_id", R.prop($row, "id")])));
return true; })));
  }
  static async state(): Promise<any> { return R.m(["open", (await this.open())], ["redirect_uri", this.redirectUri()]) }
  static redirectUri(): string { return R.s(F.route("admin.integrations.whatsapp.embedded.return")) }
  static stateKey($state: any): string { return "whatsapp_phone_state:" + R.s(F.hash("sha256", R.s($state))) }

  /** عنوانُ صفحة الدخول عند Meta. والحالُ سرٌّ يُستعمل مرّة، مربوطٌ بالمتجر ومن ضغط ونوعِ الرقم: ما يعود لا يقرّر لأيّ متجرٍ هو */
  static async begin($business: any, $user: any, $type: any): Promise<string> {
const $state = R.s(Str.random(40)), $app = (R.same($type, WhatsAppOnboarding.COEXISTENCE)), $version = R.s(F.config("whatsapp.es_version"));
(await Cache.put(this.stateKey($state), R.m(["business_id", R.int(R.prop($business, "id"))], ["user_id", R.int(R.prop($user, "id"))], ["type", R.s($type)]), R.call(F.now(), "addMinutes", [this.STATE_MINUTES])));
// ما ترسله النافذةُ على الكمبيوتر بعينه (`EmbeddedSignup.launchExtras`)
const $extras = { setup: {}, ...($app ? { featureType: R.s(F.config("whatsapp.feature_type")) } : {}), sessionInfoVersion: R.s(F.config("whatsapp.session_info_version")), ...($version !== "" ? { version: $version } : {}) };
const $query = new URLSearchParams({ client_id: R.s(F.config("whatsapp.app_id")), config_id: R.s((await WhatsAppMerchantLink.configId())), redirect_uri: this.redirectUri(), response_type: "code", override_default_response_type: "true", display: this.DISPLAY, state: $state, extras: JSON.stringify($extras) });
return `${this.DIALOG}/${R.s(F.config("whatsapp.api_version"))}/dialog/oauth?${$query}`;
  }

  /** نوعُ الربط الذي بدأه هذا المستخدمُ لهذا المتجر، أو null. يُقرأ مرّةً واحدة: ما فُتح ثانيةً أو بدأه غيرُه ليس له */
  static async claim($business: any, $user: any, $state: any): Promise<string | null> {
const $held = (F.filled($state) && F.is_string($state)) ? (await Cache.pull(this.stateKey($state))) : null;
return ($held == null || !R.same(R.at($held, "business_id"), R.int(R.prop($business, "id"))) || !R.same(R.at($held, "user_id"), R.int(R.prop($user, "id")))) ? null : R.s(R.at($held, "type"));
  }
  /** ما عاد من Meta. ولا يُقرأ من العنوان رقمٌ ولا حساب: يُسأل عنهما الرمز */
  static async finish($business: any, $user: any, $type: string, $code: any, $error: any): Promise<any> {
if (F.filled($error)) return this.no(F.__("لم يكتمل الربط في صفحة Meta — لم يتغيّر شيء. أعد المحاولة متى شئت."));
const $clean = (F.is_string($code) ? R.s($code).replace(/#_$/, "").trim() : "");
if ($clean.length < 10 || $clean.length > 2000) return this.no(F.__("لم يكتمل الربط — لم يصل رمز من Meta. أعد المحاولة."));
return (await WhatsAppOnboarding.connect($business, $user, $clean, null, null, $type, this.redirectUri()));
  }
  /** أين وقف الربطُ من الهاتف، لمدير المنصّة في سجلّ نشاطها. «بدأ» بلا «عاد»: لم يرجع من Meta، أو رجع في متصفّحٍ لم يدخل فيه. ولا رمزَ هنا ولا عنوان */
  static async trace($business: any, $what: string, $channel: string = "واتساب"): Promise<void> { (await Activity.log("settings", F.mb_substr($channel + " — " + $what, 0, 250), R.m(["business_id", R.prop($business, "id")]))); }
  static device($agent: any, $from: any): string {
const $a = R.s($agent), $os = /iPhone|iPad|iPod|Macintosh/.test($a) ? "iPhone أو iPad" : (/Android/i.test($a) ? "Android" : "جهاز آخر");
return $os + (R.same($from, "app") ? "، من أيقونة أبعاد" : (/FxiOS|EdgiOS|Firefox|EdgA|OPT|OPR|SamsungBrowser/.test($a) ? "، من متصفّح آخر" : (/CriOS|Chrome/.test($a) ? "، من Chrome" : (/Safari/.test($a) ? "، من Safari" : "، من متصفّح آخر"))));
  }
  static no($message: any): any { return R.m(["ok", false], ["message", $message]) }
}
R.register(WhatsAppPhoneLink)
