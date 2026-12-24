// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class AiReply {
  static fqcn = "App\\Support\\Ai\\AiReply"
  p$ok: any
  text: any
  error: any
  model: any

  constructor($ok: any, $text: any, $error: any, $model: any) {
void $ok; void $text; void $error; void $model; $ok = R.t($ok); $text = R.s($text); if ($error != null) $error = R.s($error); if ($model != null) $model = R.s($model); this.p$ok = $ok; this.text = $text; this.error = $error; this.model = $model; 

  }

  static fail($error: any): any {
$error = R.s($error); 
return new AiReply(false, "", $error, null);
  }

  static ok($text: any, $model: any = null): any {
$text = R.s($text); if ($model != null) $model = R.s($model); 
return new AiReply(true, $text, null, $model);
  }
}
R.register(AiReply)
