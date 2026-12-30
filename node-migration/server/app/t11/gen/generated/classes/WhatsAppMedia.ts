// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { MetaWhatsAppClient } from './MetaWhatsAppClient.js'
import { R, F, Http, Storage } from '../../runtime/index.js'

export class WhatsAppMedia {
  static fqcn = "App\\Support\\WhatsAppMedia"
  static get INBOUND_KINDS(): any { return R.once(this, 'INBOUND_KINDS', () => R.add(WhatsAppMedia.KINDS, R.m(["audio/ogg", "audio"], ["audio/mpeg", "audio"], ["audio/aac", "audio"], ["audio/mp4", "audio"], ["audio/amr", "audio"], ["video/mp4", "video"], ["video/3gpp", "video"]))) }
  static get MAX_FILES(): any { return R.once(this, 'MAX_FILES', () => 3) }
  static get MAX_KB(): any { return R.once(this, 'MAX_KB', () => 10240) }
  static get EXTENSIONS(): any { return R.once(this, 'EXTENSIONS', () => R.l("jpg", "jpeg", "png", "webp", "pdf")) }
  static get IMAGE_MAX_KB(): any { return R.once(this, 'IMAGE_MAX_KB', () => 5120) }
  static get KINDS(): any { return R.once(this, 'KINDS', () => R.m(["image/jpeg", "image"], ["image/png", "image"], ["image/webp", "image"], ["application/pdf", "document"])) }
  static get SUFFIXES(): any { return R.once(this, 'SUFFIXES', () => R.m(["image/jpeg", "jpg"], ["image/png", "png"], ["image/webp", "webp"], ["application/pdf", "pdf"])) }
  static get INBOUND_SUFFIXES(): any { return R.once(this, 'INBOUND_SUFFIXES', () => R.m(["audio/ogg", "ogg"], ["audio/mpeg", "mp3"], ["audio/aac", "aac"], ["audio/mp4", "m4a"], ["audio/amr", "amr"], ["video/mp4", "mp4"], ["video/3gpp", "3gp"])) }
  static get AV_MAX_KB(): any { return R.once(this, 'AV_MAX_KB', () => 16384) }
  static get STICKER_MAX_KB(): any { return R.once(this, 'STICKER_MAX_KB', () => 512) }

  static base(): any {

return ((F.rtrim(R.s(F.config("whatsapp.graph_url")), "/") + "/") + R.s(F.config("whatsapp.api_version")));
  }

  static baseMime($mime: any): any {
if ($mime != null) $mime = R.s($mime); 
return F.strtolower(F.trim(R.at(F.explode(";", R.s($mime)), 0)));
  }

  static client($connection: any): any {

return R.call(Http.withToken(R.prop($connection, "access_token")), "timeout", [(R.int(F.config("whatsapp.timeout", 15)) * 4)]);
  }

  static async deliver($line: any, $to: any, $body: any, $files: any = R.l()): Promise<any> {
let $text: any, $sent: any, $first: any, $result: any, $file: any, $kind: any, $upload: any; $to = R.s($to); if ($body != null) $body = R.s($body); 
$text = F.trim(R.s($body));
$sent = 0;
$first = null;
if (($text !== "")) {
$result = (await MetaWhatsAppClient.sendText($line, $to, $text));
if (!R.t(R.at($result, "ok"))) {
return R.m(["state", "failed"], ["id", null], ["message", R.s(R.at($result, "message"))], ["sent", 0]);
}
$first = R.at($result, "id");
(($sent = R.num($sent) + 1) - 1);
}
L1: for (const [, v1] of R.each($files)) {
$file = v1;
$kind = WhatsAppMedia.kind((R.at($file, "mime") ?? null));
if (($kind == null)) {
return WhatsAppMedia.stopped($first, $sent, F.__("نوعُ الملفّ لا يُرسَل على واتساب."));
}
$upload = (await WhatsAppMedia.upload($line, R.at($file, "disk"), R.at($file, "path"), R.at($file, "mime"), R.at($file, "name")));
if (!R.t(R.at($upload, "ok"))) {
return WhatsAppMedia.stopped($first, $sent, R.s(R.at($upload, "message")));
}
$result = (await MetaWhatsAppClient.sendMedia($line, $to, $kind, R.s(R.at($upload, "id")), null, R.at($file, "name")));
if (!R.t(R.at($result, "ok"))) {
return WhatsAppMedia.stopped($first, $sent, R.s(R.at($result, "message")));
}
$first ??= R.at($result, "id");
(($sent = R.num($sent) + 1) - 1);
}
if (($sent === 0)) {
return R.m(["state", "failed"], ["id", null], ["message", F.__("لا شيءَ يُرسَل.")], ["sent", 0]);
}
return R.m(["state", "sent"], ["id", $first], ["message", null], ["sent", $sent]);
  }

