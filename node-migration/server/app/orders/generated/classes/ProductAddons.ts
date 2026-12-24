// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { SaleLines } from './SaleLines.js'
import { Addon } from '../../../invoices/generated/classes/Addon.js'
import { R } from '../../render/runtime.js'
import { ProductAddons as Base } from '../../../invoices/generated/classes/ProductAddons.js'
import { extend } from '../../render/extend.js'

export const ProductAddons: any = extend(
  Base,
  class extends (Base as any) {
    static async allows(
      $product: any,
      $addon: any,
      $map: any = null,
      $all: any = null,
      $channel: any = null
    ): Promise<any> {
      let $rows: any
      if ($channel != null) $channel = R.s($channel)
      if (!R.same(R.int(R.prop($addon, 'business_id')), R.int(R.prop($product, 'business_id')))) {
        return false
      }
      if (R.same($channel, SaleLines.SETTLING)) {
        return true
      }
      if (!R.t(ProductAddons.sells($addon, $channel))) {
        return false
      }
      if (!R.t(ProductAddons.owned($addon, $product))) {
        return false
      }
      $map ??= await ProductAddons.map(R.int(R.prop($product, 'business_id')))
      $rows = R.at($map, R.prop($product, 'id')) ?? null
      $all ??= await R.call(
        Addon.query().where('business_id', R.prop($product, 'business_id')),
        'get',
        []
      )
      return ProductAddons.passes($addon, $rows, await ProductAddons.legacyList($rows, $all))
    }
  }
)
