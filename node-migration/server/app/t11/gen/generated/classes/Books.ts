// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Transaction } from './Transaction.js'
import { Product } from './Product.js'
import { ExpenseType } from './ExpenseType.js'
import { Expense } from './Expense.js'
import { SupplierBillOverlap } from './SupplierBillOverlap.js'
import { JournalEntry } from './JournalEntry.js'
import { JournalLine } from './JournalLine.js'
import { BoutiqueSaleAccrual } from './BoutiqueSaleAccrual.js'
import { Baisa } from './Baisa.js'
import { SalesChannel } from './SalesChannel.js'
import { PaymentMethods } from './PaymentMethods.js'
import { BankAccount } from './BankAccount.js'
import { Bank } from './Bank.js'
import { StorePaymentIntent } from './StorePaymentIntent.js'
import { StockLosses } from './StockLosses.js'
import { BoutiqueReturns } from './BoutiqueReturns.js'
import { BoutiqueHolds } from './BoutiqueHolds.js'
import { Boutiques } from './Boutiques.js'
import { ExpenseScope } from './ExpenseScope.js'
import { Contention } from './Contention.js'
import { Business } from './Business.js'
import { ExpensePrepaidRelease } from './ExpensePrepaidRelease.js'
import { User } from './User.js'
import { BoutiqueDues } from './BoutiqueDues.js'
import { R, F, Carbon, RuntimeException, DB } from '../../runtime/index.js'
import { Ledger, BooksPeriod } from '../../native/ledger.js'

export class Books {
  static fqcn = "App\\Support\\Books"
  static get EXPENSE(): any { return R.once(this, 'EXPENSE', () => "مصروف") }
  static get MOVEMENTS(): any { return R.once(this, 'MOVEMENTS', () => R.m(["expense", R.m(["label", "مصروف"], ["hint", "مالٌ خرج مقابل شيءٍ للمتجر — إيجار، كهرباء، صيانة"], ["direction", "مصروف"], ["asks", "من أين خرج المال؟"], ["debit", "@expense"], ["credit", "@side"])], ["other_income", R.m(["label", "دخل آخر (غير المبيعات)"], ["hint", "مالٌ دخل من غير البيع — تعويض، إيجار محلٍّ تملكه، فرق عملة"], ["direction", "دخل"], ["asks", "أين دخل المال؟"], ["debit", "@side"], ["credit", "other_income"])], ["owner_deposit", R.m(["label", "إيداع نقدي من المالك"], ["hint", "مالٌ وضعه المالك في المتجر — ليس بيعًا ولا دخلًا"], ["direction", "دخل"], ["asks", "أين وُضع المال؟"], ["debit", "@side"], ["credit", "capital"])], ["owner_withdrawal", R.m(["label", "سحب مال للمالك"], ["hint", "مالٌ أخذه المالك لنفسه — لا يُنقص ربح المتجر"], ["direction", "مصروف"], ["asks", "من أين أُخذ المال؟"], ["debit", "drawings"], ["credit", "@side"])], ["cash_to_bank", R.m(["label", "تحويل من الصندوق إلى البنك"], ["hint", "المال ينتقل ولا يدخل ولا يخرج — لا يمسّ الربح"], ["direction", "تحويل"], ["asks", null], ["debit", "bank"], ["credit", "cash"])], ["bank_to_cash", R.m(["label", "تحويل من البنك إلى الصندوق"], ["hint", "المال ينتقل ولا يدخل ولا يخرج — لا يمسّ الربح"], ["direction", "تحويل"], ["asks", null], ["debit", "cash"], ["credit", "bank"])])) }
  static get CASH(): any { return R.once(this, 'CASH', () => "cash") }
  static get BANK(): any { return R.once(this, 'BANK', () => "bank") }
  static get EXPENSE_ACCOUNTS(): any { return R.once(this, 'EXPENSE_ACCOUNTS', () => R.l("rent", "utilities", "marketing", "maintenance", "transport", "direct_purchases", "other_expenses")) }
  static get TYPE_ACCOUNTS(): any { return R.once(this, 'TYPE_ACCOUNTS', () => R.m(["إيجار", "rent"], ["كهرباء وماء", "utilities"], ["تسويق", "marketing"], ["صيانة", "maintenance"], ["نقل وتوصيل", "transport"], ["مواد خام", "direct_purchases"])) }
  static get EXPENSE_ACCRUAL(): any { return R.once(this, 'EXPENSE_ACCRUAL', () => "مصروف مستحق") }
  static get EXPENSE_RELEASE(): any { return R.once(this, 'EXPENSE_RELEASE', () => "تحرير مصروف مقدّم") }
  static get AUTOMATIC(): any { return R.once(this, 'AUTOMATIC', () => R.m([Transaction.SALE, "مبيعات نقطة البيع"], [Transaction.WEB_SALE, "مبيعات الموقع الإلكتروني"], [Transaction.ORDER_BALANCE, "تحصيل متبقّي فاتورة"], [Transaction.CUSTOMER_COLLECTION, "تحصيل فاتورة عميل"], [Transaction.SUPPLIER_PAYMENT, "سداد سند مورّد"], [Transaction.ORDER_REFUND, "ردّ فرق فاتورة"], [Transaction.BOUTIQUE_SHEET, "سداد ورقة بوتيك"], [Transaction.BOUTIQUE_PIECES, "سداد قطع بوتيك"], [Transaction.BOUTIQUE_REFUND, "استرداد رصيد من بوتيك"], [Transaction.BOUTIQUE_CLAIM, "تحصيل مطالبة من بوتيك"], [Transaction.BOUTIQUE_HELD, "سداد معلّق لبوتيك"])) }
  static get SALE(): any { return R.once(this, 'SALE', () => "مبيعات") }
  static get SALE_COST(): any { return R.once(this, 'SALE_COST', () => "تكلفة مبيعات") }

