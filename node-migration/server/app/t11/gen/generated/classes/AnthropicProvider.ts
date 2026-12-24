// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { AiReply } from './AiReply.js'
import { R, F, Http } from '../../runtime/index.js'

export class AnthropicProvider {
  static fqcn = "App\\Support\\Ai\\AnthropicProvider"

  async complete($system: any, $messages: any): Promise<any> {
let $response: any, $e: any, $text: any, $block: any; $system = R.s($system); 
if (!R.t(this.ready())) {
return AiReply.fail(F.__("لا مفتاح للمزوّد على الخادم."));
}
try {
$response = (await R.call(R.call(Http.timeout(R.int(F.config("ai.timeout", 20))), "withHeaders", [R.m(["x-api-key", R.s(F.config("ai.anthropic.key"))], ["anthropic-version", R.s(F.config("ai.anthropic.version"))], ["content-type", "application/json"])]), "post", [R.s(F.config("ai.anthropic.url")), R.m(["model", R.s(F.config("ai.anthropic.model"))], ["max_tokens", R.int(F.config("ai.max_tokens", 600))], ["system", $system], ["messages", $messages])]));
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
return AiReply.fail(F.__("تعذّر الوصول إلى المزوّد."));
}
}
if (!R.t(R.call($response, "successful", []))) {
return AiReply.fail(F.__("ردّ المزوّد برمز :code.", R.m(["code", (await R.call($response, "status", []))])));
}
$text = "";
L1: for (const [, v1] of R.each(R.arr(R.call($response, "json", ["content", R.l()])))) {
$block = v1;
if (((R.at($block, "type") ?? "") === "text")) {
$text = R.s($text) + R.s((R.at($block, "text") ?? ""));
}
}
$text = F.trim($text);
return (($text === "") ? AiReply.fail(F.__("ردّ المزوّد بلا نصّ.")) : AiReply.ok($text, this.name()));
  }

  name(): any {

return ("anthropic:" + R.s(F.config("ai.anthropic.model")));
  }

  ready(): any {

return F.filled(F.config("ai.anthropic.key"));
  }
}
R.register(AnthropicProvider)
