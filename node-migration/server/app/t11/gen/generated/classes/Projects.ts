// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { DocumentSequence } from './DocumentSequence.js'
import { Customer } from './Customer.js'
import { Project } from './Project.js'
import { Activity } from './Activity.js'
import { Quotation } from './Quotation.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { InvoiceDeliveries } from './InvoiceDeliveries.js'
import { DeliveryNote } from './DeliveryNote.js'
import { R, F, RuntimeException, Carbon } from '../../runtime/index.js'

export class Projects {
  static fqcn = "App\\Support\\Projects"
  static get PREFIX(): any { return R.once(this, 'PREFIX', () => "PRJ-") }

  static async nextNumber($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return (await DocumentSequence.next($businessId, "App\\Models\\Project", Projects.PREFIX, 4));
  }

  static async save($businessId: any, $project: any, $data: any, $userId: any = null): Promise<any> {
let $customerId: any, $status: any, $attributes: any; $businessId = R.int($businessId); if ($userId != null) $userId = R.int($userId); 
$customerId = (F.blank((R.at($data, "customer_id") ?? null)) ? null : R.int(R.at($data, "customer_id")));
if ((($customerId != null) && !R.t((await R.call(R.call(Customer.query().where("business_id", $businessId), "whereKey", [$customerId]), "exists", []))))) {
R.raise(new RuntimeException(F.__("هذا العميل ليس من عملاء متجرك.")));
}
$status = R.s((R.at($data, "status") ?? Project.ACTIVE));
if (!F.in_array($status, Project.STATUSES, true)) {
$status = Project.ACTIVE;
}
$attributes = R.m(["customer_id", $customerId], ["name", F.trim(R.s(R.at($data, "name")))], ["kind", (F.filled((R.at($data, "kind") ?? null)) ? F.mb_substr(F.trim(R.s(R.at($data, "kind"))), 0, 60) : null)], ["status", $status], ["location", (R.at($data, "location") ?? null)], ["starts_at", (F.filled((R.at($data, "starts_at") ?? null)) ? R.call(Carbon.parse(R.at($data, "starts_at")), "toDateString", []) : null)], ["ends_at", (F.filled((R.at($data, "ends_at") ?? null)) ? R.call(Carbon.parse(R.at($data, "ends_at")), "toDateString", []) : null)], ["budget", (F.filled((R.at($data, "budget") ?? null)) ? F.round(R.num(R.at($data, "budget")), 3) : null)], ["notes", (R.at($data, "notes") ?? null)]);
if (($project == null)) {
$project = (await Project.query().create(R.add($attributes, R.m(["business_id", $businessId], ["number", (await Projects.nextNumber($businessId))], ["created_by", $userId]))));
(await Activity.log("created", ((("أنشأ مشروع " + R.s(R.prop($project, "number"))) + " — ") + R.s(R.prop($project, "name"))), R.m(["subject_id", R.prop($project, "id")], ["subject_type", "project"], ["business_id", $businessId])));
return $project;
}
if (!R.same(R.int(R.prop($project, "business_id")), $businessId)) {
R.raise(new RuntimeException(F.__("هذا المشروع ليس من مشاريع متجرك.")));
}
(await R.call($project, "update", [$attributes]));
(await Activity.log("updated", ("عدّل المشروع " + R.s(R.prop($project, "number"))), R.m(["subject_id", R.prop($project, "id")], ["subject_type", "project"], ["business_id", $businessId])));
return $project;
  }

  static async summary($project: any): Promise<any> {
let $quoted: any, $invoices: any, $invoiced: any, $collected: any, $outstanding: any, $budget: any; 
$quoted = R.num((await R.call(R.call(Quotation.query().where("project_id", R.prop($project, "id")), "where", ["status", "!=", Quotation.REJECTED]), "sum", ["total"])));
$invoices = (await R.call(R.call(CustomerInvoice.query().where("project_id", R.prop($project, "id")), "where", ["status", CustomerInvoice.ISSUED]), "get", []));
$invoiced = F.round((await R.call($invoices, "sum", [(async ($i: any) => (await R.call($i, "effectiveTotal", [])))])), 3);
$collected = F.round((await R.call($invoices, "sum", [(async ($i: any) => (await R.call($i, "paidTotal", [])))])), 3);
$outstanding = F.round((await R.call($invoices, "sum", [(async ($i: any) => (await R.call($i, "outstanding", [])))])), 3);
$budget = ((R.prop($project, "budget") != null) ? R.num(R.prop($project, "budget")) : null);
return R.m(["quoted", F.round($quoted, 3)], ["invoiced", $invoiced], ["collected", $collected], ["outstanding", $outstanding], ["drafts", (await R.call(R.call(CustomerInvoice.query().where("project_id", R.prop($project, "id")), "where", ["status", CustomerInvoice.DRAFT]), "count", []))], ["deliveries", (await R.call(R.call(DeliveryNote.query().where("project_id", R.prop($project, "id")), "where", ["status", "!=", InvoiceDeliveries.CANCELLED]), "count", []))], ["budget", $budget], ["budget_used", ((($budget != null) && (R.cmp($budget, 0) > 0)) ? F.round((R.div(R.num($invoiced), R.num($budget)) * 100), 1) : null)]);
  }
}
R.register(Projects)