  static async costOf($order: any): Promise<any> {
let $fallsBackToCard: any, $missing: any, $cards: any, $cost: any, $item: any, $unit: any, $addon: any; 
(await R.call($order, "loadMissing", ["items.addons"]));
$fallsBackToCard = (($i: any): any => ((R.num(R.prop($i, "cost")) <= 0) && (R.prop($i, "boutique_id") == null)));
$missing = R.call(R.call(R.call(R.call((await R.call(R.call((await R.prop($order, "items")), "filter", [$fallsBackToCard]), "pluck", ["product_id"])), "filter", []), "unique", []), "values", []), "all", []);
$cards = (R.t($missing) ? (await R.call(R.call(Product.query().where("business_id", R.prop($order, "business_id")), "whereIn", ["id", $missing]), "pluck", ["cost", "id"])) : F.collect());
$cost = 0;
L1: for (const [, v1] of R.each((await R.prop($order, "items")))) {
$item = v1;
$unit = R.num(R.prop($item, "cost"));
if (R.t($fallsBackToCard($item))) {
$unit = R.num((R.at($cards, R.prop($item, "product_id")) ?? 0));
}
$cost = R.add($cost, (R.num($unit) * R.int(R.prop($item, "quantity"))));
L2: for (const [, v2] of R.each((await R.prop($item, "addons")))) {
$addon = v2;
$cost = R.add($cost, (R.num(R.prop($addon, "cost")) * R.int(R.prop($addon, "quantity"))));
}
}
return $cost;
  }

  static async expenseAccount($type: any, $businessId: any = null): Promise<any> {
let $name: any, $chosen: any; if ($type != null) $type = R.s($type); if ($businessId != null) $businessId = R.int($businessId); 
$name = F.trim(R.s($type));
if ((($businessId != null) && ($name !== ""))) {
$chosen = (await R.call(R.call(ExpenseType.query().where("business_id", $businessId), "where", ["name", $name]), "value", ["account_key"]));
if (F.in_array($chosen, Books.EXPENSE_ACCOUNTS, true)) {
return $chosen;
}
}
return (R.at(Books.TYPE_ACCOUNTS, $name) ?? "other_expenses");
  }

  static async expenseFor($transaction: any, $data: any, $employee: any, $fingerprint: any = null, $acknowledged: any = null): Promise<any> {
let _t1: any, $expense: any; if ($employee != null) $employee = R.s($employee); if ($fingerprint != null) $fingerprint = R.s($fingerprint); 
$expense = (await Expense.query().create(R.m(["overlap_ack", $acknowledged], ["business_id", R.prop($transaction, "business_id")], ["reference", (await Books.nextExpenseReference(R.prop($transaction, "business_id")))], ["type", (R.t(_t1 = F.trim(R.s((R.at($data, "expense_type") ?? "")))) ? _t1 : F.__("مصروف عام"))], ["description", R.prop($transaction, "description")], ["amount", R.prop($transaction, "amount")], ["method", R.prop($transaction, "method")], ["employee_name", $employee], ["spent_at", R.call(Carbon.parse(R.prop($transaction, "occurred_at")), "toDateString", [])], ["transaction_id", R.prop($transaction, "id")], ["request_key", (($fingerprint == null) ? null : R.at($data, "client_uuid"))], ["request_fingerprint", $fingerprint], ["branch_id", R.prop($transaction, "branch_id")])));
if (($acknowledged != null)) {
(await SupplierBillOverlap.log(("المصروف " + R.s(R.prop($expense, "reference"))), $acknowledged, $expense));
}
  }

