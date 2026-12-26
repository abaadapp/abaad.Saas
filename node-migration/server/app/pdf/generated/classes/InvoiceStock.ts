// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, DB } from '../../runtime/index.js'

export class InvoiceStock {
  static fqcn = 'App\\Support\\InvoiceStock'
  static get COST(): any {
    return R.once(this, 'COST', () => 'customer_invoice_cost')
  }

  static cost($businessId: any, $start: any, $end: any, $branchId: any): any {
    $businessId = R.int($businessId)
    if ($branchId != null) $branchId = R.int($branchId)
    return R.call(
      R.call(
        R.call(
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
                    'leftJoin',
                    [
                      'journal_entries as cost_original',
                      'cost_original.id',
                      '=',
                      'journal_entries.reverses_id',
                    ]
                  ),
                  'where',
                  ['journal_entries.business_id', $businessId]
                ),
                'where',
                ['journal_entries.posted', true]
              ),
              'where',
              ['accounts.system_key', 'cogs']
            ),
            'where',
            [
              ($q: any): any =>
                R.call(
                  R.call($q, 'where', [
                    ($own: any): any =>
                      R.call(R.call($own, 'whereNull', ['journal_entries.reverses_id']), 'where', [
                        'journal_entries.source',
                        InvoiceStock.COST,
                      ]),
                  ]),
                  'orWhere',
                  ['cost_original.source', InvoiceStock.COST]
                ),
            ]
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
      [$branchId, ($q: any): any => R.call($q, 'where', ['journal_entries.branch_id', $branchId])]
    )
  }
}
R.register(InvoiceStock)
