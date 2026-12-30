// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { TillRedemption } from './TillRedemption.js'
import { OrderEdit } from './OrderEdit.js'
import { Activity } from '../../../invoices/generated/classes/Activity.js'
import { Setting } from '../../../invoices/generated/classes/Setting.js'
import { Product } from '../../../invoices/generated/classes/Product.js'
import { Stock } from '../../../invoices/generated/classes/Stock.js'
import { NotesAndEdits } from './NotesAndEdits.js'
import { Order } from './Order.js'
import { PaymentMethods } from './PaymentMethods.js'
import { CustomerInvoice } from '../../../invoices/generated/classes/CustomerInvoice.js'
import { GiftCardProduct } from '../../../invoices/generated/classes/GiftCardProduct.js'
import { Vat } from '../../../invoices/generated/classes/Vat.js'
import { OrderItem } from './OrderItem.js'
import { OrderStatus } from './OrderStatus.js'
import { BilledOrderCancel } from './BilledOrderCancel.js'
import { StockLedger } from '../../../invoices/generated/classes/StockLedger.js'
import { Coupon } from './Coupon.js'
import { Business } from '../../../invoices/generated/classes/Business.js'
import { PosCashier } from '../../../invoices/generated/classes/PosCashier.js'
import { Ledger } from './Ledger.js'
import { Books } from './Books.js'
import { Transaction } from './Transaction.js'
import { BoutiqueDues } from './BoutiqueDues.js'
import { CustomerInvoices } from './CustomerInvoices.js'
import { BoutiqueReturns } from './BoutiqueReturns.js'
import { Recipe } from '../../../invoices/generated/classes/Recipe.js'
import { Addon } from '../../../invoices/generated/classes/Addon.js'
import { AddonStock } from './AddonStock.js'
import { ProductVariant } from '../../../invoices/generated/classes/ProductVariant.js'
import { BranchStock } from '../../../invoices/generated/classes/BranchStock.js'
import { InventoryMovement } from '../../../invoices/generated/classes/InventoryMovement.js'
import { SaleLines } from './SaleLines.js'
import { SalesChannel } from '../../../invoices/generated/classes/SalesChannel.js'
import { CouponLimits } from './CouponLimits.js'
import { BoutiquePartialReturns } from '../../../invoices/generated/classes/BoutiquePartialReturns.js'
import { BoutiqueMovements } from './BoutiqueMovements.js'
import { BoutiqueSaleAccrual } from './BoutiqueSaleAccrual.js'
import { OrderLineRemovals } from './OrderLineRemovals.js'
import { OrderLineRemoval } from './OrderLineRemoval.js'
import { Customer } from '../../../invoices/generated/classes/Customer.js'
import { EarnedPointsOnReturn } from './EarnedPointsOnReturn.js'
import { PointTransaction } from './PointTransaction.js'
import { OrderItemAddon } from './OrderItemAddon.js'
import { Bank } from '../../../invoices/generated/classes/Bank.js'
import { Baisa } from '../../../invoices/generated/classes/Baisa.js'
import { VatLines } from './VatLines.js'
import { Boutiques } from './Boutiques.js'
import { R, F, DB, RuntimeException, Carbon, Box } from '../../render/runtime.js'

import { orderCancelled, orderMark, reviews } from '../../../finance/support/vat_returns.js'
import { ctx } from '../../../pdf/runtime/ctx.js'
export class OrderCorrection {
  static fqcn = 'App\\Support\\OrderCorrection'
  static get SETTLES(): any {
    return R.once(this, 'SETTLES', () =>
      R.l(
        OrderCorrection.SETTLE_COLLECTED,
        OrderCorrection.SETTLE_DUE,
        OrderCorrection.SETTLE_REFUNDED
      )
    )
  }
  static get SETTLE_COLLECTED(): any {
    return R.once(this, 'SETTLE_COLLECTED', () => 'collected')
  }
  static get SETTLE_REFUNDED(): any {
    return R.once(this, 'SETTLE_REFUNDED', () => 'refunded')
  }
  static get SETTLE_DUE(): any {
    return R.once(this, 'SETTLE_DUE', () => 'due')
  }
  static get REFUND_SOURCE(): any {
    return R.once(this, 'REFUND_SOURCE', () => 'ردّ فرق فاتورة')
  }
  static get BALANCE_SOURCE(): any {
    return R.once(this, 'BALANCE_SOURCE', () => 'تحصيل متبقّي')
  }

  static async absorb($order: any, $before: any): Promise<any> {
    let $due: any, $drop: any, $left: any
    $before = R.num($before)
    $due = R.num(R.prop($order, 'balance_due'))
    if (R.cmp($due, 0) <= 0) {
      return null
    }
    $drop = F.max(0, R.num($before) - R.num(R.prop($order, 'total')))
    $left = F.round(F.min(F.max(0, R.num($due) - R.num($drop)), R.num(R.prop($order, 'total'))), 3)
    if (!R.same($left, F.round($due, 3))) {
      await R.call($order, 'update', [R.m(['balance_due', $left])])
    }
  }

  static async addLine(
    $order: any,
    $wanted: any,
    $reason: any,
    $settle: any = null,
    $method: any = null
  ): Promise<any> {
    $reason = R.s($reason)
    if ($settle != null) $settle = R.s($settle)
    if ($method != null) $method = R.s($method)
    await OrderCorrection.assertLinesMayChange($order)
    $method = await OrderCorrection.settleMethod($order, $settle, $method)
    return await DB.transaction(
      (
        ($order$0: any): any =>
        async () => {
          let $totalBefore: any, $item: any, $settlement: any, $edit: any
          let $order: any = R.cp($order$0)
          $order = await OrderCorrection.lockOrder($order)
          await TillRedemption.pin($order)
          $totalBefore = R.num(R.prop($order, 'total'))
          $item = await OrderCorrection.writeLine(
            $order,
            await OrderCorrection.priceOne($order, $wanted)
          )
          await OrderCorrection.takeStock($order, $item)
          await OrderCorrection.recompute(await R.call($order, 'fresh', ['items']))
          await R.call($order, 'refresh', [])
          $settlement = await OrderCorrection.settleDifference(
            $order,
            $totalBefore,
            $settle,
            $method
          )
          await OrderCorrection.syncTransaction($order)
          await OrderCorrection.syncBooks($order, $reason)
          await OrderCorrection.syncLoyalty($order)
          await OrderCorrection.recordSettlement($order, $settlement, $reason)
          $edit = await OrderCorrection.trace(
            $order,
            OrderEdit.ADD_LINE,
            await R.call($item, 'displayName', []),
            $totalBefore,
            $reason,
            R.m(
              ['order_item_id', R.prop($item, 'id')],
              ['qty_before', 0],
              ['qty_after', R.int(R.prop($item, 'quantity'))],
              ['value_after', await OrderCorrection.describe($item)]
            )
          )
          await Activity.log(
            'updated',
            'أضاف «' +
              R.s(await R.call($item, 'displayName', [])) +
              '» ×' +
              R.s(R.prop($item, 'quantity')) +
              ' إلى الفاتورة ' +
              R.s(R.prop($order, 'number')) +
              ' — ' +
              R.s($reason),
            R.m(['subject_id', R.prop($order, 'id')], ['subject_type', 'order'])
          )
          return $edit
        }
      )(R.cp($order))
    )
  }

  static async assertAvailable($order: any, $needed: any, $branchId: any): Promise<any> {
    let $allowsNegative: any, $products: any, $resolve: any, $pid: any, $want: any, $p: any
    if ($branchId != null) $branchId = R.int($branchId)
    $allowsNegative =
      R.s(
        (await R.call(
          R.call(Setting.query().where('business_id', R.prop($order, 'business_id')), 'where', [
            'key',
            'allow_negative_stock',
          ]),
          'value',
          ['value']
        )) ?? '0'
      ) === '1'
    if (R.t($allowsNegative) || !R.t($needed)) {
      return null
    }
    $products = R.call(
      await R.call(
        R.call(Product.query().where('business_id', R.prop($order, 'business_id')), 'whereIn', [
          'id',
          F.array_keys($needed),
        ]),
        'get',
        []
      ),
      'keyBy',
      ['id']
    )
    $resolve = await Stock.availabilityResolver(
      R.int(R.prop($order, 'business_id')),
      $branchId,
      F.array_keys($needed),
      true
    )
    L1: for (const [k1, v1] of R.each($needed)) {
      $pid = k1
      $want = v1
      $p = await R.call($products, 'get', [$pid])
      if (!R.t($p) || !R.t(R.call($p, 'tracksStock', []))) {
        continue L1
      }
      if (R.cmp($resolve($pid, R.int(R.prop($p, 'quantity'))), $want) < 0) {
        R.raise(
          new RuntimeException(
            F.__(
              ':name — المتوفر :have والمطلوب :want',
              R.m(
                ['name', R.prop($p, 'name')],
                ['have', $resolve($pid, R.int(R.prop($p, 'quantity')))],
                ['want', $want]
              )
            )
          )
        )
      }
    }
  }

  static async assertFeatureOn($order: any): Promise<any> {
    if (!R.t(await NotesAndEdits.on(R.int(R.prop($order, 'business_id'))))) {
      R.raise(new RuntimeException(F.__('تعديل أصناف الفاتورة غير متاح في هذا النشاط.')))
    }
  }

  static async assertLinesMayChange($order: any): Promise<any> {
    await OrderCorrection.assertFeatureOn($order)
    if (R.same(R.prop($order, 'status'), Order.CANCELLED)) {
      R.raise(new RuntimeException(F.__('الفاتورة ملغاة — لا تُعدَّل.')))
    }
    OrderCorrection.assertSameDay($order)
    await OrderCorrection.assertNotFiled($order)
    await OrderCorrection.assertTaxStands($order)
    await OrderCorrection.assertNotBilled($order)
  }

  static async assertMethodAllowed($order: any, $method: any): Promise<any> {
    let $allowed: any
    if ($method != null) $method = R.s($method)
    $allowed = PaymentMethods.enabled(
      R.call(
        await R.call(Setting.query().where('business_id', R.prop($order, 'business_id')), 'pluck', [
          'value',
          'key',
        ]),
        'all',
        []
      )
    )
    if ($method == null || !F.in_array($method, $allowed, true)) {
      R.raise(new RuntimeException(F.__('وسيلة دفع غير مأذون بها في هذا المتجر.')))
    }
  }

  static async assertNotBilled($order: any): Promise<any> {
    if (
      R.t(
        await R.call(
          R.call(R.call($order, 'customerInvoices', []), 'where', [
            'status',
            '!=',
            CustomerInvoice.CANCELLED,
          ]),
          'exists',
          []
        )
      )
    ) {
      R.raise(
        new RuntimeException(
          F.__('صدرت لهذا الطلب فاتورة عميل — صحّحها بإشعار دائن لا بتعديل البنود.')
        )
      )
    }
  }

  static async assertNotCardLine($order: any, $item: any): Promise<any> {
    if (R.t(await GiftCardProduct.cardLine($item, $order))) {
      R.raise(new RuntimeException(F.__('هذا بند كرت هدية — رسالته تُعدَّل من تفاصيل الطلب.')))
    }
  }