  static async expenseOf($businessId: any, $key: any): Promise<any> {
$businessId = R.int($businessId); $key = R.s($key); 
return (await R.call(R.call(R.call(Expense.query().withTrashed(), "where", ["business_id", $businessId]), "where", ["request_key", $key]), "first", []));
  }

  static async hasAccrual($expense: any): Promise<any> {

return (await R.call(R.call(R.call(R.call(R.call(JournalEntry.query().where("sourceable_type", R.cls($expense)), "where", ["sourceable_id", R.prop($expense, "id")]), "where", ["source", Books.EXPENSE_ACCRUAL]), "whereNull", ["reversed_at"]), "whereNull", ["reverses_id"]), "exists", []));
  }

  static async hasEntry($model: any): Promise<any> {

return R.call((await Books.liveEntriesFor($model)), "isNotEmpty", []);
  }

  static async hasPaymentEntry($expense: any): Promise<any> {

return R.call(R.call((await Books.liveEntriesFor($expense)), "whereNotIn", ["source", R.l(Books.EXPENSE_ACCRUAL, Books.EXPENSE_RELEASE)]), "isNotEmpty", []);
  }

  static async hasPrepaidEntry($expense: any): Promise<any> {
let $ids: any; 
$ids = (await R.call(R.call((await Books.liveEntriesFor($expense)), "whereNotIn", ["source", R.l(Books.EXPENSE_ACCRUAL, Books.EXPENSE_RELEASE)]), "pluck", ["id"]));
if (R.t(R.call($ids, "isEmpty", []))) {
return false;
}
return (await R.call(R.call(R.call(JournalLine.query().whereIn("journal_entry_id", $ids), "where", ["debit", ">", 0]), "whereHas", ["account", (($q: any): any => R.call($q, "where", ["system_key", "prepaid_expenses"]))]), "exists", []));
  }

  static isPrepaid($expense: any): any {

return (R.int(R.prop($expense, "prepaid_months")) >= 2);
  }

  static label($kind: any): any {
if ($kind != null) $kind = R.s($kind); 
if ((R.at(Books.MOVEMENTS, $kind) != null)) {
return F.__(R.at(R.at(Books.MOVEMENTS, $kind), "label"));
}
return ((R.at(Books.AUTOMATIC, $kind) != null) ? F.__(R.at(Books.AUTOMATIC, $kind)) : F.__("حركة"));
  }

  static async liveEntriesFor($model: any): Promise<any> {

return (await R.call(R.call(R.call(R.call(R.call(R.call(JournalEntry.query().where("sourceable_type", R.cls($model)), "where", ["sourceable_id", R.prop($model, "id")]), "whereNull", ["reversed_at"]), "whereNull", ["reverses_id"]), "when", [R.isA($model, "App\\Models\\Order"), (($q: any): any => R.call($q, "where", ["source", "<>", BoutiqueSaleAccrual.SOURCE]))]), "orderBy", ["id"]), "get", []));
  }

  static methodFor($side: any): any {
$side = R.s($side); 
return (R.same($side, Books.BANK) ? "تحويل بنكي" : "نقدي");
  }

  static async movementEntryIsLive($expense: any): Promise<any> {
let $entryId: any; 
if (!R.t(R.prop($expense, "transaction_id"))) {
return false;
}
$entryId = (await R.call(R.call(Transaction.query().withTrashed(), "whereKey", [R.prop($expense, "transaction_id")]), "value", ["journal_entry_id"]));
return (($entryId != null) && R.t((await R.call(R.call(JournalEntry.query().whereKey($entryId), "whereNull", ["reversed_at"]), "exists", []))));
  }

