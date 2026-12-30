// Written from Laravel once, changed by hand since: no generator is run over it again.
/* eslint-disable */
import { Branch } from './Branch.js'
import { Digits } from './Digits.js'
import { Customer } from './Customer.js'
import { CustomerPurchases } from './CustomerPurchases.js'
import { WhatsAppOptOut } from './WhatsAppOptOut.js'
import { WhatsAppCampaignRecipient } from './WhatsAppCampaignRecipient.js'
import { WhatsAppCampaign } from './WhatsAppCampaign.js'
import { WhatsAppPhone } from './WhatsAppPhone.js'
import { R, F, DB } from '../../runtime/index.js'

export class WhatsAppCampaignAudience {
  static fqcn = "App\\Support\\WhatsAppCampaignAudience"
  static get SEGMENTS(): any { return R.once(this, 'SEGMENTS', () => R.l(WhatsAppCampaignAudience.ALL, WhatsAppCampaignAudience.RECENT, WhatsAppCampaignAudience.AWAY, WhatsAppCampaignAudience.NEVER)) }
  static get RECENT(): any { return R.once(this, 'RECENT', () => "recent") }
  static get DAYS(): any { return R.once(this, 'DAYS', () => R.l(7, 14, 30, 60, 90, 180, 365)) }
  static get QUIET(): any { return R.once(this, 'QUIET', () => R.l(0, 1, 3, 7, 14, 30)) }
  static get MAX_RECIPIENTS(): any { return R.once(this, 'MAX_RECIPIENTS', () => 5000) }
  static get ALL(): any { return R.once(this, 'ALL', () => "all") }
  static get AWAY(): any { return R.once(this, 'AWAY', () => "away") }
  static get NEVER(): any { return R.once(this, 'NEVER', () => "never") }

  static async clean($business: any, $raw: any): Promise<any> {
let $branch: any, $filter: any; 
$branch = ((F.filled((R.at($raw, "branch_id") ?? null)) && R.t((await R.call(R.call(Branch.query().where("business_id", R.prop($business, "id")), "whereKey", [R.at($raw, "branch_id")]), "exists", [])))) ? R.int(R.at($raw, "branch_id")) : null);
$filter = R.m(["segment", (F.in_array((R.at($raw, "segment") ?? null), WhatsAppCampaignAudience.SEGMENTS, true) ? R.at($raw, "segment") : WhatsAppCampaignAudience.RECENT)], ["days", (F.in_array(R.int((R.at($raw, "days") ?? 0)), WhatsAppCampaignAudience.DAYS, true) ? R.int(R.at($raw, "days")) : 90)], ["min_spent", F.max(0, F.round(R.num(F.strtr(Digits.western(R.s((R.at($raw, "min_spent") ?? ""))), R.m(["٫", "."], [",", "."], ["،", "."]))), 3))], ["branch_id", $branch], ["language", (F.in_array((R.at($raw, "language") ?? null), R.l("ar", "en"), true) ? R.at($raw, "language") : null)], ["quiet_days", (F.in_array(R.int((R.at($raw, "quiet_days") ?? 3)), WhatsAppCampaignAudience.QUIET, true) ? R.int((R.at($raw, "quiet_days") ?? 3)) : 3)]);
const limit = WhatsAppCampaignAudience.limit(R.at($raw, "limit") ?? null);
if (limit !== null) $filter = R.put($filter, ["limit"], limit);
if (F.in_array(R.at($raw, "skip_sent") ?? null, R.l(true, 1, "1"), true)) $filter = R.put($filter, ["skip_sent"], true);
return $filter;
  }

  /** How many people at most: `null` when nothing was asked. What was asked and is not a number is nobody, never everybody. */
  static limit(raw: any): number | null {
const said = raw === null ? '' : String(Digits.western(String(raw))).trim();
return said === '' ? null : /^\d{1,9}$/.test(said) ? Number(said) : 0;
  }

  /** The numbers this message went to, or waits to go to. What was cancelled before it left is not among them. */
  static async sentBefore($business: any, templateId: any): Promise<any> {
let $rows: any;
$rows = R.call(R.call(R.call(R.call(DB.table("whatsapp_campaign_recipients as r"), "join", ["whatsapp_campaigns as w", "w.id", "=", "r.campaign_id"]), "where", ["r.business_id", R.prop($business, "id")]), "where", ["w.business_id", R.prop($business, "id")]), "where", ["w.template_id", R.int(templateId)]);
$rows = R.call(R.call($rows, "where", ["r.status", "!=", WhatsAppCampaignRecipient.SKIPPED]), "where", [(($q: any): any => R.call(R.call($q, "where", ["r.status", "!=", WhatsAppCampaignRecipient.PENDING]), "orWhereIn", ["w.status", WhatsAppCampaign.OPEN]))]);
return R.call((await R.call($rows, "pluck", ["r.phone"])), "flip", []);
  }

