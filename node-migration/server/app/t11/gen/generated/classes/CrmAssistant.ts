// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { AnthropicProvider } from './AnthropicProvider.js'
import { NullProvider } from './NullProvider.js'
import { R, F } from '../../runtime/index.js'

export class CrmAssistant {
  static fqcn = "App\\Support\\CrmAssistant"
  static get SUGGEST(): any { return R.once(this, 'SUGGEST', () => "suggestions_only") }

  static provider(): any {
let _t1: any; 
return (_t1 = R.s(F.config("ai.provider")), (_t1 === "anthropic") ? new AnthropicProvider() : new NullProvider());
  }
}
R.register(CrmAssistant)