  static movementFingerprint($businessId: any, $kind: any, $amount: any, $side: any, $description: any, $data: any, $userId: any): any {
$businessId = R.int($businessId); $kind = R.s($kind); $amount = R.num($amount); if ($side != null) $side = R.s($side); $description = R.s($description); if ($userId != null) $userId = R.int($userId); 
return F.hash("sha256", F.json_encode(R.m(["business", $businessId], ["kind", $kind], ["amount", Baisa.of($amount)], ["side", $side], ["description", $description], ["expense_type", F.trim(R.s((R.at($data, "expense_type") ?? "")))], ["occurred_at", F.trim(R.s((R.at($data, "occurred_at") ?? "")))], ["branch", (R.at($data, "branch_id") ?? null)], ["user", $userId]), 256));
  }

  static async nextExpenseReference($businessId: any): Promise<any> {
let $last: any, $m: any; $businessId = R.int($businessId); 
$last = (await R.call(R.call(R.call(R.call(Expense.query().withTrashed(), "where", ["business_id", $businessId]), "whereNotNull", ["reference"]), "orderByDesc", ["id"]), "value", ["reference"]));
return ("EXP-" + R.s(((R.t($last) && R.t(F.preg_match("/(\\d+)$/", $last, (m: any) => ($m = m)))) ? (R.int(R.at($m, 1)) + 1) : 1001)));
  }

  static paidThroughPaymob($order: any): any {

return (R.same(R.s(R.prop($order, "channel")), SalesChannel.WEBSITE) && R.same(R.s(R.prop($order, "payment_method")), PaymentMethods.CARD));
  }

  static payingAccount($method: any): any {
if ($method != null) $method = R.s($method); 
return (R.t(PaymentMethods.isBank($method)) ? "bank" : "cash");
  }

  static async payingLeaf($expense: any): Promise<any> {
let $row: any; 
if ((!R.t(R.prop($expense, "bank_account_id")) || !R.t(PaymentMethods.isBank(R.prop($expense, "method"))))) {
return Books.payingAccount(R.prop($expense, "method"));
}
$row = (await R.call(R.call(BankAccount.query().where("business_id", R.prop($expense, "business_id")), "whereKey", [R.prop($expense, "bank_account_id")]), "first", []));
if (!R.t($row)) {
R.raise(new RuntimeException(F.__("الحساب البنكي الذي خرج منه هذا المصروف لم يعد موجودًا — لا يُرحَّل إلى بنكٍ آخر بصمت. أعد تسمية الحساب أو راجع المحاسب.")));
}
return ((await Bank.leaf(R.int(R.prop($expense, "business_id")), R.prop($row, "id"))) ?? R.raise(new RuntimeException(F.__("البنك المختار بلا حسابٍ في الدفتر — لا يُرحَّل إلى بنكٍ آخر بصمت. راجع حسابات البنوك."))));
  }

  static async paymobDebit($order: any): Promise<any> {
let $first: any, $took: any; 
$first = (await R.call(R.call(R.call(R.call(R.call(R.call(R.call(JournalEntry.query().where("business_id", R.prop($order, "business_id")), "where", ["sourceable_type", "App\\Models\\Order"]), "where", ["sourceable_id", R.prop($order, "id")]), "where", ["source", Books.SALE]), "whereNull", ["reverses_id"]), "orderBy", ["id"]), "with", ["lines.account"]), "first", []));
if ((R.t($first) && !R.t((await R.call(R.call(R.call(StorePaymentIntent.query().where("business_id", R.prop($order, "business_id")), "where", ["order_id", R.prop($order, "id")]), "where", ["status", StorePaymentIntent.PAID]), "exists", []))))) {
return ((await Bank.leaf(R.int(R.prop($order, "business_id")), R.prop($order, "bank_account_id"))) ?? "bank");
}
$took = (await R.prop((await R.call((await R.prop($first, "lines")), "first", [(async ($l: any) => ((R.num(R.prop($l, "debit")) > 0) && (R.prop((await R.prop($l, "account")), "system_key") !== "receivable")))], true)), "account"));
if ((!R.t($took) || (R.prop($took, "system_key") === "paymob_clearing"))) {
return "paymob_clearing";
}
return (R.t((await R.call($took, "isPostable", []))) ? $took : ((await Bank.leaf(R.int(R.prop($order, "business_id")), R.prop($order, "bank_account_id"))) ?? "bank"));
  }

