// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { StoreTerms } from './StoreTerms.js'
import { R, F, ValidationException } from '../../runtime/index.js'

export class TermsChanged extends ValidationException {
  static fqcn = "App\\Support\\Store\\TermsChanged"
  terms: any = null

  static with($terms: any): any {
let $e: any; 
$e = TermsChanged.withMessages(R.m([StoreTerms.FIELD, F.__("تحدّثت الشروط والأحكام — اقرأها ووافق عليها من جديد.")]));
R.setProp($e, "terms", $terms);
return $e;
  }
}
R.register(TermsChanged)
