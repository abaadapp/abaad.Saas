// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { OrderItem } from './OrderItem.js'
import { Order } from './Order.js'
import { BoutiqueReturns } from './BoutiqueReturns.js'
import { BoutiqueDues } from './BoutiqueDues.js'
import { BooksPeriod } from './BooksPeriod.js'
import { Activity } from './Activity.js'
import { BoutiqueComponentDue } from './BoutiqueComponentDue.js'
import { CustomerInvoiceItem } from './CustomerInvoiceItem.js'
import { Product } from './Product.js'
import { Business } from './Business.js'
import { Boutiques } from './Boutiques.js'
import { CustomerInvoiceEdits } from './CustomerInvoiceEdits.js'
import { BoutiqueInvoiceLine } from './BoutiqueInvoiceLine.js'
import { BoutiqueInvoiceReturn } from './BoutiqueInvoiceReturn.js'
import { BoutiqueInvoiceDues } from './BoutiqueInvoiceDues.js'
import { BoutiqueReturn } from './BoutiqueReturn.js'
import { BoutiqueReturnNetting } from './BoutiqueReturnNetting.js'
import { PosCashier } from './PosCashier.js'
import { StockLedger } from './StockLedger.js'
import { CustomerCreditNote } from './CustomerCreditNote.js'
import { InvoiceLoyalty } from './InvoiceLoyalty.js'
import { OrderItemAddon } from './OrderItemAddon.js'
import { AccountingPolicies } from './AccountingPolicies.js'
import { BoutiqueMoney } from './BoutiqueMoney.js'
import { R, F, RuntimeException, ValidationException } from '../../render/runtime.js'

export class BoutiquePartialReturns {
  static fqcn = 'App\\Support\\BoutiquePartialReturns'
  static get NETTING(): any {
    return R.once(this, 'NETTING', () => 'boutique_return_netting')
  }
  static get POLICY(): any {
    return R.once(this, 'POLICY', () => 'boutique_partial_returns')
  }

  static async apply($invoice: any, $note: any): Promise<any> {
    let $order: any,
      $done: any,
      $row: any,
      $item: any,
      $policy: any,
      $reason: any,
      $p: any,
      $qty: any
    $order = null
    $done = R.l()
    L1: for (const [, v1] of R.each(R.arr(await R.prop($note, 'items')))) {
      $row = v1
      if (!R.t(R.at($row, 'boutique'))) {
        continue L1
      }
      if (!R.t(R.at($row, 'order_item_id'))) {
        R.raise(
          new RuntimeException(
            F.__(
              '«:d» بند فاتورة لا طلب وراءه — قطع البوتيك فيه تُرجَع من «قطع البوتيك» في الإشعار، لا من هنا.',
              R.m(['d', R.s(R.at($row, 'description') ?? '')])
            )
          )
        )
      }
      $item = await R.call(
        OrderItem.query().whereKey(R.int(R.at($row, 'order_item_id'))),
        'firstOrFail',
        []
      )
      $policy = R.arr(R.at($row, 'boutique_policy') ?? R.l())
      if (!R.t(BoutiquePartialReturns.returnsOn($policy))) {
        R.raise(
          new RuntimeException(
            F.__(
              '«:d» فيه قطعة بوتيك من طلب — لا تُرجَع بإشعار: الإشعار لا يسأل أعادت القطعة إلى الرف، ولا يعكس مستحق صاحبها. أرجِعها بإلغاء طلبها فيُسأل عن كل قطعة.',
              R.m(['d', R.s(R.at($row, 'description') ?? '')])
            )
          )
        )
      }
      $order ??= await R.call(
        Order.query().where('business_id', R.prop($invoice, 'business_id')),
        'findOrFail',
        [R.prop($item, 'order_id')]
      )
      $reason = F.__(
        'إشعار إرجاع :n — :d',
        R.m(['n', R.prop($note, 'number')], ['d', R.at($row, 'description')])
      )
      L2: for (const [, v2] of R.each(R.at($row, 'boutique'))) {
        $p = v2
        if (R.at($p, 'kind') === 'standalone' && R.prop($item, 'boutique_settlement_id') == null) {
          if (
            !R.t(
              await BoutiquePartialReturns.net($invoice, $note, $order, $item, $row, $p, $policy)
            )
          ) {
            continue L2
          }
        } else if (R.at($p, 'kind') === 'standalone') {
          $qty = R.int(R.at($p, 'pieces'))
          await BoutiqueReturns.onCreditNote(
            $order,
            BoutiqueReturns.snapshot($item),
            $qty,
            BoutiquePartialReturns.grossOf(
              $item,
              await BoutiquePartialReturns.returnedBefore($item),
              $qty
            ),
            $reason,
            R.int(R.prop($note, 'id')),
            R.int(R.at($p, 'back')),
            R.int(R.at($p, 'damaged'))
          )
        } else if (R.at($p, 'kind') === 'component') {
          await BoutiqueDues.returnPieces(
            $order,
            R.int(R.at($p, 'due')),
            R.int(R.at($p, 'back')),
            $reason
          )
        } else {
          R.raise(new RuntimeException(F.__('قطعة ليست في هذا البند.')))
        }
        $done = R.put(
          $done,
          [R.NEXT],
          R.s(R.at($p, 'name')) +
            ': ' +
            R.s(
              F.__(
                'عادت :b، تلفت :d، لم تعد :l',
                R.m(['b', R.at($p, 'back')], ['d', R.at($p, 'damaged')], ['l', R.at($p, 'lost')])
              )
            )
        )
      }
    }
    if (!R.same($done, R.l())) {
      await Activity.log(
        'created',
        BooksPeriod.fit(
          'إرجاع قطع بوتيك بإشعار ' +
            R.s(R.prop($note, 'number')) +
            ' من الطلب ' +
            R.s(R.prop($order, 'number')),
          F.implode(' · ', R.cp($done))
        ),
        R.m(['subject_id', R.prop($note, 'id')], ['subject_type', 'customer_credit_note'])
      )
    }
  }

