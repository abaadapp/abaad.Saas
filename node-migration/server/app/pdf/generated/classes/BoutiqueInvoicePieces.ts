// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { BoutiqueInvoiceDues } from './BoutiqueInvoiceDues.js'
import { BoutiqueReturns } from './BoutiqueReturns.js'
import { R, DB } from '../../runtime/index.js'

export class BoutiqueInvoicePieces {
  static fqcn = 'App\\Support\\BoutiqueInvoicePieces'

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
                ['journal_entries.posted', true]
              ),
              'where',
              ['accounts.system_key', 'cogs']
            ),
            'whereIn',
            [
              'journal_entries.source',
              R.l(BoutiqueInvoiceDues.PIECE_ACCRUAL, BoutiqueReturns.SOURCE),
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
R.register(BoutiqueInvoicePieces)
