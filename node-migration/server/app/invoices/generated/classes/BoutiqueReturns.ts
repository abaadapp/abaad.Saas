// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { BoutiqueSettlement } from './BoutiqueSettlement.js'
import { Expense } from './Expense.js'
import { Boutique } from './Boutique.js'
import { BoutiqueReturn } from './BoutiqueReturn.js'
import { BoutiqueHolds } from './BoutiqueHolds.js'
import { Boutiques } from './Boutiques.js'
import { OrderItem } from './OrderItem.js'
import { BoutiqueMoney } from './BoutiqueMoney.js'
import { BooksPeriod } from './BooksPeriod.js'
import { BoutiqueSaleAccrual } from './BoutiqueSaleAccrual.js'
import { ExpenseScope } from './ExpenseScope.js'
import { Ledger } from './Ledger.js'
import { SettlementRefused } from './SettlementRefused.js'
import { Order } from './Order.js'
import { StockLedger } from './StockLedger.js'
import { PosCashier } from './PosCashier.js'
import { BoutiqueReturnRecovery } from './BoutiqueReturnRecovery.js'
import { Baisa } from './Baisa.js'
import { Books } from './Books.js'
import { R, F, ValidationException, DB } from '../../render/runtime.js'

export class BoutiqueReturns {
  static fqcn = 'App\\Support\\BoutiqueReturns'
  static get SOURCE(): any {
    return R.once(this, 'SOURCE', () => 'مرتجع بوتيك')
  }
  static get TERMS_ALL(): any {
    return R.once(this, 'TERMS_ALL', () => 'all')
  }
  static get TERMS_SELLABLE(): any {
    return R.once(this, 'TERMS_SELLABLE', () => 'sellable')
  }

  static async bear($note: any, $basis: any, $why: any): Promise<any> {
    let $sheet: any, $expense: any, $amount: any, $decided: any, $accrued: any, $at: any
    $basis = R.s($basis)
    if ($why != null) $why = R.s($why)
    $sheet = await BoutiqueSettlement.query().find(R.prop($note, 'boutique_settlement_id'))
    $expense = R.t(R.prop($sheet, 'expense_id'))
      ? await R.call(
          R.call(
            R.call(Expense.query().withTrashed(), 'whereKey', [R.prop($sheet, 'expense_id')]),
            'lockForUpdate',
            []
          ),
          'first',
          []
        )
      : null
    $amount = F.round(R.num(R.prop($note, 'amount')), 3)
    $decided = R.m(
      ['bearer', 'boutique'],
      ['basis', $basis],
      [
        'terms_ref',
        await R.call(Boutique.query().whereKey(R.prop($note, 'boutique_id')), 'value', [
          'returns_terms_ref',
        ]),
      ],
      ['decision_note', $why],
      ['decided_by', R.call(F.auth(), 'id', [])],
      ['decided_at', F.now()],
      ['branch_id', await BoutiqueReturns.branchOf($note, $expense)]
    )
    if ($expense == null || R.cmp($amount, 0) <= 0) {
      await R.call($note, 'update', [
        R.add(
          $decided,
          R.m(
            ['status', BoutiqueReturn.REDUCED],
            ['booked_at', R.call(F.now(), 'toDateString', [])]
          )
        ),
      ])
      await BoutiqueHolds.decided(null, R.prop($note, 'order_item_id'))
      return null
    }
    $accrued = await Boutiques.accrued($expense)
    if (
      (!R.t(R.call($expense, 'isPaid', [])) &&
        (!R.t($accrued) ||
          R.cmp($amount, R.add(await BoutiqueReturns.payable($expense), 0.0005)) <= 0)) ||
      (R.t(R.call($expense, 'isPaid', [])) &&
        R.t($accrued) &&
        R.t(await BoutiqueHolds.covers(null, $amount, R.prop($note, 'order_item_id'))))
    ) {
      $at = R.t($accrued) ? await BoutiqueReturns.post($note, $expense, 'boutique_payable') : null
      await R.call($note, 'update', [
        R.add(
          $decided,
          R.m(
            ['status', BoutiqueReturn.REDUCED],
            ['booked_at', R.call($at, 'toDateString', [], true)]
          )
        ),
      ])
      await BoutiqueHolds.decided(null, R.prop($note, 'order_item_id'))
      return null
    }
    $at = await BoutiqueReturns.post($note, $expense, 'boutique_receivable')
    await R.call($note, 'update', [
      R.add(
        $decided,
        R.m(['status', BoutiqueReturn.CLAIM], ['booked_at', R.call($at, 'toDateString', [])])
      ),
    ])
    await BoutiqueHolds.decided(null, R.prop($note, 'order_item_id'))
  }