  static grossOf($item: any, $before: any, $qty: any): any {
    let $all: any, $total: any, $upTo: any
    $before = R.int($before)
    $qty = R.int($qty)
    $all = R.num(R.prop($item, 'quantity'))
    $total = R.num(R.prop($item, 'total'))
    $upTo = ($cum: any): any => {
      $cum = R.num($cum)
      return F.abs(R.num($cum) - R.num($all)) < 0.0005
        ? F.round($total, 3)
        : F.round(R.div(R.num($total) * R.num($cum), R.num(F.max($all, 0.001))), 3)
    }
    return F.round(R.num($upTo(R.add($before, $qty))) - R.num($upTo($before)), 3)
  }

  static liveDues($invoice: any): any {
    return R.call(
      R.call(
        BoutiqueComponentDue.query().where('business_id', R.prop($invoice, 'business_id')),
        'whereNotNull',
        ['live_key']
      ),
      'whereNull',
      ['kept_reason']
    )
  }

  static async lockShelvesFirst(
    $invoice: any,
    $wanted: any,
    $namedOrder: any = null
  ): Promise<any> {
    let $bid: any,
      $products: any,
      $items: any,
      $w: any,
      $p: any,
      $itemId: any,
      $orders: any,
      $toLock: any
    if ($namedOrder != null) $namedOrder = R.int($namedOrder)
    $bid = R.int(R.prop($invoice, 'business_id'))
    $products = R.l()
    $items = R.l()
    L3: for (const [, v3] of R.each($wanted)) {
      $w = v3
      L4: for (const [, v4] of R.each(R.arr(R.at($w, 'pieces') ?? R.l()))) {
        $p = v4
        if (!!R.t(R.at($p, 'due'))) {
          if (R.int(R.at($p, 'back') ?? 0) > 0) {
            $products = R.put(
              $products,
              [R.NEXT],
              R.int(
                await R.call(
                  R.call(BoutiqueComponentDue.query().where('business_id', $bid), 'whereKey', [
                    R.int(R.at($p, 'due')),
                  ]),
                  'value',
                  ['product_id']
                )
              )
            )
          }
          continue L4
        }
        $itemId = R.int(
          await R.call(
            R.call(
              CustomerInvoiceItem.query().where('customer_invoice_id', R.prop($invoice, 'id')),
              'whereKey',
              [R.int(F.ltrim(R.s(R.at($w, 'key') ?? ''), 'i'))]
            ),
            'value',
            ['order_item_id']
          )
        )
        $items = R.put($items, [R.NEXT], R.cp($itemId))
        if (R.int(R.at($p, 'back') ?? 0) > 0) {
          $products = R.put(
            $products,
            [R.NEXT],
            R.int(await R.call(OrderItem.query().whereKey($itemId), 'value', ['product_id']))
          )
        }
      }
    }
    $items = R.cp(F.array_values(F.array_unique(F.array_filter(R.cp($items)))))
    F.sort($items)
    $orders = R.same($items, R.l())
      ? R.l()
      : R.call(
          await R.call(
            R.call(
              R.call(OrderItem.query().whereIn('id', R.cp($items)), 'distinct', []),
              'orderBy',
              ['order_id']
            ),
            'pluck',
            ['order_id']
          ),
          'all',
          []
        )
    $toLock = R.cp(
      F.array_values(F.array_unique(F.array_filter(R.m(R.spread($orders), [R.NEXT, $namedOrder]))))
    )
    F.sort($toLock)
    if (!R.same($toLock, R.l())) {
      await R.call(
        R.call(
          R.call(
            R.call(Order.query().where('business_id', $bid), 'whereIn', ['id', R.cp($toLock)]),
            'orderBy',
            ['id']
          ),
          'lockForUpdate',
          []
        ),
        'pluck',
        ['id']
      )
    }
    if (!R.same($items, R.l())) {
      await R.call(
        R.call(
          R.call(
            R.call(OrderItem.query().whereIn('id', R.cp($items)), 'whereIn', ['order_id', $orders]),
            'orderBy',
            ['id']
          ),
          'lockForUpdate',
          []
        ),
        'pluck',
        ['id']
      )
    }
    $products = R.cp(F.array_values(F.array_unique(F.array_filter(R.cp($products)))))
    F.sort($products)
    if (!R.same($products, R.l())) {
      await R.call(
        R.call(
          R.call(
            R.call(Product.query().where('business_id', $bid), 'whereIn', ['id', R.cp($products)]),
            'orderBy',
            ['id']
          ),
          'lockForUpdate',
          []
        ),
        'get',
        [R.l('id')]
      )
    }
  }

