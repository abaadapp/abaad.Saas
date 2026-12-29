// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { StockCount } from './StockCount.js'
import { InvoiceStock } from './InvoiceStock.js'
import { AccountingPolicies } from './AccountingPolicies.js'
import { R, F } from '../../render/runtime.js'

export class StockCounts {
  static fqcn = 'App\\Support\\StockCounts'
  static get HOURS(): any {
    return R.once(this, 'HOURS', () => 72)
  }

  static async baseline($businessId: any, $branchId: any): Promise<any> {
    $businessId = R.int($businessId)
    if ($branchId != null) $branchId = R.int($branchId)
    return await R.call(
      R.call(
        R.call(
          R.call(
            R.call(
              R.call(StockCount.query().where('business_id', $businessId), 'where', [
                'branch_id',
                $branchId,
              ]),
              'where',
              ['status', StockCount.APPROVED]
            ),
            'whereNotNull',
            ['activated_at']
          ),
          'whereNull',
          ['retired_at']
        ),
        'latest',
        ['id']
      ),
      'first',
      []
    )
  }

  static async frozen($businessId: any, $branchId: any): Promise<any> {
    $businessId = R.int($businessId)
    if ($branchId != null) $branchId = R.int($branchId)
    if (
      !R.t(AccountingPolicies.available(InvoiceStock.KEY)) ||
      R.t(await AccountingPolicies.killed(InvoiceStock.KEY)) ||
      R.t(await InvoiceStock.on($businessId))
    ) {
      return false
    }
    return await R.call(
      R.call(
        R.call(
          R.call(
            R.call(
              R.call(StockCount.query().where('business_id', $businessId), 'where', [
                'branch_id',
                $branchId,
              ]),
              'whereIn',
              ['status', R.l(StockCount.COUNTING, StockCount.APPROVED)]
            ),
            'whereNull',
            ['activated_at']
          ),
          'whereNull',
          ['retired_at']
        ),
        'where',
        ['started_at', '>=', R.call(F.now(), 'subHours', [StockCounts.HOURS])]
      ),
      'exists',
      []
    )
  }
}
R.register(StockCounts)