  static async branchOf($note: any, $expense: any): Promise<any> {
    if (R.t(R.prop($expense, 'branch_id'))) {
      return R.int(R.prop($expense, 'branch_id'))
    }
    return R.t($expense) && R.t(await R.call(R.call($expense, 'allocations', []), 'exists', []))
      ? R.t(R.prop($note, 'branch_id'))
        ? R.int(R.prop($note, 'branch_id'))
        : null
      : null
  }

  static async groupGross($line: any, $pending: any): Promise<any> {
    let $key: any, $mine: any, $items: any, $ruledIds: any, $netted: any, $group: any, $notes: any
    $pending = R.num($pending)
    $key = ($pid: any, $name: any, $variant: any, $rate: any): any =>
      R.s(R.int($pid)) +
      '|' +
      R.s($name) +
      '|' +
      R.s($variant ?? '') +
      '|' +
      R.s(F.round(R.num($rate), 2))
    $mine = $key(
      R.at($line, 'product_id'),
      R.at($line, 'name'),
      R.at($line, 'variant_name'),
      R.at($line, 'rate')
    )
    $items = await R.call(
      OrderItem.query().where('boutique_settlement_id', R.at($line, 'settlement_id')),
      'get',
      [
        R.l(
          'id',
          'product_id',
          'name',
          'variant_name',
          'boutique_rate',
          'boutique_vat_rate',
          'boutique_agreed_price',
          'total'
        ),
      ]
    )
    $ruledIds = R.call(
      await R.call(
        R.call($items, 'filter', [($i: any): any => BoutiqueMoney.carriesItsRule($i)]),
        'pluck',
        ['id']
      ),
      'all',
      []
    )
    $netted = R.t(R.call($items, 'isEmpty', []))
      ? R.l()
      : await BoutiqueMoney.netted(
          R.int(
            await R.call(
              BoutiqueSettlement.query().whereKey(R.at($line, 'settlement_id')),
              'value',
              ['business_id']
            )
          ),
          R.call(await R.call($items, 'pluck', ['id']), 'all', [])
        )
    $group = R.num(
      await R.call(
        R.call(
          await R.call($items, 'reject', [
            ($i: any): any => F.in_array(R.prop($i, 'id'), $ruledIds, true),
          ]),
          'filter',
          [
            ($i: any): any =>
              R.same(
                $key(
                  R.prop($i, 'product_id'),
                  R.prop($i, 'name'),
                  R.prop($i, 'variant_name'),
                  R.prop($i, 'boutique_rate')
                ),
                $mine
              ),
          ]
        ),
        'sum',
        [
          ($i: any): any =>
            R.num(R.prop($i, 'total')) -
            R.div(R.num(R.at(R.at($netted, R.int(R.prop($i, 'id'))), 'gross_b') ?? 0), 1000),
        ]
      )
    )
    $notes = R.call(
      await R.call(
        R.call(
          BoutiqueReturn.query().where('boutique_settlement_id', R.at($line, 'settlement_id')),
          'when',
          [
            !R.same($ruledIds, R.l()),
            ($q: any): any =>
              R.call($q, 'where', [
                ($w: any): any =>
                  R.call(R.call($w, 'whereNull', ['order_item_id']), 'orWhereNotIn', [
                    'order_item_id',
                    $ruledIds,
                  ]),
              ]),
          ]
        ),
        'get',
        [R.l('product_id', 'name', 'variant_name', 'rate', 'gross', 'source')]
      ),
      'filter',
      [
        ($n: any): any =>
          R.same(
            $key(
              R.prop($n, 'product_id'),
              R.prop($n, 'name'),
              R.prop($n, 'variant_name'),
              R.prop($n, 'rate')
            ),
            $mine
          ),
      ]
    )
    $group = R.add(
      $group,
      R.add(
        R.num(
          await R.call(R.call($notes, 'where', ['source', BoutiqueReturn.QUANTITY]), 'sum', [
            'gross',
          ])
        ),
        $pending
      )
    )
    return R.l(F.round(R.cp($group), 3), F.round(R.num(await R.call($notes, 'sum', ['gross'])), 3))
  }

