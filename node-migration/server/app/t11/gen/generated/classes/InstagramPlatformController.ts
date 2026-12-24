// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { InstagramPlatform } from './InstagramPlatform.js'
import { R, F, Rule } from '../../runtime/index.js'

export class InstagramPlatformController extends Controller {
  static fqcn = "App\\Http\\Controllers\\SuperAdmin\\InstagramPlatformController"
  static sig: Record<string, string[]> = {"credentials":["*request"],"mode":["*request"]}

  async credentials($request: any): Promise<any> {
let $data: any, $r: any; 
$data = (await R.call($request, "validate", [R.m(["config_id", R.l("nullable", "string", "max:25")]), R.l(), R.m(["config_id", F.__("رقم إعداد الربط")])]));
$r = (await InstagramPlatform.setConfigId(R.s((R.at($data, "config_id") ?? ""))));
if (!R.t(R.at($r, "ok"))) {
return R.call(F.back(), "withErrors", [R.m(["config_id", R.at($r, "message")])]);
}
return R.call(F.back(), "with", ["toast", R.m(["msg", (R.t(R.at($r, "changed")) ? F.__("حُفظ رقم إعداد الربط.") : F.__("رقم إعداد الربط كما هو — لم يتغيّر شيء."))], ["type", (R.t(R.at($r, "changed")) ? "success" : "info")])]);
  }

  async mode($request: any): Promise<any> {
let $data: any, $r: any; 
$data = (await R.call($request, "validate", [R.m(["mode", R.l("required", "string", Rule.in(InstagramPlatform.MODES))], ["pilot", R.l("nullable", "string", "max:600")]), R.l(), R.m(["mode", F.__("حال ربط إنستقرام")], ["pilot", F.__("متاجر التجربة")])]));
$r = (await InstagramPlatform.setMode(R.at($data, "mode"), R.s((R.at($data, "pilot") ?? ""))));
if (!R.t(R.at($r, "ok"))) {
return R.call(F.back(), "withErrors", [R.m(["pilot", R.at($r, "message")])]);
}
return R.call(F.back(), "with", ["toast", R.m(["msg", (R.t(R.at($r, "changed")) ? F.__("ربط إنستقرام: :state.", R.m(["state", F.__(InstagramPlatform.label(R.at($data, "mode")))])) : F.__("ربط إنستقرام كما هو — لم يتغيّر شيء."))], ["type", (R.t(R.at($r, "changed")) ? "success" : "info")])]);
  }
}
R.register(InstagramPlatformController)
