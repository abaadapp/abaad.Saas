// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Vat } from './Vat.js'
import { ClosedPeriod } from './ClosedPeriod.js'
import { Setting } from './Setting.js'
import { R, Carbon } from '../../runtime/index.js'

export class BooksPeriod {
  static fqcn = "App\\Support\\BooksPeriod"
  static get SETTING(): any { return R.once(this, 'SETTING', () => "books_closed_through") }

  static async assertOpen($businessId: any, $date: any): Promise<any> {
let $books: any, $filed: any, $byVat: any, $closed: any; $businessId = R.int($businessId); 
$books = (await BooksPeriod.booksClosedThrough($businessId));
$filed = (await Vat.filedThrough($businessId));
$byVat = (($filed != null) && (($books == null) || R.t(R.call($filed, "gte", [$books]))));
$closed = (R.t($byVat) ? $filed : $books);
if ((($closed == null) || (R.cmp(R.call($date, "toDateString", []), R.call($closed, "toDateString", [])) > 0))) {
return null;
}
R.raise(new ClosedPeriod($date, $closed, $byVat));
  }

  static async booksClosedThrough($businessId: any): Promise<any> {
let $value: any; $businessId = R.int($businessId); 
$value = (await R.call(R.call(Setting.query().where("business_id", $businessId), "where", ["key", BooksPeriod.SETTING]), "value", ["value"]));
return (R.t($value) ? R.call(Carbon.parse($value), "endOfDay", []) : null);
  }
}
R.register(BooksPeriod)
