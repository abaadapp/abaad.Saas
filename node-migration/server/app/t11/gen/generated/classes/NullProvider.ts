// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { AiReply } from './AiReply.js'
import { R, F } from '../../runtime/index.js'

export class NullProvider {
  static fqcn = "App\\Support\\Ai\\NullProvider"

  complete($system: any, $messages: any): any {
void $system; void $messages; $system = R.s($system); 
return AiReply.fail(F.__("المساعد الذكيّ غير مفعَّل — لا مزوّد مضبوط على الخادم."));
  }

  name(): any {

return "null";
  }

  ready(): any {

return false;
  }
}
R.register(NullProvider)