  static async assertNotFiled($order: any): Promise<any> {
    let $soldOn: any
    $soldOn = R.prop($order, 'ordered_at') ?? R.prop($order, 'created_at')
    if (!R.t(await Vat.isFiled(R.int(R.prop($order, 'business_id')), $soldOn))) {
      return null
    }
    R.raise(
      new RuntimeException(
        F.__(
          'هذه الفاتورة داخلةٌ في إقرارٍ ضريبيّ قُدِّم في :date — لا تُلغى. وتصحيحُها يكون بإشعارِ دائنٍ في فترةٍ مفتوحة.',
          R.m([
            'date',
            R.call(
              F.optional(await Vat.filedThrough(R.int(R.prop($order, 'business_id')))),
              'format',
              ['Y-m-d']
            ),
          ])
        )
      )
    )
  }

  static async assertNotOnBoutiqueSheet($order: any, $item: any = null): Promise<any> {
    let $settled: any
    $settled = await R.call(
      R.call(
        R.call(
          R.call(
            R.call(
              R.call(OrderItem.query(), 'join', [
                'boutique_settlements as s',
                's.id',
                '=',
                'order_items.boutique_settlement_id',
              ]),
              'where',
              ['order_items.order_id', R.prop($order, 'id')]
            ),
            'when',
            [$item, ($q: any): any => R.call($q, 'where', ['order_items.id', R.prop($item, 'id')])]
          ),
          'whereNotNull',
          ['order_items.boutique_id']
        ),
        'orderBy',
        ['order_items.id']
      ),
      'first',
      [R.l('order_items.name', 's.number')]
    )
    if ($settled == null) {
      return null
    }
    R.raise(
      new RuntimeException(
        F.__(
          'بند «:item» في ورقة تسوية البوتيك :number — لا تُزاد كمّيّتُه ولا يُستبدل بعد صدورها. أضف القطعة بندًا جديدًا، وإنقاصُه أو إلغاءُ الطلب يُكتب إشعارَ مرتجعٍ مرتبطًا بالورقة.',
          R.m(['item', R.prop($settled, 'name')], ['number', R.prop($settled, 'number')])
        )
      )
    )
  }

  static assertPaidAtSaleStands($order: any): any {
    if (R.cmp(OrderCorrection.paidAtSale($order), -0.0005) < 0) {
      R.raise(
        new RuntimeException(
          F.__(
            'حُصِّل على هذه الفاتورة بعد البيع، وهذا التخفيض يتجاوز ما دُفع فيها — صحّحها بالاستبدال مع ردّ الفرق.'
          )
        )
      )
    }
  }

  static assertSameDay($order: any): any {
    let $soldOn: any
    $soldOn = R.prop($order, 'ordered_at') ?? R.prop($order, 'created_at')
    if (!R.t($soldOn)) {
      R.raise(
        new RuntimeException(
          F.__('لا يُعرف تاريخ هذه الفاتورة — لا تُصحَّح. وإن لزم إلغاؤها فذلك بابٌ آخر.')
        )
      )
    }
    if (!R.t(R.call(Carbon.parse($soldOn), 'isSameDay', [F.now()]))) {
      R.raise(
        new RuntimeException(
          F.__(
            'انتهى يومُ هذه الفاتورة فأُقفلت — التصحيح في يوم البيع وحده. وما بعده إلغاءٌ كامل لا تعديلٌ في الأصل.'
          )
        )
      )
    }
  }

  static async assertTaxStands($order: any): Promise<any> {
    let _t1: any, $now: any, $sold: any
    ;((_t1 = await DB.transaction(async () => {
      let $current: any
      $current =
        (await R.call(
          R.call(Order.query().whereKey(R.prop($order, 'id')), 'lockForUpdate', []),
          'first',
          []
        )) ?? $order
      return R.l(
        R.at(
          await OrderCorrection.totals(
            $current,
            await R.call(R.call($current, 'items', []), 'get', [])
          ),
          'tax'
        ),
        F.round(R.num(R.prop($current, 'tax')), 3)
      )
    })),
      ($now = R.at(_t1, 0)),
      ($sold = R.at(_t1, 1)),
      _t1)
    if (F.abs(R.num($now) - R.num($sold)) < 0.0005) {
      return null
    }
    R.raise(
      new RuntimeException(
        F.__(
          'تغيّر إعداد الضريبة منذ بيعت هذه الفاتورة، وتصحيحُ بندٍ فيها يُعيد حسابَ ضريبتها كلِّها بإعداد اليوم فتتغيّر ضريبةُ ما لم يُصحَّح. لا تُصحَّح بنودُها — ويبقى إلغاؤها كاملةً وبيعُها من جديد.'
        )
      )
    )
  }

  static async cancel(
    $order: any,
    $reason: any = null,
    $boutiqueReturned: any = null,
    $boutiqueLines: any = null
  ): Promise<any> {
    let $why: any
    if ($reason != null) $reason = R.s($reason)
    // Node وحدَه (finance/support/vat_returns.ts): حيث تُراجع الضريبةُ لا يُمنع إلغاءُ طلبٍ دخل إقرارًا قُدّم؛ القيدُ بيومه، وشهرُ الإقرار لا يتغيّر
    const $vat = await reviews({ one: async (sql, v) => (await ctx().db.query(sql, v)).rows[0] ?? null }, R.int(R.prop($order, 'business_id')))
    if (!$vat) await OrderCorrection.assertNotFiled($order)
    if (R.same(R.prop($order, 'status'), OrderStatus.CANCELLED)) {
      return null
    }
    if (R.t(($why = await BilledOrderCancel.refusal($order)))) {
      R.raise(new RuntimeException($why))
    }
    await DB.transaction(async () => {
      let $fresh: any,
        $leftShop: any,
        $totalBefore: any,
        $gather: any,
        $item: any,
        _t1c1: any,
        _t2c1: any,
        _t3c1: any,
        _t4c1: any,
        $edit: any,
        _t5c1: any,
        _t6c1: any
      $fresh = await R.call(
        R.call(Order.query().whereKey(R.prop($order, 'id')), 'lockForUpdate', []),
        'first',
        []
      )
      if (!R.t($fresh) || R.same(R.prop($fresh, 'status'), OrderStatus.CANCELLED)) {
        return null
      }
      $leftShop = R.call($fresh, 'hasLeftShop', [])
      $totalBefore = R.num(R.prop($fresh, 'total'))
      await R.call($order, 'loadMissing', ['items.addons.addon', 'items.components'])
      await StockLedger.lockShelves(
        R.int(R.prop($order, 'business_id')),
        await OrderCorrection.shelvesOf($order, await R.prop($order, 'items'))
      )
      if (F.filled(R.prop($order, 'coupon_code'))) {
        await R.call(
          R.call(
            R.call(Coupon.query().where('business_id', R.prop($order, 'business_id')), 'where', [
              'code',
              R.prop($order, 'coupon_code'),
            ]),
            'lockForUpdate',
            []
          ),
          'get',
          []
        )
      }
      await R.call(
        R.call(Business.query().whereKey(R.prop($order, 'business_id')), 'lockForUpdate', []),
        'first',
        []
      )
      $gather = new Box(R.m(['recipe', R.l()], ['addon', R.l()]))
      L2: for (const [, v2] of R.each(await R.prop($order, 'items'))) {
        $item = v2
        await OrderCorrection.moveStock($order, $item, R.int(R.prop($item, 'quantity')), $gather)
        await OrderCorrection.releaseAddons($order, $item, $gather)
      }
      await OrderCorrection.returnGathered($order, $gather)
      await OrderCorrection.releaseCoupon($order)
      await OrderCorrection.reverseLoyalty($fresh)
      await BilledOrderCancel.assertUnderLock($fresh)
      await R.call(
        await R.call(
          R.call(
            R.call(Transaction.query().where('order_id', R.prop($order, 'id')), 'whereIn', [
              'kind',
              Transaction.SETTLEMENT_KINDS,
            ]),
            'orderBy',
            ['id']
          ),
          'get',
          []
        ),
        'each',
        [
          async ($t: any) =>
            await R.call(await Books.liveEntriesFor($t), 'each', [
              async ($e: any) => {
                let _t1c3: any
                return await Ledger.reverse(
                  $e,
                  null,
                  (await PosCashier.id()) ?? R.call(F.auth(), 'id', []),
                  R.t((_t1c3 = $reason)) ? _t1c3 : F.__('إلغاء الطلب')
                )
              },
            ]),
        ]
      )
      await R.call(Transaction.query().where('order_id', R.prop($order, 'id')), 'delete', [])
      const $mark = $vat ? await orderMark(ctx().db, ctx().locale, R.int(R.prop($fresh, 'business_id'))) : null
      await BoutiqueDues.cancel(
        $fresh,
        R.t((_t1c1 = $reason)) ? _t1c1 : F.__('إلغاء الطلب'),
        $boutiqueReturned
      )
      await Books.unpostSale(
        $fresh,
        (await PosCashier.id()) ?? R.call(F.auth(), 'id', []),
        R.t((_t2c1 = $reason)) ? _t2c1 : F.__('إلغاء الطلب'),
        true
      )
      await R.call($order, 'update', [R.m(['status', OrderStatus.CANCELLED])])
      await CustomerInvoices.onOrderCancelled(
        $fresh,
        (await PosCashier.id()) ?? R.call(F.auth(), 'id', []),
        R.t((_t3c1 = $reason)) ? _t3c1 : null
      )
      $edit = await OrderEdit.query().create(
        R.m(
          ['business_id', R.prop($order, 'business_id')],
          ['order_id', R.prop($order, 'id')],
          ['order_item_id', null],
          ['kind', OrderEdit.CANCEL],
          ['subject', R.prop($order, 'number')],
          ['order_total_before', $totalBefore],
          ['order_total_after', $totalBefore],
          ['reason', R.t((_t4c1 = $reason)) ? _t4c1 : F.__('إلغاء الطلب')],
          ['user_id', (await PosCashier.id()) ?? R.call(F.auth(), 'id', [])],
          [
            'employee_name',
            (await PosCashier.name()) ?? R.prop(R.call(F.auth(), 'user', []), 'name'),
          ]
        )
      )
      await Activity.log(
        'deleted',
        'أُلغي الطلب ' +
          R.s(R.prop($order, 'number')) +
          ' بقيمة ' +
          R.s($totalBefore) +
          R.s(R.t($reason) ? ' — ' + R.s($reason) : '') +
          ' — أُلغي أثره المالي',
        R.m(['subject_id', R.prop($order, 'id')], ['subject_type', 'order'])
      )
      await BoutiqueReturns.onCancel(
        $fresh,
        $boutiqueLines,
        R.t((_t5c1 = $reason)) ? _t5c1 : F.__('إلغاء الطلب'),
        R.int(R.prop($edit, 'id'))
      )
      await BoutiqueReturns.onCancelBeforeSheet(
        $fresh,
        $boutiqueLines,
        $leftShop,
        R.t((_t6c1 = $reason)) ? _t6c1 : F.__('إلغاء الطلب'),
        R.int(R.prop($edit, 'id'))
      )
      await orderCancelled(ctx().db, ctx().locale, R.int(R.prop($fresh, 'business_id')), R.int(R.prop($fresh, 'id')), $mark, R.t($leftShop), R.call(F.auth(), 'id', []))
    })
  }