  static async needsReturnRules($invoice: any, $policy: any): Promise<any> {
    let $has: any
    if (
      !R.t(BoutiquePartialReturns.returnsOn($policy)) ||
      !R.t(Boutiques.hosts(await Business.query().find(R.prop($invoice, 'business_id'))))
    ) {
      return null
    }
    $has = await R.call(
      F.collect(R.at(await CustomerInvoiceEdits.state($invoice), 'lines')),
      'contains',
      [
        async ($l: any) =>
          !R.same(
            R.at(await BoutiquePartialReturns.piecesOf($invoice, $l, $policy), 'pieces'),
            R.l()
          ),
      ]
    )
    return R.t($has)
      ? F.__(
          'قطع البوتيك في هذه الفاتورة تُرجَع بالبنود، والإرجاع بالبنود سياسة «إرجاع البضاعة بالبنود وأثره في نقاط الولاء» وهي مطفأة لهذا المتجر. شغّلها من «الإعدادات ← السياسات المحاسبية» إن اعتُمدت، أو أرجِع القطعة بإلغاء طلبها.'
        )
      : null
  }

  static async net(
    $invoice: any,
    $note: any,
    $order: any,
    $item: any,
    $row: any,
    $p: any,
    $policy: any
  ): Promise<any> {
    let $mirror: any,
      $whole: any,
      $k: any,
      $qty: any,
      $parts: any,
      $locked: any,
      $before: any,
      $snap: any,
      $condition: any,
      $n: any
    $mirror = await R.call(
      R.call(
        R.call(
          R.call(
            BoutiqueInvoiceLine.query().where('customer_invoice_id', R.prop($invoice, 'id')),
            'where',
            ['kind', BoutiqueInvoiceLine.LINE]
          ),
          'where',
          ['customer_invoice_item_id', R.int(F.ltrim(R.s(R.at($row, 'key') ?? ''), 'i'))]
        ),
        'whereNull',
        ['voided_at']
      ),
      'first',
      []
    )
    if ($mirror != null) {
      if (
        R.t(
          await R.call(
            R.call(
              BoutiqueInvoiceReturn.query().where('customer_credit_note_id', R.prop($note, 'id')),
              'where',
              ['boutique_invoice_line_id', R.prop($mirror, 'id')]
            ),
            'exists',
            []
          )
        )
      ) {
        return false
      }
      await BoutiqueInvoiceDues.returned(
        $invoice,
        $note,
        R.l(
          R.add(
            $row,
            R.m(
              ['sellable', R.int(R.at($p, 'back') ?? 0)],
              ['damaged', R.int(R.at($p, 'damaged') ?? 0)]
            )
          )
        )
      )
      return true
    }
    if (
      !R.t(BoutiquePartialReturns.returnsOn($policy)) ||
      !R.t(Boutiques.hosts(await Business.query().find(R.prop($invoice, 'business_id'))))
    ) {
      R.raise(
        new RuntimeException(
          F.__(
            '«:d» فيه قطعة بوتيك من طلب — لا تُرجَع بإشعار: الإشعار لا يسأل أعادت القطعة إلى الرف، ولا يعكس مستحق صاحبها. أرجِعها بإلغاء طلبها فيُسأل عن كل قطعة.',
            R.m(['d', R.s(R.at($row, 'description'))])
          )
        )
      )
    }
    if (!R.t(BoutiquePartialReturns.nettingOn($policy))) {
      R.raise(
        new RuntimeException(
          F.__(
            '«:d» قطعة بوتيك لم تحملها ورقة تسوية بعد — وخصم مرتجعها من ورقتها القادمة سياسة محاسبية مطفأة لهذا المتجر، فلا تُرجَع بإشعار الآن. أرجِعها بإلغاء طلبها، أو بعد صدور ورقتها.',
            R.m(['d', R.s(R.at($row, 'description'))])
          )
        )
      )
    }
    $whole = ($v: any): any =>
      R.t(F.is_int($v)) ||
      (F.is_numeric($v) && R.same(R.num($v), F.floor(R.num($v))) && R.num($v) >= 0)
    L5: for (const [, v5] of R.each(R.l('pieces', 'back', 'damaged', 'lost'))) {
      $k = v5
      if (!R.t($whole(R.at($p, $k) ?? 0))) {
        R.raise(
          ValidationException.withMessages(
            R.m([
              'lines',
              F.__(
                '«:n»: الكمية المُرجَعة لا تقابل عددًا صحيحًا من القطع.',
                R.m(['n', R.s(R.at($p, 'name'))])
              ),
            ])
          )
        )
      }
    }
    $qty = R.int(R.at($p, 'pieces'))
    $parts = F.array_filter(
      R.m(
        [BoutiqueReturn.SELLABLE, R.int(R.at($p, 'back') ?? 0)],
        [BoutiqueReturn.DAMAGED, R.int(R.at($p, 'damaged') ?? 0)],
        [BoutiqueReturn.PENDING, R.int(R.at($p, 'lost') ?? 0)]
      )
    )
    if (R.cmp($qty, 0) <= 0 || !R.same(F.array_sum($parts), $qty)) {
      R.raise(
        ValidationException.withMessages(
          R.m([
            'lines',
            F.__(
              '«:n»: حدّد حال كل قطعة — عادت أو تلفت أو لم تعد — ومجموعها :q.',
              R.m(['n', R.s(R.at($p, 'name'))], ['q', $qty])
            ),
          ])
        )
      )
    }
    if (
      R.t(
        await R.call(
          R.call(
            R.call(
              BoutiqueReturnNetting.query().where('business_id', R.prop($invoice, 'business_id')),
              'where',
              ['customer_credit_note_id', R.prop($note, 'id')]
            ),
            'where',
            ['order_item_id', R.prop($item, 'id')]
          ),
          'exists',
          []
        )
      )
    ) {
      return false
    }
    $locked = await R.call(
      R.call(OrderItem.query().whereKey(R.prop($item, 'id')), 'lockForUpdate', []),
      'firstOrFail',
      []
    )
    $before = R.cp(await BoutiquePartialReturns.returnedBefore($locked))
    if (R.cmp(R.add($before, $qty), R.int(R.prop($locked, 'quantity'))) > 0) {
      R.raise(
        ValidationException.withMessages(
          R.m([
            'lines',
            F.__(
              '«:n»: رُدّ منها :r من :q بإشعارات قبل — لا يُرجَع أكثر مما بقي منها.',
              R.m(
                ['n', R.s(R.prop($locked, 'name'))],
                ['r', R.cp($before)],
                ['q', R.int(R.prop($locked, 'quantity'))]
              )
            ),
          ])
        )
      )
    }
    $snap = BoutiqueReturns.snapshot($locked)
    L6: for (const [k6, v6] of R.each($parts)) {
      $condition = k6
      $n = v6
      await BoutiqueReturnNetting.query().create(
        R.m(
          ['business_id', R.prop($invoice, 'business_id')],
          ['boutique_id', R.at($snap, 'boutique_id')],
          ['order_id', R.prop($order, 'id')],
          ['order_item_id', R.prop($locked, 'id')],
          ['customer_credit_note_id', R.prop($note, 'id')],
          ['quantity', $n],
          ['gross', BoutiquePartialReturns.grossOf($locked, R.cp($before), $n)],
          ['name', R.at($snap, 'name')],
          ['rate', R.at($snap, 'rate')],
          ['unit_price', R.at($snap, 'unit_price')],
          ['condition', $condition],
          ['status', BoutiqueReturnNetting.NETTING],
          ['created_by', (await PosCashier.id()) ?? R.call(F.auth(), 'id', [])]
        )
      )
      $before = R.add($before, $n)
    }
    if (
      R.cmp(R.at($parts, BoutiqueReturn.SELLABLE) ?? 0, 0) > 0 &&
      R.t(R.prop($locked, 'product_id'))
    ) {
      await StockLedger.move(
        R.int(R.prop($order, 'business_id')),
        R.prop($order, 'branch_id'),
        R.m([R.int(R.prop($locked, 'product_id')), R.at($parts, BoutiqueReturn.SELLABLE)]),
        StockLedger.CORRECTION,
        (await PosCashier.name()) ?? R.prop(R.call(F.auth(), 'user', []), 'name'),
        R.prop($order, 'number')
      )
    }
    return true
  }

