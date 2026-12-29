// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { BankAccount } from './BankAccount.js'
import { PosDevice } from './PosDevice.js'
import { Books } from './Books.js'
import { R, F, Carbon, DB } from '../../runtime/index.js'
import { BooksPeriod, Ledger } from '../../native/ledger.js'

export class Bank {
  static fqcn = "App\\Support\\Bank"
  static get METHODS(): any { return R.once(this, 'METHODS', () => R.l("بطاقة", "تحويل بنكي")) }
  static get OPENING(): any { return R.once(this, 'OPENING', () => "رصيد افتتاحي") }

  static async current($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return (await R.call(R.call(R.call(BankAccount.query().where("business_id", $businessId), "orderByDesc", ["is_primary"]), "orderBy", ["id"]), "first", []));
  }

  static async depositFor($businessId: any, $posDeviceId: any): Promise<any> {
let $chosen: any; $businessId = R.int($businessId); 
$chosen = ((($posDeviceId != null) && ($posDeviceId !== "")) ? (await R.call(R.call(PosDevice.query().where("business_id", $businessId), "whereKey", [$posDeviceId]), "value", ["bank_account_id"])) : null);
return (R.t($chosen) ? R.int($chosen) : R.prop((await Bank.current($businessId)), "id"));
  }

  static async leaf($businessId: any, $bankAccountId: any = null): Promise<any> {
let $account: any, $leaf: any; $businessId = R.int($businessId); 
$account = ((($bankAccountId != null) && ($bankAccountId !== "")) ? (await R.call(R.call(BankAccount.query().where("business_id", $businessId), "whereKey", [$bankAccountId]), "first", [])) : (await Bank.current($businessId)));
$leaf = (await R.prop($account, "account"));
return ((R.t($leaf) && R.t((await R.call($leaf, "isPostable", [])))) ? $leaf : null);
  }

  static async syncOpening($account: any, $userId: any = null, $dateMoved: any = false): Promise<any> {
let $wanted: any, $leaf: any, $live: any, $posted: any, $inPlace: any; if ($userId != null) $userId = R.int($userId); $dateMoved = R.t($dateMoved); 
$wanted = F.round(R.num(R.prop($account, "opening_balance")), 3);
$leaf = (await Bank.leaf(R.int(R.prop($account, "business_id")), R.prop($account, "id")));
if (!R.t($leaf)) {
return null;
}
$live = (await R.call((await Books.liveEntriesFor($account)), "load", ["lines"]));
$posted = F.round(R.num((await R.call($live, "sum", [(async ($e: any) => (R.num((await R.call(R.call((await R.prop($e, "lines")), "where", ["account_id", R.prop($leaf, "id")]), "sum", ["debit"]))) - R.num((await R.call(R.call((await R.prop($e, "lines")), "where", ["account_id", R.prop($leaf, "id")]), "sum", ["credit"])))))]))), 3);
$inPlace = (await R.call($live, "every", [(async ($e: any) => R.call((await R.prop($e, "lines")), "contains", ["account_id", R.prop($leaf, "id")]))]));
if (((R.t($inPlace) && !R.t($dateMoved)) && (F.abs((R.num($posted) - R.num($wanted))) < 0.0005))) {
return null;
}
(await DB.transaction((async () => { let $closed: any, $equity: any, $side: any; $closed = (await BooksPeriod.closedThrough(R.int(R.prop($account, "business_id"))));
(await R.call($live, "each", [(async ($e: any) => { let $on: any; $on = Carbon.parse(R.prop($e, "entry_date"));
(await Ledger.reverse($e, ((R.t($closed) && R.t(R.call($on, "lte", [$closed]))) ? (await R.call(R.call(R.call($closed, "copy", []), "addDay", []), "min", [F.now()])) : $on), $userId, F.__("تصحيح الرصيد الافتتاحي"))); })]));
if ((F.abs($wanted) < 0.0005)) {
return null;
}
$equity = (await Ledger.account(R.int(R.prop($account, "business_id")), "opening_balance_equity"));
if (!R.t((await R.call($equity, "isPostable", [], true)))) {
return null;
}
$side = (R.cmp($wanted, 0) > 0);
(await Ledger.post(R.int(R.prop($account, "business_id")), (R.s(F.__("رصيد افتتاحي — ")) + R.s((await R.call($account, "displayName", [])))), R.l(R.m(["account", $leaf], [(R.t($side) ? "debit" : "credit"), F.abs($wanted)]), R.m(["account", $equity], [(R.t($side) ? "credit" : "debit"), F.abs($wanted)])), (R.t(R.prop($account, "opening_date")) ? R.call(R.prop($account, "opening_date"), "copy", []) : Carbon.parse((R.prop($account, "created_at") ?? F.now()))), Bank.OPENING, null, $userId, $account)); })));
  }
}
R.register(Bank)