  static clip($text: any): any {
    if ($text != null) $text = R.s($text)
    return $text == null ? null : F.mb_substr($text, 0, 255)
  }

  static async collect($order: any, $amount: any, $method: any, $reason: any): Promise<any> {
    let $edit: any
    $amount = R.num($amount)
    $method = R.s($method)
    $reason = R.s($reason)
    await R.call($order, 'update', [
      R.m(
        [
          'balance_due',
          F.round(F.max(0, R.num(R.prop($order, 'balance_due')) - R.num($amount)), 3),
        ],
        ['paid_after_sale', F.round(R.add(R.num(R.prop($order, 'paid_after_sale')), $amount), 3)]
      ),
    ])
    await OrderCorrection.settlementRow(
      $order,
      Transaction.ORDER_BALANCE,
      $amount,
      $method,
      R.s(F.__('تحصيل متبقّي الفاتورة ')) + R.s(R.prop($order, 'number')),
      R.l(
        R.m(['account', await OrderCorrection.sideFor($order, $method)], ['debit', $amount]),
        R.m(['account', 'receivable'], ['credit', $amount])
      )
    )
    $edit = await OrderCorrection.trace(
      $order,
      OrderEdit.COLLECT,
      R.prop($order, 'number'),
      R.num(R.prop($order, 'total')),
      $reason,
      R.m(['value_before', R.s($amount)], ['value_after', $method])
    )
    await Activity.log(
      'updated',
      'حصّل متبقّي الفاتورة ' +
        R.s(R.prop($order, 'number')) +
        ' (' +
        R.s($amount) +
        ') — ' +
        R.s($method),
      R.m(['subject_id', R.prop($order, 'id')], ['subject_type', 'order'])
    )
    return $edit
  }

  static async collectBalance($order: any, $method: any, $reason: any): Promise<any> {
    $method = R.s($method)
    $reason = R.s($reason)
    await OrderCorrection.assertFeatureOn($order)
    if (R.same(R.prop($order, 'status'), Order.CANCELLED)) {
      R.raise(new RuntimeException(F.__('الفاتورة ملغاة — لا تُعدَّل.')))
    }
    await OrderCorrection.assertMethodAllowed($order, $method)
    return await DB.transaction(
      (
        ($order$0: any): any =>
        async () => {
          let $amount: any
          let $order: any = R.cp($order$0)
          $order = await OrderCorrection.lockOrder($order)
          $amount = F.round(R.num(R.prop($order, 'balance_due')), 3)
          if (R.cmp($amount, 0) <= 0) {
            R.raise(new RuntimeException(F.__('لا متبقّي على هذه الفاتورة.')))
          }
          return await OrderCorrection.collect($order, $amount, $method, $reason)
        }
      )(R.cp($order))
    )
  }

  static async describe($item: any): Promise<any> {
    let $addons: any
    await R.call($item, 'loadMissing', ['addons'])
    $addons = R.call(
      R.call(await R.prop($item, 'addons'), 'map', [
        ($a: any): any => R.s(R.prop($a, 'name')) + ' ×' + R.s(R.prop($a, 'quantity')),
      ]),
      'implode',
      ['، ']
    )
    return (
      OrderCorrection.clip(
        R.s(await R.call($item, 'displayName', [])) +
          ' ×' +
          R.s(R.prop($item, 'quantity')) +
          R.s($addons !== '' ? ' + ' + R.s($addons) : '')
      ) ?? ''
    )
  }

  static async legacyTax(
    $items: any,
    $products: any,
    $bid: any,
    $gross: any,
    $discount: any,
    $inclusive: any
  ): Promise<any> {
    let $tax: any, $i: any, $net: any, $taxable: any, $rate: any
    $bid = R.int($bid)
    $gross = R.num($gross)
    $discount = R.num($discount)
    $inclusive = R.t($inclusive)
    $tax = 0
    L3: for (const [, v3] of R.each($items)) {
      $i = v3
      $net =
        R.num(R.prop($i, 'price')) * R.int(R.prop($i, 'quantity')) +
        R.num(R.prop($i, 'addons_total'))
      $taxable = R.num($net) - R.num($discount) * R.div(R.num($net), R.num($gross))
      $rate = await Vat.rateFor(await R.call($products, 'get', [R.prop($i, 'product_id')]), $bid)
      $tax = R.add(
        $tax,
        R.t($inclusive)
          ? R.div(R.num($taxable) * R.num($rate), R.num(R.add(100, $rate)))
          : R.div(R.num($taxable) * R.num($rate), 100)
      )
    }
    return F.round(R.cp($tax), 3)
  }

  static async lockOrder($order: any): Promise<any> {
    let $locked: any
    $locked = await R.call(
      R.call(
        R.call(Order.query().whereKey(R.prop($order, 'id')), 'where', [
          'business_id',
          R.prop($order, 'business_id'),
        ]),
        'lockForUpdate',
        []
      ),
      'first',
      []
    )
    if (!R.t($locked) || R.same(R.prop($locked, 'status'), Order.CANCELLED)) {
      R.raise(new RuntimeException(F.__('الفاتورة ملغاة — لا تُعدَّل.')))
    }
    return $locked
  }

  static async moveArrangement($order: any, $item: any, $delta: any): Promise<any> {
    let $lines: any, $all: any, $keep: any, $c: any, $pid: any, $q: any, $units: any, $n: any
    $delta = R.int($delta)
    await R.call($item, 'loadMissing', ['components'])
    $lines = R.int(F.abs($delta))
    $all = R.l()
    $keep = R.l()
    L4: for (const [, v4] of R.each(await R.prop($item, 'components'))) {
      $c = v4
      $pid = R.int(R.prop($c, 'product_id'))
      $q = R.num(R.prop($c, 'quantity')) * R.num($lines)
      if (R.cmp($pid, 1) < 0 || R.cmp($q, 0) <= 0) {
        continue L4
      }
      $all = R.put($all, [$pid], R.cp(R.add(R.at($all, $pid) ?? 0, $q)))
      if (!R.t(R.prop($c, 'restockable'))) {
        $keep = R.put($keep, [$pid], R.cp(R.add(R.at($keep, $pid) ?? 0, $q)))
      }
    }
    $units = R.l()
    L5: for (const [k5, v5] of R.each($all)) {
      $pid = k5
      $q = v5
      $n =
        R.cmp($delta, 0) > 0
          ? R.num(Recipe.units($q)) - R.num(Recipe.units(R.at($keep, $pid) ?? 0))
          : Recipe.units($q)
      if (R.cmp($n, 0) > 0) {
        $units = R.put($units, [$pid], R.cp($n))
      }
    }
    if (!R.t($units)) {
      return null
    }
    if (R.cmp($delta, 0) < 0) {
      await OrderCorrection.assertAvailable($order, R.cp($units), R.prop($order, 'branch_id'))
      $units = R.cp(F.array_map(($n: any): any => -R.num($n), R.cp($units)))
    }
    await StockLedger.move(
      R.int(R.prop($order, 'business_id')),
      R.prop($order, 'branch_id'),
      R.cp($units),
      StockLedger.CORRECTION,
      (await PosCashier.name()) ?? R.prop(R.call(F.auth(), 'user', []), 'name'),
      R.prop($order, 'number')
    )
  }

  static async moveComponents(
    $order: any,
    $product: any,
    $variant: any,
    $delta: any,
    $branchId: any,
    $gather: any = null
  ): Promise<any> {
    let $per: any, $pid: any, $q: any, $units: any
    $delta = R.int($delta)
    if ($branchId != null) $branchId = R.int($branchId)
    $per = await Recipe.consumptionFor($product, $variant, F.abs($delta))
    if ($gather != null && R.cmp($delta, 0) > 0) {
      L6: for (const [k6, v6] of R.each($per)) {
        $pid = k6
        $q = v6
        R.setProp(
          $gather,
          'v',
          R.put(
            R.cp(R.prop($gather, 'v')),
            ['recipe', $pid],
            R.cp(R.add(R.at(R.at(R.prop($gather, 'v'), 'recipe'), $pid) ?? 0, $q))
          )
        )
      }
      return null
    }
    $units = R.l()
    L7: for (const [k7, v7] of R.each($per)) {
      $pid = k7
      $q = v7
      $units = R.put(
        $units,
        [$pid],
        R.cp(R.num(Recipe.units($q)) * R.num(R.cmp($delta, 0) > 0 ? 1 : -1))
      )
    }
    if (!R.t($units)) {
      return null
    }
    if (R.cmp($delta, 0) < 0) {
      await OrderCorrection.assertAvailable($order, F.array_map('abs', R.cp($units)), $branchId)
    }
    await StockLedger.move(
      R.int(R.prop($order, 'business_id')),
      $branchId,
      R.cp($units),
      StockLedger.CORRECTION,
      (await PosCashier.name()) ?? R.prop(R.call(F.auth(), 'user', []), 'name'),
      R.prop($order, 'number')
    )
  }

  static async moveStandaloneAddon(
    $order: any,
    $item: any,
    $delta: any,
    $gather: any = null
  ): Promise<any> {
    let $addon: any, $pid: any, $each: any, $n: any
    $delta = R.int($delta)
    $addon = await R.call(
      Addon.query().where('business_id', R.prop($order, 'business_id')),
      'find',
      [R.prop($item, 'standalone_addon_id')]
    )
    $pid = R.int(R.prop($addon, 'inventory_product_id') ?? 0)
    if ($gather != null && R.cmp($delta, 0) > 0) {
      $each = R.t($addon) ? AddonStock.each($addon) : 0
      if (R.cmp($pid, 0) > 0 && R.cmp($each, 0) > 0) {
        R.setProp(
          $gather,
          'v',
          R.put(
            R.cp(R.prop($gather, 'v')),
            ['addon', $pid],
            R.cp(
              R.add(
                R.at(R.at(R.prop($gather, 'v'), 'addon'), $pid) ?? 0,
                R.num($each) * R.num($delta)
              )
            )
          )
        )
      }
      return null
    }
    $n = R.t($addon) ? Recipe.units(R.num(AddonStock.each($addon)) * F.abs($delta)) : 0
    if (R.cmp($pid, 1) < 0 || R.cmp($n, 0) <= 0) {
      return null
    }
    if (R.cmp($delta, 0) < 0) {
      await OrderCorrection.assertAvailable($order, R.m([$pid, $n]), R.prop($order, 'branch_id'))
    }
    await StockLedger.move(
      R.int(R.prop($order, 'business_id')),
      R.prop($order, 'branch_id'),
      R.m([$pid, R.cmp($delta, 0) > 0 ? $n : -R.num($n)]),
      StockLedger.CORRECTION,
      (await PosCashier.name()) ?? R.prop(R.call(F.auth(), 'user', []), 'name'),
      R.prop($order, 'number')
    )
  }