  static async nettedRefusal($order: any, $item: any = null): Promise<any> {
    let $row: any
    $row = await R.call(
      R.call(
        R.call(
          R.call(
            BoutiqueReturnNetting.query().where('business_id', R.prop($order, 'business_id')),
            'where',
            ['order_id', R.prop($order, 'id')]
          ),
          'when',
          [
            $item != null,
            ($q: any): any => R.call($q, 'where', ['order_item_id', R.prop($item, 'id')]),
          ]
        ),
        'orderBy',
        ['id']
      ),
      'first',
      [R.l('name', 'customer_credit_note_id')]
    )
    if ($row == null) {
      return null
    }
    return F.__(
      '«:n» رُدّ من الطلب :order بإشعار الإرجاع :note قبل ورقة تسويته، وخُصم من مستحق صاحبه — إلغاء الطلب أو تغيير البند يعكسه مرة ثانية. ما بقي منه يُرَدّ بإشعار إرجاع آخر.',
      R.m(
        ['n', R.s(R.prop($row, 'name'))],
        ['order', R.s(R.prop($order, 'number'))],
        [
          'note',
          R.s(
            await R.call(
              CustomerCreditNote.query().whereKey(R.prop($row, 'customer_credit_note_id')),
              'value',
              ['number']
            )
          ),
        ]
      )
    )
  }

