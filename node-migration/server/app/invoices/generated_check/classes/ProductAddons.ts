// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Addon } from './Addon.js'
import { SaleLines } from './SaleLines.js'
import { R, F, DB } from '../../render/runtime.js'

export class ProductAddons {
  static fqcn = 'App\\Support\\ProductAddons'

  static async for(
    $product: any,
    $all: any = null,
    $map: any = null,
    $channel: any = null
  ): Promise<any> {
    let $rows: any, $legacy: any
    if ($channel != null) $channel = R.s($channel)
    $all ??= await R.call(
      R.call(Addon.query().where('business_id', R.prop($product, 'business_id')), 'orderBy', [
        'id',
      ]),
      'get',
      []
    )
    $map ??= await ProductAddons.map(R.int(R.prop($product, 'business_id')))
    $rows = R.at($map, R.prop($product, 'id')) ?? null
    $legacy = await ProductAddons.legacyList($rows, $all)
    return R.call(
      R.call(
        R.call($all, 'filter', [
          ($a: any): any =>
            R.t(ProductAddons.sells($a, $channel)) && R.t(ProductAddons.owned($a, $product)),
        ]),
        'filter',
        [($a: any): any => ProductAddons.passes($a, $rows, $legacy)]
      ),
      'values',
      []
    )
  }

  static async legacyList($rows: any, $all: any): Promise<any> {
    let $selected: any, $legacy: any, _t1: any
    if ($rows == null) {
      return null
    }
    $selected = R.call(
      R.call(
        await R.call(
          R.call($all, 'filter', [
            ($a: any): any => R.same(R.call($a, 'scopeName', []), Addon.SCOPE_SELECTED),
          ]),
          'pluck',
          ['id']
        ),
        'map',
        [($i: any): any => R.int($i)]
      ),
      'all',
      []
    )
    $legacy = F.array_values(
      F.array_filter($rows, ($id: any): any => !F.in_array(R.int($id), $selected, true))
    )
    return R.t((_t1 = $legacy)) ? _t1 : null
  }

  static async map($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    return R.call(
      await R.call(
        R.call(
          await R.call(
            R.call(
              R.call(
                R.call(DB.table('product_addons'), 'where', ['business_id', $businessId]),
                'orderBy',
                ['sort_order']
              ),
              'orderBy',
              ['id']
            ),
            'get',
            [R.l('product_id', 'addon_id')]
          ),
          'groupBy',
          ['product_id']
        ),
        'map',
        [
          async ($rows: any) =>
            R.call(
              R.call(await R.call($rows, 'pluck', ['addon_id']), 'map', [
                ($i: any): any => R.int($i),
              ]),
              'all',
              []
            ),
        ]
      ),
      'all',
      []
    )
  }

  static owned($addon: any, $product: any): any {
    return (
      R.prop($addon, 'product_id') == null ||
      R.same(R.int(R.prop($addon, 'product_id')), R.int(R.prop($product, 'id')))
    )
  }

  static passes($addon: any, $rows: any, $legacy: any): any {
    if (R.prop($addon, 'product_id') != null) {
      return true
    }
    if (R.same(R.call($addon, 'scopeName', []), Addon.SCOPE_SELECTED)) {
      return F.in_array(R.int(R.prop($addon, 'id')), F.array_map('intval', $rows ?? R.l()), true)
    }
    return (
      $legacy == null ||
      F.in_array(R.int(R.prop($addon, 'id')), F.array_map('intval', $legacy), true)
    )
  }

  static sells($addon: any, $channel: any): any {
    let _t1: any
    if ($channel != null) $channel = R.s($channel)
    return (
      (_t1 = $channel),
      R.same(_t1, SaleLines.POS)
        ? R.call($addon, 'sellsAtPos', [])
        : R.same(_t1, SaleLines.WEBSITE)
          ? R.call($addon, 'sellsOnline', [])
          : R.t(R.prop($addon, 'active'))
    )
  }
}
R.register(ProductAddons)