  static async moveStock($order: any, $item: any, $delta: any, $gather: any = null): Promise<any> {
    let $product: any,
      $branchId: any,
      $variant: any,
      $recipe: any,
      $allowsNegative: any,
      $resolve: any,
      $available: any
    $delta = R.int($delta)
    if ($delta === 0) {
      return null
    }
    if (R.t(R.call($item, 'isCustom', []))) {
      await OrderCorrection.moveArrangement($order, $item, $delta)
      return null
    }
    if (!R.t(R.prop($item, 'product_id')) && R.t(R.prop($item, 'standalone_addon_id'))) {
      await OrderCorrection.moveStandaloneAddon($order, $item, $delta, $gather)
      return null
    }
    if (!R.t(R.prop($item, 'product_id'))) {
      return null
    }
    $product = await R.call(
      R.call(
        Product.query().where('business_id', R.prop($order, 'business_id')),
        'lockForUpdate',
        []
      ),
      'find',
      [R.prop($item, 'product_id')]
    )
    if (!R.t($product)) {
      return null
    }
    $branchId = R.prop($order, 'branch_id')
    $variant = R.t(R.prop($item, 'variant_id'))
      ? await R.call(ProductVariant.query().withTrashed(), 'find', [R.prop($item, 'variant_id')])
      : null
    $recipe = await Recipe.forLine($product, $variant)
    if (R.t(R.call($recipe, 'isNotEmpty', []))) {
      await OrderCorrection.moveComponents($order, $product, $variant, $delta, $branchId, $gather)
      return null
    }
    if (!R.t(R.call($product, 'tracksStock', []))) {
      return null
    }
    if (R.cmp($delta, 0) < 0 && R.t(R.call($product, 'tracksStock', []))) {
      $allowsNegative =
        R.s(
          (await R.call(
            R.call(Setting.query().where('business_id', R.prop($order, 'business_id')), 'where', [
              'key',
              'allow_negative_stock',
            ]),
            'value',
            ['value']
          )) ?? '0'
        ) === '1'
      if (!R.t($allowsNegative)) {
        $resolve = await Stock.availabilityResolver(
          R.int(R.prop($order, 'business_id')),
          $branchId,
          R.l(R.prop($product, 'id')),
          true
        )
        $available = $resolve(R.prop($product, 'id'), R.int(R.prop($product, 'quantity')))
        if (R.cmp($available, F.abs($delta)) < 0) {
          R.raise(
            new RuntimeException(
              F.__(
                ':name — المتوفر :have والمطلوب :want',
                R.m(
                  ['name', R.prop($product, 'name')],
                  ['have', $available],
                  ['want', F.abs($delta)]
                )
              )
            )
          )
        }
      }
    }
    if (R.t($branchId)) {
      await BranchStock.ensureAllocated(
        R.prop($order, 'business_id'),
        R.prop($product, 'id'),
        R.int(R.prop($product, 'quantity'))
      )
    }
    await R.call($product, 'increment', ['quantity', $delta])
    if (R.t($branchId)) {
      await BranchStock.adjust(
        R.prop($order, 'business_id'),
        $branchId,
        R.prop($product, 'id'),
        $delta
      )
    }
    await InventoryMovement.query().create(
      R.m(
        ['business_id', R.prop($order, 'business_id')],
        ['branch_id', $branchId],
        ['product_id', R.prop($product, 'id')],
        ['product_name', R.prop($product, 'name')],
        ['sku', R.prop($product, 'sku')],
        ['type', 'تعديل فاتورة'],
        ['quantity', R.s(R.cmp($delta, 0) > 0 ? '+' : '') + R.s($delta)],
        ['employee_name', (await PosCashier.name()) ?? R.prop(R.call(F.auth(), 'user', []), 'name')]
      )
    )
  }

  static paidAtSale($order: any): any {
    return F.round(
      R.num(R.prop($order, 'total')) -
        R.num(R.prop($order, 'balance_due')) -
        R.num(R.prop($order, 'paid_after_sale')),
      3
    )
  }

  static async priceOne($order: any, $wanted: any): Promise<any> {
    let $productId: any, $qty: any, $note: any, $sale: any, $channel: any, $lines: any, $line: any
    $productId = R.int(R.at($wanted, 'product_id') ?? 0)
    $qty = R.int(R.at($wanted, 'qty') ?? 0)
    if (R.cmp($productId, 0) <= 0) {
      R.raise(new RuntimeException(F.__('اختر الصنف.')))
    }
    if (R.cmp($qty, 1) < 0 || R.cmp($qty, 9999) > 0) {
      R.raise(new RuntimeException(F.__('الكمية بين 1 و9999.')))
    }
    $note = F.trim(F.str_replace('\r\n', '\n', R.s(R.at($wanted, 'note') ?? '')))
    if (R.cmp(F.mb_strlen($note), NotesAndEdits.PRODUCT_NOTE_MAX) > 0) {
      R.raise(
        new RuntimeException(
          F.__('ملاحظة المنتج أطول من :max حرفًا.', R.m(['max', NotesAndEdits.PRODUCT_NOTE_MAX]))
        )
      )
    }
    $sale = new SaleLines(R.int(R.prop($order, 'business_id')))
    $channel = R.same(R.prop($order, 'channel'), SalesChannel.POS) ? SaleLines.POS : null
    $lines = await R.call($sale, 'priceItems', [
      R.l(
        R.m(
          ['id', $productId],
          [
            'variant_id',
            !!R.t(R.at($wanted, 'variant_id')) ? R.int(R.at($wanted, 'variant_id')) : null,
          ],
          ['qty', $qty],
          ['name', ''],
          ['note', $note === '' ? null : $note],
          [
            'addons',
            F.array_values(
              F.array_filter(
                R.arr(R.at($wanted, 'addons') ?? R.l()),
                ($a: any): any => R.int(R.at($a, 'qty') ?? 0) > 0
              )
            ),
          ]
        )
      ),
      $channel,
    ])
    $lines = await R.call($sale, 'lockShelves', [$lines, $channel])
    $line = R.at($lines, 0)
    if (R.t(R.prop(R.at($line, 'product'), 'is_gift_card'))) {
      R.raise(
        new RuntimeException(F.__('كرت الهدية لا يُضاف بتعديل الفاتورة — يُباع من صفحته برسالته.'))
      )
    }
    return $line
  }

  static async recompute($order: any): Promise<any> {
    let $pointsBefore: any
    $pointsBefore = R.int(R.prop($order, 'redeemed_points'))
    await R.call($order, 'update', [
      await OrderCorrection.totals($order, await R.prop($order, 'items')),
    ])
    await TillRedemption.giveBack($order, $pointsBefore)
  }

  static async recordSettlement($order: any, $settlement: any, $reason: any): Promise<any> {
    $reason = R.s($reason)
    if ($settlement == null) {
      return null
    }
    R.same(R.at($settlement, 'kind'), OrderCorrection.SETTLE_COLLECTED)
      ? await OrderCorrection.collect(
          $order,
          R.at($settlement, 'amount'),
          R.at($settlement, 'method'),
          $reason
        )
      : await OrderCorrection.refund(
          $order,
          R.at($settlement, 'amount'),
          R.at($settlement, 'method'),
          $reason
        )
  }

  static async refund($order: any, $amount: any, $method: any, $reason: any): Promise<any> {
    let $side: any, $edit: any
    $amount = R.num($amount)
    $method = R.s($method)
    $reason = R.s($reason)
    $side =
      R.same($method, PaymentMethods.CARD) && R.t(await Books.heldByPaymob($order))
        ? 'paymob_clearing'
        : await OrderCorrection.sideFor($order, $method)
    await OrderCorrection.settlementRow(
      $order,
      Transaction.ORDER_REFUND,
      $amount,
      $method,
      R.s(F.__('ردّ فرق الفاتورة ')) + R.s(R.prop($order, 'number')),
      R.l(
        R.m(['account', 'receivable'], ['debit', $amount]),
        R.m(['account', $side], ['credit', $amount])
      )
    )
    $edit = await OrderCorrection.trace(
      $order,
      OrderEdit.REFUND,
      R.prop($order, 'number'),
      R.num(R.prop($order, 'total')),
      $reason,
      R.m(['value_before', R.s($amount)], ['value_after', $method])
    )
    await Activity.log(
      'updated',
      'ردّ فرق الفاتورة ' +
        R.s(R.prop($order, 'number')) +
        ' (' +
        R.s($amount) +
        ') — ' +
        R.s($method),
      R.m(['subject_id', R.prop($order, 'id')], ['subject_type', 'order'])
    )
    return $edit
  }

  static async releaseAddons($order: any, $item: any, $gather: any = null): Promise<any> {
    let $pid: any, $q: any, $back: any
    if ($gather != null) {
      L8: for (const [k8, v8] of R.each(
        await AddonStock.consumedBy(await R.prop($item, 'addons'))
      )) {
        $pid = k8
        $q = v8
        R.setProp(
          $gather,
          'v',
          R.put(
            R.cp(R.prop($gather, 'v')),
            ['addon', $pid],
            R.cp(R.add(R.at(R.at(R.prop($gather, 'v'), 'addon'), $pid) ?? 0, $q))
          )
        )
      }
      return null
    }
    $back = AddonStock.units(await AddonStock.consumedBy(await R.prop($item, 'addons')))
    await StockLedger.move(
      R.int(R.prop($order, 'business_id')),
      R.prop($order, 'branch_id'),
      $back,
      StockLedger.CORRECTION,
      (await PosCashier.name()) ?? R.prop(R.call(F.auth(), 'user', []), 'name'),
      R.prop($order, 'number')
    )
  }

  static async releaseCoupon($order: any): Promise<any> {
    if (F.blank(R.prop($order, 'coupon_code'))) {
      return null
    }
    await R.call(
      R.call(
        R.call(Coupon.query().where('business_id', R.prop($order, 'business_id')), 'where', [
          'code',
          R.prop($order, 'coupon_code'),
        ]),
        'where',
        ['used_count', '>', 0]
      ),
      'decrement',
      ['used_count']
    )
    await CouponLimits.release($order)
  }

  static async removeLine($item: any): Promise<any> {
    if (R.t(await BoutiqueDues.pointsAtAddonsOf($item))) {
      await R.call(
        R.call(DB.table('order_item_addons'), 'where', ['order_item_id', R.prop($item, 'id')]),
        'delete',
        []
      )
    }
    await R.call($item, 'delete', [])
  }

