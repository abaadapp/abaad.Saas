// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class BoutiqueSettlement extends R.Model {
  static fqcn = "App\\Models\\BoutiqueSettlement"
  static meta = {"table":"boutique_settlements","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","gross":"decimal:3","vat":"decimal:3","commission":"decimal:3","net":"decimal:3","accrued_at_sale":"decimal:3","adjustment":"decimal:3","reads_collection":"boolean","components_read_at":"datetime","components_due":"decimal:3","components_credit":"decimal:3","components_net":"decimal:3","components_paid_at":"datetime","issued_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\BoutiqueSettlement","foreign":"boutique_settlement_id","fillable":[],"with":[],"appends":[],"events":false}

  boutique(): any {

return R.call(this, "belongsTo", ["App\\Models\\Boutique"]);
  }

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }
}
R.register(BoutiqueSettlement)
