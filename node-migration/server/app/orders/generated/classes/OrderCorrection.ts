// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { Setting } from '../../../invoices/generated/classes/Setting.js'
import { Product } from '../../../invoices/generated/classes/Product.js'
import { Stock } from '../../../invoices/generated/classes/Stock.js'
import { Vat } from '../../../invoices/generated/classes/Vat.js'
import { OrderStatus } from './OrderStatus.js'
import { BilledOrderCancel } from './BilledOrderCancel.js'
import { Order } from './Order.js'
import { StockLedger } from '../../../invoices/generated/classes/StockLedger.js'
import { Coupon } from './Coupon.js'
import { Business } from '../../../invoices/generated/classes/Business.js'
import { PosCashier } from '../../../invoices/generated/classes/PosCashier.js'
import { Ledger } from './Ledger.js'
import { Books } from './Books.js'
import { Transaction } from './Transaction.js'
import { BoutiqueDues } from './BoutiqueDues.js'
import { CustomerInvoices } from './CustomerInvoices.js'
import { OrderEdit } from './OrderEdit.js'
import { Activity } from '../../../invoices/generated/classes/Activity.js'
import { BoutiqueReturns } from './BoutiqueReturns.js'
import { Recipe } from '../../../invoices/generated/classes/Recipe.js'
import { Addon } from '../../../invoices/generated/classes/Addon.js'
import { AddonStock } from './AddonStock.js'
import { ProductVariant } from '../../../invoices/generated/classes/ProductVariant.js'
import { BranchStock } from '../../../invoices/generated/classes/BranchStock.js'
import { InventoryMovement } from '../../../invoices/generated/classes/InventoryMovement.js'
import { CouponLimits } from './CouponLimits.js'
import { Customer } from '../../../invoices/generated/classes/Customer.js'
import { EarnedPointsOnReturn } from './EarnedPointsOnReturn.js'
import { PointTransaction } from './PointTransaction.js'
import { R, F, RuntimeException, Box, DB } from '../../render/runtime.js'

export class OrderCorrection {
  static fqcn = 'App\\Support\\OrderCorrection'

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

  static async cancel(
    $order: any,
    $reason: any = null,
    $boutiqueReturned: any = null,
    $boutiqueLines: any = null
  ): Promise<any> {
    let $why: any
    if ($reason != null) $reason = R.s($reason)
    await OrderCorrection.assertNotFiled($order)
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
      $totalBefore = R.num(R.prop($order, 'total'))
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
      await OrderCorrection.reverseLoyalty($order)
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
    })
  }

  static async moveArrangement($order: any, $item: any, $delta: any): Promise<any> {
    let $lines: any, $all: any, $keep: any, $c: any, $pid: any, $q: any, $units: any, $n: any
    $delta = R.int($delta)
    await R.call($item, 'loadMissing', ['components'])
    $lines = R.int(F.abs($delta))
    $all = R.l()
    $keep = R.l()
    L3: for (const [, v3] of R.each(await R.prop($item, 'components'))) {
      $c = v3
      $pid = R.int(R.prop($c, 'product_id'))
      $q = R.num(R.prop($c, 'quantity')) * R.num($lines)
      if (R.cmp($pid, 1) < 0 || R.cmp($q, 0) <= 0) {
        continue L3
      }
      $all = R.put($all, [$pid], R.cp(R.add(R.at($all, $pid) ?? 0, $q)))
      if (!R.t(R.prop($c, 'restockable'))) {
        $keep = R.put($keep, [$pid], R.cp(R.add(R.at($keep, $pid) ?? 0, $q)))
      }
    }
    $units = R.l()
    L4: for (const [k4, v4] of R.each($all)) {
      $pid = k4
      $q = v4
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
      L5: for (const [k5, v5] of R.each($per)) {
        $pid = k5
        $q = v5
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
    L6: for (const [k6, v6] of R.each($per)) {
      $pid = k6
      $q = v6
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

  static async releaseAddons($order: any, $item: any, $gather: any = null): Promise<any> {
    let $pid: any, $q: any, $back: any
    if ($gather != null) {
      L7: for (const [k7, v7] of R.each(
        await AddonStock.consumedBy(await R.prop($item, 'addons'))
      )) {
        $pid = k7
        $q = v7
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

  static async shelvesOf($order: any, $items: any): Promise<any> {
    let $ids: any, $item: any, $c: any, $product: any, $variant: any
    $ids = R.l()
    L8: for (const [, v8] of R.each($items)) {
      $item = v8
      if (R.t(R.call($item, 'isCustom', []))) {
        L9: for (const [, v9] of R.each(await R.prop($item, 'components'))) {
          $c = v9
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
}
R.register(OrderCorrection)
