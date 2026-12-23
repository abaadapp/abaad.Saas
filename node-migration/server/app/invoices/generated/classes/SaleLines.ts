// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { AddonStock } from './AddonStock.js'
import { Product } from './Product.js'
import { Stock } from './Stock.js'
import { CustomArrangement } from './CustomArrangement.js'
import { Recipe } from './Recipe.js'
import { Setting } from './Setting.js'
import { R, F, ValidationException } from '../../render/runtime.js'

export class SaleLines {
  static fqcn = 'App\\Support\\SaleLines'
  static get POS(): any {
    return R.once(this, 'POS', () => 'pos')
  }
  static get WEBSITE(): any {
    return R.once(this, 'WEBSITE', () => 'website')
  }
  static get SETTLING(): any {
    return R.once(this, 'SETTLING', () => 'settling')
  }
  businessId: any
  pinnedBoutiquePrices: any = null

  constructor($businessId: any) {
    $businessId = R.int($businessId)
    this.businessId = $businessId
  }

  static addonConsumption($lines: any): any {
    let $out: any, $l: any, $standalone: any, $each: any, $pid: any, $a: any
    $out = R.l()
    L1: for (const [, v1] of R.each($lines)) {
      $l = v1
      $standalone = R.at($l, 'standalone_addon') ?? null
      if (R.t($standalone)) {
        $each = AddonStock.each($standalone)
        if (R.cmp($each, 0) > 0) {
          $pid = R.int(R.prop($standalone, 'inventory_product_id'))
          $out = R.put(
            $out,
            [$pid],
            R.cp(R.add(R.at($out, $pid) ?? 0, R.num($each) * R.int(R.at($l, 'qty'))))
          )
        }
      }
      L2: for (const [, v2] of R.each(R.at($l, 'addons') ?? R.l())) {
        $a = v2
        $each = R.num(R.at($a, 'each') ?? 0)
        $pid = R.at($a, 'inventory_product_id') ?? null
        if (R.t($pid) && R.cmp($each, 0) > 0) {
          $out = R.put(
            $out,
            [R.int($pid)],
            R.cp(R.add(R.at($out, R.int($pid)) ?? 0, R.num($each) * R.int(R.at($a, 'qty'))))
          )
        }
      }
    }
    return $out
  }

  async assertStock($lines: any, $branchId: any = null): Promise<any> {
    let $needed: any,
      $byId: any,
      $available: any,
      $short: any,
      $pid: any,
      $want: any,
      $product: any,
      $have: any
    if ($branchId != null) $branchId = R.int($branchId)
    if (R.s(await this.setting('allow_negative_stock', '0')) === '1') {
      return null
    }
    $needed = await this.demand($lines)
    if (!R.t($needed)) {
      return null
    }
    $byId = R.call(
      await R.call(
        R.call(
          R.call(
            R.call(Product.query().where('business_id', await this.bid()), 'whereIn', [
              'id',
              F.array_keys($needed),
            ]),
            'orderBy',
            ['id']
          ),
          'lockForUpdate',
          []
        ),
        'get',
        []
      ),
      'keyBy',
      ['id']
    )
    $available = await Stock.availabilityResolver(
      await this.bid(),
      $branchId,
      F.array_keys($needed),
      true
    )
    $short = R.l()
    L3: for (const [k3, v3] of R.each($needed)) {
      $pid = k3
      $want = v3
      $product = await R.call($byId, 'get', [$pid])
      if (!R.t($product) || !R.t(R.call($product, 'tracksStock', []))) {
        continue L3
      }
      $have = $available($pid, R.int(R.prop($product, 'quantity')))
      if (R.cmp($have, $want) < 0) {
        $short = R.put(
          $short,
          [R.NEXT],
          R.cp(
            F.__(
              ':name — المتوفر :have والمطلوب :want',
              R.m(['name', R.prop($product, 'name')], ['have', $have], ['want', $want])
            )
          )
        )
      }
    }
    if (R.t($short)) {
      R.raise(ValidationException.withMessages(R.m(['items', R.cp($short)])))
    }
  }

  bid(): any {
    return this.businessId
  }

  async demand($lines: any): Promise<any> {
    let $exact: any, $whole: any, $addonExact: any, $l: any, $pid: any, $q: any, $u: any
    $exact = R.l()
    $whole = R.l()
    $addonExact = SaleLines.addonConsumption($lines)
    L4: for (const [, v4] of R.each($lines)) {
      $l = v4
      if (R.t(R.at($l, 'no_stock') ?? false)) {
        continue L4
      }
      L5: for (const [k5, v5] of R.each(
        CustomArrangement.consumption(R.at($l, 'components') ?? R.l(), R.int(R.at($l, 'qty')))
      )) {
        $pid = k5
        $q = v5
        $exact = R.put($exact, [$pid], R.cp(R.add(R.at($exact, $pid) ?? 0, $q)))
      }
      if (!R.t(R.at($l, 'product'))) {
        continue L4
      }
      if (!R.t(R.at($l, 'has_recipe') ?? false)) {
        $whole = R.put(
          $whole,
          [R.prop(R.at($l, 'product'), 'id')],
          R.cp(R.add(R.at($whole, R.prop(R.at($l, 'product'), 'id')) ?? 0, R.at($l, 'qty')))
        )
        continue L4
      }
      L6: for (const [k6, v6] of R.each(
        await Recipe.consumptionFor(
          R.at($l, 'product'),
          R.at($l, 'variant') ?? null,
          R.at($l, 'qty'),
          R.at($l, 'recipe')
        )
      )) {
        $pid = k6
        $q = v6
        $exact = R.put($exact, [$pid], R.cp(R.add(R.at($exact, $pid) ?? 0, $q)))
      }
    }
    L7: for (const [k7, v7] of R.each($exact)) {
      $pid = k7
      $q = v7
      $whole = R.put($whole, [$pid], R.cp(R.add(R.at($whole, $pid) ?? 0, Recipe.units($q))))
    }
    L8: for (const [k8, v8] of R.each(AddonStock.units($addonExact))) {
      $pid = k8
      $u = v8
      $whole = R.put($whole, [$pid], R.cp(R.add(R.at($whole, $pid) ?? 0, $u)))
    }
    return $whole
  }

  async setting($key: any, $default: any = null): Promise<any> {
    $key = R.s($key)
    return (
      (await R.call(
        R.call(Setting.query().where('business_id', await this.bid()), 'where', ['key', $key]),
        'value',
        ['value']
      )) ?? $default
    )
  }
}
R.register(SaleLines)