  static nettingOn($policy: any): any {
    return (R.at($policy, BoutiquePartialReturns.NETTING) ?? null) != null
  }

  static async offered($invoice: any): Promise<any> {
    if (
      !R.t(
        BoutiquePartialReturns.returnsOn(
          await BoutiquePartialReturns.policy(R.int(R.prop($invoice, 'business_id')))
        )
      ) ||
      !R.t(await InvoiceLoyalty.returnRulesOn(R.int(R.prop($invoice, 'business_id')))) ||
      !R.t(Boutiques.hosts(await Business.query().find(R.prop($invoice, 'business_id'))))
    ) {
      return false
    }
    return await R.call(
      F.collect(R.at(await CustomerInvoiceEdits.state($invoice), 'lines')),
      'contains',
      [
        async ($l: any) =>
          !R.same(R.at(await BoutiquePartialReturns.piecesOf($invoice, $l), 'pieces'), R.l()),
      ]
    )
  }

  static async orderOf($invoice: any, $items: any): Promise<any> {
    void $invoice
    let $withPieces: any, $orders: any
    $withPieces = F.array_values(
      F.array_filter($items, ($i: any): any => !!R.t(R.at($i, 'boutique')))
    )
    if (R.same($withPieces, R.l())) {
      return null
    }
    $orders = R.call(
      R.call(
        await R.call(F.collect($items), 'map', [
          async ($i: any) =>
            R.int(
              (await R.call(
                OrderItem.query().whereKey(R.int(R.at($i, 'order_item_id') ?? 0)),
                'value',
                ['order_id']
              )) ?? 0
            ),
        ]),
        'unique',
        []
      ),
      'values',
      []
    )
    if ((await R.call($orders, 'count', [])) !== 1 || (await R.call($orders, 'first', [])) === 0) {
      R.raise(
        ValidationException.withMessages(
          R.m([
            'lines',
            F.__('إرجاع قطع البوتيك من طلب واحد في كل إشعار — افصل بنود كل طلب في إشعارها.'),
          ])
        )
      )
    }
    return R.int(await R.call($orders, 'first', []))
  }

