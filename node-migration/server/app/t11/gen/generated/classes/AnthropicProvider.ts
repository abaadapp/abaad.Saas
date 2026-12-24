// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class AnthropicProvider {
  static fqcn = "App\\Support\\Ai\\AnthropicProvider"

  name(): any {

return ("anthropic:" + R.s(F.config("ai.anthropic.model")));
  }

  ready(): any {

return F.filled(F.config("ai.anthropic.key"));
  }
}
R.register(AnthropicProvider)
