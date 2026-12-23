// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { PricingPolicy } from './PricingPolicy.js'
import { Catalog } from './Catalog.js'
import { BusinessAddon } from './BusinessAddon.js'
import { R, F, PhpWeakMap, DB } from '../../runtime/index.js'

export class Entitlements {
  static fqcn = 'App\\Support\\Addons\\Entitlements'
  static get _included(): any {
    return R.sget(this, 'included', () => null)
  }
  static set _included(v: any) {
    R.sset(this, 'included', v)
  }
  static get _epoch(): any {
    return R.sget(this, 'epoch', () => 0)
  }
  static set _epoch(v: any) {
    R.sset(this, 'epoch', v)
  }
  static get _rows(): any {
    return R.sget(this, 'rows', () => null)
  }
  static set _rows(v: any) {
    R.sset(this, 'rows', v)
  }

  static async active($business: any, $capability: any): Promise<any> {
    $capability = R.s($capability)
    return await R.call(await Entitlements.rows($business), 'contains', [
      async ($row: any) => R.same(R.prop(await R.prop($row, 'addon'), 'capability'), $capability),
    ])
  }

  static async has($business: any, $capability: any): Promise<any> {
    $capability = R.s($capability)
    if (
      R.t(PricingPolicy.isAddons($business)) &&
      R.t(await Entitlements.included(await R.prop($business, 'plan'), $capability))
    ) {
      return true
    }
    return await Entitlements.active($business, $capability)
  }

  static async included($plan: any, $capability: any): Promise<any> {
    let _t1: any, $hit: any
    $capability = R.s($capability)
    if ($plan == null) {
      return false
    }
    Entitlements._included ?? ((_t1 = new PhpWeakMap()), (Entitlements._included = _t1), _t1)
    $hit = R.at(Entitlements._included, $plan) ?? null
    if ($hit == null || !R.same(R.at($hit, 'epoch'), Entitlements._epoch)) {
      $hit = R.m(
        ['epoch', Entitlements._epoch],
        [
          'keys',
          R.call(
            await R.call(
              R.call(
                R.call(
                  R.call(
                    R.call(DB.table('subscription_addon_plans as p'), 'join', [
                      'subscription_addons as a',
                      'a.id',
                      '=',
                      'p.subscription_addon_id',
                    ]),
                    'where',
                    ['p.plan_id', R.prop($plan, 'id')]
                  ),
                  'where',
                  ['p.mode', Catalog.INCLUDED]
                ),
                'whereNotNull',
                ['a.capability']
              ),
              'pluck',
              ['a.capability']
            ),
            'all',
            []
          ),
        ]
      )
      Entitlements._included = R.put(Entitlements._included, [$plan], R.cp($hit))
    }
    return F.in_array($capability, R.at($hit, 'keys'), true)
  }

  static async rows($business: any): Promise<any> {
    let _t1: any, $today: any, $hit: any
    if (!R.t(R.prop($business, 'exists'))) {
      return F.collect()
    }
    Entitlements._rows ?? ((_t1 = new PhpWeakMap()), (Entitlements._rows = _t1), _t1)
    $today = R.call(F.now(), 'toDateString', [])
    $hit = R.at(Entitlements._rows, $business) ?? null
    if (
      $hit == null ||
      !R.same(R.at($hit, 'epoch'), Entitlements._epoch) ||
      !R.same(R.at($hit, 'day'), $today)
    ) {
      $hit = R.m(
        ['epoch', Entitlements._epoch],
        ['day', $today],
        [
          'rows',
          await R.call(
            R.call(
              R.call(BusinessAddon.query().with('addon'), 'where', [
                'business_id',
                R.prop($business, 'id'),
              ]),
              'active',
              []
            ),
            'get',
            []
          ),
        ]
      )
      Entitlements._rows = R.put(Entitlements._rows, [$business], R.cp($hit))
    }
    return R.at($hit, 'rows')
  }
}
R.register(Entitlements)