  static async customers($business: any, $filter: any): Promise<any> {
let $base: any, $since: any; 
$base = CustomerPurchases.apply(R.call((await R.call((await R.call((await R.call(Customer.query().where("customers.business_id", R.prop($business, "id")), "when", [R.at($filter, "branch_id"), (($q: any): any => R.call($q, "where", ["customers.branch_id", R.at($filter, "branch_id")]))])), "when", [(R.at($filter, "language") === "en"), (($q: any): any => R.call($q, "where", ["customers.language", "en"]))])), "when", [(R.at($filter, "language") === "ar"), (($q: any): any => R.call($q, "where", [(($w: any): any => R.call(R.call($w, "whereNull", ["customers.language"]), "orWhere", ["customers.language", "!=", "en"]))]))])), "select", ["customers.id", "customers.name", "customers.phone", "customers.contact_phone"]));
$since = R.call(R.call(F.now(), "subDays", [R.at($filter, "days")]), "format", ["Y-m-d H:i:s"]);
return (await R.call(R.call((await R.call((await R.call((await R.call((await R.call(R.call(DB.query(), "fromSub", [R.call($base, "toBase", []), "c"]), "when", [R.same(R.at($filter, "segment"), WhatsAppCampaignAudience.RECENT), (($q: any): any => R.call($q, "where", ["c.last_purchase_at", ">=", $since]))])), "when", [R.same(R.at($filter, "segment"), WhatsAppCampaignAudience.AWAY), (($q: any): any => R.call(R.call($q, "whereNotNull", ["c.last_purchase_at"]), "where", ["c.last_purchase_at", "<", $since]))])), "when", [R.same(R.at($filter, "segment"), WhatsAppCampaignAudience.NEVER), (($q: any): any => R.call($q, "whereNull", ["c.last_purchase_at"]))])), "when", [((R.cmp(R.at($filter, "min_spent"), 0) > 0) && !R.same(R.at($filter, "segment"), WhatsAppCampaignAudience.NEVER)), (($q: any): any => R.call($q, "whereRaw", [("c.purchases_total >= " + F.number_format(R.num(R.at($filter, "min_spent")), 3, ".", ""))]))])), "orderBy", ["c.id"]), "get", [R.l("c.id", "c.name", "c.phone", "c.contact_phone")]));
  }

  /** The last campaign of this template: what the merchant's count was made on. Zero when there is none. */
  static async last($business: any, templateId: any): Promise<number> {
return R.int((await R.call(R.call(WhatsAppCampaign.query().where("business_id", R.prop($business, "id")), "where", ["template_id", R.int(templateId)]), "max", ["id"])) ?? 0);
  }

  /** A campaign came back from a backup without the list of who got it: skipping cannot know them. */
  static async forgotten($business: any, templateId: any): Promise<boolean> {
return R.t((await R.call(R.call(R.call(R.call(DB.table("whatsapp_campaigns as w"), "where", ["w.business_id", R.prop($business, "id")]), "where", ["w.template_id", R.int(templateId)]), "where", ["w.total", ">", 0]), "whereNotExists", [(($q: any): any => R.call(R.call(R.call($q, "selectRaw", ["1"]), "from", ["whatsapp_campaign_recipients as r"]), "whereColumn", ["r.campaign_id", "w.id"]))]).exists()));
  }

  static async resolve($business: any, $filter: any, templateId: any = null): Promise<any> {
let $people: any, $skipped: any, $out: any, $lately: any, $c: any, _t1: any, $phone: any; 
$people = R.l();
$skipped = R.m(["no_phone", 0], ["opted_out", 0], ["recent", 0], ["duplicate", 0], ["sent", 0]);
const told = new Set();
const before = R.t(R.at($filter, "skip_sent") ?? false) && templateId ? (await WhatsAppCampaignAudience.sentBefore($business, templateId)) : F.collect();
$out = R.call((await R.call(WhatsAppOptOut.query().where("business_id", R.prop($business, "id")), "pluck", ["phone"])), "flip", []);
$lately = ((R.cmp(R.at($filter, "quiet_days"), 0) > 0) ? R.call((await R.call(R.call(R.call(WhatsAppCampaignRecipient.query().where("business_id", R.prop($business, "id")), "whereIn", ["status", WhatsAppCampaignRecipient.OUT]), "where", ["sent_at", ">", R.call(F.now(), "subDays", [R.at($filter, "quiet_days")])]), "pluck", ["phone"])), "flip", []) : F.collect());
L1: for (const [, v1] of R.each((await WhatsAppCampaignAudience.customers($business, $filter)))) {
$c = v1;
$phone = WhatsAppPhone.normalize((R.t(_t1 = R.prop($c, "phone")) ? _t1 : R.prop($c, "contact_phone")));
if (($phone == null)) {
$skipped = R.put($skipped, ["no_phone"], R.num(R.at($skipped, "no_phone")) + 1);
} else if (R.t(R.call($out, "has", [$phone]))) {
$skipped = R.put($skipped, ["opted_out"], R.num(R.at($skipped, "opted_out")) + 1);
} else if (R.t(R.call(before, "has", [$phone]))) {
// A person is counted once, though two customers may carry the number
const key = told.has($phone) ? "duplicate" : "sent"; told.add($phone);
$skipped = R.put($skipped, [key], R.num(R.at($skipped, key)) + 1);
} else if (R.t(R.call($lately, "has", [$phone]))) {
$skipped = R.put($skipped, ["recent"], R.num(R.at($skipped, "recent")) + 1);
} else if ((R.at($people, $phone) != null)) {
$skipped = R.put($skipped, ["duplicate"], R.num(R.at($skipped, "duplicate")) + 1);
} else {
$people = R.put($people, [$phone], R.m(["customer_id", R.int(R.prop($c, "id"))], ["phone", R.s($phone)], ["name", F.mb_substr(F.trim(R.s(R.prop($c, "name"))), 0, 80)]));
}
}
// The customers come in one fixed order, so the first ones left are always the next ones
const all = F.array_values(R.cp($people)), limit = R.at($filter, "limit") ?? null;
return R.m(["people", limit === null ? all : F.array_slice(all, 0, limit)], ["skipped", R.cp($skipped)], ["matched", F.count(all)]);
  }
}
R.register(WhatsAppCampaignAudience)