  static async pieceCarriers($invoice: any, $orderIds: any): Promise<any> {
    let $sold: any, $standalone: any, $withDues: any, $more: any
    $sold = R.call(
      await R.call(
        R.call(
          R.call(Order.query().where('business_id', R.prop($invoice, 'business_id')), 'whereIn', [
            'id',
            $orderIds,
          ]),
          'sold',
          []
        ),
        'pluck',
        ['id']
      ),
      'all',
      []
    )
    if (R.same($sold, R.l())) {
      return R.l()
    }
    $standalone = await R.call(
      await R.call(
        R.call(
          R.call(
            R.call(OrderItem.query().whereIn('order_id', $sold), 'whereNotNull', ['boutique_id']),
            'where',
            ['quantity', '>', 0]
          ),
          'orderBy',
          ['id']
        ),
        'get',
        []
      ),
      'filter',
      [
        async ($i: any) =>
          R.num(R.prop($i, 'quantity')) - R.num(await BoutiquePartialReturns.returnedBefore($i)) >
          0.0005,
      ]
    )
    $withDues = R.call(
      R.call(
        await R.call(
          R.call(
            R.call(
              R.call(BoutiquePartialReturns.liveDues($invoice), 'whereIn', ['order_id', $sold]),
              'whereNotNull',
              ['order_item_id']
            ),
            'distinct',
            []
          ),
          'pluck',
          ['order_item_id']
        ),
        'map',
        [($id: any): any => R.int($id)]
      ),
      'all',
      []
    )
    $more = await R.call(
      R.call(
        OrderItem.query().whereIn(
          'id',
          F.array_diff(
            $withDues,
            R.call(
              R.call(await R.call($standalone, 'pluck', ['id']), 'map', [
                ($id: any): any => R.int($id),
              ]),
              'all',
              []
            )
          )
        ),
        'orderBy',
        ['id']
      ),
      'get',
      []
    )
    return R.call(R.call(R.call($standalone, 'concat', [$more]), 'values', []), 'all', [])
  }

