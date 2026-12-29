// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Branch } from './Branch.js'
import { Product } from './Product.js'
import { R, F, DB } from '../../render/runtime.js'
import { Contention } from '../../render/contention.js'

export class BranchStock extends R.Model {
  static fqcn = 'App\\Models\\BranchStock'
  static meta = {
    table: 'branch_stocks',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\BranchStock',
    foreign: 'branch_stock_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  static async adjust(
    $businessId: any,
    $branchId: any,
    $productId: any,
    $delta: any
  ): Promise<any> {
    let $apply: any, $created: any
    $businessId = R.int($businessId)
    if ($branchId != null) $branchId = R.int($branchId)
    $productId = R.int($productId)
    $delta = R.int($delta)
    if (!R.t($branchId) || $delta === 0) {
      return null
    }
    $apply = async () =>
      await R.call(
        R.call(BranchStock.query().where('branch_id', $branchId), 'where', [
          'product_id',
          $productId,
        ]),
        'update',
        [R.m(['quantity', DB.raw('quantity + ' + R.s($delta))], ['updated_at', F.now()])]
      )
    if (R.t(await $apply())) {
      return null
    }
    $created = await Contention.attempt(
      async () =>
        await BranchStock.query().create(
          R.m(
            ['business_id', $businessId],
            ['branch_id', $branchId],
            ['product_id', $productId],
            ['quantity', $delta]
          )
        )
    )
    if ($created == null) {
      await $apply()
    }
  }

  static async books($businessId: any): Promise<any> {
    let $main: any, $rows: any
    $businessId = R.int($businessId)
    $main = await R.call(
      R.call(Branch.query().where('business_id', $businessId), 'orderBy', ['id']),
      'value',
      ['id']
    )
    $rows = R.call(
      await R.call(BranchStock.query().where('business_id', $businessId), 'get', []),
      'groupBy',
      ['product_id']
    )
    return R.call(
      R.call(
        await R.call(Product.query().where('business_id', $businessId), 'get', [
          R.l('id', 'quantity'),
        ]),
        'mapWithKeys',
        [
          ($p: any): any => {
            let $group: any
            $group = R.at($rows, R.prop($p, 'id')) ?? F.collect()
            return R.m([
              R.prop($p, 'id'),
              R.t(R.call($group, 'isEmpty', []))
                ? R.t($main)
                  ? R.m([$main, R.int(R.prop($p, 'quantity'))])
                  : R.l()
                : R.call(
                    R.call($group, 'mapWithKeys', [
                      ($s: any): any =>
                        R.m([R.int(R.prop($s, 'branch_id')), R.int(R.prop($s, 'quantity'))]),
                    ]),
                    'all',
                    []
                  ),
            ])
          },
        ]
      ),
      'all',
      []
    )
  }

  static async ensureAllocated($businessId: any, $productId: any, $quantity: any): Promise<any> {
    let $mainBranch: any
    $businessId = R.int($businessId)
    $productId = R.int($productId)
    $quantity = R.int($quantity)
    if (R.t(await R.call(BranchStock.query().where('product_id', $productId), 'exists', []))) {
      return null
    }
    $mainBranch = await R.call(
      R.call(Branch.query().where('business_id', $businessId), 'orderBy', ['id']),
      'value',
      ['id']
    )
    if (!R.t($mainBranch)) {
      return null
    }
    await Contention.attempt(
      async () =>
        await BranchStock.query().create(
          R.m(
            ['business_id', $businessId],
            ['branch_id', $mainBranch],
            ['product_id', $productId],
            ['quantity', $quantity]
          )
        )
    )
  }
}
R.register(BranchStock)
