// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { ImageVariants } from './ImageVariants.js'
import { R, F } from '../../render/runtime.js'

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
  static get UNTRACKED(): any {
    return R.once(this, 'UNTRACKED', () => 'غير مرتبط بالمخزون')
  }

  boutique(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Boutique'])
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }

  category(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Category'])
  }

  discountRate(): any {
    return F.max(0, F.min(100, R.num(R.prop(this, 'discount'))))
  }

  getImageAttribute($value: any): any {
    if (!R.t($value)) {
      return ''
    }
    return ImageVariants.url($value, ImageVariants.DISPLAY)
  }

  getQtyAttribute(): any {
    return R.prop(this, 'quantity')
  }

  getStockStatusAttribute(): any {
    return R.call(this, 'stockStatusAt', [R.int(R.prop(this, 'quantity'))])
  }

  orderItems(): any {
    return R.call(this, 'hasMany', ['App\\Models\\OrderItem'])
  }

  scopeNeedsStockAlert($query: any): any {
    return R.call(R.call($query, 'where', ['tracks_stock', true]), 'whereColumn', [
      'quantity',
      '<',
      'alert_qty',
    ])
  }

  sellingPrice(): any {
    return F.round(
      R.num(R.prop(this, 'price')) * (1 - R.div(R.num(R.call(this, 'discountRate', [])), 100)),
      3
    )
  }

  sellsAtPos(): any {
    return R.t(R.prop(this, 'active')) && R.t(R.prop(this, 'pos_enabled') ?? true)
  }

  sellsOnline(): any {
    return R.t(R.prop(this, 'active')) && R.t(R.prop(this, 'published') ?? true)
  }

  static statusFor($quantity: any, $alertQty: any): any {
    $quantity = R.int($quantity)
    $alertQty = R.int($alertQty)
    if (R.cmp($quantity, 0) <= 0) {
      return 'نفد المخزون'
    }
    return R.cmp($quantity, $alertQty) < 0 ? 'منخفض' : 'متوفر'
  }

  stockStatusAt($quantity: any): any {
    $quantity = R.int($quantity)
    return R.t(R.call(this, 'tracksStock', []))
      ? Product.statusFor($quantity, R.int(R.prop(this, 'alert_qty')))
      : Product.UNTRACKED
  }

  taxRate($default: any): any {
    $default = R.num($default)
    return R.prop(this, 'tax') == null ? $default : F.max(0, F.min(100, R.num(R.prop(this, 'tax'))))
  }

  tracksStock(): any {
    return R.prop(this, 'tracks_stock') ?? true
  }

  variants(): any {
    return R.call(
      R.call(R.call(this, 'hasMany', ['App\\Models\\ProductVariant']), 'orderBy', ['sort_order']),
      'orderBy',
      ['id']
    )
  }
}
R.register(Product)
