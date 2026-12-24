// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class BusinessAddon extends R.Model {
  static fqcn = 'App\\Models\\BusinessAddon'
  static meta = {
    table: 'business_addons',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      starts_at: 'date',
      ends_at: 'date',
      cancelled_at: 'datetime',
      unit_price: 'decimal:3',
      renews: 'boolean',
    },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\BusinessAddon',
    foreign: 'business_addon_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  addon(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\SubscriptionAddon', 'subscription_addon_id'])
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }

  isActive(): any {
    let $today: any
    $today = R.call(F.now(), 'startOfDay', [])
    return (
      R.prop(this, 'cancelled_at') == null &&
      R.t(R.call(R.prop(this, 'starts_at'), 'lte', [$today])) &&
      (R.prop(this, 'ends_at') == null || R.t(R.call(R.prop(this, 'ends_at'), 'gte', [$today])))
    )
  }

  scopeActive($query: any): any {
    let $today: any
    $today = R.call(F.now(), 'toDateString', [])
    return R.call(
      R.call(R.call($query, 'whereNull', ['cancelled_at']), 'whereDate', [
        'starts_at',
        '<=',
        $today,
      ]),
      'where',
      [
        ($q: any): any =>
          R.call(R.call($q, 'whereNull', ['ends_at']), 'orWhereDate', ['ends_at', '>=', $today]),
      ]
    )
  }
}
R.register(BusinessAddon)