  static async lockSheets($ids: any): Promise<any> {
    $ids = R.cp($ids)
    $ids = R.cp(F.array_values(F.array_unique(await F.array_map('intval', R.cp($ids)))))
    F.sort($ids)
    await R.call(
      R.call(
        R.call(await BoutiqueSettlement.query().whereIn('id', R.cp($ids)), 'orderBy', ['id']),
        'lockForUpdate',
        []
      ),
      'pluck',
      ['id']
    )
  }

  static netOf($gross: any, $rate: any): any {
    $gross = R.num($gross)
    $rate = R.num($rate)
    return BoutiqueMoney.groupNet(F.round($gross, 3), $rate)
  }

  static async onCreditNote(
    $order: any,
    $line: any,
    $qty: any,
    $gross: any,
    $reason: any,
    $creditNoteId: any,
    $sellable: any,
    $damaged: any
  ): Promise<any> {
    let $note: any
    $qty = R.int($qty)
    $gross = R.num($gross)
    $reason = R.s($reason)
    $creditNoteId = R.int($creditNoteId)
    $sellable = R.int($sellable)
    $damaged = R.int($damaged)
    await BoutiqueReturns.lockSheets(R.l(R.at($line, 'settlement_id')))
    $note = await BoutiqueReturns.write(
      $order,
      $line,
      $qty,
      $gross,
      BoutiqueReturn.CREDIT_NOTE,
      BoutiqueReturn.PENDING,
      $reason,
      null,
      $creditNoteId
    )
    if (R.cmp(R.add($sellable, $damaged), 0) > 0) {
      await BoutiqueReturns.receive($note, $sellable, $damaged, $reason)
    }
    return await R.call($note, 'fresh', [])
  }

  static originKey(
    $source: any,
    $line: any,
    $condition: any,
    $editId: any,
    $creditNoteId: any
  ): any {
    let $item: any, _t1: any
    $source = R.s($source)
    $condition = R.s($condition)
    if ($editId != null) $editId = R.int($editId)
    if ($creditNoteId != null) $creditNoteId = R.int($creditNoteId)
    $item = R.int(R.at($line, 'item_id'))
    return (
      (_t1 = $source),
      R.same(_t1, BoutiqueReturn.CREDIT_NOTE)
        ? 'credit_note:' + R.s(R.int($creditNoteId)) + ':' + R.s($item)
        : R.same(_t1, BoutiqueReturn.CANCEL)
          ? 'cancel:' + R.s($item) + ':' + R.s($condition)
          : $editId == null
            ? null
            : R.s($source) + ':' + R.s($editId) + ':' + R.s($item)
    )
  }

  static async payable($expense: any): Promise<any> {
    return F.max(
      0,
      F.round(
        R.num(R.prop($expense, 'amount')) - R.num(await BoutiqueReturns.reductions($expense)),
        3
      )
    )
  }