  static async replaceLine(
    $order: any,
    $old: any,
    $wanted: any,
    $reason: any,
    $settle: any = null,
    $method: any = null,
    $pieces: any = null
  ): Promise<any> {
    $reason = R.s($reason)
    if ($settle != null) $settle = R.s($settle)
    if ($method != null) $method = R.s($method)
    if (!R.same(R.prop($old, 'order_id'), R.prop($order, 'id'))) {
      R.raise(new RuntimeException(F.__('هذا البند ليس من هذه الفاتورة.')))
    }
    await OrderCorrection.assertLinesMayChange($order)
    await OrderCorrection.assertNotCardLine($order, $old)
    await OrderCorrection.assertNotOnBoutiqueSheet($order, $old)
    $method = await OrderCorrection.settleMethod($order, $settle, $method)
    return await DB.transaction(
      (
        ($order$0: any): any =>
        async () => {
          let $locked: any,
            $why: any,
            $totalBefore: any,
            $oldName: any,
            $oldQty: any,
            $oldDesc: any,
            $share: any,
            $asked: any,
            $removed: any,
            $item: any,
            $settlement: any,
            $edit: any
          let $order: any = R.cp($order$0)
          $order = await OrderCorrection.lockOrder($order)
          await TillRedemption.pin($order)
          await OrderCorrection.assertNotOnBoutiqueSheet($order, $old)
          $locked = await R.call(
            R.call(OrderItem.query().whereKey(R.prop($old, 'id')), 'lockForUpdate', []),
            'first',
            []
          )
          if (!R.t($locked) || !R.same(R.prop($locked, 'order_id'), R.prop($order, 'id'))) {
            R.raise(new RuntimeException(F.__('حُذف هذا البند من الفاتورة قبل أن يصل تصحيحك.')))
          }
          if (R.t(($why = await BoutiquePartialReturns.nettedRefusal($order, $locked)))) {
            R.raise(new RuntimeException($why))
          }
          $totalBefore = R.num(R.prop($order, 'total'))
          $oldName = await R.call($locked, 'displayName', [])
          $oldQty = R.int(R.prop($locked, 'quantity'))
          $oldDesc = await OrderCorrection.describe($locked)
          $share = await BoutiqueMovements.changed($locked, 0)
          $asked = R.t(await BoutiqueReturns.asksOnDecrease($order, $locked))
            ? R.call(R.call($locked, 'replicate', []), 'forceFill', [
                R.m(['id', R.prop($locked, 'id')]),
              ])
            : null
          await OrderCorrection.moveStock($order, $locked, $oldQty)
          await BoutiqueDues.resizeItem($locked, 0, $reason)
          await BoutiqueSaleAccrual.release(
            $locked,
            (await PosCashier.id()) ?? R.call(F.auth(), 'id', []),
            $reason
          )
          await R.call($locked, 'loadMissing', ['addons.addon'])
          await OrderCorrection.releaseAddons($order, $locked)
          $removed = await OrderLineRemovals.capture('order_items', R.int(R.prop($locked, 'id')))
          await OrderCorrection.removeLine($locked)
          $item = await OrderCorrection.writeLine(
            $order,
            await OrderCorrection.priceOne($order, $wanted)
          )
          await OrderCorrection.takeStock($order, $item)
          await OrderCorrection.recompute(await R.call($order, 'fresh', ['items']))
          await R.call($order, 'refresh', [])
          $settlement = await OrderCorrection.settleDifference(
            $order,
            $totalBefore,
            $settle,
            $method
          )
          await OrderCorrection.syncTransaction($order)
          await OrderCorrection.syncBooks($order, $reason)
          await OrderCorrection.syncLoyalty($order)
          await OrderCorrection.recordSettlement($order, $settlement, $reason)
          $edit = await OrderCorrection.trace(
            $order,
            OrderEdit.REPLACE_LINE,
            R.s($oldName) + ' ← ' + R.s(await R.call($item, 'displayName', [])),
            $totalBefore,
            $reason,
            R.add(
              R.m(
                ['order_item_id', R.prop($item, 'id')],
                ['qty_before', $oldQty],
                ['qty_after', R.int(R.prop($item, 'quantity'))],
                ['value_before', $oldDesc],
                ['value_after', await OrderCorrection.describe($item)]
              ),
              $share
            )
          )
          await OrderLineRemovals.record($removed, $order, OrderLineRemoval.REPLACE, $edit, $reason)
          if ($asked != null) {
            await BoutiqueReturns.onDecreaseBeforeSheet(
              $order,
              $asked,
              $oldQty,
              $pieces,
              $reason,
              R.int(R.prop($edit, 'id'))
            )
          }
          await Activity.log(
            'updated',
            'استبدل «' +
              R.s($oldName) +
              '» بـ«' +
              R.s(await R.call($item, 'displayName', [])) +
              '» في الفاتورة ' +
              R.s(R.prop($order, 'number')) +
              ' — ' +
              R.s($reason),
            R.m(['subject_id', R.prop($order, 'id')], ['subject_type', 'order'])
          )
          return $edit
        }
      )(R.cp($order))
    )
  }

  static async returnGathered($order: any, $gather: any): Promise<any> {
    let $by: any
    $by = (await PosCashier.name()) ?? R.prop(R.call(F.auth(), 'user', []), 'name')
    await StockLedger.move(
      R.int(R.prop($order, 'business_id')),
      R.prop($order, 'branch_id'),
      F.array_map(($q: any): any => Recipe.units($q), R.at(R.prop($gather, 'v'), 'recipe')),
      StockLedger.CORRECTION,
      $by,
      R.prop($order, 'number')
    )
    await StockLedger.move(
      R.int(R.prop($order, 'business_id')),
      R.prop($order, 'branch_id'),
      AddonStock.units(R.at(R.prop($gather, 'v'), 'addon')),
      StockLedger.CORRECTION,
      $by,
      R.prop($order, 'number')
    )
  }

  static async reverseLoyalty($order: any): Promise<any> {
    let $customer: any, $earned: any, $redeemed: any, $take: any
    $customer = R.t(R.prop($order, 'customer_id'))
      ? await R.call(Customer.query().where('business_id', R.prop($order, 'business_id')), 'find', [
          R.prop($order, 'customer_id'),
        ])
      : null
    if (!R.t($customer)) {
      return null
    }
    $earned = R.int(R.prop($order, 'points_earned'))
    $redeemed = R.int(R.prop($order, 'redeemed_points'))
    $earned = F.max(0, R.num($earned) - R.num(await EarnedPointsOnReturn.dueOf($order)))
    if (R.cmp($earned, 0) > 0 || R.int(R.prop($order, 'points_earned')) > 0) {
      $take = F.min($earned, R.int(R.prop($customer, 'points')))
      if (R.cmp($take, 0) > 0) {
        await R.call($customer, 'decrement', ['points', $take])
        await PointTransaction.record(
          $customer,
          'redeem',
          $take,
          R.int(R.prop(await R.call($customer, 'fresh', []), 'points')),
          R.prop($order, 'id'),
          'إلغاء فاتورة ' + R.s(R.prop($order, 'number'))
        )
      }
      R.setProp($order, 'points_earned', 0)
    }
    if (R.cmp($redeemed, 0) > 0) {
      await R.call($customer, 'increment', ['points', $redeemed])
      await PointTransaction.record(
        $customer,
        'earn',
        $redeemed,
        R.int(R.prop(await R.call($customer, 'fresh', []), 'points')),
        R.prop($order, 'id'),
        'ردّ نقاط فاتورة ملغاة ' + R.s(R.prop($order, 'number'))
      )
      R.setProp($order, 'redeemed_points', 0)
    }
    await R.call($order, 'save', [])
  }

  static saleRows($order: any): any {
    return R.call(Transaction.query().where('order_id', R.prop($order, 'id')), 'where', [
      ($q: any): any =>
        R.call(R.call($q, 'whereNull', ['kind']), 'orWhereNotIn', [
          'kind',
          Transaction.SETTLEMENT_KINDS,
        ]),
    ])
  }

  static async setAddonQuantity(
    $order: any,
    $row: any,
    $newQty: any,
    $reason: any,
    $settle: any = null,
    $method: any = null
  ): Promise<any> {
    let $item: any, $oldQty: any, $settles: any
    $newQty = R.int($newQty)
    $reason = R.s($reason)
    if ($settle != null) $settle = R.s($settle)
    if ($method != null) $method = R.s($method)
    $item = await R.prop($row, 'orderItem')
    if (!R.t($item) || !R.same(R.int(R.prop($item, 'order_id')), R.int(R.prop($order, 'id')))) {
      R.raise(new RuntimeException(F.__('هذه الإضافة ليست من هذه الفاتورة.')))
    }
    OrderCorrection.assertSameDay($order)
    await OrderCorrection.assertTaxStands($order)
    await OrderCorrection.assertNotBilled($order)
    if (R.cmp($newQty, 0) < 0) {
      R.raise(new RuntimeException(F.__('الكمية لا تكون سالبة.')))
    }
    $oldQty = R.int(R.prop($row, 'quantity'))
    if (R.same($newQty, $oldQty)) {
      R.raise(new RuntimeException(F.__('لم تتغيّر الكمية.')))
    }
    $settles = await NotesAndEdits.on(R.int(R.prop($order, 'business_id')))
    $method = R.t($settles) ? await OrderCorrection.settleMethod($order, $settle, $method) : null
    return await DB.transaction(
      (
        ($order$0: any): any =>
        async () => {
          let $bid: any,
            $locked: any,
            $totalBefore: any,
            $name: any,
            _t1c1: any,
            $pid: any,
            $each: any,
            $delta: any,
            $units: any,
            $removed: any,
            $settlement: any,
            $edit: any
          let $order: any = R.cp($order$0)
          $bid = R.int(R.prop($order, 'business_id'))
          $order = await OrderCorrection.lockOrder($order)
          await OrderCorrection.assertNotBilled($order)
          await TillRedemption.pin($order)
          $locked = await R.call(
            R.call(OrderItemAddon.query().whereKey(R.prop($row, 'id')), 'lockForUpdate', []),
            'first',
            []
          )
          if (!R.t($locked)) {
            R.raise(new RuntimeException(F.__('حُذفت هذه الإضافة قبل أن يصل تصحيحك.')))
          }
          if (!R.same(R.int(R.prop($locked, 'quantity')), $oldQty)) {
            R.raise(
              new RuntimeException(
                F.__('تغيّرت هذه الإضافة من جهازٍ آخر — أعد فتح الفاتورة ثمّ صحّحها.')
              )
            )
          }
          $totalBefore = R.num(R.prop($order, 'total'))
          $name = R.prop($row, 'name')
          ;((_t1c1 = await AddonStock.snapshot($row)),
            ($pid = R.at(_t1c1, 0)),
            ($each = R.at(_t1c1, 1)),
            _t1c1)
          if (R.t($pid) && R.cmp($each, 0) > 0) {
            $delta = (R.num($oldQty) - R.num($newQty)) * R.num($each)
            $units = AddonStock.units(R.m([$pid, F.abs($delta)]))
            $units = F.array_map(($u: any): any => (R.cmp($delta, 0) > 0 ? $u : -R.num($u)), $units)
            if (R.cmp($delta, 0) < 0) {
              await OrderCorrection.assertAvailable(
                $order,
                F.array_map('abs', $units),
                R.prop($order, 'branch_id')
              )
            }
            await StockLedger.move(
              $bid,
              R.prop($order, 'branch_id'),
              $units,
              StockLedger.CORRECTION,
              (await PosCashier.name()) ?? R.prop(R.call(F.auth(), 'user', []), 'name'),
              R.prop($order, 'number')
            )
          }
          await BoutiqueDues.resizeAddon($row, $newQty, $reason)
          $removed = null
          if ($newQty === 0) {
            $removed = await OrderLineRemovals.capture(
              'order_item_addons',
              R.int(R.prop($row, 'id'))
            )
            await R.call($row, 'delete', [])
          } else {
            await R.call($row, 'update', [
              R.m(
                ['quantity', $newQty],
                ['total', F.round(R.num(R.prop($row, 'unit_price')) * R.num($newQty), 3)]
              ),
            ])
          }
          await R.call($item, 'load', ['addons'])
          await R.call($item, 'update', [
            R.m([
              'addons_total',
              F.round(
                await R.call(await R.prop($item, 'addons'), 'sum', [
                  ($a: any): any => R.num(R.prop($a, 'total')),
                ]),
                3
              ),
            ]),
          ])
          await OrderCorrection.recompute(await R.call($order, 'fresh', ['items']))
          await R.call($order, 'refresh', [])
          $settlement = await OrderCorrection.settleChange(
            $order,
            $totalBefore,
            $settles,
            $settle,
            $method
          )
          await OrderCorrection.syncTransaction($order)
          await OrderCorrection.syncBooks($order, $reason)
          await OrderCorrection.syncLoyalty($order)
          $edit = await OrderEdit.query().create(
            R.m(
              ['business_id', $bid],
              ['order_id', R.prop($order, 'id')],
              ['order_item_id', R.prop($item, 'id')],
              ['kind', OrderEdit.ADDON],
              ['subject', $name],
              ['qty_before', $oldQty],
              ['qty_after', $newQty],
              ['order_total_before', $totalBefore],
              ['order_total_after', R.num(R.prop($order, 'total'))],
              ['reason', $reason],
              ['user_id', (await PosCashier.id()) ?? R.call(F.auth(), 'id', [])],
              [
                'employee_name',
                (await PosCashier.name()) ?? R.prop(R.call(F.auth(), 'user', []), 'name'),
              ]
            )
          )
          if ($removed != null) {
            await OrderLineRemovals.record($removed, $order, OrderLineRemoval.ADDON, $edit, $reason)
          }
          await Activity.log(
            'updated',
            $newQty === 0
              ? 'حذف إضافة «' +
                  R.s($name) +
                  '» من الفاتورة ' +
                  R.s(R.prop($order, 'number')) +
                  ' — ' +
                  R.s($reason)
              : 'عدّل كمية إضافة «' +
                  R.s($name) +
                  '» في الفاتورة ' +
                  R.s(R.prop($order, 'number')) +
                  ' من ' +
                  R.s($oldQty) +
                  ' إلى ' +
                  R.s($newQty) +
                  ' — ' +
                  R.s($reason),
            R.m(['subject_id', R.prop($order, 'id')], ['subject_type', 'order'])
          )
          await OrderCorrection.recordSettlement($order, $settlement, $reason)
          return $edit
        }
      )(R.cp($order))
    )
  }