  static async postMovement($transaction: any, $recipe: any, $side: any, $userId: any, $expenseType: any = null): Promise<any> {
let $resolve: any, $entry: any; if ($side != null) $side = R.s($side); if ($userId != null) $userId = R.int($userId); if ($expenseType != null) $expenseType = R.s($expenseType); 
if ((R.t(R.prop($transaction, "journal_entry_id")) && R.t((await R.call(JournalEntry.query().whereKey(R.prop($transaction, "journal_entry_id")), "exists", []))))) {
return null;
}
$resolve = (async ($key: any) => { let _t1c1: any; $key = R.s($key); return (_t1c1 = $key, (_t1c1 === "@side") ? ($side ?? Books.CASH) : (_t1c1 === "@expense") ? (await Books.expenseAccount($expenseType, R.prop($transaction, "business_id"))) : $key) });
$entry = (await Ledger.post(R.prop($transaction, "business_id"), R.prop($transaction, "description"), R.l(R.m(["account", (await $resolve(R.at($recipe, "debit")))], ["debit", R.num(R.prop($transaction, "amount"))]), R.m(["account", (await $resolve(R.at($recipe, "credit")))], ["credit", R.num(R.prop($transaction, "amount"))])), Carbon.parse(R.prop($transaction, "occurred_at")), F.mb_substr(Books.label(R.prop($transaction, "kind")), 0, 30), R.prop($transaction, "branch_id"), $userId, $transaction));
(await R.call($transaction, "update", [R.m(["journal_entry_id", R.prop($entry, "id")])]));
  }

  static async postedElsewhere($expense: any): Promise<any> {

return (((R.prop($expense, "payroll_key") != null) || R.same(R.prop($expense, "method"), StockLosses.EXPENSE_METHOD)) || R.t((await Books.movementEntryIsLive($expense))));
  }

  static async recordExpense($expense: any, $at: any = null, $userId: any = null, $note: any = null): Promise<any> {
let $settlesAccrual: any, $prepaid: any, $amount: any, $accrued: any; if ($userId != null) $userId = R.int($userId); if ($note != null) $note = R.s($note); 
$settlesAccrual = (await Books.hasAccrual($expense));
$prepaid = (((($at == null) && R.t(Books.isPrepaid($expense))) && !R.t($settlesAccrual)) && ((await BoutiqueReturns.sheetOf($expense)) == null));
if ((R.t((await Books.hasPaymentEntry($expense))) || R.t((await Books.postedElsewhere($expense))))) {
return null;
}
$amount = (((await BoutiqueReturns.sheetOf($expense)) != null) ? (await BoutiqueHolds.payNow($expense)) : F.round(R.num(R.prop($expense, "amount")), 3));
if ((R.cmp($amount, 0) <= 0)) {
return null;
}
$accrued = (await Boutiques.accrued($expense));
(await Ledger.post(R.prop($expense, "business_id"), BooksPeriod.fit((R.t($accrued) ? (R.s(F.__("سداد تسوية بوتيك: ")) + R.s(R.prop($expense, "reference"))) : (R.s(F.__("مصروف: ")) + R.s(R.prop($expense, "type")))), $note), R.l(R.m(["account", (R.t($accrued) ? "boutique_payable" : (R.t($settlesAccrual) ? "accrued_expenses" : (R.t($prepaid) ? "prepaid_expenses" : (await Books.expenseAccount(R.prop($expense, "type"), R.prop($expense, "business_id"))))))], ["debit", $amount], ["memo", R.prop($expense, "description")]), R.m(["account", (await Books.payingLeaf($expense))], ["credit", $amount])), ($at ?? ((R.t($accrued) || R.t($settlesAccrual)) ? F.now() : Carbon.parse((R.prop($expense, "spent_at") ?? F.now())))), Books.EXPENSE, ExpenseScope.journalBranch($expense), $userId, $expense));
if (R.t($prepaid)) {
(await Books.schedulePrepaid($expense));
(await Books.releasePrepaid((await R.call($expense, "fresh", []))));
}
  }