  static async post($note: any, $expense: any, $side: any): Promise<any> {
    let $at: any, $number: any
    $side = R.s($side)
    $at = await BooksPeriod.openOr(R.int(R.prop($note, 'business_id')), F.now())
    $number = await R.call(
      BoutiqueSettlement.query().whereKey(R.prop($note, 'boutique_settlement_id')),
      'value',
      ['number']
    )
    await Ledger.post(
      R.int(R.prop($note, 'business_id')),
      BooksPeriod.fit(
        R.s(F.__('مرتجع بوتيك — ورقة ')) + R.s($number),
        R.s(R.prop($note, 'name')) + ' × ' + R.s(R.prop($note, 'quantity'))
      ),
      R.l(
        R.m(['account', $side], ['debit', F.round(R.num(R.prop($note, 'amount')), 3)]),
        R.m(
          [
            'account',
            (await BoutiqueSaleAccrual.accountOf(
              R.int(R.prop($note, 'business_id')),
              R.int(R.prop($note, 'order_id')),
              R.t(R.prop($note, 'order_item_id')) ? R.int(R.prop($note, 'order_item_id')) : null,
              R.s(R.prop($note, 'name'))
            )) ?? (await BoutiqueReturns.shareAccount($expense)),
          ],
          ['credit', F.round(R.num(R.prop($note, 'amount')), 3)],
          ['memo', R.prop($note, 'name')]
        )
      ),
      $at,
      BoutiqueReturns.SOURCE,
      ExpenseScope.journalBranch($expense),
      R.call(F.auth(), 'id', []),
      $note
    )
    return $at
  }

  static async receive($note: any, $sellable: any, $damaged: any, $reason: any): Promise<any> {
    $sellable = R.int($sellable)
    $damaged = R.int($damaged)
    $reason = R.s($reason)
    await DB.transaction(async () => {
      let $locked: any, $qty: any, $order: any, $parts: any, $part: any
      $locked = await R.call(
        R.call(BoutiqueReturn.query().whereKey(R.prop($note, 'id')), 'lockForUpdate', []),
        'firstOrFail',
        []
      )
      if (!R.same(R.prop($locked, 'status'), BoutiqueReturn.AWAITING)) {
        R.raise(new SettlementRefused(F.__('حالُ هذه القطع سُجّل قبل لحظة — افتح الطلب من جديد.')))
      }
      $qty = R.int(R.prop($locked, 'quantity'))
      if (
        R.cmp($sellable, 0) < 0 ||
        R.cmp($damaged, 0) < 0 ||
        R.add($sellable, $damaged) === 0 ||
        R.cmp(R.add($sellable, $damaged), $qty) > 0
      ) {
        R.raise(
          ValidationException.withMessages(
            R.m([
              'pieces',
              F.__(
                '«:name»: السليمُ والتالفُ بين قطعةٍ و:qty.',
                R.m(['name', R.prop($locked, 'name')], ['qty', $qty])
              ),
            ])
          )
        )
      }
      $order = await Order.query().find(R.prop($locked, 'order_id'))
      $parts = await BoutiqueReturns.split(
        $locked,
        F.array_filter(
          R.m(
            [BoutiqueReturn.SELLABLE, $sellable],
            [BoutiqueReturn.DAMAGED, $damaged],
            [BoutiqueReturn.PENDING, R.num($qty) - R.num($sellable) - R.num($damaged)]
          )
        ),
        $reason
      )
      L1: for (const [, v1] of R.each($parts)) {
        $part = v1
        if (R.same(R.prop($part, 'condition'), BoutiqueReturn.SELLABLE) && R.t($order)) {
          await StockLedger.move(
            R.int(R.prop($order, 'business_id')),
            R.prop($order, 'branch_id'),
            R.m([R.int(R.prop($part, 'product_id')), R.int(R.prop($part, 'quantity'))]),
            StockLedger.CORRECTION,
            (await PosCashier.name()) ?? R.prop(R.call(F.auth(), 'user', []), 'name'),
            R.prop($order, 'number')
          )
        }
        await BoutiqueReturns.settle($part)
      }
    })
  }

  static async reductions($expense: any): Promise<any> {
    let $sheet: any, $notes: any, $offsets: any
    $sheet = await BoutiqueReturns.sheetOf($expense)
    if ($sheet == null) {
      return 0
    }
    $notes = R.num(
      await R.call(
        R.call(
          BoutiqueReturn.query().where('boutique_settlement_id', R.prop($sheet, 'id')),
          'where',
          ['status', BoutiqueReturn.REDUCED]
        ),
        'sum',
        ['amount']
      )
    )
    $offsets = R.num(
      await R.call(
        R.call(
          BoutiqueReturnRecovery.query().where('boutique_settlement_id', R.prop($sheet, 'id')),
          'where',
          ['kind', BoutiqueReturnRecovery.OFFSET]
        ),
        'sum',
        ['amount']
      )
    )
    return F.round(R.add($notes, $offsets), 3)
  }

