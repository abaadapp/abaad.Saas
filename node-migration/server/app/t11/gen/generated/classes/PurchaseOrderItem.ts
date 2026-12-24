// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class PurchaseOrderItem extends R.Model {
  static fqcn = "App\\Models\\PurchaseOrderItem"
  static meta = {"table":"purchase_order_items","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","cost":"decimal:3","discount":"decimal:3","units_per_purchase_unit":"decimal:3","line_total":"decimal:3"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\PurchaseOrderItem","foreign":"purchase_order_item_id","fillable":[],"with":[],"appends":[],"events":false}

  getRemainingAttribute(): any {

return F.max(0, (R.int(R.prop(this, "quantity")) - R.int(R.prop(this, "received_quantity"))));
  }
}
R.register(PurchaseOrderItem)
