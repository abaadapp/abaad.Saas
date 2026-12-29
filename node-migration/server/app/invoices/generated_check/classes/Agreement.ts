// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { PricingPolicy } from './PricingPolicy.js'
import { SubscriptionAgreement } from './SubscriptionAgreement.js'
import { Catalog } from './Catalog.js'
import { Entitlements } from './Entitlements.js'
import { PlanFeatures } from './PlanFeatures.js'
import { R, F, PhpWeakMap } from '../../render/runtime.js'

export class Agreement {
  static fqcn = 'App\\Support\\Agreements\\Agreement'
  static get PLAN(): any {
    return R.once(this, 'PLAN', () => 'plan')
  }
  static get CUSTOM(): any {
    return R.once(this, 'CUSTOM', () => 'custom')
  }
  static get _memo(): any {
    return R.sget(this, 'memo', () => null)
  }
  static set _memo(v: any) {
    R.sset(this, 'memo', v)
  }
  static get _epoch(): any {
    return R.sget(this, 'epoch', () => 0)
  }
  static set _epoch(v: any) {
    R.sset(this, 'epoch', v)
  }

  static async closed($business: any, $module: any): Promise<any> {
    $module = R.s($module)
    return (R.at(R.prop(await Agreement.of($business), 'features'), $module) ?? true) === false
  }

  static async feature($business: any, $key: any): Promise<any> {
    let $row: any, $features: any
    $key = R.s($key)
    $row = await Agreement.of($business)
    $features = R.prop($row, 'features')
    if (
      !F.is_array($features) ||
      !F.array_key_exists($key, $features) ||
      !R.t(F.is_bool(R.at($features, $key)))
    ) {
      return null
    }
    if (
      R.same(Agreement.sourceOf($row, 'sources', $key), Agreement.PLAN) &&
      !R.same(R.int(R.prop($row, 'reference_plan_id')), R.int(R.prop($business, 'plan_id')))
    ) {
      return await Agreement.planGives(
        await R.prop($business, 'plan'),
        $key,
        PricingPolicy.of($business)
      )
    }
    return R.at($features, $key)
  }

  static async of($business: any): Promise<any> {
    let _t1: any, $hit: any, _t2: any
    if ($business == null || !R.t(R.prop($business, 'exists'))) {
      return null
    }
    Agreement._memo ?? ((_t1 = new PhpWeakMap()), (Agreement._memo = _t1), _t1)
    $hit = R.at(Agreement._memo, $business) ?? null
    if ($hit == null || !R.same(R.at($hit, 'epoch'), Agreement._epoch)) {
      $hit = R.cp(
        ((_t2 = R.m(
          ['epoch', Agreement._epoch],
          [
            'row',
            await R.call(
              SubscriptionAgreement.query().where('business_id', R.prop($business, 'id')),
              'first',
              []
            ),
          ]
        )),
        (Agreement._memo = R.put(Agreement._memo, [$business], _t2)),
        _t2)
      )
    }
    return R.at($hit, 'row')
  }

  static async planGives($plan: any, $key: any, $policy: any): Promise<any> {
    $key = R.s($key)
    $policy = R.s($policy)
    if (R.same($key, Catalog.POS)) {
      if ($plan == null || R.t(R.call($plan, 'isBasic', []))) {
        return false
      }
      return R.same($policy, PricingPolicy.ADDONS)
        ? await Entitlements.included($plan, Catalog.POS)
        : true
    }
    if (R.same($policy, PricingPolicy.ADDONS) && F.in_array($key, Catalog.FEATURE_KEYS, true)) {
      return await Entitlements.included($plan, $key)
    }
    return PlanFeatures.allowedBy($plan, $key)
  }

  static sourceOf($row: any, $map: any, $key: any): any {
    $map = R.s($map)
    $key = R.s($key)
    return R.same(R.at(R.at(R.prop($row, 'terms'), $map), $key) ?? Agreement.CUSTOM, Agreement.PLAN)
      ? Agreement.PLAN
      : Agreement.CUSTOM
  }

  static async strictIntegrations($business: any): Promise<any> {
    return R.t(R.prop(await Agreement.of($business), 'strict_integrations'))
  }
}
R.register(Agreement)
