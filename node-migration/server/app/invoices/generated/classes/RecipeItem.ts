// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'

export class RecipeItem extends R.Model {
  static fqcn = 'App\\Models\\RecipeItem'
  static meta = {
    table: 'recipe_items',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      quantity: 'decimal:3',
      wastage_percent: 'decimal:2',
      sort_order: 'integer',
    },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\RecipeItem',
    foreign: 'recipe_item_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }

  effectiveQuantity(): any {
    return F.round(
      R.num(R.prop(this, 'quantity')) * (1 + R.div(R.num(R.prop(this, 'wastage_percent')), 100)),
      4
    )
  }

  product(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Product'])
  }
}
R.register(RecipeItem)
