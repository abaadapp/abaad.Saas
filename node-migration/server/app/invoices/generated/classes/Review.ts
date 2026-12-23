// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'

export class Review extends R.Model {
  static fqcn = 'App\\Models\\Review'
  static meta = {
    table: 'reviews',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int', rating: 'integer', replied_at: 'datetime' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\Review',
    foreign: 'review_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }
  static get TYPE_PRODUCT(): any {
    return R.once(this, 'TYPE_PRODUCT', () => 'product')
  }
  static get TYPE_ORDER(): any {
    return R.once(this, 'TYPE_ORDER', () => 'order')
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }

  customer(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Customer'])
  }

  async displayName(): Promise<any> {
    let _t1: any, _t2: any
    return R.t((_t1 = R.prop(await R.prop(this, 'customer'), 'name')))
      ? _t1
      : R.t((_t2 = R.prop(this, 'author_name')))
        ? _t2
        : F.__('زائر')
  }

  order(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Order'])
  }

  product(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Product'])
  }
}
R.register(Review)
