// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Product } from './Product.js'
import { BranchStock } from './BranchStock.js'
import { InventoryMovement } from './InventoryMovement.js'
import { R, F, DB, RuntimeException } from '../../render/runtime.js'

export class StockLedger {
  static fqcn = 'App\\Support\\StockLedger'
  static get CORRECTION(): any {
    return R.once(this, 'CORRECTION', () => 'تعديل فاتورة')
  }
  static get RECIPE(): any {
    return R.once(this, 'RECIPE', () => 'استهلاك وصفة')
  }
  static get ADDON(): any {
    return R.once(this, 'ADDON', () => 'بيع إضافة')
  }

  static assertInTransaction(): any {
    if (DB.transactionLevel() === 0) {
      R.raise(new RuntimeException('حركة المخزون تُكتب داخل معاملة أو لا تُكتب.'))
    }
  }

  static async lockShelves($businessId: any, $productIds: any): Promise<any> {
    let $ids: any
    $businessId = R.int($businessId)
    StockLedger.assertInTransaction()
    $ids = R.cp(F.array_values(F.array_unique(F.array_filter(F.array_map('intval', $productIds)))))
    if (!R.t($ids)) {
      return null
    }
    F.sort($ids)
    await R.call(
      R.call(
        R.call(
          await R.call(Product.query().where('business_id', $businessId), 'whereIn', [
            'id',
            R.cp($ids),
          ]),
          'orderBy',
          ['id']
        ),
        'lockForUpdate',
        []
      ),
      'get',
      [R.l('id')]
    )
  }

  static async move(
    $businessId: any,
    $branchId: any,
    $deltas: any,
    $type: any,
    $employeeName: any = null,
    $note: any = null,
    $source: any = null
  ): Promise<any> {
    let $products: any, $productId: any, $delta: any, $product: any
    $businessId = R.int($businessId)
    if ($branchId != null) $branchId = R.int($branchId)
    $deltas = R.cp($deltas)
    $type = R.s($type)
    if ($employeeName != null) $employeeName = R.s($employeeName)
    if ($note != null) $note = R.s($note)
    $deltas = R.cp(F.array_filter(R.cp($deltas), ($d: any): any => R.int($d) !== 0))
    if (!R.t($deltas)) {
      return null
    }
    StockLedger.assertInTransaction()
    F.ksort($deltas)
    $products = R.call(
      await R.call(
        R.call(Product.query().where('business_id', $businessId), 'whereIn', [
          'id',
          F.array_keys(R.cp($deltas)),
        ]),
        'get',
        []
      ),
      'keyBy',
      ['id']
    )
    L1: for (const [k1, v1] of R.each($deltas)) {
      $productId = k1
      $delta = v1
      $product = await R.call($products, 'get', [$productId])
      if (!R.t($product)) {
        continue L1
      }
      if (!R.t(R.call($product, 'tracksStock', []))) {
        continue L1
      }
      await BranchStock.ensureAllocated(
        $businessId,
        R.int(R.prop($product, 'id')),
        R.int(R.prop($product, 'quantity'))
      )
      await R.call($product, 'increment', ['quantity', $delta])
      await BranchStock.adjust($businessId, $branchId, R.int(R.prop($product, 'id')), R.int($delta))
      await InventoryMovement.query().create(
        R.add(
          R.m(
            ['business_id', $businessId],
            ['branch_id', $branchId],
            ['product_id', R.prop($product, 'id')],
            ['product_name', R.prop($product, 'name')],
            ['sku', R.prop($product, 'sku')],
            ['type', $type],
            ['quantity', R.s(R.cmp($delta, 0) > 0 ? '+' : '') + R.s($delta)],
            ['employee_name', $employeeName],
            ['note', $note]
          ),
          $source == null
            ? R.l()
            : R.m(
                ['source_type', R.at($source, 'type')],
                ['source_id', R.at($source, 'id')],
                ['source_event', R.at($source, 'event')],
                ['unit_cost', F.round(R.num(R.prop($product, 'cost')), 3)]
              )
        )
      )
    }
  }
}
R.register(StockLedger)
