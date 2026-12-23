// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Branch } from './Branch.js'
import { Product } from './Product.js'
import { R, F } from '../../render/runtime.js'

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
}
R.register(BranchStock)
