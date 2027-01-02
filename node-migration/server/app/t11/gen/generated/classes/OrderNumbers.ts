// وُلد من Laravel، ثمّ حُرّر بيدٍ في 2027-01-02 (nextNumber): لا يُولَّد فوقه. والقاعدةُ نفسُها في pos/sale.ts
/* eslint-disable */
import { Snapshot } from './Snapshot.js'
import { Order } from './Order.js'
import { Contention } from './Contention.js'
import { Setting } from './Setting.js'
import { R, F } from '../../runtime/index.js'

export class OrderNumbers {
  static fqcn = "App\\Support\\OrderNumbers"
  businessId: any

  constructor($businessId: any) {
void $businessId; $businessId = R.int($businessId); this.businessId = $businessId; 

  }

  bid(): any {

return this.businessId;
  }

  async createNumbered($attrs: any, $prefix: any, $start: any = 1): Promise<any> {
$prefix = R.s($prefix); $start = R.int($start); 
return (await Contention.retry((async () => (await Order.query().create(R.add(R.m(["number", (await this.nextNumber($prefix, $start))], [Snapshot.COLUMN, (await Snapshot.capture((await this.bid())))]), $attrs))))));
  }

  async nextNumber($prefix: any, $start: any = 1): Promise<any> {
let $at: any, $last: any, $n: any; $prefix = R.s($prefix); $start = R.int($start); 
// البادئةُ ثمّ أرقامٌ وحدها، والموضعُ بالحروف كما تعدّها PostgreSQL لا بالبايتات: وإلّا عاد رقمٌ مستعملٌ فتوقّف البيع
$at = (F.mb_strlen($prefix) + 1);
$last = (await R.call(R.call(Order.query().where("business_id", (await this.bid())), "where", ["number", "like", (R.s($prefix) + "%")]), "whereRaw", [("SUBSTRING(number FROM " + R.s($at) + ") ~ '^[0-9]{1,18}$'")]));
$last = (await R.call(R.call($last, "orderByRaw", [("SUBSTRING(number FROM " + R.s($at) + ")::bigint DESC")]), "value", ["number"]));
$n = (R.t($last) ? R.int(F.mb_substr($last, F.mb_strlen($prefix))) : F.max(0, (R.num($start) - 1)));
return (R.s($prefix) + R.s(F.str_pad(R.s(R.add($n, 1)), 6, "0", 0)));
  }

  async salePrefix(): Promise<any> {
let $raw: any, $clean: any; 
$raw = F.trim(R.s((await this.setting("inv_prefix", "INV-"))));
$clean = F.str_replace(R.l("%", "_", "\\"), "", $raw);
return (($clean === "") ? "INV-" : F.mb_substr($clean, 0, 12));
  }

  async setting($key: any, $default: any = null): Promise<any> {
$key = R.s($key); 
return ((await R.call(R.call(Setting.query().where("business_id", (await this.bid())), "where", ["key", $key]), "value", ["value"])) ?? $default);
  }
}
R.register(OrderNumbers)
