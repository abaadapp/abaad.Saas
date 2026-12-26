// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class BoutiqueReturn extends R.Model {
  static fqcn = "App\\Models\\BoutiqueReturn"
  static meta = {"table":"boutique_returns","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","rate":"decimal:2","unit_price":"decimal:3","gross":"decimal:3","amount":"decimal:3","sold_at":"datetime","returned_at":"datetime","condition_at":"datetime","decided_at":"datetime","booked_at":"date"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\BoutiqueReturn","foreign":"boutique_return_id","fillable":[],"with":[],"appends":[],"events":false}
  static get QUANTITY(): any { return R.once(this, 'QUANTITY', () => "quantity") }
  static get REDUCED(): any { return R.once(this, 'REDUCED', () => "reduced") }
  static get CLAIM(): any { return R.once(this, 'CLAIM', () => "claim") }
  static get RECOVERED(): any { return R.once(this, 'RECOVERED', () => "recovered") }
  static get SHOP(): any { return R.once(this, 'SHOP', () => "shop") }
  static get AWAITING(): any { return R.once(this, 'AWAITING', () => "awaiting") }
  static get REVIEW(): any { return R.once(this, 'REVIEW', () => "review") }

  boutique(): any {

return R.call(this, "belongsTo", ["App\\Models\\Boutique"]);
  }

  order(): any {

return R.call(this, "belongsTo", ["App\\Models\\Order"]);
  }
}
R.register(BoutiqueReturn)