  static async settle($note: any): Promise<any> {
    let $boutique: any, $terms: any, $agreed: any
    if (R.same(R.prop($note, 'condition'), BoutiqueReturn.PENDING)) {
      return null
    }
    $boutique = await Boutique.query().find(R.prop($note, 'boutique_id'))
    $terms = R.prop($boutique, 'returns_terms')
    $agreed =
      F.filled(R.prop($boutique, 'returns_terms_ref')) &&
      (R.same($terms, BoutiqueReturns.TERMS_ALL) ||
        (R.same($terms, BoutiqueReturns.TERMS_SELLABLE) &&
          R.same(R.prop($note, 'condition'), BoutiqueReturn.SELLABLE)))
    if (R.t($agreed)) {
      await BoutiqueReturns.bear($note, 'agreement', null)
      return null
    }
    await R.call($note, 'update', [R.m(['status', BoutiqueReturn.REVIEW])])
  }

  static async share($line: any, $gross: any, $source: any, $businessId: any): Promise<any> {
    let $ruled: any,
      $after: any,
      $priceB: any,
      $agreed: any,
      $net: any,
      _t1: any,
      $group: any,
      $before: any,
      $rate: any
    $gross = R.num($gross)
    $source = R.s($source)
    $businessId = R.int($businessId)
    $ruled = (R.at($line, 'vat_rate') ?? null) != null || (R.at($line, 'agreed') ?? null) != null
    if (
      R.t($ruled) ||
      R.same(
        await R.call(BoutiqueSettlement.query().whereKey(R.at($line, 'settlement_id')), 'value', [
          'rounding',
        ]),
        BoutiqueMoney.LINE
      )
    ) {
      $after = R.same($source, BoutiqueReturn.QUANTITY)
        ? BoutiqueMoney.baisa(
            (await R.call(OrderItem.query().whereKey(R.at($line, 'item_id')), 'value', [
              'total',
            ])) ?? 0
          )
        : R.num(
            BoutiqueMoney.baisa(
              (await R.call(OrderItem.query().whereKey(R.at($line, 'item_id')), 'value', [
                'total',
              ])) ?? 0
            )
          ) -
          R.num(
            BoutiqueMoney.baisa(
              await R.call(
                R.call(
                  BoutiqueReturn.query().where('order_item_id', R.at($line, 'item_id')),
                  'where',
                  ['source', BoutiqueReturn.CANCEL]
                ),
                'sum',
                ['gross']
              )
            )
          ) -
          R.num(
            R.at(
              R.at(
                await BoutiqueMoney.netted($businessId, R.l(R.int(R.at($line, 'item_id')))),
                R.int(R.at($line, 'item_id'))
              ),
              'gross_b'
            ) ?? 0
          ) -
          R.num(
            R.same($source, BoutiqueReturn.CREDIT_NOTE)
              ? BoutiqueMoney.baisa(
                  await R.call(
                    R.call(
                      BoutiqueReturn.query().where('order_item_id', R.at($line, 'item_id')),
                      'where',
                      ['source', BoutiqueReturn.CREDIT_NOTE]
                    ),
                    'sum',
                    ['gross']
                  )
                )
              : 0
          ) -
          R.num(BoutiqueMoney.baisa($gross))
      $priceB = BoutiqueMoney.baisa(R.at($line, 'unit_price'))
      $agreed = (R.at($line, 'agreed') ?? null) != null && R.cmp($priceB, 0) > 0
      $net = ($totalB: any): any => {
        $totalB = R.int($totalB)
        return R.at(
          BoutiqueMoney.split(
            $totalB,
            BoutiqueMoney.rate(R.at($line, 'rate')),
            BoutiqueMoney.rate(R.at($line, 'vat_rate') ?? 0),
            R.t($agreed)
              ? F.intdiv($totalB, $priceB) * R.num(BoutiqueMoney.baisa(R.at($line, 'agreed')))
              : null
          ),
          'net'
        )
      }
      return Baisa.toMoney(
        R.num($net(R.add($after, BoutiqueMoney.baisa($gross)))) - R.num($net($after))
      )
    }
    ;((_t1 = await BoutiqueReturns.groupGross(
      $line,
      R.same($source, BoutiqueReturn.QUANTITY) ? $gross : 0
    )),
      ($group = R.at(_t1, 0)),
      ($before = R.at(_t1, 1)),
      _t1)
    $rate = R.num(R.at($line, 'rate'))
    return F.round(
      R.num(BoutiqueReturns.netOf(R.num($group) - R.num($before), $rate)) -
        R.num(BoutiqueReturns.netOf(R.num($group) - R.num($before) - R.num($gross), $rate)),
      3
    )
  }