  static async recordMovement($businessId: any, $data: any, $userId: any = null, $employee: any = null): Promise<any> {
let $kind: any, $recipe: any, $amount: any, $side: any, $occurredAt: any, $method: any, _t1: any, $description: any, $fingerprint: any; $businessId = R.int($businessId); if ($userId != null) $userId = R.int($userId); if ($employee != null) $employee = R.s($employee); 
$kind = (R.at($data, "kind") ?? "");
$recipe = (R.at(Books.MOVEMENTS, $kind) ?? R.raise(new RuntimeException(F.__("نوع حركةٍ غير معروف"))));
$amount = F.round(R.num((R.at($data, "amount") ?? 0)), 3);
if ((R.cmp($amount, 0.001) < 0)) {
R.raise(new RuntimeException(F.__("المبلغ يجب أن يكون أكبر من صفر")));
}
$side = ((R.at($recipe, "asks") == null) ? null : (R.at($data, "side") ?? Books.CASH));
$occurredAt = (!!R.t(R.at($data, "occurred_at")) ? Carbon.parse(R.at($data, "occurred_at")) : F.now());
$method = Books.methodFor(($side ?? Books.BANK));
$description = (R.t(_t1 = F.trim(R.s((R.at($data, "description") ?? "")))) ? _t1 : Books.label($kind));
(await Ledger.ensureSystemAccounts($businessId));
$fingerprint = ((($kind === "expense") && !!R.t(R.at($data, "client_uuid"))) ? Books.movementFingerprint($businessId, $kind, $amount, $side, $description, $data, $userId) : null);
return (await Contention.attemptOr((async () => (await Books.writeMovement($businessId, $kind, $recipe, $amount, $side, $occurredAt, $method, $description, $data, $userId, $employee, $fingerprint))), (async ($e: any) => { let $earlier: any; $earlier = (($fingerprint == null) ? null : (await Books.expenseOf($businessId, R.s(R.at($data, "client_uuid")))));
if ((($earlier == null) || ((await R.prop($earlier, "transaction")) == null))) {
R.raise($e);
}
return (await Books.replayedMovement((await R.prop($earlier, "transaction")), $fingerprint, $earlier)); })));
  }

  static async recordSale($order: any): Promise<any> {

(await DB.transaction((async () => { (await R.call(R.call(Business.query().whereKey(R.prop($order, "business_id")), "lockForUpdate", []), "first", []));
if (R.t((await Books.hasEntry($order)))) {
return null;
}
(await Books.writeSale($order)); })));
  }

  static async releasePrepaid($expense: any, $upTo: any = null): Promise<any> {
let $rows: any, $live: any, $done: any, $row: any; 
$upTo = R.call(R.call(($upTo ?? F.now()), "copy", []), "startOfMonth", []);
$rows = (await R.call(R.call(R.call(ExpensePrepaidRelease.query().where("expense_id", R.prop($expense, "id")), "whereNull", ["journal_entry_id"]), "orderBy", ["month"]), "get", []));
if (R.t(R.call($rows, "isEmpty", []))) {
return 0;
}
$live = (R.t((await Books.hasPrepaidEntry($expense))) && !R.t(R.call($expense, "trashed", [])));
if (!R.t($live)) {
(await R.call(ExpensePrepaidRelease.query().whereIn("id", (await R.call($rows, "pluck", ["id"]))), "delete", []));
return 0;
}
$done = 0;
L3: for (const [, v3] of R.each($rows)) {
$row = v3;
if (R.t(R.call(R.prop($row, "month"), "gt", [$upTo]))) {
break L3;
}
(await DB.transaction((($row: any): any => (async () => { let $locked: any, $entry: any; $locked = (await R.call(R.call(ExpensePrepaidRelease.query().whereKey(R.prop($row, "id")), "lockForUpdate", []), "first", []));
if ((!R.t($locked) || (R.prop($locked, "journal_entry_id") != null))) {
return null;
}
$entry = (await Ledger.post(R.prop($expense, "business_id"), BooksPeriod.fit((((R.s(F.__("تحرير مصروف مقدّم: ")) + R.s(R.prop($expense, "type"))) + " ") + R.s(R.call(R.prop($row, "month"), "format", ["Y-m"])))), R.l(R.m(["account", (await Books.expenseAccount(R.prop($expense, "type"), R.prop($expense, "business_id")))], ["debit", R.num(R.prop($locked, "amount"))], ["memo", R.prop($expense, "description")]), R.m(["account", "prepaid_expenses"], ["credit", R.num(R.prop($locked, "amount"))])), (await BooksPeriod.openOr(R.prop($expense, "business_id"), R.call(R.prop($row, "month"), "copy", []))), Books.EXPENSE_RELEASE, ExpenseScope.journalBranch($expense), null, $expense));
(await R.call($locked, "update", [R.m(["journal_entry_id", R.prop($entry, "id")])]));
(($done = R.num($done) + 1) - 1); }))($row)));
}
return $done;
  }

