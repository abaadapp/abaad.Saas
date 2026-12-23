// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Demo } from './Demo.js'
import { R, F, DB } from '../../runtime/index.js'

export class Ledger {
  static fqcn = 'App\\Support\\Ledger'
  static get REVENUE_TYPE(): any {
    return R.once(this, 'REVENUE_TYPE', () => 'إيراد')
  }
  static get EXPENSE_TYPE(): any {
    return R.once(this, 'EXPENSE_TYPE', () => 'مصروف')
  }

  static boutiqueShareLines(
    $businessId: any,
    $start: any = null,
    $end: any = null,
    $branchId: any = null
  ): any {
    $businessId = R.int($businessId)
    if ($branchId != null) $branchId = R.int($branchId)
    return R.call(Ledger.postedLines($businessId, $start, $end, $branchId), 'where', [
      'accounts.system_key',
      'boutique_shares',
    ])
  }

  static async boutiqueShares(
    $businessId: any,
    $start: any = null,
    $end: any = null,
    $branchId: any = null
  ): Promise<any> {
    $businessId = R.int($businessId)
    if ($branchId != null) $branchId = R.int($branchId)
    return F.round(
      R.num(
        await R.call(Ledger.boutiqueShareLines($businessId, $start, $end, $branchId), 'sum', [
          DB.raw('journal_lines.debit - journal_lines.credit'),
        ])
      ),
      3
    )
  }

  static consignedCostLines(
    $businessId: any,
    $start: any = null,
    $end: any = null,
    $branchId: any = null
  ): any {
    $businessId = R.int($businessId)
    if ($branchId != null) $branchId = R.int($branchId)
    return R.call(Ledger.postedLines($businessId, $start, $end, $branchId), 'where', [
      'accounts.system_key',
      'consigned_cogs',
    ])
  }

  static async creditByBucket($lines: any, $unit: any): Promise<any> {
    let $bucket: any
    $unit = R.s($unit)
    if ($unit === 'hour') {
      R.call($lines, 'leftJoin', [
        'orders',
        ($j: any): any =>
          R.call(R.call($j, 'on', ['orders.id', '=', 'journal_entries.sourceable_id']), 'where', [
            'journal_entries.sourceable_type',
            'App\\Models\\Order',
          ]),
      ])
      $bucket =
        'COALESCE(' +
        R.s(Demo.bucketSql('COALESCE(orders.ordered_at, orders.created_at)', 'hour')) +
        ", '00')"
    } else {
      $bucket = Demo.bucketSql('journal_entries.entry_date', $unit)
    }
    return R.call(
      R.call(
        await R.call(
          R.call(
            R.call($lines, 'selectRaw', [
              '' +
                R.s($bucket) +
                ' as bucket, SUM(journal_lines.credit - journal_lines.debit) as v',
            ]),
            'groupBy',
            ['bucket']
          ),
          'get',
          []
        ),
        'mapWithKeys',
        [($r: any): any => R.m([R.s(R.prop($r, 'bucket')), R.num(R.prop($r, 'v'))])]
      ),
      'all',
      []
    )
  }

  static async netRevenue(
    $businessId: any,
    $start: any = null,
    $end: any = null,
    $branchId: any = null
  ): Promise<any> {
    $businessId = R.int($businessId)
    if ($branchId != null) $branchId = R.int($branchId)
    return F.round(
      R.num(
        await R.call(Ledger.revenueLines($businessId, $start, $end, $branchId), 'sum', [
          DB.raw('journal_lines.credit - journal_lines.debit'),
        ])
      ),
      3
    )
  }

  static operatingExpenseLines(
    $businessId: any,
    $start: any = null,
    $end: any = null,
    $branchId: any = null
  ): any {
    $businessId = R.int($businessId)
    if ($branchId != null) $branchId = R.int($branchId)
    return R.call(
      R.call(Ledger.postedLines($businessId, $start, $end, $branchId), 'where', [
        'accounts.type',
        Ledger.EXPENSE_TYPE,
      ]),
      'where',
      [
        ($q: any): any =>
          R.call(R.call($q, 'whereNull', ['accounts.system_key']), 'orWhereNotIn', [
            'accounts.system_key',
            R.l('cogs', 'consigned_cogs'),
          ]),
      ]
    )
  }

