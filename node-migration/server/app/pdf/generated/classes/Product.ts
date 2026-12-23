// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class Product extends R.Model {
  static fqcn = 'App\\Models\\Product'
  static meta = {
    table: 'products',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      price: 'decimal:3',
      cost: 'decimal:3',
      active: 'boolean',
      published: 'boolean',
      website_sold_out: 'boolean',
      pos_enabled: 'boolean',
      tracks_stock: 'boolean',
      description_web_enabled: 'boolean',
      description_pos_enabled: 'boolean',
      deleted_at: 'datetime',
    },
    defaults: {},
    softDeletes: true,
    morph: 'App\\Models\\Product',
    foreign: 'product_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }

  tracksStock(): any {
    return R.prop(this, 'tracks_stock') ?? true
  }
}
R.register(Product)
