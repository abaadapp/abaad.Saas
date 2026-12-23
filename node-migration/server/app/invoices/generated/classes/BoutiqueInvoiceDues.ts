// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { BoutiqueInvoiceLine } from './BoutiqueInvoiceLine.js'
import { CustomerInvoiceItem } from './CustomerInvoiceItem.js'
import { BoutiqueInvoicePieces } from './BoutiqueInvoicePieces.js'
import { BoutiqueSwitches } from './BoutiqueSwitches.js'
import { BoutiqueSheetHold } from './BoutiqueSheetHold.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { Expense } from './Expense.js'
import { R, F } from '../../render/runtime.js'

export class BoutiqueInvoiceDues {
  static fqcn = 'App\\Support\\BoutiqueInvoiceDues'
  static get VOID(): any {
    return R.once(this, 'VOID', () => 'void')
  }
  static get PAID(): any {
    return R.once(this, 'PAID', () => 'paid')
  }
  static get ISSUED(): any {
    return R.once(this, 'ISSUED', () => 'issued')
  }
  static get RETURNED(): any {
    return R.once(this, 'RETURNED', () => 'returned')
  }
  static get READY(): any {
    return R.once(this, 'READY', () => 'pending')
  }
  static get AWAITING(): any {
    return R.once(this, 'AWAITING', () => 'awaiting')
  }
  static get PIECE_ACCRUAL(): any {
    return R.once(this, 'PIECE_ACCRUAL', () => 'تكلفة قطع فاتورة بوتيك')
  }

  static async lines($invoice: any): Promise<any> {
    return await R.call(
      R.call(
        R.call(
          BoutiqueInvoiceLine.query().where('customer_invoice_id', R.prop($invoice, 'id')),
          'with',
          [R.l('settlement:id,number,expense_id', 'settlement.expense:id,status')]
        ),
        'orderBy',
        ['id']
      ),
      'get',
      []
    )
  }

  static async of($invoice: any): Promise<any> {
    return R.call(
      await R.call(await BoutiqueInvoiceDues.lines($invoice), 'map', [
        async ($l: any) =>
          R.m(
            ['id', R.int(R.prop($l, 'id'))],
            ['item_id', R.int(R.prop($l, 'customer_invoice_item_id'))],
            ['kind', R.s(R.prop($l, 'kind'))],
            ['parent', R.prop($l, 'parent_name')],
            ['boutique_id', R.int(R.prop($l, 'boutique_id'))],
            ['boutique', R.s(R.prop($l, 'boutique_name'))],
            ['name', R.s(R.prop($l, 'name'))],
            ['quantity', F.round(R.num(R.prop($l, 'quantity')), 3)],
            ['returned', F.round(R.num(R.prop($l, 'returned_quantity')), 3)],
            ['unit_price', F.round(R.num(R.prop($l, 'unit_price')), 3)],
            [
              'gross',
              F.round(R.num(R.prop($l, 'gross')) - R.num(R.prop($l, 'returned_gross')), 3) + 0,
            ],
            ['discount', F.round(R.num(R.prop($l, 'discount')), 3)],
            ['rate', F.round(R.num(R.prop($l, 'rate')), 2)],
            [
              'commission',
              F.round(
                R.num(R.prop($l, 'commission')) - R.num(R.prop($l, 'returned_commission')),
                3
              ) + 0,
            ],
            ['net', F.round(R.num(R.prop($l, 'net')) - R.num(R.prop($l, 'returned_net')), 3) + 0],
            [
              'under_list',
              R.prop($l, 'list_price') != null &&
              F.round(R.num(R.prop($l, 'unit_price')), 3) <
                F.round(R.num(R.prop($l, 'list_price')), 3)
                ? F.round(R.num(R.prop($l, 'list_price')), 3)
                : null,
            ],
            ['state', await BoutiqueInvoiceDues.state($l)],
            ['sheet', R.prop(await R.prop($l, 'settlement'), 'number')]
          ),
      ]),
      'all',
      []
    )
  }

  static async pieces($invoice: any): Promise<any> {
    let $all: any, $lines: any, $paid: any
    $all = await BoutiqueInvoiceDues.lines($invoice)
    $lines = R.call($all, 'filter', [
      ($l: any): any =>
        R.same(R.prop($l, 'kind'), BoutiqueInvoiceLine.LINE) &&
        R.prop($l, 'voided_at') == null &&
        R.num(R.prop($l, 'quantity')) > R.num(R.prop($l, 'returned_quantity')),
    ])
    $paid = R.t(R.call($lines, 'isEmpty', []))
      ? F.collect()
      : await R.call(
          CustomerInvoiceItem.query().whereIn(
            'id',
            await R.call($lines, 'pluck', ['customer_invoice_item_id'])
          ),
          'pluck',
          ['line_total', 'id']
        )
    return R.call(
      R.call(
        R.call(
          R.call($lines, 'map', [
            ($l: any): any =>
              R.m(
                ['key', 'i' + R.s(R.prop($l, 'customer_invoice_item_id'))],
                ['item_id', R.int(R.prop($l, 'customer_invoice_item_id'))],
                ['name', R.s(R.prop($l, 'name'))],
                ['boutique', R.s(R.prop($l, 'boutique_name'))],
                [
                  'left',
                  F.round(
                    R.num(R.prop($l, 'quantity')) - R.num(R.prop($l, 'returned_quantity')),
                    3
                  ),
                ],
                [
                  'each',
                  F.round(
                    R.div(
                      R.num(R.at($paid, R.prop($l, 'customer_invoice_item_id')) ?? 0),
                      R.num(R.prop($l, 'quantity'))
                    ),
                    3
                  ),
                ],
                ['on_sheet', R.prop($l, 'boutique_settlement_id') != null],
                ['piece', false],
                ['parent', null]
              ),
          ]),
          'values',
          []
        ),
        'concat',
        [BoutiqueInvoicePieces.askable($all)]
      ),
      'all',
      []
    )
  }

  static async readsOn($invoice: any): Promise<any> {
    return (
      R.t(
        await BoutiqueSwitches.on(
          R.int(R.prop($invoice, 'business_id')),
          BoutiqueSwitches.INVOICE_DUES
        )
      ) ||
      R.t(
        await BoutiqueSwitches.on(
          R.int(R.prop($invoice, 'business_id')),
          BoutiqueSwitches.INVOICE_PIECES
        )
      ) ||
      R.t(
        await R.call(
          BoutiqueInvoiceLine.query().where('customer_invoice_id', R.prop($invoice, 'id')),
          'exists',
          []
        )
      ) ||
      R.t(
        await R.call(
          BoutiqueSheetHold.query().where('customer_invoice_id', R.prop($invoice, 'id')),
          'exists',
          []
        )
      )
    )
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

  static async state($line: any): Promise<any> {
    return R.prop($line, 'voided_at') != null
      ? BoutiqueInvoiceDues.VOID
      : R.prop($line, 'boutique_settlement_id') != null
        ? R.same(
            R.prop(await R.prop(await R.prop($line, 'settlement'), 'expense'), 'status'),
            Expense.PAID
          )
          ? BoutiqueInvoiceDues.PAID
          : BoutiqueInvoiceDues.ISSUED
        : R.num(R.prop($line, 'returned_quantity')) >= R.num(R.prop($line, 'quantity'))
          ? BoutiqueInvoiceDues.RETURNED
          : R.prop($line, 'collected_at') != null
            ? BoutiqueInvoiceDues.READY
            : BoutiqueInvoiceDues.AWAITING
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
