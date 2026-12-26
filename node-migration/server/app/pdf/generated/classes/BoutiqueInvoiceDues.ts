// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { CustomerInvoice } from './CustomerInvoice.js'
import { BoutiqueInvoiceLine } from './BoutiqueInvoiceLine.js'
import { BoutiqueSwitches } from './BoutiqueSwitches.js'
import { R, F } from '../../runtime/index.js'

export class BoutiqueInvoiceDues {
  static fqcn = 'App\\Support\\BoutiqueInvoiceDues'
  static get PIECE_ACCRUAL(): any {
    return R.once(this, 'PIECE_ACCRUAL', () => 'تكلفة قطع فاتورة بوتيك')
  }

  static sold(
    $businessId: any,
    $boutiqueId: any,
    $start: any = null,
    $end: any = null,
    $branchId: any = null
  ): any {
    $businessId = R.int($businessId)
    $boutiqueId = R.int($boutiqueId)
    if ($branchId != null) $branchId = R.int($branchId)
    return R.call(
      R.call(
        R.call(
          R.call(
            R.call(
              R.call(
                R.call(
                  R.call(
                    R.call(BoutiqueInvoiceLine.query(), 'join', [
                      'customer_invoices',
                      'customer_invoices.id',
                      '=',
                      'boutique_invoice_lines.customer_invoice_id',
                    ]),
                    'where',
                    ['boutique_invoice_lines.business_id', $businessId]
                  ),
                  'where',
                  ['boutique_invoice_lines.boutique_id', $boutiqueId]
                ),
                'where',
                ['boutique_invoice_lines.kind', BoutiqueInvoiceLine.LINE]
              ),
              'where',
              ['customer_invoices.status', CustomerInvoice.ISSUED]
            ),
            'whereColumn',
            ['boutique_invoice_lines.quantity', '>', 'boutique_invoice_lines.returned_quantity']
          ),
          'when',
          [
            $start,
            ($q: any): any =>
              R.call($q, 'where', [
                'customer_invoices.issued_at',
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
              'customer_invoices.issued_at',
              '<=',
              R.call($end, 'toDateString', []),
            ]),
        ]
      ),
      'when',
      [
        $branchId,
        ($q: any): any => R.call($q, 'where', ['boutique_invoice_lines.branch_id', $branchId]),
      ]
    )
  }

  static async totals($lines: any): Promise<any> {
    let $row: any
    $row = await R.call(
      R.call(
        R.call(
          R.call(
            R.call(
              R.call(R.call(R.clone($lines), 'toBase', []), 'selectRaw', [
                'COUNT(*) as line_count, COUNT(DISTINCT boutique_invoice_lines.customer_invoice_id) as invoice_count',
              ]),
              'selectRaw',
              ['COALESCE(SUM(boutique_invoice_lines.quantity - returned_quantity), 0) as quantity']
            ),
            'selectRaw',
            ['COALESCE(SUM(boutique_invoice_lines.gross - returned_gross), 0) as gross']
          ),
          'selectRaw',
          [
            'COALESCE(SUM(boutique_invoice_lines.commission - returned_commission), 0) as commission',
          ]
        ),
        'selectRaw',
        ['COALESCE(SUM(boutique_invoice_lines.net - returned_net), 0) as net']
      ),
      'first',
      []
    )
    return R.m(
      ['lines', R.int(R.prop($row, 'line_count'))],
      ['invoices', R.int(R.prop($row, 'invoice_count'))],
      ['quantity', F.round(R.num(R.prop($row, 'quantity')), 3) + 0],
      ['gross', F.round(R.num(R.prop($row, 'gross')), 3) + 0],
      ['commission', F.round(R.num(R.prop($row, 'commission')), 3) + 0],
      ['net', F.round(R.num(R.prop($row, 'net')), 3) + 0]
    )
  }

  static async used($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    return (
      R.t(await BoutiqueSwitches.on($businessId, BoutiqueSwitches.INVOICE_DUES)) ||
      R.t(await R.call(BoutiqueInvoiceLine.query().where('business_id', $businessId), 'exists', []))
    )
  }
}
R.register(BoutiqueInvoiceDues)
