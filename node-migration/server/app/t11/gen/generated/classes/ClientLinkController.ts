// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { WhatsAppOnboarding } from './WhatsAppOnboarding.js'
import { WhatsAppClientLinks } from './WhatsAppClientLinks.js'
import { WhatsAppClientLink } from './WhatsAppClientLink.js'
import { WhatsAppEmbeddedSignup } from './WhatsAppEmbeddedSignup.js'
import { R, F, Inertia } from '../../runtime/index.js'

export class ClientLinkController extends Controller {
  static fqcn = "App\\Http\\Controllers\\WhatsApp\\ClientLinkController"
  static sig: Record<string, string[]> = {"open":["*request","token"],"show":["*request"],"connect":["*request"],"register":["*request"]}
  static get DONE(): any { return R.once(this, 'DONE', () => "whatsapp_client_link_done") }
  static get SESSION(): any { return R.once(this, 'SESSION', () => "whatsapp_client_link") }

  back(): any {

return R.call(F.redirect(), "route", ["clientLink.show"]);
  }

  async connect($request: any): Promise<any> {
let $link: any, $data: any, $result: any; 
$link = (await this.current($request));
if (($link == null)) {
return R.call(this.back(), "withErrors", [R.m(["code", F.__("افتح الرابط الذي وصلك من جديد.")])]);
}
$data = (await R.call($request, "validate", [R.m(["code", R.l("required", "string", "min:10", "max:2000")], ["waba_id", R.l("nullable", "string", "max:100")], ["phone_number_id", R.l("nullable", "string", "max:100")], ["type", R.l("nullable", "string", ("in:" + F.implode(",", WhatsAppOnboarding.TYPES)))], ["shop_confirmed", R.l("accepted")]), R.m(["shop_confirmed.accepted", F.__("أكّد أنّ المتجر متجرك قبل الربط.")])]));
$result = (await WhatsAppClientLinks.connect($link, R.at($data, "code"), (R.at($data, "waba_id") ?? null), (R.at($data, "phone_number_id") ?? null), (R.at($data, "type") ?? WhatsAppOnboarding.CLOUD_API), R.call($request, "ip", [])));
if (!R.t(R.at($result, "ok"))) {
return R.call(this.back(), "withErrors", [R.m([R.at($result, "field"), R.at($result, "message")])]);
}
if (R.t((await R.call(R.call(WhatsAppClientLink.query().whereKey(R.prop($link, "id")), "whereNotNull", ["connected_at"]), "exists", [])))) {
R.call(R.call($request, "session", []), "put", [ClientLinkController.DONE, R.prop($link, "id")]);
}
return R.call(this.back(), "with", ["status", R.at($result, "message")]);
  }

  async current($request: any): Promise<any> {
let $id: any; 
$id = R.int((await R.call(R.call($request, "session", []), "get", [ClientLinkController.SESSION])));
return ((R.cmp($id, 0) > 0) ? (await R.call(WhatsAppClientLink.query().with("business"), "find", [$id])) : null);
  }

  async mine($request: any, $link: any): Promise<any> {

return R.same(R.int((await R.call(R.call($request, "session", []), "get", [ClientLinkController.DONE]))), R.int(R.prop($link, "id")));
  }

  async open($request: any, $token: any): Promise<any> {
let $link: any; $token = R.s($token); 
$link = (await WhatsAppClientLinks.find($token));
F.abort_if(($link == null), 404);
R.call(R.call($request, "session", []), "put", [ClientLinkController.SESSION, R.prop($link, "id")]);
return R.call(F.redirect(), "route", ["clientLink.show"]);
  }

  async register($request: any): Promise<any> {
let $link: any, $data: any, $result: any; 
$link = (await this.current($request));
if ((($link == null) || !R.t((await this.mine($request, $link))))) {
return R.call(this.back(), "withErrors", [R.m(["pin", F.__("لا رقم ينتظر التفعيل من هذه الصفحة — فعّله من حساب متجرك في أبعاد.")])]);
}
$data = (await R.call($request, "validate", [R.m(["pin", R.l("required", "digits:6")])]));
$result = (await WhatsAppClientLinks.register($link, R.at($data, "pin")));
return (R.t(R.at($result, "ok")) ? R.call(this.back(), "with", ["status", R.at($result, "message")]) : R.call(this.back(), "withErrors", [R.m(["pin", R.at($result, "message")])]));
  }

  async show($request: any): Promise<any> {
let $link: any, $state: any, $mine: any, $response: any; 
$link = (await this.current($request));
$state = (R.t($link) ? (await WhatsAppClientLinks.pageState($link)) : WhatsAppClientLinks.MISSING);
$mine = (($link != null) && R.t((await this.mine($request, $link))));
if ((R.t($link) && R.same($state, WhatsAppClientLinks.OPEN))) {
(await WhatsAppClientLinks.opened($link, R.call($request, "userAgent", [])));
}
$response = R.call(Inertia.render("Auth/WhatsappLink", R.m(["link", R.m(["state", $state], ["shop", ((R.same($state, WhatsAppClientLinks.OPEN) || R.t($mine)) ? R.prop((await R.prop($link, "business")), "name") : null)], ["expires", (R.same($state, WhatsAppClientLinks.OPEN) ? R.call(R.call(R.call(R.prop($link, "expires_at"), "copy", []), "timezone", [F.config("app.timezone")]), "format", ["Y-m-d H:i"]) : null)], ["phone", (R.t($mine) ? R.prop($link, "connected_phone") : null)], ["needs_pin", (R.t($mine) && R.t((await WhatsAppClientLinks.awaitsPin($link))))])], ["config", (R.same($state, WhatsAppClientLinks.OPEN) ? (await WhatsAppEmbeddedSignup.publicConfig()) : null)], ["year", R.prop(F.now(), "year")])), "toResponse", [$request]);
R.call(R.prop($response, "headers"), "set", ["Cache-Control", "no-store, private"]);
return $response;
  }
}
R.register(ClientLinkController)
