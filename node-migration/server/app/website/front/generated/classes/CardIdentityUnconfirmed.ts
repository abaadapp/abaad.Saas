// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { CardIdentity } from './CardIdentity.js'
import { R, F, ValidationException } from '../../runtime/index.js'

export class CardIdentityUnconfirmed extends ValidationException {
  static fqcn = "App\\Support\\Store\\CardIdentityUnconfirmed"
  token: any = ""
  source: any = CardIdentity.FROM_CARD

  static offer($token: any, $source: any): any {
let $e: any; $token = R.s($token); $source = R.s($source); 
$e = CardIdentityUnconfirmed.withMessages(R.m([CardIdentity.FIELD, F.__("رسالة البطاقة قد تحتوي على اسمك أو رقمك مع أنك اخترت إخفاء اسم المرسل — عدّلها أو أكّد إرسالها كما هي.")]));
R.setProp($e, "token", $token);
R.setProp($e, "source", $source);
return $e;
  }
}
R.register(CardIdentityUnconfirmed)
