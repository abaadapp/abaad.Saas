// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class KeywordMatch {
  static fqcn = "App\\Support\\KeywordMatch"
  static get MODES(): any { return R.once(this, 'MODES', () => R.l(KeywordMatch.CONTAINS, KeywordMatch.EXACT)) }
  static get ANY(): any { return R.once(this, 'ANY', () => "any") }
  static get CONTAINS(): any { return R.once(this, 'CONTAINS', () => "contains") }
  static get EXACT(): any { return R.once(this, 'EXACT', () => "exact") }
  static get ATTACHED(): any { return R.once(this, 'ATTACHED', () => "[وف]?[بلكعه]?(?:ال|ل)?") }

  static first($text: any, $keywords: any, $mode: any = KeywordMatch.CONTAINS): any {
let $haystack: any, $sorted: any, $keyword: any, $needle: any, $hit: any; $text = R.s($text); $mode = R.s($mode); 
$haystack = KeywordMatch.normalize($text);
if (($haystack === "")) {
return null;
}
$sorted = R.cp($keywords);
F.usort($sorted, (($a: any, $b: any): any => R.cmp(F.mb_strlen(KeywordMatch.normalize(R.s($b))), F.mb_strlen(KeywordMatch.normalize(R.s($a))))));
L1: for (const [, v1] of R.each($sorted)) {
$keyword = v1;
$needle = KeywordMatch.normalize(R.s($keyword));
if (($needle === "")) {
continue L1;
}
$hit = (R.same($mode, KeywordMatch.EXACT) ? R.same($haystack, $needle) : (F.preg_match(((("/(?:^|\\s)" + R.s(KeywordMatch.ATTACHED)) + R.s(F.preg_quote($needle, "/"))) + "/u"), $haystack) === 1));
if (R.t($hit)) {
return R.s($keyword);
}
}
return null;
  }

  static normalize($text: any): any {
let _t1: any, $words: any; $text = R.s($text); 
$text = F.strtr(F.mb_strtolower(F.trim($text)), R.m(["٠", "0"], ["١", "1"], ["٢", "2"], ["٣", "3"], ["٤", "4"], ["٥", "5"], ["٦", "6"], ["٧", "7"], ["٨", "8"], ["٩", "9"], ["۰", "0"], ["۱", "1"], ["۲", "2"], ["۳", "3"], ["۴", "4"], ["۵", "5"], ["۶", "6"], ["۷", "7"], ["۸", "8"], ["۹", "9"]));
$text = (F.preg_replace("/[\\x{064B}-\\x{065F}\\x{0670}\\x{0640}]/u", "", $text) ?? $text);
$text = F.strtr($text, R.m(["أ", "ا"], ["إ", "ا"], ["آ", "ا"], ["ٱ", "ا"], ["ى", "ي"], ["ة", "ه"], ["ؤ", "و"], ["ئ", "ي"], ["ء", ""], ["ک", "ك"], ["ی", "ي"]));
$text = (F.preg_replace("/[^\\p{L}\\p{N}\\s]/u", " ", $text) ?? $text);
$words = (R.t(_t1 = F.preg_split("/\\s+/u", F.trim($text), (-1), 1)) ? _t1 : R.l());
$words = F.array_map((($w: any): any => { $w = R.s($w); return (((F.mb_strlen($w) >= 4) && F.str_starts_with($w, "ال")) ? F.mb_substr($w, 2) : $w) }), $words);
return F.implode(" ", $words);
  }
}
R.register(KeywordMatch)
