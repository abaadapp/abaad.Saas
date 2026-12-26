// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { GiftOrders } from './GiftOrders.js'
import { CardIdentityUnconfirmed } from './CardIdentityUnconfirmed.js'
import { Digits } from './Digits.js'
import { GiftCardProduct } from './GiftCardProduct.js'
import { DeliveryPaper } from './DeliveryPaper.js'
import { NameTransliterator } from './NameTransliterator.js'
import { R, F } from '../../runtime/index.js'

export class CardIdentity {
  static fqcn = "App\\Support\\Store\\CardIdentity"
  static get FIELD(): any { return R.once(this, 'FIELD', () => "card_identity_ack") }
  static get FROM_ITEMS(): any { return R.once(this, 'FROM_ITEMS', () => "items") }
  static get FROM_CARD(): any { return R.once(this, 'FROM_CARD', () => "card") }
  static get PARTICLES(): any { return R.once(this, 'PARTICLES', () => R.l("al", "el", "bin", "ben", "bint", "ibn", "abu", "abo", "umm", "om", "abd", "abdul", "بن", "بنت", "ابن", "ابو", "ام", "عبد")) }

  static async applies($businessId: any, $form: any): Promise<any> {
$businessId = R.int($businessId); 
return ((R.t((await CardIdentity.on($businessId))) && R.t((await GiftOrders.wanted($businessId, $form)))) && R.t(F.filter_var((R.at($form, "hide_sender") ?? false), 258)));
  }

  static async check($businessId: any, $form: any, $lines: any): Promise<any> {
let _t1: any, $text: any, $from: any, $name: any, $phone: any, $recipient: any, $token: any; $businessId = R.int($businessId); 
if (!R.t((await CardIdentity.applies($businessId, $form)))) {
return null;
}
(_t1 = CardIdentity.message($businessId, $form, $lines), $text = R.at(_t1, 0), $from = R.at(_t1, 1), _t1);
$name = R.s((R.at($form, "name") ?? ""));
$phone = R.s((R.at($form, "phone") ?? ""));
$recipient = R.s((R.at($form, "recipient_name") ?? ""));
if (!R.t(CardIdentity.reveals($text, $name, $phone, $recipient))) {
return null;
}
$token = CardIdentity.token($businessId, $text, $name, $phone, $recipient);
if (R.t(F.hash_equals($token, R.s((R.at($form, CardIdentity.FIELD) ?? ""))))) {
return null;
}
R.raise(CardIdentityUnconfirmed.offer($token, $from));
  }

  static hasName($message: any, $name: any, $recipient: any): any {
let $words: any, $mine: any, $theirs: any, $forms: any, $word: any; $message = R.s($message); $name = R.s($name); $recipient = R.s($recipient); 
$words = CardIdentity.words($message);
$mine = CardIdentity.words($name);
if ((R.same($words, R.l()) || R.same($mine, R.l()))) {
return false;
}
if (((F.count($mine) >= 2) && R.t(CardIdentity.inSequence($words, $mine)))) {
return true;
}
$theirs = F.array_merge(R.l(), ...R.vals(CardIdentity.words($recipient)));
L1: for (const [, v1] of R.each($mine)) {
$forms = v1;
$forms = F.array_values(F.array_filter($forms, (($f: any): any => { $f = R.s($f); return ((F.mb_strlen($f) >= 3) && !F.in_array($f, CardIdentity.PARTICLES, true)) })));
if ((R.same($forms, R.l()) || !R.same(F.array_intersect($forms, $theirs), R.l()))) {
continue L1;
}
L2: for (const [, v2] of R.each($words)) {
$word = v2;
if (!R.same(F.array_intersect($forms, $word), R.l())) {
return true;
}
}
}
return false;
  }

  static hasPhone($message: any, $phone: any): any {
let $digits: any, $key: any, $digit: any, $runs: any, $run: any; $message = R.s($message); $phone = R.s($phone); 
$digits = R.s(F.preg_replace("/\\D+/", "", R.s(Digits.western($phone))));
if ((F.strlen($digits) < 7)) {
return false;
}
$key = F.substr($digits, (-8));
$digit = "[0-9\\x{0660}-\\x{0669}\\x{06F0}-\\x{06F9}]";
F.preg_match_all((((("/" + R.s($digit)) + "(?:[\\s\\-().\\/]*") + R.s($digit)) + "){6,}/u"), $message, (m: any) => ($runs = m));
L3: for (const [, v3] of R.each(R.at($runs, 0))) {
$run = v3;
if (F.str_contains(R.s(F.preg_replace("/\\D+/", "", R.s(Digits.western($run)))), $key)) {
return true;
}
}
return false;
  }

