// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Digits } from './Digits.js'
import { WhatsAppPhone } from './WhatsAppPhone.js'
import { R, F, Cache } from '../../runtime/index.js'

export class CustomerPhone {
  static fqcn = "App\\Support\\CustomerPhone"
  static get MISSING(): any { return R.once(this, 'MISSING', () => "missing") }
  static get SHORT(): any { return R.once(this, 'SHORT', () => "short") }
  static get LONG(): any { return R.once(this, 'LONG', () => "long") }
  static get UNMARKED(): any { return R.once(this, 'UNMARKED', () => "unmarked") }
  static get NO_CODE(): any { return R.once(this, 'NO_CODE', () => "nocode") }
  static get CHARS(): any { return R.once(this, 'CHARS', () => "chars") }
  static get INVISIBLE(): any { return R.once(this, 'INVISIBLE', () => "/[\\x{00A0}\\x{2000}-\\x{200F}\\x{202A}-\\x{202F}\\x{205F}\\x{2066}-\\x{2069}\\x{3000}\\x{FEFF}]/u") }
  static get OMAN(): any { return R.once(this, 'OMAN', () => "968") }
  static get FOREIGN(): any { return R.once(this, 'FOREIGN', () => "foreign") }
  static get OMAN_DIGITS(): any { return R.once(this, 'OMAN_DIGITS', () => 8) }
  static get EIGHT_DIGIT_CODES(): any { return R.once(this, 'EIGHT_DIGIT_CODES', () => R.l("290", "500", "676", "677", "682", "686", "688")) }

  static foreign($digits: any): any {
let $n: any; $digits = R.s($digits); 
$n = F.strlen($digits);
if (((F.str_starts_with($digits, "0") || (R.cmp($n, 8) < 0)) || (R.cmp($n, 15) > 0))) {
return CustomerPhone.FOREIGN;
}
if (($n === 8)) {
return (F.in_array(F.substr($digits, 0, 3), CustomerPhone.EIGHT_DIGIT_CODES, true) ? null : CustomerPhone.NO_CODE);
}
return null;
  }

  static async forget($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
(await Cache.forget(CustomerPhone.key($businessId)));
  }

  static key($businessId: any): any {
$businessId = R.int($businessId); 
return ("customer-phone-review-ids:" + R.s($businessId));
  }

  static omani($local: any): any {
$local = R.s($local); 
return (((R.cmp(F.strlen($local), CustomerPhone.OMAN_DIGITS) < 0)) ? CustomerPhone.SHORT : ((R.cmp(F.strlen($local), CustomerPhone.OMAN_DIGITS) > 0)) ? CustomerPhone.LONG : null);
  }

  static problem($raw: any): any {
let $text: any, $digits: any, $international: any; if ($raw != null) $raw = R.s($raw); 
$text = F.trim(R.s(F.preg_replace(CustomerPhone.INVISIBLE, " ", R.s($raw))));
if (($text === "")) {
return CustomerPhone.MISSING;
}
$text = R.s(Digits.western($text));
if ((!R.t(F.preg_match("/^\\+?\\s*[0-9(][0-9\\s().-]*$/", $text)) || !R.t(F.preg_match("/[0-9]/", $text)))) {
return CustomerPhone.CHARS;
}
$digits = R.s(F.preg_replace("/\\D+/", "", $text));
if ((F.str_starts_with($text, "+") || F.str_starts_with($digits, "00"))) {
$international = (F.str_starts_with($text, "+") ? $digits : F.substr($digits, 2));
return (F.str_starts_with($international, CustomerPhone.OMAN) ? CustomerPhone.omani(F.substr($international, F.strlen(CustomerPhone.OMAN))) : CustomerPhone.foreign($international));
}
if (((F.strlen($digits) > 9) && F.str_starts_with($digits, CustomerPhone.OMAN))) {
return CustomerPhone.omani(F.substr($digits, F.strlen(CustomerPhone.OMAN)));
}
if (!R.same(R.s(F.config("whatsapp.default_country_code", CustomerPhone.OMAN)), CustomerPhone.OMAN)) {
return (R.t(WhatsAppPhone.isValid($digits)) ? null : CustomerPhone.FOREIGN);
}
if ((R.cmp(F.strlen($digits), CustomerPhone.OMAN_DIGITS) > 0)) {
return CustomerPhone.UNMARKED;
}
return CustomerPhone.omani($digits);
  }

  static refusal($raw: any): any {
let _t1: any; if ($raw != null) $raw = R.s($raw); 
return (_t1 = CustomerPhone.problem($raw), (R.same(_t1, null) || R.same(_t1, CustomerPhone.MISSING)) ? null : (R.same(_t1, CustomerPhone.SHORT) || R.same(_t1, CustomerPhone.LONG)) ? F.__("رقم الهاتف العُماني يجب أن يتكون من 8 أرقام.") : (R.same(_t1, CustomerPhone.UNMARKED)) ? F.__("رقم الهاتف العُماني يجب أن يتكون من 8 أرقام. أمّا الرقم الدولي فيُكتب بـ + أو 00 ثمّ مفتاح الدولة، مثل +971501234567 أو 00971501234567.") : (R.same(_t1, CustomerPhone.NO_CODE)) ? F.__("هذا رقمٌ عُمانيٌّ بلا مفتاحه — اكتبه +968 ثمّ الأرقام الثمانية، أو اكتب الرقم الدولي كاملًا بمفتاح دولته.") : (R.same(_t1, CustomerPhone.CHARS)) ? F.__("رقم الهاتف لا يقبل إلّا الأرقام والمسافات والشرطة، و+ في أوّله.") : F.__("الرقم الدولي غير صحيح — بعد + أو 00 يُكتب مفتاح الدولة ثمّ الرقم، من 9 إلى 15 خانة، مثل +971501234567."));
  }
}
R.register(CustomerPhone)
