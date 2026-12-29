// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'

export class OrderItem extends R.Model {
  static fqcn = 'App\\Models\\OrderItem'
  static meta = {
    table: 'order_items',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      price: 'decimal:3',
      total: 'decimal:3',
      addons_total: 'decimal:3',
      boutique_rate: 'decimal:2',
      boutique_vat_rate: 'decimal:2',
      custom_details: 'array',
    },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\OrderItem',
    foreign: 'order_item_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  addons(): any {
    return R.call(this, 'hasMany', ['App\\Models\\OrderItemAddon'])
  }

  components(): any {
    return R.call(R.call(this, 'hasMany', ['App\\Models\\OrderItemComponent']), 'orderBy', ['id'])
  }

  displayName(): any {
    return F.filled(R.prop(this, 'variant_name'))
      ? R.s(R.prop(this, 'name')) + ' — ' + R.s(R.prop(this, 'variant_name'))
      : R.s(R.prop(this, 'name'))
  }

  isCustom(): any {
    return R.prop(this, 'product_id') == null && F.is_array(R.prop(this, 'custom_details'))
  }

  order(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Order'])
  }

  product(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Product'])
  }
}
R.register(OrderItem)