  static inSequence($words: any, $name: any): any {
let $n: any, $i: any, $all: any, $k: any; 
$n = F.count($name);
L4: for (($i = 0); (R.cmp(R.add($i, $n), F.count($words)) <= 0); (($i = R.num($i) + 1) - 1)) {
$all = true;
L5: for (($k = 0); (R.cmp($k, $n) < 0); (($k = R.num($k) + 1) - 1)) {
if (R.same(F.array_intersect(R.at($words, R.add($i, $k)), R.at($name, $k)), R.l())) {
$all = false;
break L5;
}
}
if (R.t($all)) {
return true;
}
}
return false;
  }

  static message($businessId: any, $form: any, $lines: any): any {
$businessId = R.int($businessId); 
if (R.t(GiftCardProduct.on($businessId))) {
return R.l(R.s(GiftCardProduct.orderMessage($lines)), CardIdentity.FROM_ITEMS);
}
return R.l(F.trim(R.s((R.at($form, "card") ?? ""))), CardIdentity.FROM_CARD);
  }

  static normalize($text: any): any {
$text = R.s($text); 
$text = F.mb_strtolower($text);
$text = R.s(F.preg_replace("/[\\x{064B}-\\x{065F}\\x{0670}\\x{0640}\\x{200C}\\x{200D}]/u", "", $text));
return F.strtr($text, R.m(["أ", "ا"], ["إ", "ا"], ["آ", "ا"], ["ٱ", "ا"], ["ى", "ي"], ["ئ", "ي"], ["ؤ", "و"], ["ة", "ه"], ["á", "a"], ["à", "a"], ["â", "a"], ["ä", "a"], ["ã", "a"], ["é", "e"], ["è", "e"], ["ê", "e"], ["ë", "e"], ["í", "i"], ["ì", "i"], ["î", "i"], ["ï", "i"], ["ó", "o"], ["ò", "o"], ["ô", "o"], ["ö", "o"], ["õ", "o"], ["ú", "u"], ["ù", "u"], ["û", "u"], ["ü", "u"], ["ç", "c"], ["ñ", "n"]));
  }

  static async on($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return (R.t((await DeliveryPaper.thermalOn($businessId))) && R.t((await GiftOrders.on($businessId))));
  }

  static reveals($message: any, $name: any, $phone: any, $recipient: any = ""): any {
$message = R.s($message); $name = R.s($name); $phone = R.s($phone); $recipient = R.s($recipient); 
if ((F.trim($message) === "")) {
return false;
}
return (R.t(CardIdentity.hasPhone($message, $phone)) || R.t(CardIdentity.hasName($message, $name, $recipient)));
  }

  static async rules($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return (R.t((await CardIdentity.on($businessId))) ? R.m([CardIdentity.FIELD, R.l("nullable", "string", "max:64")]) : R.l());
  }

  static token($businessId: any, $text: any, $name: any, $phone: any, $recipient: any): any {
let $bound: any; $businessId = R.int($businessId); $text = R.s($text); $name = R.s($name); $phone = R.s($phone); $recipient = R.s($recipient); 
$bound = F.implode("\u001f", R.l($businessId, $text, F.trim($name), F.trim($phone), F.trim($recipient)));
return F.substr(F.hash_hmac("sha256", $bound, R.s(F.config("app.key"))), 0, 40);
  }

  static words($text: any): any {
let $out: any, _t1: any, $word: any, $forms: any, $ar: any, $f: any, $article: any; $text = R.s($text); 
$out = R.l();
L6: for (const [, v6] of R.each((R.t(_t1 = F.preg_split("/[^\\p{L}\\p{N}]+/u", CardIdentity.normalize($text), (-1), 1)) ? _t1 : R.l()))) {
$word = v6;
$forms = R.l($word);
if ((R.t(NameTransliterator.isLatin($word)) && (($ar = NameTransliterator.toArabic($word)) != null))) {
$forms = R.put($forms, [R.NEXT], R.cp(CardIdentity.normalize($ar)));
}
L7: for (const [, v7] of R.each($forms)) {
$f = v7;
L8: for (const [, v8] of R.each(R.l("al", "el", "ال"))) {
$article = v8;
if ((F.str_starts_with($f, $article) && ((F.mb_strlen($f) - F.mb_strlen($article)) >= 3))) {
$forms = R.put($forms, [R.NEXT], R.cp(F.mb_substr($f, F.mb_strlen($article))));
}
}
}
$out = R.put($out, [R.NEXT], R.cp(F.array_values(F.array_unique(R.cp($forms)))));
}
return $out;
  }
}
R.register(CardIdentity)