  static displayKind($mediaType: any, $mime: any): any {
if ($mediaType != null) $mediaType = R.s($mediaType); if ($mime != null) $mime = R.s($mime); 
if (($mediaType === "sticker")) {
return "sticker";
}
return ((F.str_starts_with(WhatsAppMedia.baseMime($mime), "image/")) ? "image" : (F.str_starts_with(WhatsAppMedia.baseMime($mime), "audio/")) ? "audio" : (F.str_starts_with(WhatsAppMedia.baseMime($mime), "video/")) ? "video" : "document");
  }

  static async download($connection: any, $mediaId: any): Promise<any> {
let $lookup: any, $e: any, $url: any, $mime: any, $file: any, $body: any; $mediaId = R.s($mediaId); 
if ((F.trim($mediaId) === "")) {
return R.m(["ok", false], ["contents", null], ["mime", null], ["message", F.__("لا معرّفَ للملفّ.")]);
}
try {
$lookup = (await R.call(R.call(WhatsAppMedia.client($connection), "acceptJson", []), "get", [((R.s(WhatsAppMedia.base()) + "/") + R.s($mediaId))]));
} catch (err: any) {
R.fatal(err);
{
$e = err;
return R.m(["ok", false], ["contents", null], ["mime", null], ["message", R.call($e, "getMessage", [])]);
}
}
$url = (R.t(R.call($lookup, "successful", [])) ? R.s(R.call($lookup, "json", ["url", ""])) : "");
if (($url === "")) {
return R.m(["ok", false], ["contents", null], ["mime", null], ["message", R.s((R.call($lookup, "json", ["error.message"]) ?? F.__("لم تُعِد ميتا رابطًا للملفّ.")))]);
}
$mime = R.s(R.call($lookup, "json", ["mime_type", ""]));
try {
$file = (await R.call(WhatsAppMedia.client($connection), "get", [$url]));
} catch (err: any) {
R.fatal(err);
{
$e = err;
return R.m(["ok", false], ["contents", null], ["mime", null], ["message", R.call($e, "getMessage", [])]);
}
}
if (!R.t(R.call($file, "successful", []))) {
return R.m(["ok", false], ["contents", null], ["mime", null], ["message", F.__("تعذّر تنزيلُ الملفّ.")]);
}
$body = R.call($file, "body", []);
if (($body === "")) {
return R.m(["ok", false], ["contents", null], ["mime", null], ["message", F.__("وصل الملفُّ فارغًا.")]);
}
return R.m(["ok", true], ["contents", $body], ["mime", (($mime !== "") ? $mime : null)], ["message", null]);
  }

  static inboundKind($type: any, $mime: any): any {
$type = R.s($type); if ($mime != null) $mime = R.s($mime); 
$mime = WhatsAppMedia.baseMime($mime);
if (($type === "sticker")) {
return (($mime === "image/webp") ? "sticker" : null);
}
return (R.at(WhatsAppMedia.INBOUND_KINDS, (($mime === "image/jpg") ? "image/jpeg" : $mime)) ?? null);
  }

  static inboundMaxKb($kind: any): any {
let _t1: any; $kind = R.s($kind); 
return (_t1 = $kind, (_t1 === "audio" || _t1 === "video") ? WhatsAppMedia.AV_MAX_KB : (_t1 === "sticker") ? WhatsAppMedia.STICKER_MAX_KB : null);
  }

