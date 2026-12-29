// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { BranchStock } from './BranchStock.js'
import { R } from '../../render/runtime.js'

export class Stock {
  static fqcn = 'App\\Support\\Stock'

  static async availabilityResolver(
    $businessId: any,
    $branchId: any,
    $productIds: any = R.l(),
    $lock: any = false
  ): Promise<any> {
    let $rows: any, $here: any, $allocated: any, $row: any
    $businessId = R.int($businessId)
    if ($branchId != null) $branchId = R.int($branchId)
    $lock = R.t($lock)
    if (!R.t($branchId)) {
      return ($productId: any, $total: any): any => {
        $productId = R.int($productId)
        $total = R.int($total)
        return $total
      }
    }
    $rows = await R.call(
      R.call(
        R.call(BranchStock.query().where('business_id', $businessId), 'when', [
          $productIds,
          ($q: any): any => R.call($q, 'whereIn', ['product_id', $productIds]),
        ]),
        'when',
        [$lock, ($q: any): any => R.call(R.call($q, 'orderBy', ['id']), 'lockForUpdate', [])]
      ),
      'get',
      [R.l('product_id', 'branch_id', 'quantity')]
    )
    $here = R.l()
    $allocated = R.l()
    L1: for (const [, v1] of R.each($rows)) {
      $row = v1
      $allocated = R.put($allocated, [R.prop($row, 'product_id')], true)
      if (R.same(R.int(R.prop($row, 'branch_id')), $branchId)) {
        $here = R.put($here, [R.prop($row, 'product_id')], R.int(R.prop($row, 'quantity')))
      }
    }
    return (
      ($here: any, $allocated: any): any =>
      ($productId: any, $total: any): any => {
        $productId = R.int($productId)
        $total = R.int($total)
        if (!(R.at($allocated, $productId) != null)) {
          return $total
        }
        return R.at($here, $productId) ?? 0
      }
    )(R.cp($here), R.cp($allocated))
  }
}
R.register(Stock)