  static async setNote($order: any, $item: any, $note: any, $reason: any): Promise<any> {
    let $text: any
    if ($note != null) $note = R.s($note)
    $reason = R.s($reason)
    if (!R.same(R.prop($item, 'order_id'), R.prop($order, 'id'))) {
      R.raise(new RuntimeException(F.__('هذا البند ليس من هذه الفاتورة.')))
    }
    await OrderCorrection.assertFeatureOn($order)
    if (R.same(R.prop($order, 'status'), Order.CANCELLED)) {
      R.raise(new RuntimeException(F.__('الفاتورة ملغاة — لا تُعدَّل.')))
    }
    await OrderCorrection.assertNotCardLine($order, $item)
    $text = F.trim(F.str_replace('\r\n', '\n', R.s($note)))
    $text = $text === '' ? null : $text
    if ($text != null && R.cmp(F.mb_strlen($text), NotesAndEdits.PRODUCT_NOTE_MAX) > 0) {
      R.raise(
        new RuntimeException(
          F.__('ملاحظة المنتج أطول من :max حرفًا.', R.m(['max', NotesAndEdits.PRODUCT_NOTE_MAX]))
        )
      )
    }
    return await DB.transaction(
      (
        ($text: any): any =>
        async () => {
          let $locked: any, $before: any, $edit: any
          $locked = await R.call(
            R.call(OrderItem.query().whereKey(R.prop($item, 'id')), 'lockForUpdate', []),
            'first',
            []
          )
          if (!R.t($locked) || !R.same(R.prop($locked, 'order_id'), R.prop($order, 'id'))) {
            R.raise(new RuntimeException(F.__('حُذف هذا البند من الفاتورة قبل أن يصل تصحيحك.')))
          }
          $before = await R.prop($locked, 'note')
          if (R.same(R.s($before), R.s($text))) {
            R.raise(new RuntimeException(F.__('لم تتغيّر الملاحظة.')))
          }
          await R.call($locked, 'update', [R.m(['note', $text])])
          $edit = await OrderCorrection.trace(
            $order,
            OrderEdit.NOTE,
            await R.call($locked, 'displayName', []),
            R.num(R.prop($order, 'total')),
            $reason,
            R.m(
              ['order_item_id', R.prop($locked, 'id')],
              ['value_before', OrderCorrection.clip($before)],
              ['value_after', OrderCorrection.clip($text)]
            )
          )
          await Activity.log(
            'updated',
            'عدّل ملاحظة «' +
              R.s(await R.call($locked, 'displayName', [])) +
              '» في الفاتورة ' +
              R.s(R.prop($order, 'number')) +
              ' — ' +
              R.s($reason),
            R.m(['subject_id', R.prop($order, 'id')], ['subject_type', 'order'])
          )
          return $edit
        }
      )($text)
    )
  }

  static async setPaymentMethod($order: any, $method: any, $reason: any): Promise<any> {
    let $allowed: any, $before: any
    $method = R.s($method)
    $reason = R.s($reason)
    OrderCorrection.assertSameDay($order)
    $allowed = PaymentMethods.enabled(
      R.call(
        await R.call(Setting.query().where('business_id', R.prop($order, 'business_id')), 'pluck', [
          'value',
          'key',
        ]),
        'all',
        []
      )
    )
    if (!F.in_array($method, $allowed, true)) {
      R.raise(new RuntimeException(F.__('وسيلة دفع غير مأذون بها في هذا المتجر.')))
    }
    $before = R.s(R.prop($order, 'payment_method'))
    if (R.same($before, $method)) {
      R.raise(new RuntimeException(F.__('وسيلة الدفع لم تتغيّر.')))
    }
    return await DB.transaction(async () => {
      let $edit: any
      await OrderCorrection.lockOrder($order)
      await R.call($order, 'update', [R.m(['payment_method', $method])])
      await R.call(OrderCorrection.saleRows($order), 'update', [R.m(['method', $method])])
      await OrderCorrection.syncBooks(await R.call($order, 'fresh', []), $reason)
      $edit = await OrderEdit.query().create(
        R.m(
          ['business_id', R.int(R.prop($order, 'business_id'))],
          ['order_id', R.prop($order, 'id')],
          ['kind', OrderEdit.PAYMENT],
          ['subject', F.__('وسيلة الدفع')],
          ['value_before', $before],
          ['value_after', $method],
          ['order_total_before', R.num(R.prop($order, 'total'))],
          ['order_total_after', R.num(R.prop($order, 'total'))],
          ['reason', $reason],
          ['user_id', (await PosCashier.id()) ?? R.call(F.auth(), 'id', [])],
          [
            'employee_name',
            (await PosCashier.name()) ?? R.prop(R.call(F.auth(), 'user', []), 'name'),
          ]
        )
      )
      await Activity.log(
        'updated',
        'صحّح وسيلة الدفع في الفاتورة ' +
          R.s(R.prop($order, 'number')) +
          ' من «' +
          R.s($before) +
          '» إلى «' +
          R.s($method) +
          '» — ' +
          R.s($reason),
        R.m(['subject_id', R.prop($order, 'id')], ['subject_type', 'order'])
      )
      return $edit
    })
  }

