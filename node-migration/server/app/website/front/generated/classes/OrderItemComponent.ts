// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class OrderItemComponent extends R.Model {
  static fqcn = "App\\Models\\OrderItemComponent"
  static meta = {"table":"order_item_components","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","quantity":"decimal:3","unit_cost":"decimal:3","total_cost":"decimal:3","restockable":"boolean"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\OrderItemComponent","foreign":"order_item_component_id","fillable":[],"with":[],"appends":[],"events":false}
  static get KINDS(): any { return R.once(this, 'KINDS', () => R.l(OrderItemComponent.FLOWER, OrderItemComponent.PACKAGING)) }
  static get PACKAGING(): any { return R.once(this, 'PACKAGING', () => "packaging") }
  static get FLOWER(): any { return R.once(this, 'FLOWER', () => "flower") }

  product(): any {

return R.call(this, "belongsTo", ["App\\Models\\Product"]);
  }
}
R.register(OrderItemComponent)
