// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Paymob } from './Paymob.js'
import { QuickLinkFailed } from './QuickLinkFailed.js'
import { R, F, Http, Str } from '../../runtime/index.js'

export class QuickLink {
  static fqcn = "App\\Support\\Paymob\\QuickLink"
  static get TIMEOUT(): any { return R.once(this, 'TIMEOUT', () => 20) }

  static async create($gateway: any, $fields: any): Promise<any> {
let $token: any, $parts: any, $name: any, $value: any, $id: any, $response: any, $url: any, $order: any; 
$token = (await QuickLink.token($gateway));
$parts = R.l();
L1: for (const [k1, v1] of R.each($fields)) {
$name = k1;
$value = v1;
if ((($value == null) || ($value === ""))) {
continue L1;
}
$parts = R.put($parts, [R.NEXT], R.m(["name", $name], ["contents", R.s($value)]));
}
L2: for (const [, v2] of R.each(R.call($gateway, "linkMethodIds", []))) {
$id = v2;
$parts = R.put($parts, [R.NEXT], R.m(["name", "payment_methods"], ["contents", R.s($id)]));
}
$parts = R.put($parts, [R.NEXT], R.m(["name", "is_live"], ["contents", (R.t(R.call($gateway, "isLive", [])) ? "true" : "false")]));
$response = (await QuickLink.send((($parts: any): any => (async () => (await R.call(R.call(R.call(R.call(Http.withToken($token), "acceptJson", []), "asMultipart", []), "timeout", [QuickLink.TIMEOUT]), "post", [(R.s(Paymob.BASE) + "/api/ecommerce/payment-links"), R.cp($parts)]))))(R.cp($parts)), undefined, true));
$id = F.trim(R.s(R.call($response, "json", ["id", ""])));
$url = F.trim(R.s(R.call($response, "json", ["shorten_url", ""])));
if ((($id === "") || !R.t(F.filter_var($url, 273)))) {
R.raise(new QuickLinkFailed(F.__("ردّت Paymob بلا رابطٍ صالح — لم يُنشأ الرابط."), 0, ($id !== "")));
}
return R.m(["id", $id], ["short_url", $url], ["order", ((($order = F.trim(R.s(R.call($response, "json", ["order", ""])))) !== "") ? $order : null)], ["expires_at", R.call($response, "json", ["expires_at"])], ["state", R.call($response, "json", ["state"])]);
  }

  static async reason($response: any): Promise<any> {
let $json: any, $message: any; 
$json = R.call($response, "json", []);
$message = (F.is_array($json) ? (R.at($json, "detail") ?? (R.at($json, "message") ?? (await R.call(R.call(R.call(F.collect($json), "flatten", []), "filter", [(($v: any): any => F.is_string($v))]), "first", [])))) : null);
return Str.limit((F.is_string($message) ? F.strip_tags($message) : F.__("خطأٌ غير معروف")), 160);
  }

  static async send($call: any, $auth: any = false, $creates: any = false): Promise<any> {
let $response: any, $status: any; $auth = R.t($auth); $creates = R.t($creates); 
try {
$response = (await R.fn($call)());
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "Illuminate\\Http\\Client\\ConnectionException")) {
R.raise(new QuickLinkFailed(F.__("تعذّر الاتصال بـ Paymob — حاول مرّة أخرى بعد قليل."), 0, $creates));
} else throw err
}
if (R.t(R.call($response, "successful", []))) {
if (!F.is_array(R.call($response, "json", []))) {
R.raise(new QuickLinkFailed(F.__("ردّت Paymob بما لا يُقرأ — لم يُنشأ الرابط."), (await R.call($response, "status", [])), $creates));
}
return $response;
}
$status = (await R.call($response, "status", []));
R.raise(new QuickLinkFailed(((((($status === 401) || ($status === 403)) || R.t($auth))) ? F.__("رفضت Paymob مفتاح API — راجعه في إعدادات Paymob.") : (($status === 404)) ? F.__("رقمُ تكاملٍ لا يطابق بيئة الحساب (Test أو Live) — راجع إعدادات Paymob.") : ((R.cmp($status, 500) >= 0)) ? F.__("Paymob غير متاحة الآن — حاول مرّة أخرى بعد قليل.") : F.__("رفضت Paymob الطلب: :why", R.m(["why", (await QuickLink.reason($response))]))), $status, ((R.t($creates) && (R.cmp($status, 500) >= 0)) && !R.t($auth))));
  }

  static async token($gateway: any): Promise<any> {
let $key: any, $response: any, $token: any; 
$key = R.s(R.prop($gateway, "api_key"));
if (($key === "")) {
R.raise(new QuickLinkFailed(F.__("أكمل إعداد Paymob أولًا.")));
}
$response = (await QuickLink.send((async () => (await R.call(R.call(R.call(Http.acceptJson(), "asJson", []), "timeout", [QuickLink.TIMEOUT]), "post", [(R.s(Paymob.BASE) + "/api/auth/tokens"), R.m(["api_key", $key])]))), true));
$token = R.s(R.call($response, "json", ["token", ""]));
if (($token === "")) {
R.raise(new QuickLinkFailed(F.__("رفضت Paymob مفتاح API — راجعه في إعدادات Paymob.")));
}
return $token;
  }
}
R.register(QuickLink)