  static async replayedExpenseOrRefuse($existing: any, $fingerprint: any): Promise<any> {
if ($fingerprint != null) $fingerprint = R.s($fingerprint); 
if (($fingerprint == null)) {
return $existing;
}
return (await Books.replayedMovement($existing, $fingerprint, null));
  }

  static async replayedMovement($existing: any, $fingerprint: any, $expense: any): Promise<any> {
$fingerprint = R.s($fingerprint); 
$expense ??= (await R.call(R.call(Expense.query().withTrashed(), "where", ["transaction_id", R.prop($existing, "id")]), "first", []));
if (((R.prop($existing, "kind") !== "expense") || (((R.prop($expense, "request_fingerprint") != null) && ($expense != null)) && !R.t(F.hash_equals(R.prop($expense, "request_fingerprint"), $fingerprint))))) {
R.raise(new RuntimeException(F.__("معرّف هذه الحركة استُعمل لحركةٍ بتفاصيل أخرى — لم يُكتب شيء. افتح النموذج من جديد.")));
}
R.setProp($existing, "replayed", true);
return $existing;
  }

  static salesAccount($order: any): any {

return (R.same(R.s(R.prop($order, "channel")), SalesChannel.WEBSITE) ? "sales_website" : "sales");
  }

  static async schedulePrepaid($expense: any): Promise<any> {
let $n: any, $total: any, $start: any, $each: any, $i: any, $amount: any; 
$n = R.int(R.prop($expense, "prepaid_months"));
$total = F.round(R.num(R.prop($expense, "amount")), 3);
$start = R.call(Carbon.parse((R.prop($expense, "spent_at") ?? F.now())), "startOfMonth", []);
$each = F.round(R.div(R.num($total), R.num($n)), 3);
L4: for (($i = 0); (R.cmp($i, $n) < 0); (($i = R.num($i) + 1) - 1)) {
$amount = (R.same($i, (R.num($n) - 1)) ? F.round((R.num($total) - (R.num($each) * (R.num($n) - 1))), 3) : $each);
(await ExpensePrepaidRelease.query().firstOrCreate(R.m(["expense_id", R.prop($expense, "id")], ["month", R.call(R.call(R.call($start, "copy", []), "addMonthsNoOverflow", [$i]), "toDateString", [])]), R.m(["business_id", R.prop($expense, "business_id")], ["amount", $amount])));
}
  }

  static async writeMovement($businessId: any, $kind: any, $recipe: any, $amount: any, $side: any, $occurredAt: any, $method: any, $description: any, $data: any, $userId: any, $employee: any, $fingerprint: any): Promise<any> {
$businessId = R.int($businessId); $kind = R.s($kind); $amount = R.num($amount); if ($side != null) $side = R.s($side); $method = R.s($method); $description = R.s($description); if ($userId != null) $userId = R.int($userId); if ($employee != null) $employee = R.s($employee); if ($fingerprint != null) $fingerprint = R.s($fingerprint); 
return (await DB.transaction((async () => { let $existing: any, $acknowledged: any, $transaction: any; (await R.call(R.call(Business.query().whereKey($businessId), "lockForUpdate", []), "first", []));
if (!!R.t(R.at($data, "client_uuid"))) {
$existing = (await R.call(R.call(R.call(Transaction.query().where("business_id", $businessId), "where", ["client_uuid", R.at($data, "client_uuid")]), "lockForUpdate", []), "first", []));
if (R.t($existing)) {
return (await Books.replayedExpenseOrRefuse($existing, $fingerprint));
}
}
$acknowledged = (($kind === "expense") ? (await SupplierBillOverlap.clearExpense($businessId, F.trim(R.s((R.at($data, "expense_type") ?? ""))), $amount, $occurredAt, (R.t($userId) ? (await User.query().find($userId)) : null), (R.at($data, "overlap") ?? null))) : null);
$transaction = (await Transaction.query().create(R.m(["business_id", $businessId], ["branch_id", (R.at($data, "branch_id") ?? null)], ["reference", (await Transaction.nextReference($businessId))], ["client_uuid", (R.at($data, "client_uuid") ?? null)], ["description", $description], ["method", $method], ["type", R.at($recipe, "direction")], ["kind", $kind], ["amount", $amount], ["employee_name", $employee], ["occurred_at", $occurredAt])));
if (($kind === "expense")) {
(await Books.expenseFor($transaction, $data, $employee, $fingerprint, $acknowledged));
}
(await Books.postMovement($transaction, $recipe, $side, $userId, (R.at($data, "expense_type") ?? null)));
return (await R.call($transaction, "fresh", [])); })));
  }