  static async setQuantity(
    $order: any,
    $item: any,
    $newQty: any,
    $reason: any,
    $settle: any = null,
    $method: any = null,
    $pieces: any = null
  ): Promise<any> {
    let $oldQty: any, $settles: any
    $newQty = R.int($newQty)
    $reason = R.s($reason)
    if ($settle != null) $settle = R.s($settle)
    if ($method != null) $method = R.s($method)
    if (!R.same(R.prop($item, 'order_id'), R.prop($order, 'id'))) {
      R.raise(new RuntimeException(F.__('هذا البند ليس من هذه الفاتورة.')))
    }
    OrderCorrection.assertSameDay($order)
    await OrderCorrection.assertTaxStands($order)
    await OrderCorrection.assertNotBilled($order)
    if (R.cmp($newQty, R.int(R.prop($item, 'quantity'))) > 0) {
      await OrderCorrection.assertNotOnBoutiqueSheet($order, $item)
    }
    if (R.cmp($newQty, 0) < 0) {
      R.raise(new RuntimeException(F.__('الكمية لا تكون سالبة.')))
    }
    $oldQty = R.int(R.prop($item, 'quantity'))
    if (R.same($newQty, $oldQty)) {
      R.raise(new RuntimeException(F.__('لم تتغيّر الكمية.')))
    }
    if ($newQty === 0 && R.cmp(await R.call(R.call($order, 'items', []), 'count', []), 1) <= 0) {
      R.raise(new RuntimeException(F.__('لا يمكن حذف آخر بند — الفاتورة لا تبقى بلا أصناف.')))
    }
    $settles = await NotesAndEdits.on(R.int(R.prop($order, 'business_id')))
    $method = R.t($settles) ? await OrderCorrection.settleMethod($order, $settle, $method) : null
    return await DB.transaction(
      (
        ($order$0: any): any =>
        async () => {
          let $bid: any,
            $locked: any,
            $why: any,
            $totalBefore: any,
            $itemName: any,
            $itemId: any,
            $sheetLine: any,
            $asked: any,
            $grossBefore: any,
            $share: any,
            $removed: any,
            $settlement: any,
            $edit: any,
            $grossAfter: any
          let $order: any = R.cp($order$0)
          $bid = R.int(R.prop($order, 'business_id'))
          $order = await OrderCorrection.lockOrder($order)
          await OrderCorrection.assertNotBilled($order)
          await TillRedemption.pin($order)
          if (R.cmp($newQty, $oldQty) > 0) {
            await OrderCorrection.assertNotOnBoutiqueSheet($order, $item)
          }
          $locked = await R.call(
            R.call(OrderItem.query().whereKey(R.prop($item, 'id')), 'lockForUpdate', []),
            'first',
            []
          )
          if (!R.t($locked)) {
            R.raise(new RuntimeException(F.__('حُذف هذا البند من الفاتورة قبل أن يصل تصحيحك.')))
          }
          if (!R.same(R.int(R.prop($locked, 'quantity')), $oldQty)) {
            R.raise(
              new RuntimeException(F.__('تغيّر هذا البند من جهازٍ آخر — أعد فتح الفاتورة ثمّ صحّحها.'))
            )
          }
          if (R.t(($why = await BoutiquePartialReturns.nettedRefusal($order, $locked)))) {
            R.raise(new RuntimeException($why))
          }
          $totalBefore = R.num(R.prop($order, 'total'))
          $itemName = R.prop($item, 'name')
          $itemId = R.prop($item, 'id')
          $sheetLine =
            R.t(R.prop($locked, 'boutique_id')) && R.t(R.prop($locked, 'boutique_settlement_id'))
              ? BoutiqueReturns.snapshot($locked)
              : null
          $asked =
            R.cmp($newQty, $oldQty) < 0 &&
            $sheetLine == null &&
            R.t(await BoutiqueReturns.asksOnDecrease($order, $locked))
              ? R.call(R.call($locked, 'replicate', []), 'forceFill', [
                  R.m(['id', R.prop($locked, 'id')]),
                ])
              : null
          $grossBefore = F.round(R.num(R.prop($locked, 'total')), 3)
          $share = await BoutiqueMovements.changed(
            $locked,
            $newQty === 0 ? 0 : F.round(R.num(R.prop($locked, 'price')) * R.num($newQty), 3)
          )
          await OrderCorrection.moveStock($order, $item, R.num($oldQty) - R.num($newQty))
          await BoutiqueDues.resizeItem($item, $newQty, $reason)
          await BoutiqueSaleAccrual.release(
            $item,
            (await PosCashier.id()) ?? R.call(F.auth(), 'id', []),
            $reason
          )
          $removed = null
          if ($newQty === 0) {
            await R.call($item, 'loadMissing', ['addons.addon'])
            await OrderCorrection.releaseAddons($order, $item)
            $removed = await OrderLineRemovals.capture('order_items', R.int(R.prop($item, 'id')))
            await OrderCorrection.removeLine($item)
          } else {
            await R.call($item, 'update', [
              R.m(
                ['quantity', $newQty],
                ['total', F.round(R.num(R.prop($item, 'price')) * R.num($newQty), 3)]
              ),
            ])
          }
          await OrderCorrection.recompute(await R.call($order, 'fresh', ['items']))
          await R.call($order, 'refresh', [])
          $settlement = await OrderCorrection.settleChange(
            $order,
            $totalBefore,
            $settles,
            $settle,
            $method
          )
          await OrderCorrection.syncTransaction($order)
          await OrderCorrection.syncBooks($order, $reason)
          await OrderCorrection.syncLoyalty($order)
          $edit = await OrderEdit.query().create(
            R.add(
              R.m(
                ['business_id', $bid],
                ['order_id', R.prop($order, 'id')],
                ['order_item_id', $newQty === 0 ? null : $itemId],
                ['kind', OrderEdit.LINE],
                ['subject', $itemName],
                ['qty_before', $oldQty],
                ['qty_after', $newQty],
                ['order_total_before', $totalBefore],
                ['order_total_after', R.num(R.prop($order, 'total'))],
                ['reason', $reason],
                ['user_id', (await PosCashier.id()) ?? R.call(F.auth(), 'id', [])],
                [
                  'employee_name',
                  (await PosCashier.name()) ?? R.prop(R.call(F.auth(), 'user', []), 'name'),
                ]
              ),
              $share
            )
          )
          if ($removed != null) {
            await OrderLineRemovals.record($removed, $order, OrderLineRemoval.LINE, $edit, $reason)
          }
          if ($asked != null) {
            await BoutiqueReturns.onDecreaseBeforeSheet(
              $order,
              $asked,
              R.num($oldQty) - R.num($newQty),
              $pieces,
              $reason,
              R.int(R.prop($edit, 'id'))
            )
          }
          if ($sheetLine != null) {
            $grossAfter =
              $newQty === 0 ? 0 : F.round(R.num(R.prop($locked, 'price')) * R.num($newQty), 3)
            await BoutiqueReturns.onDecrease(
              $order,
              $sheetLine,
              R.num($oldQty) - R.num($newQty),
              F.round(R.num($grossBefore) - R.num($grossAfter), 3),
              $reason,
              R.prop($edit, 'id')
            )
          }
          await Activity.log(
            'updated',
            $newQty === 0
              ? 'حذف بند «' +
                  R.s($itemName) +
                  '» من الفاتورة ' +
                  R.s(R.prop($order, 'number')) +
                  ' — ' +
                  R.s($reason)
              : 'عدّل كمية «' +
                  R.s($itemName) +
                  '» في الفاتورة ' +
                  R.s(R.prop($order, 'number')) +
                  ' من ' +
                  R.s($oldQty) +
                  ' إلى ' +
                  R.s($newQty) +
                  ' — ' +
                  R.s($reason),
            R.m(['subject_id', R.prop($order, 'id')], ['subject_type', 'order'])
          )
          await OrderCorrection.recordSettlement($order, $settlement, $reason)
          return $edit
        }
      )(R.cp($order))
    )
  }

  static async settleChange(
    $order: any,
    $before: any,
    $settles: any,
    $settle: any,
    $method: any
  ): Promise<any> {
    $before = R.num($before)
    $settles = R.t($settles)
    if ($settle != null) $settle = R.s($settle)
    if ($method != null) $method = R.s($method)
    if (R.t($settles)) {
      return await OrderCorrection.settleDifference($order, $before, $settle, $method)
    }
    await OrderCorrection.absorb($order, $before)
    OrderCorrection.assertPaidAtSaleStands($order)
    return null
  }

  static async settleDifference(
    $order: any,
    $before: any,
    $settle: any,
    $method: any
  ): Promise<any> {
    let $dueBefore: any, $delta: any, $refund: any
    $before = R.num($before)
    if ($settle != null) $settle = R.s($settle)
    if ($method != null) $method = R.s($method)
    $dueBefore = R.num(R.prop($order, 'balance_due'))
    await OrderCorrection.absorb($order, $before)
    if (R.s(R.prop($order, 'payment_status')) === 'غير مدفوع') {
      return null
    }
    $delta = F.round(R.num(R.prop($order, 'total')) - R.num($before), 3)
    if (R.cmp($delta, 0) > 0) {
      if (
        !F.in_array(
          $settle,
          R.l(OrderCorrection.SETTLE_DUE, OrderCorrection.SETTLE_COLLECTED),
          true
        )
      ) {
        R.raise(
          new RuntimeException(
            F.__(
              'الفاتورة مدفوعة وزاد إجماليها :amount — حدّد: يبقى على العميل، أم حُصِّل الآن ومن أيّ وسيلة.',
              R.m(['amount', F.number_format($delta, 3)])
            )
          )
        )
      }
      await R.call($order, 'update', [
        R.m(['balance_due', F.round(R.add(R.num(R.prop($order, 'balance_due')), $delta), 3)]),
      ])
      return R.same($settle, OrderCorrection.SETTLE_COLLECTED)
        ? R.m(
            ['kind', OrderCorrection.SETTLE_COLLECTED],
            ['amount', $delta],
            ['method', R.s($method)]
          )
        : null
    }
    $refund = F.round(
      -R.num($delta) - (R.num($dueBefore) - R.num(R.prop($order, 'balance_due'))),
      3
    )
    if (R.cmp($refund, 0.0005) <= 0) {
      return null
    }
    if (!R.same($settle, OrderCorrection.SETTLE_REFUNDED)) {
      R.raise(
        new RuntimeException(
          F.__(
            'الفاتورة مدفوعة ونقص إجماليها :amount — اختر «رُدّ الفرق الآن» ووسيلةَ الردّ؛ النظام لا يستردّ آليًّا.',
            R.m(['amount', F.number_format($refund, 3)])
          )
        )
      )
    }
    await R.call($order, 'update', [
      R.m([
        'paid_after_sale',
        F.round(R.num(R.prop($order, 'paid_after_sale')) - R.num($refund), 3),
      ]),
    ])
    return R.m(
      ['kind', OrderCorrection.SETTLE_REFUNDED],
      ['amount', $refund],
      ['method', R.s($method)]
    )
  }

  static async settleMethod($order: any, $settle: any, $method: any): Promise<any> {
    if ($settle != null) $settle = R.s($settle)
    if ($method != null) $method = R.s($method)
    if (
      !F.in_array(
        $settle,
        R.l(OrderCorrection.SETTLE_COLLECTED, OrderCorrection.SETTLE_REFUNDED),
        true
      )
    ) {
      return null
    }
    if (F.blank($method)) {
      R.raise(
        new RuntimeException(
          R.same($settle, OrderCorrection.SETTLE_COLLECTED)
            ? F.__('اختر وسيلة الدفع التي حُصِّل بها الفرق.')
            : F.__('اختر الوسيلة التي رُدّ بها الفرق للعميل.')
        )
      )
    }
    await OrderCorrection.assertMethodAllowed($order, $method)
    return $method
  }

  static async settlementRow(
    $order: any,
    $kind: any,
    $amount: any,
    $method: any,
    $description: any,
    $lines: any
  ): Promise<any> {
    let $row: any, $entry: any
    $kind = R.s($kind)
    $amount = R.num($amount)
    $method = R.s($method)
    $description = R.s($description)
    $row = await Transaction.query().create(
      R.m(
        ['business_id', R.prop($order, 'business_id')],
        ['branch_id', R.prop($order, 'branch_id')],
        ['order_id', R.prop($order, 'id')],
        ['reference', R.prop($order, 'number')],
        ['description', $description],
        ['kind', $kind],
        ['method', $method],
        ['type', R.same($kind, Transaction.ORDER_REFUND) ? 'مصروف' : 'دخل'],
        ['amount', $amount],
        ['tax_amount', 0],
        ['employee_name', R.prop(R.call(F.auth(), 'user', []), 'name')],
        ['occurred_at', F.now()]
      )
    )
    $entry = await Ledger.post(
      R.int(R.prop($order, 'business_id')),
      $description,
      $lines,
      F.now(),
      R.same($kind, Transaction.ORDER_REFUND)
        ? OrderCorrection.REFUND_SOURCE
        : OrderCorrection.BALANCE_SOURCE,
      R.prop($order, 'branch_id'),
      R.call(F.auth(), 'id', []),
      $row
    )
    await R.call($row, 'update', [R.m(['journal_entry_id', R.prop($entry, 'id')])])
  }

  static async shelvesOf($order: any, $items: any): Promise<any> {
    let $ids: any, $item: any, $c: any, $product: any, $variant: any
    $ids = R.l()
    L9: for (const [, v9] of R.each($items)) {
      $item = v9
      if (R.t(R.call($item, 'isCustom', []))) {
        L10: for (const [, v10] of R.each(await R.prop($item, 'components'))) {
          $c = v10
          $ids = R.put($ids, [R.NEXT], R.int(R.prop($c, 'product_id')))
        }
      } else if (!R.t(R.prop($item, 'product_id')) && R.t(R.prop($item, 'standalone_addon_id'))) {
        $ids = R.put(
          $ids,
          [R.NEXT],
          R.int(
            await R.call(
              R.call(
                Addon.query().where('business_id', R.prop($order, 'business_id')),
                'whereKey',
                [R.prop($item, 'standalone_addon_id')]
              ),
              'value',
              ['inventory_product_id']
            )
          )
        )
      } else if (R.t(R.prop($item, 'product_id'))) {
        $ids = R.put($ids, [R.NEXT], R.int(R.prop($item, 'product_id')))
        $product = await R.call(
          Product.query().where('business_id', R.prop($order, 'business_id')),
          'find',
          [R.prop($item, 'product_id')]
        )
        if (R.t($product)) {
          $variant = R.t(R.prop($item, 'variant_id'))
            ? await R.call(ProductVariant.query().withTrashed(), 'find', [
                R.prop($item, 'variant_id'),
              ])
            : null
          $ids = R.cp(
            await F.array_merge(
              R.cp($ids),
              F.array_map(
                'intval',
                F.array_keys(await Recipe.consumptionFor($product, $variant, 1))
              )
            )
          )
        }
      }
      $ids = R.cp(
        await F.array_merge(
          R.cp($ids),
          F.array_map(
            'intval',
            F.array_keys(await AddonStock.consumedBy(await R.prop($item, 'addons')))
          )
        )
      )
    }
    return $ids
  }

