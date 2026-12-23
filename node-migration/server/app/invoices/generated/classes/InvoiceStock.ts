// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { BoutiqueInvoicePieces } from './BoutiqueInvoicePieces.js'
import { AccountingPolicies } from './AccountingPolicies.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { StockCounts } from './StockCounts.js'
import { StockCount } from './StockCount.js'
import { Branch } from './Branch.js'
import { R, F, DB, Carbon } from '../../render/runtime.js'

export class InvoiceStock {
  static fqcn = 'App\\Support\\InvoiceStock'
  static get KEY(): any {
    return R.once(this, 'KEY', () => 'invoice_stock')
  }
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

  static async lines($invoice: any): Promise<any> {
    return await BoutiqueInvoicePieces.saleLines($invoice)
  }

  static async on($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    return await AccountingPolicies.on($businessId, InvoiceStock.KEY)
  }

  static predates($invoice: any, $baseline: any): any {
    return (
      (R.t(R.prop($invoice, 'created_at')) &&
        R.t(R.call(R.prop($invoice, 'created_at'), 'lt', [R.prop($baseline, 'started_at')]))) ||
      (R.t(R.prop($invoice, 'issued_at')) &&
        R.t(
          R.call(R.call(Carbon.parse(R.prop($invoice, 'issued_at')), 'startOfDay', []), 'lt', [
            R.call(R.call(R.prop($baseline, 'started_at'), 'copy', []), 'startOfDay', []),
          ])
        ))
    )
  }

  static async question($invoice: any): Promise<any> {
    let $bid: any, $shelf: any, $baseline: any, $linked: any, $lines: any, $l: any
    if (
      !R.same(R.prop($invoice, 'status'), CustomerInvoice.DRAFT) ||
      R.t(await R.call($invoice, 'coversOrders', []))
    ) {
      return null
    }
    $bid = R.int(R.prop($invoice, 'business_id'))
    $shelf = await InvoiceStock.shelfBranch($invoice)
    if (!R.t(await InvoiceStock.on($bid))) {
      return R.t(await StockCounts.frozen($bid, $shelf))
        ? R.m(
            ['kind', 'frozen'],
            [
              'message',
              F.__(
                'الإصدار اليدويّ مجمَّد في هذا الفرع: جردٌ معتمَدٌ بانتظار تشغيل السياسة. شغّلها أو أعد الجرد.'
              ),
            ]
          )
        : null
    }
    $baseline = await StockCounts.baseline($bid, $shelf)
    if ($baseline == null) {
      return R.t(
        await R.call(
          R.call(
            R.call(StockCount.query().where('business_id', $bid), 'whereNotNull', ['activated_at']),
            'whereNull',
            ['retired_at']
          ),
          'exists',
          []
        )
      )
        ? R.m(
            ['kind', 'new_branch'],
            [
              'message',
              F.__(
                'هذا الفرع لم يُجرَد بعد تشغيل خصم المخزون — اجرده واعتمد جرده قبل إصدار فواتيره.'
              ),
            ]
          )
        : null
    }
    if (
      R.prop($invoice, 'stock_decided_at') != null ||
      !R.t(InvoiceStock.predates($invoice, $baseline))
    ) {
      return null
    }
    $linked = await R.call(
      R.call(
        R.call(DB.table('stock_count_covered_invoices'), 'where', [
          'stock_count_id',
          R.prop($baseline, 'id'),
        ]),
        'where',
        ['customer_invoice_id', R.prop($invoice, 'id')]
      ),
      'pluck',
      ['quantity', 'product_id']
    )
    $lines = R.l()
    L1: for (const [, v1] of R.each(await InvoiceStock.lines($invoice))) {
      $l = v1
      if (!R.t(R.at($l, 'product') ?? null) || R.t(R.at($l, 'no_stock') ?? false)) {
        continue L1
      }
      $lines = R.put(
        $lines,
        [R.NEXT],
        R.m(
          ['item_id', R.int(R.at($l, 'item_id'))],
          ['description', R.s(R.at($l, 'description') ?? R.prop(R.at($l, 'product'), 'name'))],
          ['qty', R.int(R.at($l, 'qty'))],
          [
            'max',
            R.t(R.at($l, 'has_recipe') ?? false) || !!R.t(R.at($l, 'addons'))
              ? R.int(R.at($l, 'qty'))
              : F.min(
                  R.int(R.at($l, 'qty')),
                  R.int(R.at($linked, R.int(R.prop(R.at($l, 'product'), 'id'))) ?? 0)
                ),
          ]
        )
      )
    }
    return R.m(
      ['kind', 'decision'],
      [
        'message',
        F.__(
          'هذه الفاتورة سبقت جردَ الفرع (:at): اكتب قرارَ المخزون وملاحظته — هل خرج شيءٌ من بنودها قبل الجرد؟',
          R.m(['at', R.call(R.prop($baseline, 'started_at'), 'format', ['Y-m-d H:i'])])
        ),
      ],
      ['at', R.call(R.prop($baseline, 'started_at'), 'format', ['Y-m-d H:i'])],
      ['lines', R.cp($lines)]
    )
  }

  static async shelfBranch($invoice: any): Promise<any> {
    let $main: any
    if (R.prop($invoice, 'branch_id') != null) {
      return R.int(R.prop($invoice, 'branch_id'))
    }
    $main = await R.call(
      R.call(Branch.query().where('business_id', R.prop($invoice, 'business_id')), 'orderBy', [
        'id',
      ]),
      'value',
      ['id']
    )
    return $main != null ? R.int($main) : null
  }
}
R.register(InvoiceStock)
