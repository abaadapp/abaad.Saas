// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class Addon extends R.Model {
  static fqcn = 'App\\Models\\Addon'
  static meta = {
    table: 'addons',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      price: 'decimal:3',
      active: 'boolean',
      pos_enabled: 'boolean',
      web_enabled: 'boolean',
      inventory_quantity: 'decimal:3',
    },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\Addon',
    foreign: 'addon_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }
  static get SCOPE_SELECTED(): any {
    return R.once(this, 'SCOPE_SELECTED', () => 'selected')
  }
  static get SCOPE_ALL(): any {
    return R.once(this, 'SCOPE_ALL', () => 'all')
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }

  scopeName(): any {
    if (R.prop(this, 'product_id') != null) {
      return 'product'
    }
    return R.same(R.prop(this, 'scope'), Addon.SCOPE_SELECTED)
      ? Addon.SCOPE_SELECTED
      : Addon.SCOPE_ALL
  }

  sellsAtPos(): any {
    return R.t(R.prop(this, 'active')) && R.t(R.prop(this, 'pos_enabled') ?? true)
  }

  sellsOnline(): any {
    return R.t(R.prop(this, 'active')) && R.t(R.prop(this, 'web_enabled') ?? false)
  }
}
R.register(Addon)