  static async writeSale($order: any): Promise<any> {
let $subtotal: any, $tax: any, $total: any, $at: any, $cost: any, $debit: any, $paid: any, $owed: any; 
$subtotal = F.round(((R.num(R.prop($order, "subtotal")) - R.num(R.prop($order, "discount"))) + R.num(R.prop($order, "delivery_fee"))), 3);
$tax = F.round(R.num(R.prop($order, "tax")), 3);
$total = F.round(R.num(R.prop($order, "total")), 3);
$at = Carbon.parse((R.prop($order, "ordered_at") ?? R.prop($order, "created_at")));
$cost = F.round((await Books.costOf($order)), 3);
if ((((R.cmp($total, 0) <= 0) && (R.cmp($cost, 0) <= 0)) && (R.cmp((await BoutiqueDues.owedFor($order)), 0) <= 0))) {
return null;
}
$debit = (((R.s(R.prop($order, "payment_status")) === "غير مدفوع")) ? "receivable" : (F.in_array(R.s(R.prop($order, "payment_method")), R.l("نقدي", "كاش"), true)) ? "cash" : (R.t(Books.paidThroughPaymob($order))) ? (await Books.paymobDebit($order)) : ((await Bank.leaf(R.int(R.prop($order, "business_id")), R.prop($order, "bank_account_id"))) ?? "bank"));
$paid = (($debit === "receivable") ? $total : F.round(F.max(0, ((R.num($total) - R.num((R.prop($order, "balance_due") ?? 0))) - R.num((R.prop($order, "paid_after_sale") ?? 0)))), 3));
$owed = (($debit === "receivable") ? 0 : F.round((R.num($total) - R.num($paid)), 3));
(await DB.transaction((($owed$0: any): any => (async () => { let $lines: any, $shelf: any, $charged: any; let $owed: any = R.cp($owed$0); if (((R.cmp($total, 0) > 0) || (R.cmp($paid, 0) > 0))) {
$lines = R.cp(F.array_values(F.array_filter(R.l(((R.cmp($paid, 0) > 0) ? R.m(["account", $debit], ["debit", $paid]) : null), ((R.cmp($owed, 0) > 0) ? R.m(["account", "receivable"], ["debit", $owed]) : null), ((R.cmp($owed, 0) < 0) ? R.m(["account", "receivable"], ["credit", (-R.num($owed))]) : null)))));
if ((R.cmp($subtotal, 0) > 0)) {
$lines = R.put($lines, [R.NEXT], R.m(["account", Books.salesAccount($order)], ["credit", $subtotal]));
}
if ((R.cmp($tax, 0) > 0)) {
$lines = R.put($lines, [R.NEXT], R.m(["account", "tax_payable"], ["credit", $tax]));
}
(await Ledger.post(R.prop($order, "business_id"), (R.s(F.__("بيع — فاتورة ")) + R.s(R.prop($order, "number"))), R.cp($lines), $at, Books.SALE, R.prop($order, "branch_id"), R.prop($order, "user_id"), $order));
}
$owed = (await BoutiqueDues.owedFor($order));
$shelf = F.round(F.max(0, (R.num($cost) - R.num($owed))), 3);
$charged = F.round(R.add($shelf, $owed), 3);
if ((R.cmp($charged, 0) > 0)) {
(await Ledger.post(R.prop($order, "business_id"), (R.s(F.__("تكلفة بيع — فاتورة ")) + R.s(R.prop($order, "number"))), F.array_values(F.array_filter(R.l(R.m(["account", "cogs"], ["debit", $charged]), ((R.cmp($shelf, 0) > 0) ? R.m(["account", "inventory"], ["credit", $shelf]) : null), ((R.cmp($owed, 0) > 0) ? R.m(["account", "boutique_payable"], ["credit", $owed]) : null)))), $at, Books.SALE_COST, R.prop($order, "branch_id"), R.prop($order, "user_id"), $order));
}
(await BoutiqueSaleAccrual.accrue($order, $at)); }))(R.cp($owed))));
  }
}
R.register(Books)
