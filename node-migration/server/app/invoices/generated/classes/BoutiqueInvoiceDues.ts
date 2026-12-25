// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { JournalEntry } from './JournalEntry.js'
import { BoutiqueInvoiceLine } from './BoutiqueInvoiceLine.js'
import { Boutiques } from './Boutiques.js'
import { Books } from './Books.js'
import { Ledger } from './Ledger.js'
import { BoutiqueSettlement } from './BoutiqueSettlement.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { Cheques } from './Cheques.js'
import { Boutique } from './Boutique.js'
import { BoutiqueSaleAccrual } from './BoutiqueSaleAccrual.js'
import { Baisa } from './Baisa.js'
import { BoutiqueMoney } from './BoutiqueMoney.js'
import { CustomerInvoiceItem } from './CustomerInvoiceItem.js'
import { BoutiqueInvoicePieces } from './BoutiqueInvoicePieces.js'
import { BoutiqueSwitches } from './BoutiqueSwitches.js'
import { BoutiqueSheetHold } from './BoutiqueSheetHold.js'
import { Refusal } from './Refusal.js'
import { Business } from './Business.js'
import { Product } from './Product.js'
import { ProductVariant } from './ProductVariant.js'
import { Expense } from './Expense.js'
import { BoutiqueHolds } from './BoutiqueHolds.js'
import { BoutiqueInvoiceReturn } from './BoutiqueInvoiceReturn.js'
import { BooksPeriod } from './BooksPeriod.js'
import {
  R,
  F,
  Carbon,
  Schema,
  RuntimeException,
  DB,
  ValidationException,
} from '../../render/runtime.js'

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
  static get AT_ISSUE(): any {
    return R.once(this, 'AT_ISSUE', () => 'issue')
  }
  static get PIECE_ACCRUAL(): any {
    return R.once(this, 'PIECE_ACCRUAL', () => 'تكلفة قطع فاتورة بوتيك')
  }
  static get ACCRUAL(): any {
    return R.once(this, 'ACCRUAL', () => 'استحقاق فاتورة بوتيك')
  }

  static async account($line: any): Promise<any> {
    let $entry: any
    $entry = await R.call(
      R.call(
        R.call(
          R.call(
            JournalEntry.query().where('sourceable_type', 'App\\Models\\BoutiqueInvoiceLine'),
            'where',
            ['sourceable_id', R.prop($line, 'id')]
          ),
          'whereIn',
          ['source', R.l(BoutiqueInvoiceDues.ACCRUAL, BoutiqueInvoiceDues.PIECE_ACCRUAL)]
        ),
        'orderBy',
        ['id']
      ),
      'first',
      []
    )
    return (
      (await R.prop(
        await R.call(
          R.call(
            R.call(R.call($entry, 'lines', [], true), 'where', ['debit', '>', 0], true),
            'with',
            ['account'],
            true
          ),
          'first',
          [],
          true
        ),
        'account'
      )) ??
      (R.same(R.prop($line, 'kind'), BoutiqueInvoiceLine.PIECE)
        ? 'cogs'
        : await Books.expenseAccount(Boutiques.EXPENSE_TYPE, R.int(R.prop($line, 'business_id'))))
    )
  }

  static async accrue($line: any, $invoice: any): Promise<any> {
    let $net: any, $piece: any, $at: any, $decision: any, $debit: any
    $net = F.round(R.num(R.prop($line, 'net')), 3)
    if (
      !R.same(F.config('boutiques.recognise'), BoutiqueInvoiceDues.AT_ISSUE) ||
      R.cmp($net, 0) <= 0
    ) {
      return null
    }
    $piece = R.same(R.prop($line, 'kind'), BoutiqueInvoiceLine.PIECE)
    $at = Carbon.parse(R.prop($invoice, 'issued_at'))
    $decision = R.t($piece) ? null : await BoutiqueInvoiceDues.debitFor($line, $at)
    $debit = R.t($piece) ? 'cogs' : (R.at($decision, 'account') ?? null)
    if ($debit == null) {
      return null
    }
    await Ledger.post(
      R.int(R.prop($line, 'business_id')),
      R.s(R.t($piece) ? F.__('تكلفة قطعة بوتيك — فاتورة ') : F.__('استحقاق بوتيك — فاتورة ')) +
        R.s(R.prop($invoice, 'number')),
      R.l(
        R.m(
          ['account', $debit],
          ['debit', $net],
          [
            'memo',
            R.s(R.prop($line, 'boutique_name')) +
              ' — ' +
              R.s(R.prop($line, 'name')) +
              R.s(R.t($piece) ? ' / ' + R.s(R.prop($line, 'parent_name')) : ''),
          ]
        ),
        R.m(['account', 'boutique_payable'], ['credit', $net])
      ),
      $at,
      R.t($piece) ? BoutiqueInvoiceDues.PIECE_ACCRUAL : BoutiqueInvoiceDues.ACCRUAL,
      R.prop($line, 'branch_id'),
      R.call(F.auth(), 'id', []),
      $line
    )
    await R.call($line, 'update', [
      R.add(
        R.m(['accrued_on', R.call($at, 'toDateString', [])]),
        R.t(await Schema.hasColumn('boutique_invoice_lines', 'accrued_class'))
          ? R.m(['accrued_class', R.at($decision, 'class') ?? null])
          : R.l()
      ),
    ])
  }

  static async afterSheetRefusal($invoice: any, $itemIds: any = null): Promise<any> {
    let $carried: any
    if (R.same($itemIds, R.l())) {
      return null
    }
    $carried = await R.call(
      R.call(
        R.call(
          R.call(
            R.call(
              R.call(
                R.call(
                  BoutiqueInvoiceLine.query().where('business_id', R.prop($invoice, 'business_id')),
                  'where',
                  ['customer_invoice_id', R.prop($invoice, 'id')]
                ),
                'whereNull',
                ['voided_at']
              ),
              'whereNotNull',
              ['boutique_settlement_id']
            ),
            'whereRaw',
            ['quantity - returned_quantity > 0.0005']
          ),
          'when',
          [
            $itemIds != null,
            ($q: any): any => R.call($q, 'whereIn', ['customer_invoice_item_id', $itemIds]),
          ]
        ),
        'orderBy',
        ['id']
      ),
      'first',
      []
    )
    return $carried == null
      ? null
      : F.__(
          '«:name» حملته ورقة البوتيك :sheet — ومرتجعُ بند فاتورةٍ بعد ورقته ينتظر قرار المالك، فلا يُلغى ولا يُردّ الآن.',
          R.m(
            ['name', R.prop($carried, 'name')],
            [
              'sheet',
              R.s(
                await R.call(
                  BoutiqueSettlement.query().whereKey(R.prop($carried, 'boutique_settlement_id')),
                  'value',
                  ['number']
                )
              ),
            ]
          )
        )
  }

  static async boutiqueOnly($invoice: any, $lines: any): Promise<any> {
    return (
      R.t(R.call($lines, 'isNotEmpty', [])) &&
      !R.t(
        await R.call(
          R.call(R.call($invoice, 'items', []), 'whereNotIn', [
            'id',
            await R.call($lines, 'pluck', ['customer_invoice_item_id']),
          ]),
          'exists',
          []
        )
      )
    )
  }

  static async cancelled($invoice: any, $reason: any): Promise<any> {
    let $lines: any, $line: any, $left: any
    $reason = R.s($reason)
    $lines = await R.call(
      R.call(
        R.call(
          R.call(
            BoutiqueInvoiceLine.query().where('customer_invoice_id', R.prop($invoice, 'id')),
            'whereNull',
            ['voided_at']
          ),
          'orderBy',
          ['id']
        ),
        'lockForUpdate',
        []
      ),
      'get',
      []
    )
    L1: for (const [, v1] of R.each($lines)) {
      $line = v1
      if (R.prop($line, 'boutique_settlement_id') == null) {
        await R.call($line, 'update', [R.m(['voided_at', F.now()], ['collected_at', null])])
        await BoutiqueInvoiceDues.unaccrue(
          $line,
          R.num(R.prop($line, 'net')) - R.num(R.prop($line, 'returned_net')),
          $line
        )
        continue L1
      }
      $left = F.round(
        R.num(R.prop($line, 'quantity')) - R.num(R.prop($line, 'returned_quantity')),
        3
      )
      if (R.cmp($left, 0) > 0) {
        await BoutiqueInvoiceDues.take($line, $left, null, 0, 0, $reason)
      }
    }
  }

  static async carriesLivePieces($invoice: any): Promise<any> {
    return await R.call(
      R.call(
        R.call(
          BoutiqueInvoiceLine.query().where('customer_invoice_id', R.prop($invoice, 'id')),
          'whereNull',
          ['voided_at']
        ),
        'whereRaw',
        ['quantity - returned_quantity > 0.0005']
      ),
      'exists',
      []
    )
  }

  static async collected($invoiceId: any): Promise<any> {
    $invoiceId = R.int($invoiceId)
    return await R.call(
      R.call(CustomerInvoice.query().whereKey($invoiceId), 'whereRaw', [
        BoutiqueInvoiceDues.collectedSql(),
      ]),
      'exists',
      []
    )
  }

  static collectedSql(): any {
    let $cleared: any
    $cleared = Cheques.CLEARED
    return (
      "(customer_invoices.status = '" +
      R.s(CustomerInvoice.ISSUED) +
      "' AND customer_invoices.total" +
      ' - (SELECT COALESCE(SUM(a.amount), 0) FROM customer_payment_allocations a' +
      ' JOIN customer_payments p ON p.id = a.customer_payment_id' +
      ' WHERE a.customer_invoice_id = customer_invoices.id AND p.cancelled_at IS NULL' +
      ('' + " AND (p.cheque_status IS NULL OR p.cheque_status = '" + R.s($cleared) + "'))") +
      ' - ' +
      R.s(CustomerInvoice.creditedSql()) +
      ' <= 0.0005)'
    )
  }

  static async debitFor($line: any, $at: any): Promise<any> {
    return await BoutiqueSaleAccrual.decide(
      await R.call(
        R.call(
          Boutique.query().where('business_id', R.int(R.prop($line, 'business_id'))),
          'whereKey',
          [R.prop($line, 'boutique_id')]
        ),
        'first',
        [R.l('id', 'accrual_class', 'sold_in_name')]
      ),
      $at
    )
  }

  static inclusive($item: any): any {
    return (
      R.num(R.prop($item, 'tax_amount')) > 0 &&
      R.same(
        Baisa.of(R.num(R.prop($item, 'line_total'))),
        F.max(
          0,
          R.num(BoutiqueMoney.gross(R.prop($item, 'quantity'), R.prop($item, 'unit_price'))) -
            R.num(Baisa.of(R.num(R.prop($item, 'discount'))))
        )
      )
    )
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

  static async mixedCapRefusal($invoice: any, $items: any, $amount: any): Promise<any> {
    let $lines: any,
      $now: any,
      $row: any,
      $m: any,
      $live: any,
      $paid: any,
      $kept: any,
      $l: any,
      $item: any,
      $left: any,
      $room: any
    $amount = R.num($amount)
    $lines = R.call(await BoutiqueInvoiceDues.lines($invoice), 'filter', [
      ($l: any): any => R.prop($l, 'voided_at') == null,
    ])
    if (
      R.t(R.call($lines, 'isEmpty', [])) ||
      R.t(await BoutiqueInvoiceDues.boutiqueOnly($invoice, $lines))
    ) {
      return null
    }
    $now = R.l()
    L2: for (const [, v2] of R.each($items)) {
      $row = v2
      if (
        !R.t(R.at($row, 'piece')) &&
        R.t(F.preg_match('/^i(\\d+)$/', R.s(R.at($row, 'key') ?? ''), (m: any) => ($m = m)))
      ) {
        $now = R.put(
          $now,
          [R.int(R.at($m, 1))],
          R.cp(
            F.round(
              R.num(R.at($row, 'quantity_before') ?? 0) - R.num(R.at($row, 'quantity_after') ?? 0),
              3
            )
          )
        )
      }
    }
    $live = R.call($lines, 'filter', [
      ($l: any): any => R.same(R.prop($l, 'kind'), BoutiqueInvoiceLine.LINE),
    ])
    $paid = R.t(R.call($live, 'isEmpty', []))
      ? F.collect()
      : R.call(
          await R.call(
            CustomerInvoiceItem.query().whereIn(
              'id',
              await R.call($live, 'pluck', ['customer_invoice_item_id'])
            ),
            'get',
            [R.l('id', 'quantity', 'line_total')]
          ),
          'keyBy',
          ['id']
        )
    $kept = 0
    L3: for (const [, v3] of R.each($live)) {
      $l = v3
      $item = await R.call($paid, 'get', [R.prop($l, 'customer_invoice_item_id')])
      $left = F.round(
        R.num(R.prop($l, 'quantity')) -
          R.num(R.prop($l, 'returned_quantity')) -
          R.num(R.at($now, R.int(R.prop($l, 'customer_invoice_item_id'))) ?? 0),
        3
      )
      if ($item == null || R.cmp($left, 0) <= 0 || R.num(R.prop($item, 'quantity')) <= 0) {
        continue L3
      }
      $kept = R.add(
        $kept,
        F.round(
          R.div(
            R.num(R.prop($item, 'line_total')) * R.num($left),
            R.num(R.prop($item, 'quantity'))
          ),
          3
        )
      )
    }
    if (R.cmp($kept, 0) <= 0) {
      return null
    }
    $room = F.round(F.max(0, R.num(await R.call($invoice, 'amountLeft', [])) - R.num($kept)), 3)
    return R.cmp(F.round($amount, 3), R.add($room, 0.0005)) > 0
      ? F.__(
          'قطعُ البوتيك التي لم تُرجَع بهذا الإشعار يبقى ثمنها (:kept) على الفاتورة: لا يُرجَع أكثرُ من :room.',
          R.m(['kept', F.number_format(R.cp($kept), 3)], ['room', F.number_format($room, 3)])
        )
      : null
  }

  static async noteItems($invoice: any, $pieces: any): Promise<any> {
    let $byItem: any,
      $out: any,
      $key: any,
      $p: any,
      $m: any,
      $items: any,
      $taken: any,
      $id: any,
      $qty: any,
      $item: any,
      $before: any,
      $share: any,
      $total: any,
      $tax: any
    $byItem = R.l()
    $out = R.l()
    L4: for (const [k4, v4] of R.each($pieces)) {
      $key = k4
      $p = v4
      if (R.t(F.preg_match('/^p(\\d+)$/', R.s($key), (m: any) => ($m = m)))) {
        $out = R.put(
          $out,
          [R.NEXT],
          R.cp(await BoutiqueInvoiceDues.pieceItem($invoice, R.int(R.at($m, 1)), R.arr($p)))
        )
        continue L4
      }
      $byItem = R.put($byItem, [R.int(F.preg_replace('/^i/', '', R.s($key)))], R.cp($p))
    }
    $out = R.cp(F.array_values(F.array_filter(R.cp($out))))
    $pieces = R.cp($byItem)
    $items = R.call(
      await R.call(
        R.call(
          CustomerInvoiceItem.query().where('customer_invoice_id', R.prop($invoice, 'id')),
          'whereIn',
          ['id', F.array_map('intval', F.array_keys($pieces))]
        ),
        'get',
        []
      ),
      'keyBy',
      ['id']
    )
    $taken = R.call(
      R.call(await BoutiqueInvoiceDues.lines($invoice), 'where', [
        'kind',
        BoutiqueInvoiceLine.LINE,
      ]),
      'keyBy',
      ['customer_invoice_item_id']
    )
    L5: for (const [k5, v5] of R.each($pieces)) {
      $id = k5
      $p = v5
      $qty = F.round(R.num(R.at($p, 'quantity') ?? 0), 3)
      if (R.cmp($qty, 0) <= 0) {
        continue L5
      }
      $item = await R.call($items, 'get', [R.int($id)])
      if ($item == null) {
        R.raise(new RuntimeException(F.__('بندٌ ليس من هذه الفاتورة.')))
      }
      $before = F.round(
        R.num(R.prop($item, 'quantity')) -
          R.num(
            R.prop(await R.call($taken, 'get', [R.prop($item, 'id')]), 'returned_quantity') ?? 0
          ),
        3
      )
      $share =
        R.num(R.prop($item, 'quantity')) > 0
          ? R.div(R.num($qty), R.num(R.prop($item, 'quantity')))
          : 0
      $total = F.round(R.num(R.prop($item, 'line_total')) * R.num($share), 3)
      $tax = F.round(R.num(R.prop($item, 'tax_amount')) * R.num($share), 3)
      $out = R.put(
        $out,
        [R.NEXT],
        R.m(
          ['key', 'i' + R.s(R.prop($item, 'id'))],
          ['change', R.num($before) - R.num($qty) <= 0 ? 'removed' : 'changed'],
          ['description', R.s(R.prop($item, 'description'))],
          ['quantity_before', $before],
          ['quantity_after', F.round(R.num($before) - R.num($qty), 3)],
          ['line_quantity', F.round(R.num(R.prop($item, 'quantity')), 3)],
          ['returned_before', F.round(R.num(R.prop($item, 'quantity')) - R.num($before), 3)],
          ['unit_price_before', F.round(R.num(R.prop($item, 'unit_price')), 3)],
          ['unit_price_after', F.round(R.num(R.prop($item, 'unit_price')), 3)],
          ['discount_before', F.round(R.num(R.prop($item, 'discount')), 3)],
          ['discount_after', F.round(R.num(R.prop($item, 'discount')), 3)],
          ['tax_rate', F.round(R.num(R.prop($item, 'tax_rate')), 3)],
          ['taxable', F.round(R.num($total) - R.num($tax), 3)],
          ['tax', $tax],
          ['total', $total],
          ['sellable', F.round(R.num(R.at($p, 'sellable') ?? 0), 3)],
          ['damaged', F.round(R.num(R.at($p, 'damaged') ?? 0), 3)]
        )
      )
    }
    return $out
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

  static async pieceItem($invoice: any, $lineId: any, $p: any): Promise<any> {
    let $line: any, $qty: any
    $lineId = R.int($lineId)
    $line = await R.call(
      R.call(
        BoutiqueInvoiceLine.query().where('customer_invoice_id', R.prop($invoice, 'id')),
        'where',
        ['kind', BoutiqueInvoiceLine.PIECE]
      ),
      'find',
      [$lineId]
    )
    $qty = F.round(R.num(R.at($p, 'quantity') ?? 0), 3)
    if ($line == null) {
      R.raise(new RuntimeException(F.__('قطعةٌ ليست من هذه الفاتورة.')))
    }
    return R.cmp($qty, 0) <= 0
      ? null
      : R.m(
          ['key', 'p' + R.s(R.prop($line, 'id'))],
          ['piece', true],
          ['description', R.s(R.prop($line, 'name')) + ' — ' + R.s(R.prop($line, 'parent_name'))],
          ['quantity', $qty],
          ['sellable', F.round(R.num(R.at($p, 'sellable') ?? 0), 3)],
          ['damaged', F.round(R.num(R.at($p, 'damaged') ?? 0), 3)]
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

  static async returnRefusal($invoice: any, $pieces: any, $amount: any): Promise<any> {
    let $named: any, $lines: any, $live: any, $unnamed: any, $items: any, $e: any, $total: any
    if ($amount != null) $amount = R.num($amount)
    $named = F.array_map('intval', F.array_keys($pieces))
    $lines = R.call(await BoutiqueInvoiceDues.lines($invoice), 'filter', [
      ($l: any): any => R.prop($l, 'voided_at') == null,
    ])
    $live = R.call($lines, 'filter', [
      ($l: any): any =>
        F.round(R.num(R.prop($l, 'quantity')) - R.num(R.prop($l, 'returned_quantity')), 3) > 0,
    ])
    $unnamed = await R.call($live, 'reject', [
      ($l: any): any => F.in_array(R.int(R.prop($l, 'customer_invoice_item_id')), $named, true),
    ])
    if (R.t(R.call($unnamed, 'isNotEmpty', []))) {
      return F.__(
        'إرجاعٌ على فاتورةٍ فيها قطعُ بوتيك يقول كم عاد من كلٍّ منها — والصفرُ جوابٌ مقبول: :names',
        R.m([
          'names',
          R.call(R.call(await R.call($unnamed, 'pluck', ['name']), 'unique', []), 'implode', [
            '، ',
          ]),
        ])
      )
    }
    if ($amount == null) {
      return null
    }
    try {
      $items = await BoutiqueInvoiceDues.noteItems($invoice, $pieces)
    } catch (err: any) {
      if (R.isA(err, 'RuntimeException')) {
        $e = err
        return Refusal.message($e)
      } else throw err
    }
    if (!R.t(await BoutiqueInvoiceDues.boutiqueOnly($invoice, $lines))) {
      return await BoutiqueInvoiceDues.mixedCapRefusal($invoice, $items, $amount)
    }
    $total = await R.call(F.collect($items), 'sum', ['total'])
    return F.round($amount, 3) > F.round(R.num($total), 3) + 0.0005
      ? F.__(
          'كلُّ بنود هذه الفاتورة للبوتيكات: لا يُرجَع منها أكثرُ من قيمة القطع المسمّاة (:value).',
          R.m(['value', F.number_format(R.num($total), 3)])
        )
      : null
  }

  static async returned($invoice: any, $note: any, $items: any): Promise<any> {
    let $row: any, $m: any, $piece: any, $qty: any, $line: any
    L6: for (const [, v6] of R.each($items)) {
      $row = v6
      if (R.t(F.preg_match('/^p(\\d+)$/', R.s(R.at($row, 'key') ?? ''), (m: any) => ($m = m)))) {
        $piece = await R.call(
          R.call(
            R.call(
              R.call(
                R.call(
                  BoutiqueInvoiceLine.query().where('customer_invoice_id', R.prop($invoice, 'id')),
                  'where',
                  ['kind', BoutiqueInvoiceLine.PIECE]
                ),
                'whereKey',
                [R.int(R.at($m, 1))]
              ),
              'whereNull',
              ['voided_at']
            ),
            'lockForUpdate',
            []
          ),
          'first',
          []
        )
        if ($piece != null) {
          await BoutiqueInvoicePieces.answered($piece, $note, $row)
        }
        continue L6
      }
      if (!R.t(F.preg_match('/^i(\\d+)$/', R.s(R.at($row, 'key') ?? ''), (m: any) => ($m = m)))) {
        continue L6
      }
      $qty = F.round(
        R.num(R.at($row, 'quantity_before') ?? 0) - R.num(R.at($row, 'quantity_after') ?? 0),
        3
      )
      if (R.cmp($qty, 0) <= 0) {
        continue L6
      }
      $line = await R.call(
        R.call(
          R.call(
            R.call(
              R.call(
                BoutiqueInvoiceLine.query().where('customer_invoice_id', R.prop($invoice, 'id')),
                'where',
                ['kind', BoutiqueInvoiceLine.LINE]
              ),
              'where',
              ['customer_invoice_item_id', R.int(R.at($m, 1))]
            ),
            'whereNull',
            ['voided_at']
          ),
          'lockForUpdate',
          []
        ),
        'first',
        []
      )
      if ($line != null) {
        await BoutiqueInvoiceDues.take(
          $line,
          $qty,
          $note,
          F.round(R.num(R.at($row, 'sellable') ?? 0), 3),
          F.round(R.num(R.at($row, 'damaged') ?? 0), 3),
          R.s(R.prop($note, 'reason'))
        )
      }
    }
  }

  static returnedItemIds($items: any): any {
    let $ids: any, $row: any, $m: any
    $ids = R.l()
    L7: for (const [, v7] of R.each($items)) {
      $row = v7
      if (
        R.t(F.preg_match('/^i(\\d+)$/', R.s(R.at($row, 'key') ?? ''), (m: any) => ($m = m))) &&
        F.round(
          R.num(R.at($row, 'quantity_before') ?? 0) - R.num(R.at($row, 'quantity_after') ?? 0),
          3
        ) > 0
      ) {
        $ids = R.put($ids, [R.NEXT], R.int(R.at($m, 1)))
      }
    }
    return $ids
  }

  static async snapshot($invoice: any): Promise<any> {
    let $items: any,
      $products: any,
      $owners: any,
      $variants: any,
      $now: any,
      $rule: any,
      $n: any,
      $item: any,
      $owner: any,
      $product: any,
      $variant: any,
      $rateH: any,
      $agreed: any,
      $split: any,
      $line: any
    if (R.t(await R.call($invoice, 'coversOrders', []))) {
      return null
    }
    if (
      !R.t(Boutiques.hosts(await Business.query().find(R.prop($invoice, 'business_id')))) ||
      !R.t(
        await BoutiqueSwitches.on(
          R.int(R.prop($invoice, 'business_id')),
          BoutiqueSwitches.INVOICE_DUES
        )
      )
    ) {
      return null
    }
    $items = await R.call(
      R.call(
        R.call(
          R.call(
            R.call(
              CustomerInvoiceItem.query().where('customer_invoice_id', R.prop($invoice, 'id')),
              'whereNotNull',
              ['product_id']
            ),
            'whereNull',
            ['order_item_id']
          ),
          'orderBy',
          ['sort_order']
        ),
        'orderBy',
        ['id']
      ),
      'get',
      []
    )
    if (R.t(R.call($items, 'isEmpty', []))) {
      return null
    }
    $products = R.call(
      await R.call(
        R.call(
          R.call(
            R.call(Product.query().withTrashed(), 'where', [
              'business_id',
              R.prop($invoice, 'business_id'),
            ]),
            'whereIn',
            ['id', R.call(await R.call($items, 'pluck', ['product_id']), 'unique', [])]
          ),
          'whereNotNull',
          ['boutique_id']
        ),
        'get',
        []
      ),
      'keyBy',
      ['id']
    )
    if (R.t(R.call($products, 'isEmpty', []))) {
      return null
    }
    $owners = await Boutiques.attribute(
      R.int(R.prop($invoice, 'business_id')),
      R.call(
        await R.call($items, 'map', [
          async ($i: any) => {
            let _t1c1: any
            return R.m(
              ['product', await R.call($products, 'get', [R.prop($i, 'product_id')])],
              [
                'variant',
                R.t((_t1c1 = R.int(R.at(R.at(R.prop($i, 'details'), 'variant'), 'id') ?? 0)))
                  ? _t1c1
                  : null,
              ]
            )
          },
        ]),
        'all',
        []
      )
    )
    $variants = await R.call(
      R.call(
        ProductVariant.query().where('business_id', R.prop($invoice, 'business_id')),
        'whereIn',
        [
          'id',
          R.call(
            R.call(
              R.call($items, 'map', [
                ($i: any): any => R.int(R.at(R.at(R.prop($i, 'details'), 'variant'), 'id') ?? 0),
              ]),
              'filter',
              []
            ),
            'unique',
            []
          ),
        ]
      ),
      'pluck',
      ['price', 'id']
    )
    $now = F.now()
    $rule = await BoutiqueMoney.rule(R.int(R.prop($invoice, 'business_id')), $now)
    L8: for (const [k8, v8] of R.each(R.call($items, 'values', []))) {
      $n = k8
      $item = v8
      if (($owner = R.at($owners, $n) ?? null) == null) {
        continue L8
      }
      $product = await R.call($products, 'get', [R.prop($item, 'product_id')])
      $variant = R.int(R.at(R.at(R.prop($item, 'details'), 'variant'), 'id') ?? 0)
      $rateH = BoutiqueMoney.rate(R.at($owner, 'rate'))
      $agreed = R.at($owner, 'agreed') ?? null
      $split = BoutiqueMoney.split(
        BoutiqueMoney.gross(R.prop($item, 'quantity'), R.prop($item, 'unit_price')),
        $rateH,
        BoutiqueInvoiceDues.vatInside($item, $rule),
        $agreed == null ? null : BoutiqueMoney.gross(R.prop($item, 'quantity'), $agreed)
      )
      $line = await BoutiqueInvoiceLine.query().create(
        R.add(
          R.m(
            ['business_id', R.prop($invoice, 'business_id')],
            ['boutique_id', R.at($owner, 'id')],
            ['boutique_name', R.at($owner, 'name')],
            ['customer_invoice_id', R.prop($invoice, 'id')],
            ['customer_invoice_item_id', R.prop($item, 'id')],
            ['branch_id', R.prop($invoice, 'branch_id')],
            ['product_id', R.prop($item, 'product_id')],
            ['name', R.s(R.prop($item, 'description'))],
            ['quantity', R.prop($item, 'quantity')],
            ['unit_price', R.prop($item, 'unit_price')],
            [
              'list_price',
              R.t(R.call($variants, 'has', [$variant]))
                ? F.round(R.num(R.at($variants, $variant)), 3)
                : R.call($product, 'sellingPrice', []),
            ],
            ['gross', Baisa.toMoney(R.at($split, 'gross'))],
            ['discount', R.prop($item, 'discount')],
            ['tax_rate', R.prop($item, 'tax_rate')],
            ['tax_inclusive', BoutiqueInvoiceDues.inclusive($item)],
            ['tax_amount', R.prop($item, 'tax_amount')],
            ['rule', $rule],
            ['base', Baisa.toMoney(R.at($split, 'base'))],
            ['rate', R.div(R.num($rateH), 100)],
            ['commission', Baisa.toMoney(R.at($split, 'commission'))],
            ['net', Baisa.toMoney(R.at($split, 'net'))],
            ['issued_at', $now]
          ),
          $agreed == null
            ? R.l()
            : R.m(
                ['agreed_price', $agreed],
                ['price_agreement_id', R.at($owner, 'agreement') ?? null]
              )
        )
      )
      await BoutiqueInvoiceDues.accrue($line, $invoice)
    }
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

  static async sync($invoiceId: any, $payment: any = null): Promise<any> {
    let $open: any, $lines: any, $covered: any, $orders: any
    $invoiceId = R.int($invoiceId)
    $open = (): any =>
      R.call(
        R.call(BoutiqueInvoiceLine.query().where('customer_invoice_id', $invoiceId), 'whereNull', [
          'boutique_settlement_id',
        ]),
        'whereNull',
        ['voided_at']
      )
    $lines = await R.call(
      R.call(BoutiqueInvoiceLine.query().where('customer_invoice_id', $invoiceId), 'whereNull', [
        'voided_at',
      ]),
      'exists',
      []
    )
    $covered = R.call(
      R.call(DB.table('customer_invoice_orders'), 'where', ['customer_invoice_id', $invoiceId]),
      'select',
      ['order_id']
    )
    $orders =
      R.t(
        await R.call(
          R.call(
            R.call(DB.table('order_items'), 'whereIn', ['order_id', $covered]),
            'whereNotNull',
            ['boutique_policy']
          ),
          'exists',
          []
        )
      ) ||
      R.t(
        await R.call(
          R.call(
            R.call(DB.table('boutique_component_dues'), 'whereIn', ['order_id', $covered]),
            'where',
            ['waits', true]
          ),
          'exists',
          []
        )
      )
    if (!R.t($lines) && !R.t($orders)) {
      return null
    }
    await DB.transaction(async () => {
      let $done: any
      await R.call(
        R.call(
          Business.query().whereKey(
            await R.call(CustomerInvoice.query().whereKey($invoiceId), 'value', ['business_id'])
          ),
          'lockForUpdate',
          []
        ),
        'first',
        []
      )
      $done = await BoutiqueInvoiceDues.collected($invoiceId)
      if (R.t($orders)) {
        await BoutiqueHolds.syncOrders($invoiceId, $done, $payment)
      }
      await R.call(await R.call(R.call($open(), 'lockForUpdate', []), 'get', []), 'each', [
        async ($line: any) => {
          if (R.same($done, R.prop($line, 'collected_at') != null)) {
            return null
          }
          await R.call($line, 'update', [R.m(['collected_at', R.t($done) ? F.now() : null])])
        },
      ])
      await BoutiqueHolds.sync($invoiceId, $done, $payment)
    })
  }

  static async syncPayment($payment: any): Promise<any> {
    await R.call(
      R.call(
        R.call(
          await R.call(R.call($payment, 'allocations', []), 'pluck', ['customer_invoice_id']),
          'unique',
          []
        ),
        'sort',
        []
      ),
      'each',
      [async ($id: any) => await BoutiqueInvoiceDues.sync(R.int($id), $payment)]
    )
  }

  static async take(
    $line: any,
    $qty: any,
    $note: any,
    $sellable: any,
    $damaged: any,
    $reason: any
  ): Promise<any> {
    let $left: any,
      $rateH: any,
      $vatH: any,
      $agreed: any,
      $before: any,
      $after: any,
      $diff: any,
      $return: any
    $qty = R.num($qty)
    $sellable = R.num($sellable)
    $damaged = R.num($damaged)
    $reason = R.s($reason)
    if (R.prop($line, 'boutique_settlement_id') != null) {
      R.raise(
        new RuntimeException(
          F.__(
            '«:name» حملته ورقة البوتيك :sheet — ومرتجعُ بند فاتورةٍ بعد ورقته ينتظر قرار المالك، فلا يُلغى ولا يُردّ الآن.',
            R.m(
              ['name', R.prop($line, 'name')],
              [
                'sheet',
                R.s(
                  await R.call(
                    BoutiqueSettlement.query().whereKey(R.prop($line, 'boutique_settlement_id')),
                    'value',
                    ['number']
                  )
                ),
              ]
            )
          )
        )
      )
    }
    $left = F.round(R.num(R.prop($line, 'quantity')) - R.num(R.prop($line, 'returned_quantity')), 3)
    if (R.cmp($qty, R.add($left, 0.0005)) > 0) {
      R.raise(
        ValidationException.withMessages(
          R.m([
            'pieces',
            F.__(
              '«:name»: بقي منه :left لم يُردّ، والمكتوب :qty.',
              R.m(
                ['name', R.prop($line, 'name')],
                ['left', R.add($left, 0)],
                ['qty', R.add($qty, 0)]
              )
            ),
          ])
        )
      )
    }
    if (
      R.cmp($sellable, 0) < 0 ||
      R.cmp($damaged, 0) < 0 ||
      R.cmp(R.add($sellable, $damaged), R.add($qty, 0.0005)) > 0
    ) {
      R.raise(
        ValidationException.withMessages(
          R.m([
            'pieces',
            F.__(
              '«:name»: السليمُ والتالفُ أكثرُ من :qty المرتجعة.',
              R.m(['name', R.prop($line, 'name')], ['qty', R.add($qty, 0)])
            ),
          ])
        )
      )
    }
    $rateH = BoutiqueMoney.rate(R.prop($line, 'rate'))
    $vatH =
      R.same(R.prop($line, 'rule'), BoutiqueMoney.BEFORE_VAT) && R.t(R.prop($line, 'tax_inclusive'))
        ? BoutiqueMoney.rate(R.prop($line, 'tax_rate'))
        : 0
    $agreed = ($q: any): any => {
      $q = R.num($q)
      return R.prop($line, 'agreed_price') == null
        ? null
        : BoutiqueMoney.gross($q, R.num(R.prop($line, 'agreed_price')))
    }
    $before = BoutiqueMoney.split(
      BoutiqueMoney.gross($left, R.prop($line, 'unit_price')),
      $rateH,
      $vatH,
      $agreed($left)
    )
    $after = BoutiqueMoney.split(
      BoutiqueMoney.gross(F.round(R.num($left) - R.num($qty), 3), R.prop($line, 'unit_price')),
      $rateH,
      $vatH,
      $agreed(F.round(R.num($left) - R.num($qty), 3))
    )
    $diff = ($k: any): any => {
      $k = R.s($k)
      return Baisa.toMoney(R.num(R.at($before, $k)) - R.num(R.at($after, $k)))
    }
    $return = await BoutiqueInvoiceReturn.query().create(
      R.m(
        ['business_id', R.prop($line, 'business_id')],
        ['boutique_invoice_line_id', R.prop($line, 'id')],
        ['customer_credit_note_id', R.prop($note, 'id')],
        ['quantity', $qty],
        ['gross', $diff('gross')],
        ['commission', $diff('commission')],
        ['net', $diff('net')],
        ['after_sheet', false],
        ['user_id', R.call(F.auth(), 'id', [])]
      )
    )
    await R.call($line, 'update', [
      R.m(
        ['returned_quantity', F.round(R.add(R.num(R.prop($line, 'returned_quantity')), $qty), 3)],
        [
          'returned_gross',
          F.round(R.add(R.num(R.prop($line, 'returned_gross')), $diff('gross')), 3),
        ],
        [
          'returned_commission',
          F.round(R.add(R.num(R.prop($line, 'returned_commission')), $diff('commission')), 3),
        ],
        ['returned_net', F.round(R.add(R.num(R.prop($line, 'returned_net')), $diff('net')), 3)]
      ),
    ])
    await BoutiqueInvoiceDues.unaccrue($line, $diff('net'), $return)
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

  static async unaccrue($line: any, $amount: any, $document: any): Promise<any> {
    $amount = R.num($amount)
    $amount = F.round($amount, 3)
    if (R.prop($line, 'accrued_on') == null || R.cmp($amount, 0) <= 0) {
      return null
    }
    await Ledger.post(
      R.int(R.prop($line, 'business_id')),
      R.s(F.__('ردّ استحقاق بوتيك — فاتورة ')) +
        R.s(
          await R.call(
            CustomerInvoice.query().whereKey(R.prop($line, 'customer_invoice_id')),
            'value',
            ['number']
          )
        ),
      R.l(
        R.m(['account', 'boutique_payable'], ['debit', $amount]),
        R.m(
          ['account', await BoutiqueInvoiceDues.account($line)],
          ['credit', $amount],
          ['memo', R.s(R.prop($line, 'boutique_name')) + ' — ' + R.s(R.prop($line, 'name'))]
        )
      ),
      await BooksPeriod.openOr(R.int(R.prop($line, 'business_id')), F.now()),
      R.same(R.prop($line, 'kind'), BoutiqueInvoiceLine.PIECE)
        ? BoutiqueInvoiceDues.PIECE_ACCRUAL
        : BoutiqueInvoiceDues.ACCRUAL,
      R.prop($line, 'branch_id'),
      R.call(F.auth(), 'id', []),
      $document
    )
  }

  static async used($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    return (
      R.t(await BoutiqueSwitches.on($businessId, BoutiqueSwitches.INVOICE_DUES)) ||
      R.t(await R.call(BoutiqueInvoiceLine.query().where('business_id', $businessId), 'exists', []))
    )
  }

  static vatInside($item: any, $rule: any): any {
    $rule = R.s($rule)
    return R.same($rule, BoutiqueMoney.BEFORE_VAT) && R.t(BoutiqueInvoiceDues.inclusive($item))
      ? BoutiqueMoney.rate(R.prop($item, 'tax_rate'))
      : 0
  }
}
R.register(BoutiqueInvoiceDues)
