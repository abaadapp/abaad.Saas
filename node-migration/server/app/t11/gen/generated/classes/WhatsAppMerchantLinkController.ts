// مولَّد من Laravel بـ c15/gen، ثمّ حُرّر بيد (WhatsAppPhoneLink): لا يُعاد توليدُه فوقه
/* eslint-disable */
import { Controller } from './Controller.js'
import { WhatsAppSender } from './WhatsAppSender.js'
import { WhatsAppMerchantLink } from './WhatsAppMerchantLink.js'
import { WhatsAppPhoneLink } from './WhatsAppPhoneLink.js'
import { R, F, Rule } from '../../runtime/index.js'

export class WhatsAppMerchantLinkController extends Controller {
  static fqcn = "App\\Http\\Controllers\\SuperAdmin\\WhatsAppMerchantLinkController"
  static sig: Record<string, string[]> = {"mode":["*request"],"coexistence":["*request"],"autoSender":["*request"],"pilot":["*request"],"configId":["*request"],"phone":["*request"]}

  async autoSender($request: any): Promise<any> {
let $on: any, $changed: any; 
$on = R.t(R.at((await R.call($request, "validate", [R.m(["enabled", R.l("required", "boolean")])])), "enabled"));
$changed = (await WhatsAppSender.setEnabled($on));
return R.call(F.back(), "with", ["toast", R.m(["msg", ((!R.t($changed)) ? F.__("اعتماد الأرقام تلقائيًّا كما هو — لم يتغيّر شيء.") : (R.t($on)) ? F.__("عاد اعتماد أرقام التجّار تلقائيًّا.") : F.__("أُوقف اعتماد الأرقام تلقائيًّا. الأرقام المعتمدة لا تتغيّر."))], ["type", (R.t($changed) ? "success" : "info")])]);
  }

  async coexistence($request: any): Promise<any> {
let $data: any, $r: any, $msg: any; 
$data = (await R.call($request, "validate", [R.m(["enabled", R.l("required", "boolean")])]));
$r = (await WhatsAppMerchantLink.setCoexistence(R.t(R.at($data, "enabled"))));
if (!R.t(R.at($r, "ok"))) {
return R.call(F.back(), "withErrors", [R.m(["enabled", R.at($r, "message")])]);
}
$msg = (!R.t(R.at($r, "changed")) ? F.__("خيار البقاء في تطبيق واتساب للأعمال كما هو — لم يتغيّر شيء.") : (R.t(R.at($data, "enabled")) ? F.__("فُتح للتجّار خيار البقاء في تطبيق واتساب للأعمال.") : F.__("أُقفل على التجّار خيار البقاء في تطبيق واتساب للأعمال. الأرقام المربوطة به لا تتغيّر.")));
return R.call(F.back(), "with", ["toast", R.m(["msg", $msg], ["type", (R.t(R.at($r, "changed")) ? "success" : "info")])]);
  }

  async configId($request: any): Promise<any> {
let $data: any, $r: any; 
$data = (await R.call($request, "validate", [R.m(["config_id", R.l("nullable", "string", ("regex:" + R.s(WhatsAppMerchantLink.CONFIG_ID_PATTERN)))])]));
$r = (await WhatsAppMerchantLink.setConfigId((R.at($data, "config_id") ?? null)));
if (!R.t(R.at($r, "ok"))) {
return R.call(F.back(), "withErrors", [R.m(["config_id", R.at($r, "message")])]);
}
return R.call(F.back(), "with", ["toast", R.m(["msg", (R.t(R.at($r, "changed")) ? F.__("حُفظ رقم إعداد الربط المدمج.") : F.__("رقم إعداد الربط المدمج كما هو — لم يتغيّر شيء."))], ["type", (R.t(R.at($r, "changed")) ? "success" : "info")])]);
  }

  async phone($request: any): Promise<any> {
const $on = R.t(R.at((await R.call($request, "validate", [R.m(["enabled", R.l("required", "boolean")])])), "enabled")), $changed = (await WhatsAppPhoneLink.set($on));
return R.call(F.back(), "with", ["toast", R.m(["msg", (!$changed ? F.__("الربط من الهاتف كما هو — لم يتغيّر شيء.") : ($on ? F.__("فُتح الربط من الهاتف.") : F.__("أُقفل الربط من الهاتف. الربط من الكمبيوتر كما هو.")))], ["type", ($changed ? "success" : "info")])]);
  }

  async mode($request: any): Promise<any> {
let $data: any, $r: any, $msg: any; 
$data = (await R.call($request, "validate", [R.m(["mode", R.l("required", "string", Rule.in(WhatsAppMerchantLink.MODES))]), R.l(), R.m(["mode", F.__("طريقة الربط")])]));
$r = (await WhatsAppMerchantLink.set(R.at($data, "mode")));
if (!R.t(R.at($r, "ok"))) {
return R.call(F.back(), "withErrors", [R.m(["mode", R.at($r, "message")])]);
}
$msg = (!R.t(R.at($r, "changed")) ? F.__("طريقة ربط واتساب كما هي — لم يتغيّر شيء.") : F.__("صار التجّار الجدد يربطون واتساب عبر: :way. الوصلات القائمة لا تتغيّر.", R.m(["way", F.__(WhatsAppMerchantLink.label(R.at($r, "now")))])));
return R.call(F.back(), "with", ["toast", R.m(["msg", $msg], ["type", (R.t(R.at($r, "changed")) ? "success" : "info")])]);
  }

  async pilot($request: any): Promise<any> {
let $data: any, $r: any; 
$data = (await R.call($request, "validate", [R.m(["pilot", R.l("nullable", "string", "max:300", "regex:/^[0-9\\s,،]*$/u")]), R.l(), R.m(["pilot", F.__("متاجر التجربة")])]));
$r = (await WhatsAppMerchantLink.setPilot(R.s((R.at($data, "pilot") ?? ""))));
if (!R.t(R.at($r, "ok"))) {
return R.call(F.back(), "withErrors", [R.m(["pilot", R.at($r, "message")])]);
}
return R.call(F.back(), "with", ["toast", R.m(["msg", (R.t(R.at($r, "changed")) ? F.__("حُفظت متاجر التجربة. بقيّة المتاجر كما هي.") : F.__("متاجر التجربة كما هي — لم يتغيّر شيء."))], ["type", (R.t(R.at($r, "changed")) ? "success" : "info")])]);
  }
}
R.register(WhatsAppMerchantLinkController)