  static async piecesOf($invoice: any, $line: any, $policy: any = null): Promise<any> {
    let $own: any,
      $itemId: any,
      $item: any,
      $pieces: any,
      $isAddonLine: any,
      $rows: any,
      $any: any,
      $addon: any,
      $r: any,
      $unsettled: any
    $own = R.int(R.at($line, 'item_id') ?? 0)
    if (
      R.cmp($own, 0) > 0 &&
      R.t(
        await R.call(
          R.call(
            R.call(
              R.call(
                BoutiqueInvoiceLine.query().where('customer_invoice_id', R.prop($invoice, 'id')),
                'where',
                ['customer_invoice_item_id', $own]
              ),
              'whereNull',
              ['voided_at']
            ),
            'whereRaw',
            ['quantity - returned_quantity > 0']
          ),
          'exists',
          []
        )
      )
    ) {
      return R.m(
        ['pieces', R.l()],
        [
          'refused',
          F.__(
            '«:d» قطعة بوتيك على هذه الفاتورة — تُرجَع من «قطع البوتيك» في الإشعار نفسه: يُسأل عن كل قطعة، ويُعكس مستحق صاحبها بنسبته المحفوظة.',
            R.m(['d', R.at($line, 'description')])
          ),
        ]
      )
    }
    $itemId = R.int(R.at($line, 'order_item_id') ?? 0)
    if ($itemId === 0) {
      return R.m(['pieces', R.l()], ['refused', null])
    }
    $item = await R.call(
      R.call(OrderItem.query().whereKey($itemId), 'whereHas', [
        'order',
        ($q: any): any => R.call($q, 'where', ['business_id', R.prop($invoice, 'business_id')]),
      ]),
      'first',
      []
    )
    if (!R.t($item)) {
      return R.m(['pieces', R.l()], ['refused', null])
    }
    $pieces = R.l()
    $isAddonLine = (R.at($line, 'parent_key') ?? null) != null
    if (!R.t($isAddonLine)) {
      if (R.prop($item, 'boutique_id') != null) {
        $pieces = R.put(
          $pieces,
          [R.NEXT],
          R.m(
            ['due', null],
            ['kind', 'standalone'],
            ['name', R.s(R.prop($item, 'name'))],
            ['boutique', R.prop($item, 'boutique_name')],
            ['per_unit', 1],
            ['settled', R.prop($item, 'boutique_settlement_id') != null]
          )
        )
      }
      $rows = await R.call(
        R.call(
          R.call(
            R.call(BoutiquePartialReturns.liveDues($invoice), 'where', [
              'order_item_id',
              R.prop($item, 'id'),
            ]),
            'whereNull',
            ['order_item_addon_id']
          ),
          'orderBy',
          ['id']
        ),
        'get',
        []
      )
    } else {
      if (!R.t(R.at($line, 'addon_id'))) {
        $any = await R.call(
          R.call(
            R.call(BoutiquePartialReturns.liveDues($invoice), 'where', [
              'order_item_id',
              R.prop($item, 'id'),
            ]),
            'whereNotNull',
            ['order_item_addon_id']
          ),
          'exists',
          []
        )
        return R.m(
          ['pieces', R.l()],
          [
            'refused',
            R.t($any)
              ? F.__(
                  '«:d» سطر إضافات مجمّع فيه قطع بوتيك — لا يُعرف منه أي إضافة رُدّت. أرجِعه بإلغاء طلبه.',
                  R.m(['d', R.at($line, 'description')])
                )
              : null,
          ]
        )
      }
      $addon = await R.call(
        R.call(OrderItemAddon.query().where('order_item_id', R.prop($item, 'id')), 'where', [
          'addon_id',
          R.at($line, 'addon_id'),
        ]),
        'first',
        []
      )
      $rows = R.t($addon)
        ? await R.call(
            R.call(
              R.call(BoutiquePartialReturns.liveDues($invoice), 'where', [
                'order_item_addon_id',
                R.prop($addon, 'id'),
              ]),
              'orderBy',
              ['id']
            ),
            'get',
            []
          )
        : F.collect()
    }
    L7: for (const [, v7] of R.each($rows)) {
      $r = v7
      $pieces = R.put(
        $pieces,
        [R.NEXT],
        R.m(
          ['due', R.int(R.prop($r, 'id'))],
          ['kind', 'component'],
          ['name', R.s(R.prop($r, 'product_name'))],
          ['boutique', R.prop($r, 'boutique_name')],
          ['per_unit', F.round(R.num(R.prop($r, 'unit_quantity')), 3)],
          ['settled', R.prop($r, 'boutique_settlement_id') != null]
        )
      )
    }
    if (R.same($pieces, R.l())) {
      return R.m(['pieces', R.l()], ['refused', null])
    }
    $policy ??= await BoutiquePartialReturns.policy(R.int(R.prop($invoice, 'business_id')))
    if (
      !R.t(BoutiquePartialReturns.returnsOn($policy)) ||
      !R.t(Boutiques.hosts(await Business.query().find(R.prop($invoice, 'business_id'))))
    ) {
      return R.m(
        ['pieces', R.cp($pieces)],
        [
          'refused',
          F.__(
            '«:d» فيه قطعة بوتيك من طلب — لا تُرجَع بإشعار: الإشعار لا يسأل أعادت القطعة إلى الرف، ولا يعكس مستحق صاحبها. أرجِعها بإلغاء طلبها فيُسأل عن كل قطعة.',
            R.m(['d', R.at($line, 'description')])
          ),
        ]
      )
    }
    $unsettled = await R.call(F.collect(R.cp($pieces)), 'first', [
      ($p: any): any => R.at($p, 'kind') === 'standalone' && !R.t(R.at($p, 'settled')),
    ])
    if ($unsettled != null && !R.t(BoutiquePartialReturns.nettingOn($policy))) {
      return R.m(
        ['pieces', R.cp($pieces)],
        [
          'refused',
          F.__(
            '«:d» قطعة بوتيك لم تحملها ورقة تسوية بعد — وخصم مرتجعها من ورقتها القادمة سياسة محاسبية مطفأة لهذا المتجر، فلا تُرجَع بإشعار الآن. أرجِعها بإلغاء طلبها، أو بعد صدور ورقتها.',
            R.m(['d', R.at($line, 'description')])
          ),
        ]
      )
    }
    return R.m(['pieces', R.cp($pieces)], ['refused', null])
  }

