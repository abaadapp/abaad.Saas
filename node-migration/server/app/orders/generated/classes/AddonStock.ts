// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'
import { AddonStock as Base } from '../../../invoices/generated/classes/AddonStock.js'
import { extend } from '../../render/extend.js'

export const AddonStock: any = extend(
  Base,
  class extends (Base as any) {
    static async consumedBy($rows: any): Promise<any> {
      let $out: any, $row: any, _t1: any, $pid: any, $each: any
      $out = R.l()
      L1: for (const [, v1] of R.each($rows)) {
        $row = v1
        ;((_t1 = await AddonStock.snapshot($row)),
          ($pid = R.at(_t1, 0)),
          ($each = R.at(_t1, 1)),
          _t1)
        if (R.t($pid) && R.cmp($each, 0) > 0) {
          $out = R.put(
            $out,
            [$pid],
            R.cp(R.add(R.at($out, $pid) ?? 0, R.num($each) * R.int(R.prop($row, 'quantity'))))
          )
        }
      }
      return $out
    }

    static async snapshot($row: any): Promise<any> {
      let $q: any, $addon: any
      if (R.t(R.prop($row, 'inventory_product_id'))) {
        $q = R.prop($row, 'inventory_quantity')
        return R.l(
          R.int(R.prop($row, 'inventory_product_id')),
          $q == null ? 1 : F.max(0, R.num($q))
        )
      }
      $addon = await R.prop($row, 'addon')
      if (!R.t($addon) || !R.t(R.prop($addon, 'inventory_product_id'))) {
        return R.l(null, 0)
      }
      return R.l(R.int(R.prop($addon, 'inventory_product_id')), 1)
    }
  }
)