  static async operatingExpenses(
    $businessId: any,
    $start: any = null,
    $end: any = null,
    $branchId: any = null
  ): Promise<any> {
    $businessId = R.int($businessId)
    if ($branchId != null) $branchId = R.int($branchId)
    return F.round(
      R.num(
        await R.call(Ledger.operatingExpenseLines($businessId, $start, $end, $branchId), 'sum', [
          DB.raw('journal_lines.debit - journal_lines.credit'),
        ])
      ),
      3
    )
  }

  static async outputTax(
    $businessId: any,
    $start: any = null,
    $end: any = null,
    $branchId: any = null
  ): Promise<any> {
    $businessId = R.int($businessId)
    if ($branchId != null) $branchId = R.int($branchId)
    return F.round(
      R.num(
        await R.call(Ledger.outputTaxLines($businessId, $start, $end, $branchId), 'sum', [
          DB.raw('journal_lines.credit - journal_lines.debit'),
        ])
      ),
      3
    )
  }

  static outputTaxLines(
    $businessId: any,
    $start: any = null,
    $end: any = null,
    $branchId: any = null
  ): any {
    $businessId = R.int($businessId)
    if ($branchId != null) $branchId = R.int($branchId)
    return R.call(
      R.call(Ledger.postedLines($businessId, $start, $end, $branchId), 'where', [
        'accounts.system_key',
        'tax_payable',
      ]),
      'whereExists',
      [
        ($q: any): any =>
          R.call(
            R.call(
              R.call(
                R.call(R.call($q, 'selectRaw', ['1']), 'from', ['journal_lines as rl']),
                'join',
                ['accounts as ra', 'ra.id', '=', 'rl.account_id']
              ),
              'whereColumn',
              ['rl.journal_entry_id', 'journal_entries.id']
            ),
            'where',
            ['ra.type', Ledger.REVENUE_TYPE]
          ),
      ]
    )
  }

  static postedLines($businessId: any, $start: any, $end: any, $branchId: any): any {
    $businessId = R.int($businessId)
    if ($branchId != null) $branchId = R.int($branchId)
    return R.call(
      R.call(
        R.call(
          R.call(
            R.call(
              R.call(
                R.call(
                  R.call(DB.table('journal_lines'), 'join', [
                    'journal_entries',
                    'journal_entries.id',
                    '=',
                    'journal_lines.journal_entry_id',
                  ]),
                  'join',
                  ['accounts', 'accounts.id', '=', 'journal_lines.account_id']
                ),
                'where',
                ['journal_entries.business_id', $businessId]
              ),
              'where',
              ['accounts.business_id', $businessId]
            ),
            'where',
            ['journal_entries.posted', true]
          ),
          'when',
          [
            $start,
            ($q: any): any =>
              R.call($q, 'where', [
                'journal_entries.entry_date',
                '>=',
                R.call($start, 'toDateString', []),
              ]),
          ]
        ),
        'when',
        [
          $end,
          ($q: any): any =>
            R.call($q, 'where', [
              'journal_entries.entry_date',
              '<',
              R.call($end, 'toDateString', []),
            ]),
        ]
      ),
      'when',
      [
        $branchId != null,
        ($q: any): any => R.call($q, 'where', ['journal_entries.branch_id', $branchId]),
      ]
    )
  }

  static revenueLines(
    $businessId: any,
    $start: any = null,
    $end: any = null,
    $branchId: any = null
  ): any {
    $businessId = R.int($businessId)
    if ($branchId != null) $branchId = R.int($branchId)
    return R.call(Ledger.postedLines($businessId, $start, $end, $branchId), 'where', [
      'accounts.type',
      Ledger.REVENUE_TYPE,
    ])
  }
}
R.register(Ledger)