  static async plan(
    $invoice: any,
    $line: any,
    $quantity: any,
    $given: any,
    $policy: any = null
  ): Promise<any> {
    let $found: any,
      $known: any,
      $rows: any,
      $p: any,
      $want: any,
      $g: any,
      $back: any,
      $damaged: any,
      $lost: any
    $quantity = R.num($quantity)
    $found = await BoutiquePartialReturns.piecesOf($invoice, $line, $policy)
    if (R.at($found, 'refused') != null) {
      R.raise(ValidationException.withMessages(R.m(['lines', R.at($found, 'refused')])))
    }
    if (R.same(R.at($found, 'pieces'), R.l())) {
      return null
    }
    $given = R.call(F.collect(F.is_array($given) ? $given : R.l()), 'keyBy', [
      ($g: any): any => R.s(R.at($g, 'due') ?? ''),
    ])
    $known = R.call(
      R.call(F.collect(R.at($found, 'pieces')), 'map', [
        ($p: any): any => R.s(R.at($p, 'due') ?? ''),
      ]),
      'all',
      []
    )
    if (R.t(R.call(R.call(R.call($given, 'keys', []), 'diff', [$known]), 'isNotEmpty', []))) {
      R.raise(ValidationException.withMessages(R.m(['lines', F.__('قطعة ليست في هذا البند.')])))
    }
    $rows = R.l()
    L8: for (const [, v8] of R.each(R.at($found, 'pieces'))) {
      $p = v8
      $want = R.num($quantity) * R.num(R.at($p, 'per_unit'))
      if (F.abs(R.num($want) - F.round($want)) > 0.0005) {
        R.raise(
          ValidationException.withMessages(
            R.m([
              'lines',
              F.__(
                '«:n»: الكمية المُرجَعة لا تقابل عددًا صحيحًا من القطع.',
                R.m(['n', R.at($p, 'name')])
              ),
            ])
          )
        )
      }
      $want = R.int(F.round($want))
      $g = await R.call($given, 'get', [R.s(R.at($p, 'due') ?? ''), R.l()])
      $back = R.int(R.at($g, 'back') ?? 0)
      $damaged = R.int(R.at($g, 'damaged') ?? 0)
      $lost = R.int(R.at($g, 'lost') ?? 0)
      if (
        R.cmp($back, 0) < 0 ||
        R.cmp($damaged, 0) < 0 ||
        R.cmp($lost, 0) < 0 ||
        !R.same(R.add(R.add($back, $damaged), $lost), $want)
      ) {
        R.raise(
          ValidationException.withMessages(
            R.m([
              'lines',
              F.__(
                '«:n»: حدّد حال كل قطعة — عادت أو تلفت أو لم تعد — ومجموعها :q.',
                R.m(['n', R.at($p, 'name')], ['q', $want])
              ),
            ])
          )
        )
      }
      $rows = R.put(
        $rows,
        [R.NEXT],
        R.m(
          ['due', R.at($p, 'due')],
          ['kind', R.at($p, 'kind')],
          ['name', R.at($p, 'name')],
          ['boutique', R.at($p, 'boutique')],
          ['pieces', $want],
          ['back', $back],
          ['damaged', $damaged],
          ['lost', $lost]
        )
      )
    }
    return $rows
  }

  static async policy($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    return await AccountingPolicies.snapshot(
      $businessId,
      R.l(BoutiquePartialReturns.POLICY, BoutiquePartialReturns.NETTING)
    )
  }

  static async returnableByLines($invoice: any): Promise<any> {
    let $policy: any
    if (!R.t(await InvoiceLoyalty.returnRulesOn(R.int(R.prop($invoice, 'business_id'))))) {
      return false
    }
    $policy = await BoutiquePartialReturns.policy(R.int(R.prop($invoice, 'business_id')))
    return await R.call(
      F.collect(R.at(await CustomerInvoiceEdits.state($invoice), 'lines')),
      'contains',
      [
        async ($l: any) => {
          let $p: any
          $p = await BoutiquePartialReturns.piecesOf($invoice, $l, $policy)
          return !R.same(R.at($p, 'pieces'), R.l()) && R.at($p, 'refused') == null
        },
      ]
    )
  }

  static async returnedBefore($item: any): Promise<any> {
    let $bid: any, $netted: any, $after: any
    $bid = R.int(
      await R.call(Order.query().whereKey(R.prop($item, 'order_id')), 'value', ['business_id'])
    )
    $netted = R.int(
      R.at(
        R.at(
          await BoutiqueMoney.netted($bid, R.l(R.int(R.prop($item, 'id')))),
          R.int(R.prop($item, 'id'))
        ),
        'quantity'
      ) ?? 0
    )
    $after = R.num(
      await R.call(
        R.call(
          R.call(BoutiqueReturn.query().where('business_id', $bid), 'where', [
            'order_item_id',
            R.prop($item, 'id'),
          ]),
          'where',
          ['source', BoutiqueReturn.CREDIT_NOTE]
        ),
        'sum',
        ['quantity']
      )
    )
    return R.add($netted, R.int(F.round($after)))
  }

  static returnsOn($policy: any): any {
    return (R.at($policy, BoutiquePartialReturns.POLICY) ?? null) != null
  }
}
R.register(BoutiquePartialReturns)
