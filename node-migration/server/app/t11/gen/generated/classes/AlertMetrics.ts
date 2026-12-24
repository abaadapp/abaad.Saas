// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Order } from './Order.js'
import { Customer } from './Customer.js'
import { Setting } from './Setting.js'
import { Expense } from './Expense.js'
import { StandaloneInvoiceSales } from './StandaloneInvoiceSales.js'
import { Product } from './Product.js'
import { PurchaseOrder } from './PurchaseOrder.js'
import { R, F, DB } from '../../runtime/index.js'

export class AlertMetrics {
  static fqcn = "App\\Support\\AlertMetrics"

  static async dormantCustomers($businessId: any, $days: any = null): Promise<any> {
let $cutoff: any, $lastOrder: any; $businessId = R.int($businessId); if ($days != null) $days = R.int($days); 
$days = ($days ?? (await AlertMetrics.dormantDays($businessId)));
$cutoff = R.call(F.now(), "subDays", [$days]);
$lastOrder = R.call(R.call(R.call(R.call(Order.query().selectRaw("customer_id, MAX(ordered_at) as last_at"), "where", ["business_id", $businessId]), "sold", []), "whereNotNull", ["customer_id"]), "groupBy", ["customer_id"]);
return (await R.call(R.call(R.call(R.call(R.call(Customer.query().where("customers.business_id", $businessId), "joinSub", [$lastOrder, "o", (($j: any): any => R.call($j, "on", ["o.customer_id", "=", "customers.id"]))]), "where", ["o.last_at", "<", $cutoff]), "orderBy", ["o.last_at"]), "select", ["customers.*", "o.last_at"]), "get", []));
  }

  static async dormantDays($businessId: any): Promise<any> {
let $value: any, _t1: any; $businessId = R.int($businessId); 
$value = (await R.call(R.call(Setting.query().where("business_id", $businessId), "where", ["key", "dormant_customer_days"]), "value", ["value"]));
return F.max(1, R.int((R.t(_t1 = $value) ? _t1 : 60)));
  }

  static async todayProfit($businessId: any): Promise<any> {
let $revenue: any, $cost: any, $expenses: any; $businessId = R.int($businessId); 
$revenue = R.num((await R.call(R.call(R.call(Order.query().where("business_id", $businessId), "sold", []), "whereDate", ["ordered_at", F.today()]), "sum", ["total"])));
$cost = R.num((await R.call(R.call(R.call(R.call(R.call(R.call(R.call(DB.table("order_items"), "join", ["orders", "orders.id", "=", "order_items.order_id"]), "leftJoin", ["products", "products.id", "=", "order_items.product_id"]), "where", ["orders.business_id", $businessId]), "where", ["orders.is_held", false]), "where", ["orders.status", "!=", Order.CANCELLED]), "whereDate", ["orders.ordered_at", F.today()]), "sum", [DB.raw(("case when coalesce(order_items.cost, 0) > 0 then order_items.cost" + " else coalesce(products.cost, 0) end * order_items.quantity"))])));
$expenses = R.num((await R.call(R.call(R.call(Expense.query().where("business_id", $businessId), "notPayroll", []), "whereDate", ["spent_at", F.today()]), "sum", ["amount"])));
return F.round(((R.num($revenue) - R.num($cost)) - R.num($expenses)), 3);
  }

  static async triggered($alert: any, $businessId: any): Promise<any> {
let $value: any, $threshold: any; $businessId = R.int($businessId); 
$value = (await AlertMetrics.value(R.prop($alert, "metric"), $businessId));
$threshold = R.num(R.prop($alert, "threshold"));
return ((R.prop($alert, "operator") === ">") ? (R.cmp($value, $threshold) > 0) : (R.cmp($value, $threshold) < 0));
  }

  static async value($metric: any, $businessId: any): Promise<any> {
let _t1: any; $metric = R.s($metric); $businessId = R.int($businessId); 
return (_t1 = $metric, (_t1 === "daily_sales") ? R.add(R.num((await R.call(R.call(R.call(Order.query().where("business_id", $businessId), "sold", []), "whereDate", ["ordered_at", F.today()]), "sum", ["total"]))), (await StandaloneInvoiceSales.total($businessId, F.today(), R.call(F.today(), "addDay", [])))) : (_t1 === "monthly_expenses") ? R.num((await R.call(R.call(R.call(Expense.query().where("business_id", $businessId), "notPayroll", []), "whereBetween", ["spent_at", R.l(R.call(F.now(), "startOfMonth", []), R.call(F.now(), "endOfMonth", []))]), "sum", ["amount"]))) : (_t1 === "pending_orders") ? R.num((await R.call(R.call(R.call(Order.query().where("business_id", $businessId), "sold", []), "whereIn", ["status", R.l("جديد", "قيد التجهيز")]), "count", []))) : (_t1 === "low_stock_products") ? R.num((await R.call(R.call(Product.query().where("business_id", $businessId), "needsStockAlert", []), "count", []))) : (_t1 === "dormant_customers") ? R.num((await R.call((await AlertMetrics.dormantCustomers($businessId)), "count", []))) : (_t1 === "open_purchase_orders") ? R.num((await R.call(R.call(PurchaseOrder.query().where("business_id", $businessId), "where", ["status", "!=", "مستلم"]), "count", []))) : (_t1 === "today_profit") ? (await AlertMetrics.todayProfit($businessId)) : 0);
  }
}
R.register(AlertMetrics)