  static async shareAccount($expense: any): Promise<any> {
    let $entry: any, $line: any
    $entry =
      (await Boutiques.accrual($expense)) ??
      (await R.call(await Books.liveEntriesFor($expense), 'first', []))
    $line = await R.call(
      R.call(
        R.call(R.call($entry, 'lines', [], true), 'where', ['debit', '>', 0], true),
        'with',
        ['account'],
        true
      ),
      'first',
      [],
      true
    )
    return (
      (await R.prop($line, 'account')) ??
      (await Books.expenseAccount(Boutiques.EXPENSE_TYPE, R.int(R.prop($expense, 'business_id'))))
    )
  }

  static async sheetOf($expense: any): Promise<any> {
    return await R.call(
      R.call(
        BoutiqueSettlement.query().where('business_id', R.prop($expense, 'business_id')),
        'where',
        ['expense_id', R.prop($expense, 'id')]
      ),
      'first',
      []
    )
  }

  static snapshot($item: any): any {
    return R.m(
      ['item_id', R.int(R.prop($item, 'id'))],
      ['settlement_id', R.int(R.prop($item, 'boutique_settlement_id'))],
      ['boutique_id', R.int(R.prop($item, 'boutique_id'))],
      ['product_id', R.t(R.prop($item, 'product_id')) ? R.int(R.prop($item, 'product_id')) : null],
      ['name', R.s(R.prop($item, 'name'))],
      ['variant_name', R.prop($item, 'variant_name')],
      ['rate', F.round(R.num(R.prop($item, 'boutique_rate') ?? 0), 2)],
      [
        'vat_rate',
        R.prop($item, 'boutique_vat_rate') == null
          ? null
          : F.round(R.num(R.prop($item, 'boutique_vat_rate')), 2),
      ],
      ['unit_price', F.round(R.num(R.prop($item, 'price')), 3)],
      [
        'agreed',
        R.prop($item, 'boutique_agreed_price') == null
          ? null
          : F.round(R.num(R.prop($item, 'boutique_agreed_price')), 3),
      ]
    )
  }