  static async sideFor($order: any, $method: any): Promise<any> {
    $method = R.s($method)
    return F.in_array($method, R.l('نقدي', 'كاش'), true)
      ? 'cash'
      : ((await Bank.leaf(R.int(R.prop($order, 'business_id')))) ?? 'bank')
  }

  static async syncBooks($order: any, $reason: any): Promise<any> {
    let $userId: any
    $reason = R.s($reason)
    $userId = (await PosCashier.id()) ?? R.call(F.auth(), 'id', [])
    await Books.unpostSale($order, $userId, R.s(F.__('تصحيح فاتورة: ')) + R.s($reason))
    await Books.recordSale(await R.call($order, 'fresh', [R.l('items.addons')]))
  }

  static async syncLoyalty($order: any): Promise<any> {
    let $customer: any,
      $rate: any,
      $enabled: any,
      $should: any,
      $held: any,
      $delta: any,
      $unreversible: any
    $customer = R.t(R.prop($order, 'customer_id'))
      ? await R.call(Customer.query().where('business_id', R.prop($order, 'business_id')), 'find', [
          R.prop($order, 'customer_id'),
        ])
      : null
    if (!R.t($customer)) {
      return null
    }
    $rate = R.num(
      (await R.call(
        R.call(Setting.query().where('business_id', R.prop($order, 'business_id')), 'where', [
          'key',
          'loyalty_earn_rate',
        ]),
        'value',
        ['value']
      )) ?? 5
    )
    $enabled =
      R.s(
        (await R.call(
          R.call(Setting.query().where('business_id', R.prop($order, 'business_id')), 'where', [
            'key',
            'loyalty_enabled',
          ]),
          'value',
          ['value']
        )) ?? '1'
      ) !== '0'
    $should =
      R.t($enabled) && R.cmp($rate, 0) > 0
        ? R.int(F.floor(R.num(R.prop($order, 'total')) * R.num($rate)))
        : 0
    $held = await EarnedPointsOnReturn.heldAfterReturns($order, $should)
    $delta =
      $held == null
        ? R.num($should) - R.int(R.prop($order, 'points_earned'))
        : R.num($held) -
          R.num(
            F.max(
              0,
              R.int(R.prop($order, 'points_earned')) -
                R.num(await EarnedPointsOnReturn.dueOf($order))
            )
          )
    if ($delta === 0) {
      return null
    }
    $unreversible =
      R.cmp($delta, 0) < 0
        ? F.max(0, -R.num($delta) - R.num(F.max(0, R.int(R.prop($customer, 'points')))))
        : 0
    await EarnedPointsOnReturn.recordCorrectionShortfall($customer, $order, $unreversible, $should)
    $delta = F.max($delta, -R.int(R.prop($customer, 'points')))
    if ($delta === 0) {
      return null
    }
    await R.call($customer, 'increment', ['points', $delta])
    await PointTransaction.record(
      $customer,
      R.cmp($delta, 0) > 0 ? 'earn' : 'redeem',
      F.abs($delta),
      R.int(R.prop(await R.call($customer, 'fresh', []), 'points')),
      R.prop($order, 'id'),
      'تصحيح فاتورة ' + R.s(R.prop($order, 'number'))
    )
    await R.call($order, 'update', [
      R.m(['points_earned', R.add(R.int(R.prop($order, 'points_earned')), $delta)]),
    ])
  }

  static async syncTransaction($order: any): Promise<any> {
    await R.call(OrderCorrection.saleRows($order), 'update', [
      R.m(
        ['amount', F.max(0, OrderCorrection.paidAtSale($order))],
        ['tax_amount', R.num(R.prop($order, 'tax'))]
      ),
    ])
  }

  static async takeStock($order: any, $item: any): Promise<any> {
    let $units: any
    await OrderCorrection.moveStock($order, $item, -R.int(R.prop($item, 'quantity')))
    $units = AddonStock.units(await AddonStock.consumedBy(await R.prop($item, 'addons')))
    if (R.t($units)) {
      await OrderCorrection.assertAvailable($order, $units, R.prop($order, 'branch_id'))
      await StockLedger.move(
        R.int(R.prop($order, 'business_id')),
        R.prop($order, 'branch_id'),
        F.array_map(($q: any): any => -R.num($q), $units),
        StockLedger.CORRECTION,
        R.prop(R.call(F.auth(), 'user', []), 'name'),
        R.prop($order, 'number')
      )
    }
  }

  static async totals($order: any, $items: any): Promise<any> {
    let $bid: any,
      $gross: any,
      $discount: any,
      $couponDiscount: any,
      $points: any,
      $basis: any,
      $grossB: any,
      $couponB: any,
      $kept: any,
      $discountB: any,
      $tax: any,
      $inclusive: any,
      $products: any,
      $subtotal: any
    $bid = R.int(R.prop($order, 'business_id'))
    $gross = F.round(
      await R.call($items, 'sum', [
        ($i: any): any =>
          R.num(R.prop($i, 'price')) * R.int(R.prop($i, 'quantity')) +
          R.num(R.prop($i, 'addons_total')),
      ]),
      3
    )
    $discount = F.round(F.min(R.num(R.prop($order, 'discount')), $gross), 3)
    $couponDiscount = F.round(F.min(R.num(R.prop($order, 'coupon_discount')), $discount), 3)
    $points = R.int(R.prop($order, 'redeemed_points'))
    $basis = R.cmp($points, 0) > 0 ? await TillRedemption.basis($order, $items) : null
    if ($basis != null) {
      $grossB = await TillRedemption.grossOf($items)
      $couponB = Baisa.of(R.num(R.prop($order, 'coupon_discount')))
      $kept = TillRedemption.kept($basis, $grossB, $couponB, $points)
      $discountB = F.min(R.add($couponB, R.at($kept, 'discount')), $grossB)
      $discount = Baisa.toMoney($discountB)
      $couponDiscount = Baisa.toMoney(F.min($couponB, $discountB))
      $points = R.at($kept, 'points')
    }
    $tax = 0
    if (R.t(await Vat.enabled($bid)) && R.cmp($gross, 0) > 0) {
      $inclusive = await Vat.inclusive($bid)
      $products = R.call(
        await R.call(
          R.call(R.call(Product.query().withTrashed(), 'where', ['business_id', $bid]), 'whereIn', [
            'id',
            R.call(await R.call($items, 'pluck', ['product_id']), 'filter', []),
          ]),
          'get',
          []
        ),
        'keyBy',
        ['id']
      )
      $tax = R.same(R.prop($order, 'vat_rounding'), VatLines.RULE)
        ? Baisa.toMoney(
            R.at(
              await VatLines.document(
                R.call(
                  R.call(
                    await R.call($items, 'map', [
                      async ($i: any) =>
                        R.m(
                          [
                            'net',
                            R.add(
                              R.num(Baisa.of(R.num(R.prop($i, 'price')))) *
                                R.int(R.prop($i, 'quantity')),
                              Baisa.of(R.num(R.prop($i, 'addons_total')))
                            ),
                          ],
                          [
                            'rate',
                            R.num(
                              await Vat.rateFor(
                                await R.call($products, 'get', [R.prop($i, 'product_id')]),
                                $bid
                              )
                            ),
                          ]
                        ),
                    ]),
                    'values',
                    []
                  ),
                  'all',
                  []
                ),
                Baisa.of($discount),
                $inclusive
              ),
              'tax'
            )
          )
        : await OrderCorrection.legacyTax($items, $products, $bid, $gross, $discount, $inclusive)
    }
    $tax = F.round($tax, 3)
    $subtotal = R.t(await Vat.inclusive($bid)) ? F.round(R.num($gross) - R.num($tax), 3) : $gross
    return R.m(
      ['subtotal', $subtotal],
      ['discount', $discount],
      ['coupon_discount', $couponDiscount],
      ['tax', $tax],
      [
        'total',
        F.round(
          R.add(
            R.add(R.num($subtotal) - R.num($discount), $tax),
            R.num(R.prop($order, 'delivery_fee'))
          ),
          3
        ),
      ],
      ['redeemed_points', $points]
    )
  }

  static async trace(
    $order: any,
    $kind: any,
    $subject: any,
    $totalBefore: any,
    $reason: any,
    $extra: any = R.l()
  ): Promise<any> {
    $kind = R.s($kind)
    $subject = R.s($subject)
    $totalBefore = R.num($totalBefore)
    $reason = R.s($reason)
    return await OrderEdit.query().create(
      R.add(
        R.m(
          ['business_id', R.prop($order, 'business_id')],
          ['order_id', R.prop($order, 'id')],
          ['kind', $kind],
          ['subject', F.mb_substr($subject, 0, 255)],
          ['order_total_before', $totalBefore],
          ['order_total_after', R.num(R.prop($order, 'total'))],
          ['reason', F.mb_substr($reason, 0, 255)],
          ['user_id', R.call(F.auth(), 'id', [])],
          ['employee_name', R.prop(R.call(F.auth(), 'user', []), 'name')]
        ),
        $extra
      )
    )
  }

  static async writeLine($order: any, $l: any): Promise<any> {
    let $boutique: any, $item: any, $a: any, $row: any
    $boutique =
      R.at(await Boutiques.attribute(R.int(R.prop($order, 'business_id')), R.l($l)), 0) ?? null
    $item = await R.call(R.call($order, 'items', []), 'create', [
      R.m(
        ['product_id', R.prop(R.at($l, 'product'), 'id')],
        ['variant_id', R.prop(R.at($l, 'variant'), 'id')],
        ['variant_name', R.prop(R.at($l, 'variant'), 'name')],
        ['variant_sku', R.prop(R.at($l, 'variant'), 'sku')],
        ['name', R.at($l, 'name')],
        ['price', R.at($l, 'price')],
        R.spread(Boutiques.itemColumns($boutique, R.num(R.at($l, 'cost') ?? 0))),
        ['quantity', R.at($l, 'qty')],
        ['note', R.at($l, 'note')],
        ['total', F.round(R.num(R.at($l, 'price')) * R.num(R.at($l, 'qty')), 3)],
        ['addons_total', R.num(R.at($l, 'addons_total') ?? 0)],
        ['custom_details', null]
      ),
    ])
    await BoutiqueDues.forItem($order, $item, $l)
    L11: for (const [, v11] of R.each(R.at($l, 'addons') ?? R.l())) {
      $a = v11
      $row = await R.call(R.call($item, 'addons', []), 'create', [SaleLines.addonRow($a)])
      await BoutiqueDues.forAddon($order, $item, $row, $a)
    }
    return await R.call($item, 'fresh', [R.l('addons.addon')])
  }
}
R.register(OrderCorrection)