  static kind($mime: any): any {
if ($mime != null) $mime = R.s($mime); 
$mime = F.strtolower(F.trim(R.s($mime)));
if (($mime === "image/jpg")) {
$mime = "image/jpeg";
}
return (R.at(WhatsAppMedia.KINDS, $mime) ?? null);
  }

  static no($code: any, $message: any): any {
$code = R.s($code); $message = R.s($message); 
return R.m(["ok", false], ["id", null], ["code", $code], ["message", $message]);
  }

  static rules($field: any): any {
$field = R.s($field); 
return R.m([$field, R.l("nullable", "array", ("max:" + R.s(WhatsAppMedia.MAX_FILES)))], [(R.s($field) + ".*"), R.l("file", ("max:" + R.s(WhatsAppMedia.MAX_KB)), ("extensions:" + F.implode(",", WhatsAppMedia.EXTENSIONS)))]);
  }

  static stopped($first: any, $sent: any, $reason: any): any {
if ($first != null) $first = R.s($first); $sent = R.int($sent); $reason = R.s($reason); 
return R.m(["state", ((R.cmp($sent, 0) > 0) ? "partial" : "failed")], ["id", $first], ["message", $reason], ["sent", $sent]);
  }

  static suffix($mime: any): any {
if ($mime != null) $mime = R.s($mime); 
$mime = WhatsAppMedia.baseMime($mime);
return (R.at(WhatsAppMedia.SUFFIXES, (($mime === "image/jpg") ? "image/jpeg" : $mime)) ?? (R.at(WhatsAppMedia.INBOUND_SUFFIXES, $mime) ?? "bin"));
  }

  static async upload($connection: any, $disk: any, $path: any, $mime: any, $name: any): Promise<any> {
let $kind: any, $bytes: any, $response: any, $e: any, $id: any; $disk = R.s($disk); $path = R.s($path); $mime = R.s($mime); $name = R.s($name); 
$kind = WhatsAppMedia.kind($mime);
if (($kind == null)) {
return WhatsAppMedia.no("unsupported_type", F.__("نوعُ الملفّ لا يُرسَل على واتساب."));
}
if (!R.t((await R.call(Storage.disk($disk), "exists", [$path])))) {
return WhatsAppMedia.no("file_missing", F.__("لم يُعثر على الملفّ المرفوع."));
}
$bytes = R.int(R.call(Storage.disk($disk), "size", [$path]));
if ((($kind === "image") && (R.cmp($bytes, (R.num(WhatsAppMedia.IMAGE_MAX_KB) * 1024)) > 0))) {
return WhatsAppMedia.no("image_too_large", F.__("الصورةُ أكبرُ من :n ميجابايت — وهو حدُّ واتساب للصور.", R.m(["n", R.int(R.div(R.num(WhatsAppMedia.IMAGE_MAX_KB), 1024))])));
}
try {
$response = (await R.call((await R.call(WhatsAppMedia.client($connection), "attach", ["file", (await R.call(Storage.disk($disk), "get", [$path])), $name, R.m(["Content-Type", $mime])])), "post", [(((R.s(WhatsAppMedia.base()) + "/") + R.s(R.prop($connection, "phone_number_id"))) + "/media"), R.m(["messaging_product", "whatsapp"], ["type", $mime])]));
} catch (err: any) {
R.fatal(err);
{
$e = err;
return WhatsAppMedia.no("network_error", R.call($e, "getMessage", []));
}
}
$id = (R.t(R.call($response, "successful", [])) ? R.call($response, "json", ["id"]) : null);
if (F.filled($id)) {
return R.m(["ok", true], ["id", R.s($id)], ["code", null], ["message", null]);
}
return WhatsAppMedia.no(R.s((R.call($response, "json", ["error.code"]) ?? (await R.call($response, "status", [])))), R.s((R.call($response, "json", ["error.message"]) ?? F.__("تعذّر رفعُ الملفّ."))));
  }
}
R.register(WhatsAppMedia)