  static async split($note: any, $parts: any, $reason: any): Promise<any> {
    let $qty: any,
      $whole: any,
      $wholeGross: any,
      $amountLeft: any,
      $grossLeft: any,
      $left: any,
      $out: any,
      $condition: any,
      $n: any,
      $last: any,
      $amount: any,
      $gross: any,
      $fields: any
    $reason = R.s($reason)
    $qty = R.int(R.prop($note, 'quantity'))
    $whole = F.round(R.num(R.prop($note, 'amount')), 3)
    $wholeGross = F.round(R.num(R.prop($note, 'gross')), 3)
    $amountLeft = $whole
    $grossLeft = $wholeGross
    $left = F.count($parts)
    $out = R.l()
    L2: for (const [k2, v2] of R.each($parts)) {
      $condition = k2
      $n = v2
      $last = ($left = R.num($left) + -1) === 0
      $amount = R.t($last) ? $amountLeft : F.round(R.div(R.num($whole) * R.num($n), R.num($qty)), 3)
      $gross = R.t($last)
        ? $grossLeft
        : F.round(R.div(R.num($wholeGross) * R.num($n), R.num($qty)), 3)
      $amountLeft = F.round(R.num($amountLeft) - R.num($amount), 3)
      $grossLeft = F.round(R.num($grossLeft) - R.num($gross), 3)
      $fields = R.m(
        ['quantity', $n],
        ['amount', $amount],
        ['gross', $gross],
        ['condition', $condition],
        ['condition_at', R.same($condition, BoutiqueReturn.PENDING) ? null : F.now()],
        ['status', BoutiqueReturn.AWAITING]
      )
      if (R.same($out, R.l())) {
        await R.call($note, 'update', [$fields])
        $out = R.put($out, [R.NEXT], R.cp($note))
      } else {
        $out = R.put(
          $out,
          [R.NEXT],
          R.cp(
            await BoutiqueReturn.query().create(
              R.add(
                R.add(
                  $fields,
                  R.m(
                    ['split_from_id', R.prop($note, 'id')],
                    ['reason', F.mb_substr($reason, 0, 255)],
                    ['origin_key', null]
                  )
                ),
                R.call(
                  R.call(F.collect(R.call($note, 'getAttributes', [])), 'except', [
                    R.m(
                      [R.NEXT, 'id'],
                      [R.NEXT, 'created_at'],
                      [R.NEXT, 'updated_at'],
                      [R.NEXT, 'origin_key'],
                      R.spread(F.array_keys($fields))
                    ),
                  ]),
                  'all',
                  []
                )
              )
            )
          )
        )
      }
    }
    return $out
  }

  static async write(
    $order: any,
    $line: any,
    $qty: any,
    $gross: any,
    $source: any,
    $condition: any,
    $reason: any,
    $editId: any,
    $creditNoteId: any = null
  ): Promise<any> {
    let $rate: any, $amount: any
    $qty = R.int($qty)
    $gross = R.num($gross)
    $source = R.s($source)
    $condition = R.s($condition)
    $reason = R.s($reason)
    if ($editId != null) $editId = R.int($editId)
    if ($creditNoteId != null) $creditNoteId = R.int($creditNoteId)
    $rate = R.num(R.at($line, 'rate'))
    $amount = await BoutiqueReturns.share(
      $line,
      $gross,
      $source,
      R.int(R.prop($order, 'business_id'))
    )
    return await BoutiqueReturn.query().create(
      R.m(
        ['business_id', R.prop($order, 'business_id')],
        ['boutique_id', R.at($line, 'boutique_id')],
        ['boutique_settlement_id', R.at($line, 'settlement_id')],
        ['order_id', R.prop($order, 'id')],
        [
          'order_item_id',
          R.t(await R.call(OrderItem.query().whereKey(R.at($line, 'item_id')), 'exists', []))
            ? R.at($line, 'item_id')
            : null,
        ],
        ['order_edit_id', $editId],
        R.spread($creditNoteId != null ? R.m(['customer_credit_note_id', $creditNoteId]) : R.l()),
        ['branch_id', R.prop($order, 'branch_id')],
        ['source', $source],
        ['product_id', R.at($line, 'product_id')],
        ['name', R.at($line, 'name')],
        ['variant_name', R.at($line, 'variant_name')],
        ['rate', $rate],
        ['unit_price', R.at($line, 'unit_price')],
        ['quantity', $qty],
        ['gross', F.round($gross, 3)],
        ['amount', F.max(0, $amount)],
        ['sold_at', R.prop($order, 'ordered_at') ?? R.prop($order, 'created_at')],
        ['returned_at', F.now()],
        ['condition', $condition],
        ['condition_at', R.same($condition, BoutiqueReturn.PENDING) ? null : F.now()],
        ['status', BoutiqueReturn.AWAITING],
        ['reason', F.mb_substr($reason, 0, 255)],
        ['user_id', (await PosCashier.id()) ?? R.call(F.auth(), 'id', [])],
        [
          'rounding',
          await R.call(BoutiqueSettlement.query().whereKey(R.at($line, 'settlement_id')), 'value', [
            'rounding',
          ]),
        ],
        [
          'origin_key',
          BoutiqueReturns.originKey($source, $line, $condition, $editId, $creditNoteId),
        ]
      )
    )
  }
}
R.register(BoutiqueReturns)
