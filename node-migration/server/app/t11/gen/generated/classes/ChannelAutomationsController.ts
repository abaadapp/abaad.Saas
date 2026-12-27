// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { InstagramAutomationsSwitch } from './InstagramAutomationsSwitch.js'
import { ChannelAutomationsSwitch } from './ChannelAutomationsSwitch.js'
import { R, F, Rule } from '../../runtime/index.js'

export class ChannelAutomationsController extends Controller {
  static fqcn = "App\\Http\\Controllers\\SuperAdmin\\ChannelAutomationsController"
  static sig: Record<string, string[]> = {"switch":["*request"],"instagram":["*request"]}

  async instagram($request: any): Promise<any> {
let $data: any, $r: any; 
$data = (await R.call($request, "validate", [R.m(["mode", R.l("required", "string", Rule.in(InstagramAutomationsSwitch.MODES))], ["pilot", R.l("nullable", "string", "max:600")]), R.l(), R.m(["mode", F.__("حال الأتمتة")], ["pilot", F.__("متاجر التجربة")])]));
$r = (await InstagramAutomationsSwitch.set(R.at($data, "mode"), R.s((R.at($data, "pilot") ?? ""))));
if (!R.t(R.at($r, "ok"))) {
return R.call(F.back(), "withErrors", [R.m(["instagram_automations", R.at($r, "message")])]);
}
return R.call(F.back(), "with", ["toast", R.m(["msg", (R.t(R.at($r, "changed")) ? F.__("أتمتة إنستقرام: :state.", R.m(["state", F.__(InstagramAutomationsSwitch.label(R.at($data, "mode")))])) : F.__("أتمتة إنستقرام كما هي — لم يتغيّر شيء."))], ["type", (R.t(R.at($r, "changed")) ? "success" : "info")])]);
  }

  async switch($request: any): Promise<any> {
let $data: any, $r: any; 
$data = (await R.call($request, "validate", [R.m(["mode", R.l("required", "string", Rule.in(ChannelAutomationsSwitch.MODES))], ["pilot", R.l("nullable", "string", "max:600")]), R.l(), R.m(["mode", F.__("حال الأتمتة")], ["pilot", F.__("متاجر التجربة")])]));
$r = (await InstagramAutomationsSwitch.setForWhatsApp(R.at($data, "mode"), R.s((R.at($data, "pilot") ?? ""))));
if (!R.t(R.at($r, "ok"))) {
return R.call(F.back(), "withErrors", [R.m(["pilot", R.at($r, "message")])]);
}
return R.call(F.back(), "with", ["toast", R.m(["msg", (R.t(R.at($r, "changed")) ? F.__("أتمتة الردود بالكلمات: :state.", R.m(["state", F.__(ChannelAutomationsSwitch.label(R.at($data, "mode")))])) : F.__("أتمتة الردود بالكلمات كما هي — لم يتغيّر شيء."))], ["type", (R.t(R.at($r, "changed")) ? "success" : "info")])]);
  }
}
R.register(ChannelAutomationsController)
