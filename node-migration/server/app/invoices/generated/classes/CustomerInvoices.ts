// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Addon } from './Addon.js'
import { Product } from './Product.js'
import { ManualInvoiceAdjustments } from './ManualInvoiceAdjustments.js'
import { InvoiceLoyalty } from './InvoiceLoyalty.js'
import { CustomerCreditNote } from './CustomerCreditNote.js'
import { BoutiqueAmountCap } from './BoutiqueAmountCap.js'
import { CreditNoteOrderRefused } from './CreditNoteOrderRefused.js'
import { CreditNoteOrders } from './CreditNoteOrders.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { Currency } from './Currency.js'
import { CustomerPayments } from './CustomerPayments.js'
import { BoutiqueInvoiceDues } from './BoutiqueInvoiceDues.js'
import { BoutiqueInvoiceLine } from './BoutiqueInvoiceLine.js'
import { InvoiceStock } from './InvoiceStock.js'
import { FinancialCorrection } from './FinancialCorrection.js'
import { FinancialCorrections } from './FinancialCorrections.js'
import { InvoiceDeliveries } from './InvoiceDeliveries.js'
import { DeliveryNote } from './DeliveryNote.js'
import { Ledger } from './Ledger.js'
import { Activity } from './Activity.js'
import { Vat } from './Vat.js'
import { Baisa } from './Baisa.js'
import { VatLines } from './VatLines.js'
import { StockLedger } from './StockLedger.js'
import { Money } from './Money.js'
import { BoutiquePartialReturns } from './BoutiquePartialReturns.js'
import { Business } from './Business.js'
import { EarnedPointsOnReturn } from './EarnedPointsOnReturn.js'
import { CustomerCreditNoteOrder } from './CustomerCreditNoteOrder.js'
import { Order } from './Order.js'
import { CustomerDebitNote } from './CustomerDebitNote.js'
import { CustomerInvoiceItem } from './CustomerInvoiceItem.js'
import { PointTransaction } from './PointTransaction.js'
import { Customer } from './Customer.js'
import { Snapshot } from './Snapshot.js'
import { BoutiqueInvoicePieces } from './BoutiqueInvoicePieces.js'
import { CustomerInvoicePreparations } from './CustomerInvoicePreparations.js'
import { JournalEntry } from './JournalEntry.js'
import { Loyalty } from './Loyalty.js'
import { CustomerInvoiceEdits } from './CustomerInvoiceEdits.js'
import { BooksPeriod } from './BooksPeriod.js'
import {
  R,
  F,
  RuntimeException,
  Carbon,
  DB,
  BigInteger,
  ValidationException,
} from '../../render/runtime.js'

import { invoiceSettled, orderMark } from '../../../finance/support/vat_returns.js'
import { ctx } from '../../../pdf/runtime/ctx.js'
export class CustomerInvoices {
  static fqcn = 'App\\Support\\CustomerInvoices'
  static get NOTE_MANUAL(): any {
    return R.once(this, 'NOTE_MANUAL', () => 'يدوي')
  }
  static get CREDIT(): any {
    return R.once(this, 'CREDIT', () => 'آجل')
  }
  static get NOTE_ORDER_CANCELLED(): any {
    return R.once(this, 'NOTE_ORDER_CANCELLED', () => 'إلغاء طلب')
  }
  static get SOURCE_CREDIT(): any {
    return R.once(this, 'SOURCE_CREDIT', () => 'إشعار دائن')
  }
  static get SOURCE_DEBIT(): any {
    return R.once(this, 'SOURCE_DEBIT', () => 'إشعار مدين')
  }
  static get SOURCE(): any {
    return R.once(this, 'SOURCE', () => 'فاتورة عميل')
  }

  static async addonsFromCatalog($businessId: any, $lines: any, $strict: any = true): Promise<any> {
    let $ids: any, $addons: any, $out: any, $line: any, $addon: any
    $businessId = R.int($businessId)
    $strict = R.t($strict)
    $ids = R.call(
      R.call(
        R.call(
          R.call(await R.call(F.collect($lines), 'pluck', ['addon_id']), 'filter', []),
          'map',
          [($id: any): any => R.int($id)]
        ),
        'unique',
        []
      ),
      'values',
      []
    )
    if (R.t(R.call($ids, 'isEmpty', []))) {
      return $lines
    }
    $addons = R.call(
      await R.call(
        await R.call(
          R.call(Addon.query().where('business_id', $businessId), 'where', ['active', true]),
          'whereIn',
          ['id', $ids]
        ),
        'get',
        [R.l('id', 'name', 'price')]
      ),
      'keyBy',
      ['id']
    )
    $out = R.l()
    L1: for (const [, v1] of R.each($lines)) {
      $line = v1
      if (!R.t(R.at($line, 'addon_id'))) {
        $out = R.put($out, [R.NEXT], R.cp($line))
        continue L1
      }
      $addon = await R.call($addons, 'get', [R.int(R.at($line, 'addon_id'))])
      if (!R.t($addon)) {
        if (R.t($strict)) {
          R.raise(new RuntimeException(F.__('هذه الإضافة ليست من إضافات متجرك النشطة.')))
        }
        continue L1
      }
      $out = R.put(
        $out,
        [R.NEXT],
        R.cp(
          F.array_merge(
            $line,
            R.m(
              ['addon_id', R.int(R.prop($addon, 'id'))],
              ['product_id', null],
              ['description', R.s(R.prop($addon, 'name'))],
              ['unit_price', F.round(R.num(R.prop($addon, 'price')), 3)]
            )
          )
        )
      )
    }
    return $out
  }

  static async assertLinesBelong($businessId: any, $lines: any): Promise<any> {
    let $line: any, $ok: any
    $businessId = R.int($businessId)
    L2: for (const [, v2] of R.each($lines)) {
      $line = v2
      if (!!R.t(R.at($line, 'product_id')) && !!R.t(R.at($line, 'addon_id'))) {
        R.raise(new RuntimeException(F.__('البند منتجٌ أو إضافة — لا الاثنان معًا.')))
      }
      if (!!R.t(R.at($line, 'product_id'))) {
        $ok = await R.call(
          R.call(Product.query().where('business_id', $businessId), 'whereKey', [
            R.at($line, 'product_id'),
          ]),
          'exists',
          []
        )
        if (!R.t($ok)) {
          R.raise(new RuntimeException(F.__('هذا الصنف ليس من أصناف متجرك.')))
        }
      }
      if (!!R.t(R.at($line, 'addon_id'))) {
        $ok = await R.call(
          R.call(Addon.query().where('business_id', $businessId), 'whereKey', [
            R.at($line, 'addon_id'),
          ]),
          'exists',
          []
        )
        if (!R.t($ok)) {
          R.raise(new RuntimeException(F.__('هذه الإضافة ليست من إضافات متجرك.')))
        }
      }
    }
  }

  static async assertManualCreditNote(
    $invoice: any,
    $amount: any,
    $taxAmount: any,
    $basis: any,
    $forOrderId: any = null,
    $namesLines: any = false
  ): Promise<any> {
    $amount = R.num($amount)
    $taxAmount = R.num($taxAmount)
    if ($basis != null) $basis = R.s($basis)
    if ($forOrderId != null) $forOrderId = R.int($forOrderId)
    $namesLines = R.t($namesLines)
    await ManualInvoiceAdjustments.assertCreditNote(
      $invoice,
      F.round($amount, 3),
      F.round($taxAmount, 3),
      $basis,
      $namesLines
    )
    if (
      !R.t($namesLines) &&
      R.t(await InvoiceLoyalty.returnRulesOn(R.int(R.prop($invoice, 'business_id'))))
    ) {
      await InvoiceLoyalty.assertReturnNamesItsLines($invoice, $basis)
    }
    if ($forOrderId == null) {
      return null
    }
    if (
      !R.same($basis, CustomerCreditNote.RETURN) &&
      !R.t(await BoutiqueAmountCap.scopesToNormalLines($invoice, $basis, $forOrderId))
    ) {
      R.raise(new CreditNoteOrderRefused(F.__('يُسمّى الطلبُ في إشعار الإرجاع وحده.')))
    }
    return await CreditNoteOrders.assertFits(
      $invoice,
      $forOrderId,
      F.round($amount, 3),
      F.round($taxAmount, 3)
    )
  }

  static async attributes(
    $businessId: any,
    $customer: any,
    $data: any,
    $totals: any
  ): Promise<any> {
    let $terms: any, $issuedAt: any, _t1: any, _t2: any
    $businessId = R.int($businessId)
    $terms = R.at($data, 'payment_terms_days') ?? R.prop($customer, 'payment_terms_days')
    $issuedAt = R.at($data, 'issued_at') != null ? Carbon.parse(R.at($data, 'issued_at')) : F.now()
    return R.m(
      ['business_id', $businessId],
      ['customer_id', R.prop($customer, 'id')],
      ['branch_id', R.at($data, 'branch_id') ?? null],
      ['number', null],
      ['status', CustomerInvoice.DRAFT],
      ['issued_at', R.call($issuedAt, 'toDateString', [])],
      [
        'due_at',
        R.at($data, 'due_at') ??
          ($terms != null
            ? R.call(
                R.call(R.call($issuedAt, 'copy', []), 'addDays', [R.int($terms)]),
                'toDateString',
                []
              )
            : null),
      ],
      ['payment_terms_days', $terms],
      [
        'currency',
        await R.call(
          R.call(Currency.query().where('business_id', $businessId), 'where', ['is_base', true]),
          'value',
          ['code']
        ),
      ],
      ['subtotal', R.at($totals, 'subtotal')],
      ['discount_total', R.at($totals, 'discount')],
      ['tax_total', R.at($totals, 'tax')],
      ['total', R.at($totals, 'total')],
      [
        'customer_name',
        R.t((_t1 = R.prop($customer, 'legal_name'))) ? _t1 : R.prop($customer, 'name'),
      ],
      ['customer_tax_number', R.prop($customer, 'tax_number')],
      ['customer_cr', R.prop($customer, 'commercial_registration')],
      [
        'customer_address',
        R.t((_t2 = R.prop($customer, 'billing_address'))) ? _t2 : R.prop($customer, 'address'),
      ],
      ['po_number', R.at($data, 'po_number') ?? null],
      ['contract_number', R.at($data, 'contract_number') ?? null],
      ['external_reference', R.at($data, 'external_reference') ?? null],
      ['department', R.at($data, 'department') ?? R.prop($customer, 'department')],
      ['cost_center', R.at($data, 'cost_center') ?? null],
      ['attention_to', R.at($data, 'attention_to') ?? R.prop($customer, 'contact_person')],
      ['notes', R.at($data, 'notes') ?? null],
      ['internal_notes', R.at($data, 'internal_notes') ?? null]
    )
  }

  static bankMethods(): any {
    return F.array_values(
      F.array_filter(CustomerPayments.METHODS, ($m: any): any => {
        $m = R.s($m)
        return CustomerPayments.sideFor($m) === 'bank'
      })
    )
  }

  static async bareReturnRefusal(
    $invoice: any,
    $items: any,
    $boutiquePieces: any,
    $amount: any
  ): Promise<any> {
    $amount = R.num($amount)
    if (R.t(await BoutiqueInvoiceDues.carriesLivePieces($invoice))) {
      if ($boutiquePieces != null) {
        return await BoutiqueInvoiceDues.returnRefusal($invoice, $boutiquePieces, $amount)
      }
      if (
        $items == null &&
        R.t(
          await R.call(
            R.call(
              R.call(
                R.call(
                  BoutiqueInvoiceLine.query().where('customer_invoice_id', R.prop($invoice, 'id')),
                  'where',
                  ['kind', BoutiqueInvoiceLine.PIECE]
                ),
                'whereNull',
                ['voided_at']
              ),
              'whereRaw',
              ['quantity - returned_quantity > 0.0005']
            ),
            'exists',
            []
          )
        )
      ) {
        return F.__(
          'على هذه الفاتورة قطعة بوتيك: لا يُرجَع مبلغٌ وحده — قل في «قطع البوتيك» كم عاد من كل قطعة (والصفر جواب). وإلّا دُفع للبوتيك ثمنُ قطعةٍ رُدّت.'
        )
      }
    }
    return null
  }

  static async cancel($invoice: any, $reason: any, $userId: any = null): Promise<any> {
    $reason = R.s($reason)
    if ($userId != null) $userId = R.int($userId)
    if (R.same(R.prop($invoice, 'status'), CustomerInvoice.CANCELLED)) {
      return $invoice
    }
    return await DB.transaction(
      (
        ($invoice$0: any): any =>
        async () => {
          let $notes: any, $why: any, $entry: any, $mark: any = null
          let $invoice: any = R.cp($invoice$0)
          await InvoiceStock.lockForCancel($invoice)
          $invoice = await CustomerInvoices.lockInOrder($invoice)
          if (R.same(R.prop($invoice, 'status'), CustomerInvoice.CANCELLED)) {
            return $invoice
          }
          if (R.same(R.prop($invoice, 'status'), CustomerInvoice.ISSUED)) {
            await FinancialCorrections.guard($invoice, FinancialCorrection.INVOICE_CANCEL)
          }
          if (R.cmp(await R.call($invoice, 'paidTotal', []), 0) > 0) {
            R.raise(
              new RuntimeException(
                F.__(
                  'سُدِّد من هذه الفاتورة :n — ألغِ التحصيل أو أصدر إشعار دائن قبل الإلغاء.',
                  R.m(['n', await R.call($invoice, 'paidTotal', [])])
                )
              )
            )
          }
          $notes = await R.call(
            R.call(
              R.call(
                DeliveryNote.query().where('business_id', R.prop($invoice, 'business_id')),
                'where',
                ['customer_invoice_id', R.prop($invoice, 'id')]
              ),
              'where',
              ['status', '!=', InvoiceDeliveries.CANCELLED]
            ),
            'pluck',
            ['number']
          )
          if (R.t(R.call($notes, 'isNotEmpty', []))) {
            R.raise(
              new RuntimeException(
                F.__(
                  'سُلِّم من هذه الفاتورة بمذكّرة :n — ألغِ مذكّرات التسليم قبل إلغائها.',
                  R.m(['n', R.call($notes, 'implode', ['، '])])
                )
              )
            )
          }
          if (R.t(($why = await ManualInvoiceAdjustments.cancelRefusal($invoice)))) {
            R.raise(new RuntimeException($why))
          }
          if (R.t(($why = await BoutiqueInvoiceDues.afterSheetRefusal($invoice)))) {
            R.raise(new RuntimeException($why))
          }
          if (
            R.same(R.prop($invoice, 'status'), CustomerInvoice.ISSUED) &&
            !R.t(await R.call($invoice, 'coversOrders', []))
          ) {
            $entry = await CustomerInvoices.liveEntry($invoice)
            if (R.t($entry)) {
              // Node وحدَه: كما في invoices/cancel.ts
              $mark = await orderMark(ctx().db, ctx().locale, R.int(R.prop($invoice, 'business_id')))
              await Ledger.reverse(
                $entry,
                F.now(),
                $userId,
                R.s(F.__('إلغاء فاتورة عميل ')) + R.s(R.prop($invoice, 'number'))
              )
            }
          }
          await R.call($invoice, 'update', [
            R.m(
              ['status', CustomerInvoice.CANCELLED],
              ['cancelled_at', F.now()],
              ['cancelled_by', $userId],
              ['cancellation_reason', $reason]
            ),
          ])
          await CustomerInvoices.returnPoints($invoice)
          await BoutiqueInvoiceDues.cancelled($invoice, $reason)
          await InvoiceStock.cancelled($invoice, $userId)
          await invoiceSettled(ctx().db, ctx().locale, R.int(R.prop($invoice, 'business_id')), $mark, { kind: 'invoice', invoice_id: R.int(R.prop($invoice, 'id')), basis: 'cancel', userId: $userId })
          await Activity.log(
            'deleted',
            'ألغى فاتورة عميل ' + R.s(R.prop($invoice, 'number')) + ' — ' + R.s($reason),
            R.m(['subject_id', R.prop($invoice, 'id')], ['subject_type', 'customer_invoice'])
          )
          return await R.call($invoice, 'fresh', [])
        }
      )(R.cp($invoice))
    )
  }

  static async compute(
    $businessId: any,
    $lines: any,
    $taxRate: any = null,
    $inclusive: any = null
  ): Promise<any> {
    let $rate: any,
      $items: any,
      $subtotalB: any,
      $discountB: any,
      $taxB: any,
      $sort: any,
      $line: any,
      $qty: any,
      $price: any,
      $lineDiscount: any,
      $grossB: any,
      $gross: any,
      $lineDiscountB: any,
      $netB: any,
      $net: any,
      $lineRate: any,
      $lineTaxB: any,
      $lineTax: any
    void $gross
    $businessId = R.int($businessId)
    if ($taxRate != null) $taxRate = R.num($taxRate)
    if ($inclusive != null) $inclusive = R.t($inclusive)
    $rate = $taxRate ?? (await Vat.rate($businessId))
    $inclusive ??= await Vat.inclusive($businessId)
    $items = R.l()
    $subtotalB = 0
    $discountB = 0
    $taxB = 0
    $sort = 0
    L3: for (const [, v3] of R.each($lines)) {
      $line = v3
      $qty = F.round(R.num(R.at($line, 'quantity') ?? 1), 3)
      $price = F.round(R.num(R.at($line, 'unit_price') ?? 0), 3)
      $lineDiscount = F.round(R.num(R.at($line, 'discount') ?? 0), 3)
      if (R.cmp($qty, 0) <= 0) {
        continue L3
      }
      $grossB = R.call(
        Baisa.halfUp(
          R.call(BigInteger.of(Baisa.of($qty)), 'multipliedBy', [Baisa.of($price)]),
          BigInteger.of(1000)
        ),
        'toInt',
        []
      )
      $gross = Baisa.toMoney($grossB)
      $lineDiscountB = F.min(Baisa.of($lineDiscount), $grossB)
      $lineDiscount = Baisa.toMoney($lineDiscountB)
      $netB = R.num($grossB) - R.num($lineDiscountB)
      $net = Baisa.toMoney($netB)
      $lineRate = F.array_key_exists('tax_rate', $line) ? R.num(R.at($line, 'tax_rate')) : $rate
      $lineTaxB = VatLines.lineTax($netB, R.num($lineRate), $inclusive)
      $lineTax = Baisa.toMoney($lineTaxB)
      $subtotalB = R.add($subtotalB, $grossB)
      $discountB = R.add($discountB, $lineDiscountB)
      $taxB = R.add($taxB, $lineTaxB)
      $items = R.put(
        $items,
        [R.NEXT],
        R.cp(
          R.add(
            R.m(
              ['product_id', R.at($line, 'product_id') ?? null],
              ['addon_id', !!R.t(R.at($line, 'addon_id')) ? R.int(R.at($line, 'addon_id')) : null],
              ['order_item_id', R.at($line, 'order_item_id') ?? null],
              ['description', R.s(R.at($line, 'description') ?? '')],
              ['quantity', $qty],
              ['unit_price', $price],
              ['discount', $lineDiscount],
              [
                'loyalty_discount',
                F.round(
                  F.min(F.max(0, R.num(R.at($line, 'loyalty_discount') ?? 0)), $lineDiscount),
                  3
                ),
              ],
              ['tax_rate', $lineRate],
              ['tax_amount', $lineTax],
              ['line_total', R.t($inclusive) ? $net : Baisa.toMoney(R.add($netB, $lineTaxB))],
              ['sort_order', ($sort = R.num($sort) + 1) - 1],
              ['details', !!R.t(R.at($line, 'details')) ? R.at($line, 'details') : null]
            ),
            F.array_filter(
              R.m(
                ['group', R.at($line, 'group') ?? null],
                ['parent', R.at($line, 'parent') ?? null]
              ),
              ($v: any): any => $v != null
            )
          )
        )
      )
    }
    $subtotalB = R.cp(R.t($inclusive) ? R.num($subtotalB) - R.num($taxB) : $subtotalB)
    return R.m(
      ['items', R.cp($items)],
      ['subtotal', Baisa.toMoney(R.cp($subtotalB))],
      ['discount', Baisa.toMoney(R.cp($discountB))],
      ['tax', Baisa.toMoney(R.cp($taxB))],
      ['total', Baisa.toMoney(R.add(R.num($subtotalB) - R.num($discountB), $taxB))]
    )
  }

  static coveredByPoints($invoice: any): any {
    return (
      R.int(R.prop($invoice, 'loyalty_points')) > 0 &&
      R.num(R.prop($invoice, 'loyalty_discount')) > 0 &&
      F.abs(F.round(R.num(R.prop($invoice, 'total')), 3)) < 0.0005
    )
  }

  static async create(
    $businessId: any,
    $customer: any,
    $data: any,
    $lines: any,
    $userId: any = null
  ): Promise<any> {
    $businessId = R.int($businessId)
    if ($userId != null) $userId = R.int($userId)
    if (!R.same(R.int(R.prop($customer, 'business_id')), $businessId)) {
      R.raise(new RuntimeException(F.__('هذا العميل ليس من عملاء متجرك.')))
    }
    await CustomerInvoices.assertLinesBelong($businessId, $lines)
    return await DB.transaction(
      (
        ($lines$0: any): any =>
        async () => {
          let $loyalty: any,
            $requested: any,
            $agreed: any,
            $fresh: any,
            $quote: any,
            $now: any,
            $currency: any,
            $totals: any,
            $invoice: any
          let $lines: any = R.cp($lines$0)
          await StockLedger.lockShelves(
            $businessId,
            await InvoiceStock.shelvesOf($businessId, $lines)
          )
          $loyalty = R.m(['points', 0], ['discount', 0])
          $requested = R.int(R.at($data, 'redeem_points') ?? 0)
          $agreed =
            R.at($data, 'redeem_discount') != null && R.at($data, 'redeem_discount') !== ''
              ? F.round(R.num(R.at($data, 'redeem_discount')), 3)
              : null
          if (R.cmp($requested, 0) > 0) {
            $fresh = (await R.call($customer, 'fresh', [])) ?? $customer
            $quote = await CustomerInvoices.loyaltyQuote($businessId, $fresh, $lines, $requested)
            if (
              !R.same(R.at($quote, 'points'), $requested) ||
              ($agreed != null && F.abs(R.num(R.at($quote, 'discount')) - R.num($agreed)) > 0.0005)
            ) {
              $now = await CustomerInvoices.loyaltyQuote($businessId, $fresh, $lines)
              $currency = await Money.of($businessId)
              R.raise(
                ValidationException.withMessages(
                  R.m([
                    'redeem_points',
                    R.cmp(R.at($now, 'max_points'), 0) > 0
                      ? F.__(
                          'تغيّر رصيد نقاط العميل أو قواعد الاستبدال — الرصيد الآن :balance نقطة، والخصم المتاح :discount مقابل :points نقطة. اختر من جديد قبل الحفظ.',
                          R.m(
                            ['balance', R.int(R.at($now, 'balance'))],
                            ['discount', Money.format(R.at($now, 'max_discount'), $currency)],
                            ['points', R.at($now, 'max_points')]
                          )
                        )
                      : F.__(
                          'تغيّر رصيد نقاط العميل أو قواعد الاستبدال — الرصيد الآن :balance نقطة، ولا خصمَ بالنقاط على هذه الفاتورة. احفظها بلا خصم.',
                          R.m(['balance', R.int(R.at($now, 'balance'))])
                        ),
                  ])
                )
              )
            }
            $loyalty = $quote
            $lines = await CustomerInvoices.withLoyalty($lines, R.at($quote, 'discount'))
          }
          $totals = await CustomerInvoices.compute($businessId, $lines)
          $invoice = await CustomerInvoice.query().create(
            R.add(
              await CustomerInvoices.attributes($businessId, $customer, $data, $totals),
              R.m(
                ['created_by', $userId],
                ['loyalty_points', R.at($loyalty, 'points')],
                ['loyalty_discount', R.at($loyalty, 'discount')]
              )
            )
          )
          await CustomerInvoices.writeItems($invoice, R.at($totals, 'items'))
          await Activity.log(
            'created',
            'أنشأ مسودّة فاتورة عميل — ' + R.s(R.prop($customer, 'name')),
            R.m(
              ['subject_id', R.prop($invoice, 'id')],
              ['subject_type', 'customer_invoice'],
              ['business_id', $businessId]
            )
          )
          return await R.call($invoice, 'fresh', ['items'])
        }
      )(R.cp($lines))
    )
  }

  static async creditNote(
    $invoice: any,
    $amount: any,
    $taxAmount: any,
    $reason: any,
    $userId: any = null,
    $source: any = CustomerInvoices.NOTE_MANUAL,
    $orderId: any = null,
    $basis: any = null,
    $items: any = null,
    $forOrderId: any = null,
    $revisionId: any = null,
    $returnLines: any = null,
    $boutiquePieces: any = null,
    $requestKey: any = null,
    $requestFingerprint: any = null
  ): Promise<any> {
    $amount = R.num($amount)
    $taxAmount = R.num($taxAmount)
    $reason = R.s($reason)
    if ($userId != null) $userId = R.int($userId)
    $source = R.s($source)
    if ($orderId != null) $orderId = R.int($orderId)
    if ($basis != null) $basis = R.s($basis)
    if ($forOrderId != null) $forOrderId = R.int($forOrderId)
    if ($revisionId != null) $revisionId = R.int($revisionId)
    if ($requestKey != null) $requestKey = R.s($requestKey)
    if ($requestFingerprint != null) $requestFingerprint = R.s($requestFingerprint)
    $amount = F.round($amount, 3)
    if (
      $returnLines != null &&
      (!R.same($source, CustomerInvoices.NOTE_MANUAL) ||
        $revisionId != null ||
        !R.same($basis, CustomerCreditNote.RETURN))
    ) {
      R.raise(new RuntimeException(F.__('البنود المُرجَعة لإشعار إرجاع يدوي وحده.')))
    }
    if (R.cmp($amount, 0) <= 0 && $returnLines == null && $items == null) {
      R.raise(new RuntimeException(F.__('مبلغ إشعار الدائن يجب أن يكون أكبر من صفر.')))
    }
    return await DB.transaction(
      (
        (
          $invoice$0: any,
          $amount$0: any,
          $taxAmount$0: any,
          $items$0: any,
          $forOrderId$0: any
        ): any =>
        async () => {
          let $written: any,
            $why: any,
            $rules: any,
            $boutiquePolicy: any,
            $ret: any,
            _t1c1: any,
            $pieceItems: any,
            $piecesOrder: any,
            $piecesNameIt: any,
            $named: any,
            _t2c1: any,
            $forOrder: any,
            $note: any,
            $cancelled: any,
            $net: any,
            $lines: any
          let $invoice: any = R.cp($invoice$0)
          let $amount: any = R.cp($amount$0)
          let $taxAmount: any = R.cp($taxAmount$0)
          let $items: any = R.cp($items$0)
          let $forOrderId: any = R.cp($forOrderId$0)
          if ($returnLines != null) {
            await BoutiquePartialReturns.lockShelvesFirst(
              $invoice,
              $returnLines,
              R.same($source, CustomerInvoices.NOTE_MANUAL) ? $forOrderId : null
            )
          } else if (R.same($source, CustomerInvoices.NOTE_MANUAL)) {
            await CreditNoteOrders.lockOrderFirst(
              R.int(R.prop($invoice, 'business_id')),
              $forOrderId
            )
          }
          await R.call(
            R.call(Business.query().whereKey(R.prop($invoice, 'business_id')), 'lockForUpdate', []),
            'first',
            []
          )
          $invoice = await R.call(
            CustomerInvoice.query().where('business_id', R.prop($invoice, 'business_id')),
            'findOrFail',
            [R.prop($invoice, 'id')]
          )
          if (
            $requestKey != null &&
            ($written = await CustomerInvoices.writtenByKey(
              R.int(R.prop($invoice, 'business_id')),
              $requestKey,
              R.s($requestFingerprint)
            )) != null
          ) {
            if ($written === false) {
              R.raise(
                new RuntimeException(
                  F.__('هذا النموذج أصدر إشعارًا بطلبٍ آخر — حدّث الصفحة ثم أعد إصدار الإشعار.')
                )
              )
            }
            return await R.call(
              R.call(
                CustomerCreditNote.query().where('business_id', R.prop($invoice, 'business_id')),
                'where',
                ['request_key', $requestKey]
              ),
              'firstOrFail',
              []
            )
          }
          if (!R.same(R.prop($invoice, 'status'), CustomerInvoice.ISSUED)) {
            R.raise(new RuntimeException(F.__('لا يتجاوز إشعارُ الدائن قيمةَ الفاتورة.')))
          }
          if (
            $returnLines == null &&
            $revisionId == null &&
            R.same($source, CustomerInvoices.NOTE_MANUAL) &&
            R.same($basis, CustomerCreditNote.RETURN) &&
            ($why = await CustomerInvoices.bareReturnRefusal(
              $invoice,
              $items,
              $boutiquePieces,
              $amount
            )) != null
          ) {
            R.raise(new RuntimeException($why))
          }
          if (R.same($source, CustomerInvoices.NOTE_MANUAL) && $revisionId == null) {
            await FinancialCorrections.guard($invoice, FinancialCorrection.CREDIT_NOTE)
          }
          $rules = await InvoiceLoyalty.returnRulesOn(R.int(R.prop($invoice, 'business_id')))
          $boutiquePolicy =
            $returnLines != null
              ? await BoutiquePartialReturns.policy(R.int(R.prop($invoice, 'business_id')))
              : null
          if ($returnLines != null && !R.t($rules)) {
            R.raise(
              ValidationException.withMessages(
                R.m([
                  'lines',
                  (await BoutiquePartialReturns.needsReturnRules($invoice, $boutiquePolicy)) ??
                    F.__(
                      'الإرجاع بالبنود وأثره في النقاط مطفأ لهذا المتجر — سياسة محاسبية تنتظر اعتماد المحاسب. أصدر الإشعار بمبلغه كما كان.'
                    ),
                ])
              )
            )
          }
          if ($returnLines != null) {
            $ret = await CustomerInvoices.returnLines($invoice, $returnLines, $boutiquePolicy)
            ;((_t1c1 = R.l(
              R.at($ret, 'amount'),
              R.at($ret, 'tax'),
              CustomerInvoices.mergePieces(R.at($ret, 'items'), $items)
            )),
              ($amount = R.at(_t1c1, 0)),
              ($taxAmount = R.at(_t1c1, 1)),
              ($items = R.at(_t1c1, 2)),
              _t1c1)
            if (
              R.t(
                ($pieceItems = F.array_values(
                  F.array_filter(
                    $items,
                    ($r: any): any =>
                      (R.at($r, 'change') ?? null) === 'returned' && !!R.t(R.at($r, 'piece_item'))
                  )
                ))
              )
            ) {
              $amount = F.round(
                R.add($amount, F.array_sum(F.array_column($pieceItems, 'total'))),
                3
              )
              $taxAmount = F.round(
                R.add($taxAmount, F.array_sum(F.array_column($pieceItems, 'tax'))),
                3
              )
            }
            if (($piecesOrder = await BoutiquePartialReturns.orderOf($invoice, $items)) != null) {
              if ($forOrderId != null && !R.same($forOrderId, $piecesOrder)) {
                R.raise(
                  ValidationException.withMessages(
                    R.m(['order_id', F.__('قطع البوتيك المُرجَعة من طلب آخر غير الذي سُمّي.')])
                  )
                )
              }
              $forOrderId = $piecesOrder
            }
          }
          $piecesNameIt =
            $returnLines == null &&
            $items != null &&
            !R.same($items, R.l()) &&
            R.t($rules) &&
            R.same($source, CustomerInvoices.NOTE_MANUAL) &&
            $revisionId == null &&
            R.same($basis, CustomerCreditNote.RETURN) &&
            R.t(await InvoiceLoyalty.touches($invoice))
          if (R.t($piecesNameIt)) {
            $items = CustomerInvoices.mergePieces(R.l(), $items)
            $named = F.round(F.array_sum(F.array_column($items, 'total')), 3)
            if (R.cmp($amount, 0) > 0 && F.abs(R.num($amount) - R.num($named)) > 0.0005) {
              R.raise(
                ValidationException.withMessages(
                  R.m([
                    'amount',
                    F.__(
                      'لهذه الفاتورة نقاط ولاء — مبلغ إرجاع القطع يُحسب من القطع المسمّاة (:value) لا من مبلغٍ يُكتب.',
                      R.m(['value', F.number_format($named, 3)])
                    ),
                  ])
                )
              )
            }
            ;((_t2c1 = R.l($named, F.round(F.array_sum(F.array_column($items, 'tax')), 3))),
              ($amount = R.at(_t2c1, 0)),
              ($taxAmount = R.at(_t2c1, 1)),
              _t2c1)
          }
          if (R.cmp($amount, 0) <= 0) {
            R.raise(new RuntimeException(F.__('مبلغ إشعار الدائن يجب أن يكون أكبر من صفر.')))
          }
          if (
            R.same($source, CustomerInvoices.NOTE_MANUAL) &&
            $revisionId == null &&
            $returnLines == null &&
            R.same($basis, CustomerCreditNote.RETURN) &&
            ($why = await BoutiqueInvoiceDues.mixedCapRefusal(
              $invoice,
              $items ?? R.l(),
              $amount
            )) != null
          ) {
            R.raise(ValidationException.withMessages(R.m(['pieces', $why])))
          }
          if (
            $returnLines == null &&
            $revisionId == null &&
            R.same($source, CustomerInvoices.NOTE_MANUAL) &&
            ($why = await BoutiqueAmountCap.refusal(
              $invoice,
              $items,
              $amount,
              $forOrderId,
              $basis,
              $taxAmount
            )) != null
          ) {
            R.raise(new RuntimeException($why))
          }
          if (
            R.t(
              ($why = await BoutiqueInvoiceDues.afterSheetRefusal(
                $invoice,
                BoutiqueInvoiceDues.returnedItemIds($items ?? R.l())
              ))
            )
          ) {
            R.raise(new RuntimeException($why))
          }
          $forOrder = null
          if (R.same($source, CustomerInvoices.NOTE_MANUAL)) {
            $forOrder = await CustomerInvoices.assertManualCreditNote(
              $invoice,
              $amount,
              $taxAmount,
              $basis,
              $forOrderId,
              $revisionId != null || $returnLines != null || R.t($piecesNameIt)
            )
          } else if ($forOrderId != null) {
            R.raise(new CreditNoteOrderRefused(F.__('يُسمّى الطلبُ في إشعار الإرجاع وحده.')))
          } else if (
            R.cmp(
              $amount,
              F.round(
                R.add(
                  await R.call($invoice, 'outstanding', []),
                  await R.call($invoice, 'paidTotal', [])
                ),
                3
              )
            ) > 0
          ) {
            R.raise(new RuntimeException(F.__('لا يتجاوز إشعارُ الدائن قيمةَ الفاتورة.')))
          }
          $note = await CustomerCreditNote.query().create(
            R.m(
              ['business_id', R.prop($invoice, 'business_id')],
              ['customer_invoice_id', R.prop($invoice, 'id')],
              [
                'number',
                await CustomerInvoices.sequence(
                  R.int(R.prop($invoice, 'business_id')),
                  'App\\Models\\CustomerCreditNote',
                  'CN-'
                ),
              ],
              ['amount', $amount],
              ['tax_amount', F.round($taxAmount, 3)],
              ['issued_at', R.call(F.now(), 'toDateString', [])],
              ['reason', $reason],
              ['source', $source],
              ['order_id', $orderId],
              ['items', $items],
              ['basis', $basis],
              ['revision_id', $revisionId],
              [
                'points_rule',
                !R.t($rules)
                  ? null
                  : $revisionId != null || $returnLines != null || R.t($piecesNameIt)
                    ? CustomerCreditNote.POINTS_BY_LINES
                    : R.t(
                          await EarnedPointsOnReturn.applies($invoice, $basis, $source, $revisionId)
                        )
                      ? CustomerCreditNote.POINTS_EARNED
                      : R.same($source, CustomerInvoices.NOTE_MANUAL)
                        ? CustomerCreditNote.POINTS_NONE
                        : null,
              ],
              ['created_by', $userId],
              ['request_key', $requestKey],
              ['request_fingerprint', $requestKey == null ? null : $requestFingerprint]
            )
          )
          if (R.t($forOrder)) {
            await CreditNoteOrders.record(
              $note,
              $forOrder,
              CustomerCreditNoteOrder.AT_ISSUE,
              $reason,
              $userId
            )
          }
          if (!R.t($rules)) {
            $revisionId != null
              ? await CustomerInvoices.returnPointsForCredit($invoice, $note)
              : await CustomerInvoices.returnPointsByAmount($invoice, $note)
          } else if ($revisionId != null) {
            await CustomerInvoices.returnPointsForCredit($invoice, $note)
            await InvoiceLoyalty.followNet(
              $invoice,
              -R.num($amount),
              'cn:' + R.s(R.prop($note, 'id')),
              'إشعار دائن ' + R.s(R.prop($note, 'number')),
              $userId
            )
          } else if ($returnLines != null || R.t($piecesNameIt)) {
            await CustomerInvoices.returnPointsForReturn($invoice, $note)
            await InvoiceLoyalty.followNet(
              $invoice,
              -R.num($amount),
              'cn:' + R.s(R.prop($note, 'id')),
              'إشعار إرجاع ' + R.s(R.prop($note, 'number')),
              $userId
            )
          } else if (R.same($source, CustomerInvoices.NOTE_MANUAL)) {
            await InvoiceLoyalty.noteLeavesPoints($invoice, $note)
          }
          if (
            R.t($rules) &&
            R.t(await EarnedPointsOnReturn.applies($invoice, $basis, $source, $revisionId))
          ) {
            await EarnedPointsOnReturn.reverse($invoice, $note, $userId)
          }
          await BoutiqueInvoiceDues.returned($invoice, $note, $items ?? R.l())
          await BoutiqueInvoiceDues.sync(R.int(R.prop($invoice, 'id')))
          if (!R.same($source, CustomerInvoices.NOTE_MANUAL)) {
            $cancelled = R.t($orderId)
              ? await R.call(
                  R.call(
                    Order.query().where('business_id', R.prop($invoice, 'business_id')),
                    'whereKey',
                    [$orderId]
                  ),
                  'value',
                  ['number']
                )
              : null
            await Activity.log(
              'created',
              'أُصدر إشعار دائن ' +
                R.s(R.prop($note, 'number')) +
                ' بمبلغ ' +
                R.s($amount) +
                ' على ' +
                R.s(R.prop($invoice, 'number')) +
                ' بإلغاء طلب' +
                R.s(R.t($cancelled) ? ' ' + R.s($cancelled) : '') +
                ' — ' +
                R.s($reason),
              R.m(['subject_id', R.prop($note, 'id')], ['subject_type', 'customer_credit_note'])
            )
            return $note
          }
          $net = F.round(R.num($amount) - R.num($taxAmount), 3)
          $lines = R.l()
          if (R.cmp($net, 0) > 0) {
            $lines = R.put($lines, [R.NEXT], R.m(['account', 'sales_returns'], ['debit', $net]))
          }
          if (R.cmp($taxAmount, 0) > 0) {
            $lines = R.put(
              $lines,
              [R.NEXT],
              R.m(['account', 'tax_payable'], ['debit', F.round($taxAmount, 3)])
            )
          }
          $lines = R.put($lines, [R.NEXT], R.m(['account', 'receivable'], ['credit', $amount]))
          // Node وحدَه: كما في invoices/credit_note.ts
          const $mark = R.cmp($taxAmount, 0) > 0 ? await orderMark(ctx().db, ctx().locale, R.int(R.prop($invoice, 'business_id'))) : null
          await Ledger.post(
            R.int(R.prop($invoice, 'business_id')),
            R.s(F.__('إشعار دائن ')) +
              R.s(R.prop($note, 'number')) +
              ' — ' +
              R.s(R.prop($invoice, 'number')),
            R.cp($lines),
            F.now(),
            CustomerInvoices.SOURCE_CREDIT,
            R.prop($invoice, 'branch_id'),
            $userId,
            $note
          )
          await invoiceSettled(ctx().db, ctx().locale, R.int(R.prop($invoice, 'business_id')), $mark, { kind: 'note', invoice_id: R.int(R.prop($invoice, 'id')), note_id: R.int(R.prop($note, 'id')), note: R.s(R.prop($note, 'number')), order: R.t($forOrder) ? R.int(R.prop($forOrder, 'id')) : null, basis: R.t($basis) ? R.s($basis) : 'error', policy: $basis === 'discount' && ['1', 'true'].includes(String((ctx().request as any)?.input?.('vat_policy') ?? '')), userId: $userId } as any)
          if ($returnLines != null) {
            await BoutiquePartialReturns.apply($invoice, $note)
          }
          await Activity.log(
            'created',
            'أصدر إشعار دائن ' +
              R.s(R.prop($note, 'number')) +
              ' بمبلغ ' +
              R.s($amount) +
              ' على ' +
              R.s(R.prop($invoice, 'number')) +
              R.s(
                R.t($basis)
                  ? ' — ' + R.s(R.at(CustomerCreditNote.BASIS_LABELS, $basis) ?? $basis)
                  : ''
              ) +
              R.s(R.t($forOrder) ? ' — عن الطلب ' + R.s(R.prop($forOrder, 'number')) : '') +
              ' — ' +
              R.s($reason),
            R.m(['subject_id', R.prop($note, 'id')], ['subject_type', 'customer_credit_note'])
          )
          return $note
        }
      )(R.cp($invoice), R.cp($amount), R.cp($taxAmount), R.cp($items), R.cp($forOrderId))
    )
  }

  static creditNoteFingerprint($businessId: any, $invoiceId: any, $data: any): any {
    let $baisa: any, $canon: any
    $businessId = R.int($businessId)
    $invoiceId = R.int($invoiceId)
    $baisa = ($v: any): any => ($v == null || $v === '' ? null : R.int(F.round(R.num($v) * 1000)))
    $canon = ($v: any): any => {
      let $out: any, $k: any, $x: any
      if (!F.is_array($v)) {
        return F.is_numeric($v) ? F.round(R.num($v), 3) : $v
      }
      $out = R.l()
      L4: for (const [k4, v4] of R.each($v)) {
        $k = k4
        $x = v4
        $out = R.put($out, [R.s($k)], R.cp($canon($x)))
      }
      F.ksort($out, 2)
      return $out
    }
    return F.hash(
      'sha256',
      F.json_encode(
        R.l(
          $businessId,
          $invoiceId,
          R.s(R.at($data, 'basis') ?? ''),
          $baisa(R.at($data, 'amount') ?? null),
          $baisa(R.at($data, 'tax_amount') ?? null),
          R.at($data, 'order_id') != null && R.at($data, 'order_id') !== ''
            ? R.int(R.at($data, 'order_id'))
            : null,
          $canon(F.array_values(R.arr(R.at($data, 'lines') ?? R.l()))),
          $canon(R.arr(R.at($data, 'pieces') ?? R.l()))
        )
      )
    )
  }

  static async debitNote(
    $invoice: any,
    $amount: any,
    $taxAmount: any,
    $reason: any,
    $items: any,
    $basis: any = null,
    $revisionId: any = null,
    $userId: any = null
  ): Promise<any> {
    $amount = R.num($amount)
    $taxAmount = R.num($taxAmount)
    $reason = R.s($reason)
    if ($basis != null) $basis = R.s($basis)
    if ($revisionId != null) $revisionId = R.int($revisionId)
    if ($userId != null) $userId = R.int($userId)
    $amount = F.round($amount, 3)
    $taxAmount = F.round($taxAmount, 3)
    if (R.cmp($amount, 0) <= 0) {
      R.raise(new RuntimeException(F.__('مبلغ الإشعار المدين يجب أن يكون أكبر من صفر.')))
    }
    if (!R.same(R.prop($invoice, 'status'), CustomerInvoice.ISSUED)) {
      R.raise(new RuntimeException(F.__('لا يصدر إشعارٌ مدين إلّا على فاتورةٍ صادرة.')))
    }
    if (R.t(await R.call($invoice, 'coversOrders', []))) {
      R.raise(
        new RuntimeException(F.__('هذه الفاتورة مولودة من طلب — يُصحَّح مالها بتصحيح الطلب نفسه.'))
      )
    }
    return await DB.transaction(async () => {
      let $note: any, $net: any, $lines: any
      $note = await CustomerDebitNote.query().create(
        R.m(
          ['business_id', R.prop($invoice, 'business_id')],
          ['customer_invoice_id', R.prop($invoice, 'id')],
          [
            'number',
            await CustomerInvoices.sequence(
              R.int(R.prop($invoice, 'business_id')),
              'App\\Models\\CustomerDebitNote',
              'DN-'
            ),
          ],
          ['amount', $amount],
          ['tax_amount', $taxAmount],
          ['issued_at', R.call(F.now(), 'toDateString', [])],
          ['basis', $basis],
          ['reason', $reason],
          ['items', $items],
          ['revision_id', $revisionId],
          ['created_by', $userId]
        )
      )
      $net = F.round(R.num($amount) - R.num($taxAmount), 3)
      $lines = R.l(R.m(['account', 'receivable'], ['debit', $amount]))
      if (R.cmp($net, 0) > 0) {
        $lines = R.put($lines, [R.NEXT], R.m(['account', 'sales'], ['credit', $net]))
      }
      if (R.cmp($taxAmount, 0) > 0) {
        $lines = R.put($lines, [R.NEXT], R.m(['account', 'tax_payable'], ['credit', $taxAmount]))
      }
      await Ledger.post(
        R.int(R.prop($invoice, 'business_id')),
        R.s(F.__('إشعار مدين ')) +
          R.s(R.prop($note, 'number')) +
          ' — ' +
          R.s(R.prop($invoice, 'number')),
        R.cp($lines),
        F.now(),
        CustomerInvoices.SOURCE_DEBIT,
        R.prop($invoice, 'branch_id'),
        $userId,
        $note
      )
      await Activity.log(
        'created',
        'أصدر إشعار مدين ' +
          R.s(R.prop($note, 'number')) +
          ' بمبلغ ' +
          R.s($amount) +
          ' على ' +
          R.s(R.prop($invoice, 'number')),
        R.m(['subject_id', R.prop($note, 'id')], ['subject_type', 'customer_debit_note'])
      )
      if (R.t(await InvoiceLoyalty.returnRulesOn(R.int(R.prop($invoice, 'business_id'))))) {
        await InvoiceLoyalty.followNet(
          $invoice,
          $amount,
          'dn:' + R.s(R.prop($note, 'id')),
          'إشعار مدين ' + R.s(R.prop($note, 'number')),
          $userId
        )
      }
      return $note
    })
  }

  static async draft($businessId: any, $customer: any, $data: any, $lines: any): Promise<any> {
    let $loyalty: any, $quote: any, $totals: any, $invoice: any
    $businessId = R.int($businessId)
    if ($customer != null && !R.same(R.int(R.prop($customer, 'business_id')), $businessId)) {
      R.raise(new RuntimeException(F.__('هذا العميل ليس من عملاء متجرك.')))
    }
    $loyalty = R.m(['points', 0], ['discount', 0])
    if ($customer != null && R.int(R.at($data, 'redeem_points') ?? 0) > 0) {
      $quote = await CustomerInvoices.loyaltyQuote(
        $businessId,
        $customer,
        $lines,
        R.int(R.at($data, 'redeem_points'))
      )
      if (R.cmp(R.at($quote, 'points'), 0) > 0) {
        $loyalty = $quote
        $lines = await CustomerInvoices.withLoyalty($lines, R.at($quote, 'discount'))
      }
    }
    $totals = await CustomerInvoices.compute($businessId, $lines)
    $invoice = new CustomerInvoice(
      R.add(
        await CustomerInvoices.attributes($businessId, $customer, $data, $totals),
        R.m(
          ['loyalty_points', R.at($loyalty, 'points')],
          ['loyalty_discount', R.at($loyalty, 'discount')]
        )
      )
    )
    R.call($invoice, 'setRelation', [
      'items',
      R.call(F.collect(R.at($totals, 'items')), 'map', [
        ($item: any): any => new CustomerInvoiceItem($item),
      ]),
    ])
    if ($customer != null) {
      R.call($invoice, 'setRelation', ['customer', $customer])
    }
    return $invoice
  }

  static async givePoints($invoice: any, $points: any, $key: any, $note: any): Promise<any> {
    let $customer: any
    $points = R.int($points)
    $key = R.s($key)
    $note = R.s($note)
    if (
      R.cmp($points, 0) <= 0 ||
      !R.t(R.prop($invoice, 'customer_id')) ||
      R.t(await R.call(PointTransaction.query().where('source_key', $key), 'exists', []))
    ) {
      return null
    }
    $customer = await R.call(
      R.call(
        R.call(
          R.call(Customer.query().withTrashed(), 'where', [
            'business_id',
            R.prop($invoice, 'business_id'),
          ]),
          'whereKey',
          [R.prop($invoice, 'customer_id')]
        ),
        'lockForUpdate',
        []
      ),
      'first',
      []
    )
    if (!R.t($customer)) {
      return null
    }
    await R.call($customer, 'increment', ['points', $points])
    await PointTransaction.query().create(
      R.m(
        ['business_id', R.int(R.prop($invoice, 'business_id'))],
        ['customer_id', R.prop($customer, 'id')],
        ['customer_invoice_id', R.prop($invoice, 'id')],
        ['type', 'earn'],
        ['points', $points],
        ['balance_after', R.int(R.prop($customer, 'points'))],
        ['note', F.mb_substr($note, 0, 250)],
        ['source_key', $key]
      )
    )
  }

  static async issue($invoice: any, $userId: any = null, $stockDecision: any = null): Promise<any> {
    if ($userId != null) $userId = R.int($userId)
    return await DB.transaction(async () => {
      let $shelves: any, $locked: any, _t1c1: any, $invoiceId: any
      $shelves = await InvoiceStock.lockForIssue($invoice)
      $locked = await CustomerInvoices.lockInOrder($invoice)
      if (R.same(R.prop($locked, 'status'), CustomerInvoice.CANCELLED)) {
        R.raise(new RuntimeException(F.__('لا تُصدَر فاتورةٌ ملغاة.')))
      }
      if (R.same(R.prop($locked, 'status'), CustomerInvoice.ISSUED)) {
        return $locked
      }
      await InvoiceStock.resolve($locked, $stockDecision)
      if (R.num(R.prop($locked, 'total')) <= 0 && !R.t(CustomerInvoices.coveredByPoints($locked))) {
        R.raise(new RuntimeException(F.__('لا تُصدَر فاتورةٌ بلا مبلغ.')))
      }
      await CustomerInvoices.spendPoints($locked)
      await R.call($locked, 'update', [
        R.m(
          [
            'number',
            R.t((_t1c1 = R.prop($locked, 'number')))
              ? _t1c1
              : await CustomerInvoices.nextNumber(R.int(R.prop($locked, 'business_id'))),
          ],
          ['status', CustomerInvoice.ISSUED],
          ['issued_by_at', F.now()],
          [Snapshot.COLUMN, await Snapshot.capture(R.int(R.prop($locked, 'business_id')))]
        ),
      ])
      await CustomerInvoices.post($locked, $userId)
      await BoutiqueInvoiceDues.snapshot($locked)
      await BoutiqueInvoicePieces.snapshot($locked)
      await BoutiqueInvoiceDues.sync(R.int(R.prop($locked, 'id')))
      await InvoiceStock.issued($locked, $shelves, $userId)
      await Activity.log(
        'updated',
        'أصدر فاتورة عميل ' +
          R.s(R.prop($locked, 'number')) +
          ' بمبلغ ' +
          R.s(R.prop($locked, 'total')),
        R.m(
          ['subject_id', R.prop($locked, 'id')],
          ['subject_type', 'customer_invoice'],
          ['business_id', R.int(R.prop($locked, 'business_id'))]
        )
      )
      if (R.num(R.prop($locked, 'total')) <= 0) {
        $invoiceId = R.int(R.prop($locked, 'id'))
        await DB.afterCommit(
          async () => await CustomerInvoicePreparations.afterIssuedPaid($invoiceId, $userId)
        )
      }
      return await R.call($locked, 'fresh', [])
    })
  }

  static async liveEntry($invoice: any): Promise<any> {
    return await R.call(
      R.call(
        R.call(
          R.call(
            R.call(
              R.call(
                R.call(
                  JournalEntry.query().where('business_id', R.prop($invoice, 'business_id')),
                  'where',
                  ['sourceable_type', 'App\\Models\\CustomerInvoice']
                ),
                'where',
                ['sourceable_id', R.prop($invoice, 'id')]
              ),
              'where',
              ['source', CustomerInvoices.SOURCE]
            ),
            'whereNull',
            ['reverses_id']
          ),
          'whereNull',
          ['reversed_at']
        ),
        'latest',
        ['id']
      ),
      'first',
      []
    )
  }

  static async lockInOrder($invoice: any): Promise<any> {
    await R.call(
      R.call(Business.query().whereKey(R.prop($invoice, 'business_id')), 'lockForUpdate', []),
      'first',
      []
    )
    return await R.call(
      R.call(
        CustomerInvoice.query().where('business_id', R.prop($invoice, 'business_id')),
        'lockForUpdate',
        []
      ),
      'findOrFail',
      [R.prop($invoice, 'id')]
    )
  }

  static loyaltyBase($lines: any): any {
    let $base: any, $other: any, $line: any, $qty: any, $gross: any
    $base = 0
    $other = 0
    L5: for (const [, v5] of R.each($lines)) {
      $line = v5
      $qty = F.round(R.num(R.at($line, 'quantity') ?? 1), 3)
      if (R.cmp($qty, 0) <= 0) {
        continue L5
      }
      $gross = F.round(R.num($qty) * F.round(R.num(R.at($line, 'unit_price') ?? 0), 3), 3)
      $base = F.round(R.add($base, $gross), 3)
      $other = F.round(
        R.add($other, F.min(F.max(0, F.round(R.num(R.at($line, 'discount') ?? 0), 3)), $gross)),
        3
      )
    }
    return R.l($base, $other)
  }

  static async loyaltyQuote(
    $businessId: any,
    $customer: any,
    $lines: any,
    $requested: any = null
  ): Promise<any> {
    let _t1: any, $base: any, $other: any
    $businessId = R.int($businessId)
    if ($requested != null) $requested = R.int($requested)
    ;((_t1 = CustomerInvoices.loyaltyBase($lines)),
      ($base = R.at(_t1, 0)),
      ($other = R.at(_t1, 1)),
      _t1)
    return Loyalty.quote(
      await Loyalty.rules($businessId),
      R.prop($customer, 'points'),
      $base,
      $other,
      $requested
    )
  }

  static mergePieces($lineItems: any, $pieceItems: any): any {
    let $taken: any, $out: any, $row: any, $qty: any, $last: any
    $taken = F.array_column($lineItems, 'key')
    $out = R.cp($lineItems)
    L6: for (const [, v6] of R.each($pieceItems ?? R.l())) {
      $row = v6
      if (
        !!R.t(R.at($row, 'piece_item')) ||
        !R.t(F.preg_match('/^i\\d+$/', R.s(R.at($row, 'key') ?? '')))
      ) {
        $out = R.put($out, [R.NEXT], R.cp($row))
        continue L6
      }
      if (F.in_array(R.at($row, 'key'), $taken, true)) {
        R.raise(
          ValidationException.withMessages(
            R.m([
              'lines',
              F.__(
                '«:d» مُرجَعٌ بالبنود وبالقطع معًا — يُرجَع بأحدهما فلا يُعدّ مرّتين.',
                R.m(['d', R.s(R.at($row, 'description') ?? '')])
              ),
            ])
          )
        )
      }
      $qty = F.round(R.num(R.at($row, 'quantity_before')) - R.num(R.at($row, 'quantity_after')), 3)
      $out = R.put(
        $out,
        [R.NEXT],
        R.cp(R.add(R.add($row, R.m(['change_was', R.at($row, 'change') ?? null])), R.l()))
      )
      $last = F.array_key_last(R.cp($out))
      $out = R.put($out, [$last, 'change'], 'returned')
      $out = R.put($out, [$last, 'piece_item'], true)
      $out = R.put($out, [$last, 'quantity_returned'], R.cp($qty))
    }
    return F.array_values(R.cp($out))
  }

  static methods(): any {
    return F.array_merge(R.l(CustomerInvoices.CREDIT), CustomerPayments.METHODS)
  }

  static async nextNumber($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    return await CustomerInvoices.sequence($businessId, 'App\\Models\\CustomerInvoice', 'CINV-')
  }

  static pointsDueBack($spent: any, $credited: any, $total: any): any {
    let $creditedB: any, $totalB: any
    $spent = R.int($spent)
    $credited = R.num($credited)
    $total = R.num($total)
    if (R.cmp($spent, 0) <= 0 || R.cmp($credited, 0) <= 0 || R.cmp($total, 0) <= 0) {
      return 0
    }
    $creditedB = R.int(F.round(R.num($credited) * 1000))
    $totalB = R.int(F.round(R.num($total) * 1000))
    if (R.cmp($creditedB, $totalB) >= 0) {
      return $spent
    }
    return F.min(
      $spent,
      R.call(
        R.call(R.call(BigInteger.of($spent), 'multipliedBy', [$creditedB]), 'quotient', [$totalB]),
        'toInt',
        []
      )
    )
  }

  static async pointsDueBackFor($invoice: any, $spent: any): Promise<any> {
    let $issued: any, $now: any
    $spent = R.int($spent)
    $issued = R.int(
      F.round(
        R.num(await R.call(R.call($invoice, 'items', []), 'sum', ['loyalty_discount'])) * 1000
      )
    )
    if (R.cmp($spent, 0) <= 0 || R.cmp($issued, 0) <= 0) {
      return 0
    }
    $now = R.int(
      F.round(
        R.num(
          F.array_sum(
            F.array_map(
              ($l: any): any => R.num(R.at($l, 'loyalty_discount') ?? 0),
              R.at(await CustomerInvoiceEdits.state($invoice), 'lines')
            )
          )
        ) * 1000
      )
    )
    return F.min(
      $spent,
      R.call(
        R.call(
          R.call(BigInteger.of($spent), 'multipliedBy', [F.max(0, R.num($issued) - R.num($now))]),
          'quotient',
          [$issued]
        ),
        'toInt',
        []
      )
    )
  }

  static async pointsReturned($invoice: any): Promise<any> {
    return R.int(
      await R.call(
        R.call(
          R.call(
            PointTransaction.query().where('business_id', R.prop($invoice, 'business_id')),
            'where',
            ['customer_invoice_id', R.prop($invoice, 'id')]
          ),
          'where',
          ['source_key', 'like', R.s(CustomerInvoices.redeemKey($invoice)) + ':%']
        ),
        'sum',
        ['points']
      )
    )
  }

  static async pointsReturnedByLines($invoice: any): Promise<any> {
    let $keys: any
    $keys = R.call(
      R.call(
        await R.call(
          R.call(
            R.call(
              CustomerCreditNote.query().where('business_id', R.prop($invoice, 'business_id')),
              'where',
              ['customer_invoice_id', R.prop($invoice, 'id')]
            ),
            'whereNotNull',
            ['revision_id']
          ),
          'pluck',
          ['id']
        ),
        'map',
        [($id: any): any => R.s(CustomerInvoices.redeemKey($invoice)) + ':cn:' + R.s($id)]
      ),
      'all',
      []
    )
    return R.same($keys, R.l())
      ? 0
      : R.int(
          await R.call(
            R.call(
              R.call(
                PointTransaction.query().where('business_id', R.prop($invoice, 'business_id')),
                'where',
                ['customer_invoice_id', R.prop($invoice, 'id')]
              ),
              'whereIn',
              ['source_key', $keys]
            ),
            'sum',
            ['points']
          )
        )
  }

  static async pointsSpent($invoice: any): Promise<any> {
    return R.int(
      F.abs(
        R.int(
          await R.call(
            R.call(
              R.call(
                PointTransaction.query().where('business_id', R.prop($invoice, 'business_id')),
                'where',
                ['customer_invoice_id', R.prop($invoice, 'id')]
              ),
              'where',
              ['source_key', CustomerInvoices.redeemKey($invoice)]
            ),
            'value',
            ['points']
          )
        )
      )
    )
  }

  static async post($invoice: any, $userId: any): Promise<any> {
    if ($userId != null) $userId = R.int($userId)
    if (R.t(await R.call($invoice, 'coversOrders', []))) {
      return null
    }
    await CustomerInvoices.postEntry($invoice, $userId)
  }

  static async postEntry(
    $invoice: any,
    $userId: any,
    $date: any = null,
    $description: any = null
  ): Promise<any> {
    let $net: any, $tax: any, $lines: any
    if ($userId != null) $userId = R.int($userId)
    if ($description != null) $description = R.s($description)
    $net = F.round(
      R.num(R.prop($invoice, 'subtotal')) - R.num(R.prop($invoice, 'discount_total')),
      3
    )
    $tax = F.round(R.num(R.prop($invoice, 'tax_total')), 3)
    if (
      F.round(R.num(R.prop($invoice, 'total')), 3) <= 0 &&
      R.cmp($net, 0) <= 0 &&
      R.cmp($tax, 0) <= 0
    ) {
      await BooksPeriod.assertOpen(
        R.int(R.prop($invoice, 'business_id')),
        Carbon.parse($date ?? R.prop($invoice, 'issued_at'))
      )
      return null
    }
    $lines = R.l(
      R.m(['account', 'receivable'], ['debit', F.round(R.num(R.prop($invoice, 'total')), 3)])
    )
    if (R.cmp($net, 0) > 0) {
      $lines = R.put($lines, [R.NEXT], R.m(['account', 'sales'], ['credit', $net]))
    }
    if (R.cmp($tax, 0) > 0) {
      $lines = R.put($lines, [R.NEXT], R.m(['account', 'tax_payable'], ['credit', $tax]))
    }
    return await Ledger.post(
      R.int(R.prop($invoice, 'business_id')),
      $description ?? R.s(F.__('فاتورة عميل ')) + R.s(R.prop($invoice, 'number')),
      R.cp($lines),
      $date ?? Carbon.parse(R.prop($invoice, 'issued_at')),
      CustomerInvoices.SOURCE,
      R.prop($invoice, 'branch_id'),
      $userId,
      $invoice
    )
  }

  static redeemKey($invoice: any): any {
    return 'cinv:' + R.s(R.prop($invoice, 'id')) + ':redeem'
  }

  static async returnLines($invoice: any, $wanted: any, $boutiquePolicy: any = null): Promise<any> {
    let $state: any,
      $returned: any,
      $items: any,
      $seen: any,
      $w: any,
      $key: any,
      $q: any,
      $line: any,
      $qty: any,
      $before: any,
      $left: any,
      $after: any,
      $boutique: any,
      $upTo: any,
      $total: any,
      $tax: any
    $state = R.call(F.collect(R.at(await CustomerInvoiceEdits.state($invoice), 'lines')), 'keyBy', [
      'key',
    ])
    $returned = await CustomerInvoices.returnedQuantities($invoice)
    $items = R.l()
    $seen = R.l()
    L7: for (const [, v7] of R.each($wanted)) {
      $w = v7
      $key = R.s(R.at($w, 'key') ?? '')
      $q = F.round(R.num(R.at($w, 'quantity') ?? 0), 3)
      if (R.cmp($q, 0) <= 0) {
        continue L7
      }
      $line = await R.call($state, 'get', [$key])
      if (!R.t($line) || R.at($seen, $key) != null) {
        R.raise(ValidationException.withMessages(R.m(['lines', F.__('بندٌ ليس من هذه الفاتورة.')])))
      }
      $seen = R.put($seen, [$key], true)
      $qty = F.round(R.num(R.at($line, 'quantity')), 3)
      $before = F.round(R.num(R.at($returned, $key) ?? 0), 3)
      $left = F.round(R.num($qty) - R.num($before), 3)
      if (R.cmp($q, R.add($left, 0.0005)) > 0) {
        R.raise(
          ValidationException.withMessages(
            R.m([
              'lines',
              F.__(
                'لا يُرجَع من «:d» أكثر مما بقي منه (:n).',
                R.m(
                  ['d', R.at($line, 'description')],
                  ['n', F.rtrim(F.rtrim(F.number_format(F.max(0, $left), 3, '.', ''), '0'), '.')]
                )
              ),
            ])
          )
        )
      }
      $after = F.round(R.add($before, $q), 3)
      $boutique = await BoutiquePartialReturns.plan(
        $invoice,
        $line,
        $q,
        R.at($w, 'pieces') ?? null,
        $boutiquePolicy
      )
      $upTo = (
        ($qty: any): any =>
        ($value: any, $cum: any): any => {
          $value = R.num($value)
          $cum = R.num($cum)
          return F.abs(R.num($cum) - R.num($qty)) < 0.0005
            ? F.round($value, 3)
            : F.round(R.div(R.num($value) * R.num($cum), R.num($qty)), 3)
        }
      )($qty)
      $total = F.round(
        R.num($upTo(R.num(R.at($line, 'line_total')), $after)) -
          R.num($upTo(R.num(R.at($line, 'line_total')), $before)),
        3
      )
      $tax = F.round(
        R.num($upTo(R.num(R.at($line, 'tax_amount') ?? 0), $after)) -
          R.num($upTo(R.num(R.at($line, 'tax_amount') ?? 0), $before)),
        3
      )
      $items = R.put(
        $items,
        [R.NEXT],
        R.m(
          ['key', $key],
          ['change', 'returned'],
          ['description', R.s(R.at($line, 'description'))],
          ['quantity_before', $left],
          ['quantity_after', F.round(R.num($qty) - R.num($after), 3)],
          ['line_quantity', $qty],
          ['returned_before', $before],
          ['quantity_returned', $q],
          ['unit_price', F.round(R.num(R.at($line, 'unit_price')), 3)],
          ['tax_rate', F.round(R.num(R.at($line, 'tax_rate')), 3)],
          ['taxable', F.round(R.num($total) - R.num($tax), 3)],
          ['tax', $tax],
          ['total', $total],
          [
            'order_item_id',
            R.at($line, 'order_item_id') != null ? R.int(R.at($line, 'order_item_id')) : null,
          ],
          R.spread(
            $boutique != null
              ? R.m(
                  ['boutique', $boutique],
                  [
                    'boutique_policy',
                    $boutiquePolicy ??
                      (await BoutiquePartialReturns.policy(R.int(R.prop($invoice, 'business_id')))),
                  ]
                )
              : R.l()
          )
        )
      )
    }
    if (R.same($items, R.l())) {
      R.raise(
        ValidationException.withMessages(R.m(['lines', F.__('حدّد البنود المُرجَعة وكمياتها.')]))
      )
    }
    return R.m(
      ['amount', F.round(F.array_sum(F.array_column(R.cp($items), 'total')), 3)],
      ['tax', F.round(F.array_sum(F.array_column(R.cp($items), 'tax')), 3)],
      ['items', R.cp($items)]
    )
  }

  static async returnNotes($invoice: any): Promise<any> {
    return await R.call(
      R.call(
        R.call(
          R.call(
            R.call(
              R.call(
                CustomerCreditNote.query().where('business_id', R.prop($invoice, 'business_id')),
                'where',
                ['customer_invoice_id', R.prop($invoice, 'id')]
              ),
              'whereNull',
              ['revision_id']
            ),
            'whereNotNull',
            ['items']
          ),
          'where',
          ['source', CustomerInvoices.NOTE_MANUAL]
        ),
        'orderBy',
        ['id']
      ),
      'get',
      [R.l('id', 'items')]
    )
  }

  static async returnPoints($invoice: any): Promise<any> {
    let $spent: any, _t1: any, $label: any
    $spent = await CustomerInvoices.pointsSpent($invoice)
    if (R.cmp($spent, 0) <= 0) {
      return null
    }
    $label = R.t((_t1 = R.prop($invoice, 'number'))) ? _t1 : '#' + R.s(R.prop($invoice, 'id'))
    await CustomerInvoices.givePoints(
      $invoice,
      R.num($spent) - R.num(await CustomerInvoices.pointsReturned($invoice)),
      R.s(CustomerInvoices.redeemKey($invoice)) + ':reverse',
      'إعادة نقاط مستبدلة — إلغاء فاتورة ' + R.s($label)
    )
  }

  static async returnPointsByAmount($invoice: any, $note: any): Promise<any> {
    let $locked: any, $spent: any, $credited: any, $give: any
    $locked = await R.call(
      R.call(
        CustomerInvoice.query().where('business_id', R.prop($invoice, 'business_id')),
        'lockForUpdate',
        []
      ),
      'find',
      [R.prop($invoice, 'id')]
    )
    if (!R.t($locked) || R.int(R.prop($locked, 'loyalty_points')) <= 0) {
      return null
    }
    $spent = await CustomerInvoices.pointsSpent($locked)
    if (R.cmp($spent, 0) <= 0) {
      return null
    }
    $credited = F.round(
      R.num(
        await R.call(
          CustomerCreditNote.query().where('customer_invoice_id', R.prop($locked, 'id')),
          'sum',
          ['amount']
        )
      ),
      3
    )
    $give =
      R.num(CustomerInvoices.pointsDueBack($spent, $credited, R.num(R.prop($locked, 'total')))) -
      R.num(await CustomerInvoices.pointsReturned($locked))
    await CustomerInvoices.givePoints(
      $locked,
      $give,
      R.s(CustomerInvoices.redeemKey($locked)) + ':cn:' + R.s(R.prop($note, 'id')),
      'إعادة نقاط مستبدلة بنسبة إشعار الدائن ' +
        R.s(R.prop($note, 'number')) +
        ' — فاتورة ' +
        R.s(R.prop($locked, 'number'))
    )
  }

  static async returnPointsForCredit($invoice: any, $note: any): Promise<any> {
    let $locked: any, $spent: any, $give: any
    $locked = await R.call(
      R.call(
        CustomerInvoice.query().where('business_id', R.prop($invoice, 'business_id')),
        'lockForUpdate',
        []
      ),
      'find',
      [R.prop($invoice, 'id')]
    )
    if (!R.t($locked) || R.int(R.prop($locked, 'loyalty_points')) <= 0) {
      return null
    }
    $spent = await CustomerInvoices.pointsSpent($locked)
    if (R.cmp($spent, 0) <= 0) {
      return null
    }
    $give = F.min(
      R.num(await CustomerInvoices.pointsDueBackFor($locked, $spent)) -
        R.num(await CustomerInvoices.pointsReturnedByLines($locked)),
      R.num($spent) - R.num(await CustomerInvoices.pointsReturned($locked))
    )
    await CustomerInvoices.givePoints(
      $locked,
      $give,
      R.s(CustomerInvoices.redeemKey($locked)) + ':cn:' + R.s(R.prop($note, 'id')),
      'إعادة نقاط مستبدلة بحصة ما رُدّ في إشعار الدائن ' +
        R.s(R.prop($note, 'number')) +
        ' — فاتورة ' +
        R.s(R.prop($locked, 'number'))
    )
  }

  static async returnPointsForReturn($invoice: any, $note: any): Promise<any> {
    let $locked: any,
      $spent: any,
      $issued: any,
      $state: any,
      $returned: any,
      $shareB: any,
      $key: any,
      $q: any,
      $line: any,
      $qty: any,
      $share: any,
      $due: any,
      $remaining: any,
      $keys: any,
      $byReturns: any
    $locked = await R.call(
      R.call(
        CustomerInvoice.query().where('business_id', R.prop($invoice, 'business_id')),
        'lockForUpdate',
        []
      ),
      'find',
      [R.prop($invoice, 'id')]
    )
    if (!R.t($locked) || R.int(R.prop($locked, 'loyalty_points')) <= 0) {
      return null
    }
    $spent = await CustomerInvoices.pointsSpent($locked)
    $issued = R.int(
      F.round(R.num(await R.call(R.call($locked, 'items', []), 'sum', ['loyalty_discount'])) * 1000)
    )
    if (R.cmp($spent, 0) <= 0 || R.cmp($issued, 0) <= 0) {
      return null
    }
    $state = R.call(F.collect(R.at(await CustomerInvoiceEdits.state($locked), 'lines')), 'keyBy', [
      'key',
    ])
    $returned = await CustomerInvoices.returnedQuantities($locked)
    $shareB = 0
    L8: for (const [k8, v8] of R.each($returned)) {
      $key = k8
      $q = v8
      $line = await R.call($state, 'get', [$key])
      $qty = F.round(R.num(R.at($line, 'quantity') ?? 0), 3)
      if (!R.t($line) || R.cmp($qty, 0) <= 0) {
        continue L8
      }
      $share = R.num(R.at($line, 'loyalty_discount') ?? 0)
      $shareB = R.add(
        $shareB,
        R.int(
          F.round(
            R.num(
              F.abs(R.num($q) - R.num($qty)) < 0.0005
                ? $share
                : R.div(R.num($share) * R.num($q), R.num($qty))
            ) * 1000
          )
        )
      )
    }
    $due = F.min(
      $spent,
      R.call(
        R.call(
          R.call(BigInteger.of($spent), 'multipliedBy', [F.min(R.cp($shareB), $issued)]),
          'quotient',
          [$issued]
        ),
        'toInt',
        []
      )
    )
    $remaining = R.call($state, 'filter', [
      ($line: any): any => F.round(R.num(R.at($line, 'quantity') ?? 0), 3) > 0,
    ])
    if (
      R.t(R.call($remaining, 'isNotEmpty', [])) &&
      R.t(
        R.call($remaining, 'every', [
          ($line: any, $key: any): any =>
            R.cmp(
              R.add(R.at($returned, R.s($key)) ?? 0, 0.0005),
              F.round(R.num(R.at($line, 'quantity')), 3)
            ) >= 0,
        ])
      )
    ) {
      $due = $spent
    }
    $keys = R.call(
      R.call(await R.call(await CustomerInvoices.returnNotes($locked), 'pluck', ['id']), 'map', [
        ($id: any): any => R.s(CustomerInvoices.redeemKey($locked)) + ':cn:' + R.s($id),
      ]),
      'all',
      []
    )
    $byReturns = R.int(
      await R.call(
        R.call(
          R.call(
            PointTransaction.query().where('business_id', R.prop($locked, 'business_id')),
            'where',
            ['customer_invoice_id', R.prop($locked, 'id')]
          ),
          'whereIn',
          ['source_key', $keys]
        ),
        'sum',
        ['points']
      )
    )
    await CustomerInvoices.givePoints(
      $locked,
      F.min(
        R.num($due) - R.num($byReturns),
        R.num($spent) - R.num(await CustomerInvoices.pointsReturned($locked))
      ),
      R.s(CustomerInvoices.redeemKey($locked)) + ':cn:' + R.s(R.prop($note, 'id')),
      'إعادة نقاط مستبدلة بحصة البنود المُرجَعة في إشعار الدائن ' +
        R.s(R.prop($note, 'number')) +
        ' — فاتورة ' +
        R.s(R.prop($locked, 'number'))
    )
  }

  static async returnedQuantities($invoice: any): Promise<any> {
    let $out: any, $rows: any, $row: any
    $out = R.l()
    L9: for (const [, v9] of R.each(
      await R.call(await CustomerInvoices.returnNotes($invoice), 'pluck', ['items'])
    )) {
      $rows = v9
      L10: for (const [, v10] of R.each(R.arr($rows))) {
        $row = v10
        if ((R.at($row, 'change') ?? null) === 'returned') {
          $out = R.put(
            $out,
            [R.s(R.at($row, 'key'))],
            R.cp(
              F.round(
                R.add(
                  R.at($out, R.s(R.at($row, 'key'))) ?? 0,
                  R.num(R.at($row, 'quantity_returned'))
                ),
                3
              )
            )
          )
        }
      }
    }
    return $out
  }

  static async sequence($businessId: any, $model: any, $prefix: any): Promise<any> {
    $businessId = R.int($businessId)
    $model = R.s($model)
    $prefix = R.s($prefix)
    return await DB.transaction(async () => {
      let $highest: any
      await R.call(R.call(Business.query().whereKey($businessId), 'lockForUpdate', []), 'first', [])
      $highest = R.int(
        await R.call(
          R.call(
            await R.call(
              R.call(await R.dyn($model, 'where', ['business_id', $businessId]), 'where', [
                'number',
                'like',
                R.s($prefix) + '%',
              ]),
              'get',
              [R.l('number')]
            ),
            'map',
            [($r: any): any => R.int(F.substr(R.s(R.prop($r, 'number')), F.strlen($prefix)))]
          ),
          'max',
          []
        )
      )
      return R.s($prefix) + R.s(F.str_pad(R.s(R.add($highest, 1)), 6, '0', 0))
    })
  }

  static async spendPoints($invoice: any): Promise<any> {
    let $points: any,
      $customer: any,
      $base: any,
      $other: any,
      $shares: any,
      $item: any,
      $gross: any,
      $rules: any,
      $refuse: any,
      $quote: any,
      _t1: any
    $points = R.int(R.prop($invoice, 'loyalty_points'))
    if (R.cmp($points, 0) <= 0 || R.cmp(await CustomerInvoices.pointsSpent($invoice), 0) > 0) {
      return null
    }
    await R.call(
      R.call(Business.query().whereKey(R.prop($invoice, 'business_id')), 'lockForUpdate', []),
      'first',
      []
    )
    $customer = await R.call(
      R.call(
        R.call(Customer.query().where('business_id', R.prop($invoice, 'business_id')), 'whereKey', [
          R.prop($invoice, 'customer_id'),
        ]),
        'lockForUpdate',
        []
      ),
      'first',
      []
    )
    if (!R.t($customer)) {
      R.raise(
        new RuntimeException(
          F.__(
            'تغيّر رصيد نقاط العميل أو قواعد الاستبدال منذ كُتبت المسودّة — ألغِ المسودّة وأنشئ فاتورةً جديدة.'
          )
        )
      )
    }
    $base = 0
    $other = 0
    $shares = 0
    L11: for (const [, v11] of R.each(await R.call(R.call($invoice, 'items', []), 'get', []))) {
      $item = v11
      $gross = F.round(R.num(R.prop($item, 'quantity')) * R.num(R.prop($item, 'unit_price')), 3)
      $base = F.round(R.add($base, $gross), 3)
      $other = F.round(
        R.num(R.add($other, R.num(R.prop($item, 'discount')))) -
          R.num(R.prop($item, 'loyalty_discount')),
        3
      )
      $shares = F.round(R.add($shares, R.num(R.prop($item, 'loyalty_discount'))), 3)
    }
    if (F.abs(R.num($shares) - R.num(R.prop($invoice, 'loyalty_discount'))) > 0.0005) {
      R.raise(
        new RuntimeException(
          F.__(
            'تغيّرت بنود المسودّة بعد اختيار النقاط فلم تعد تحمل خصمها — ألغِ المسودّة وأنشئ فاتورةً جديدة.'
          )
        )
      )
    }
    $rules = await Loyalty.rules(R.int(R.prop($invoice, 'business_id')))
    $refuse = (
      ($base: any, $other: any): any =>
      async () => {
        let $balance: any, $now: any
        $balance = R.int(R.prop(await R.call($customer, 'fresh', []), 'points'))
        $now = Loyalty.quote($rules, $balance, $base, $other, null)
        return new RuntimeException(
          R.cmp(R.at($now, 'points'), 0) > 0
            ? F.__(
                'تغيّر رصيد نقاط العميل أو قواعد الاستبدال منذ كُتبت المسودّة — الرصيد الآن :balance نقطة، والخصم المتاح الآن :discount مقابل :points نقطة. ألغِ المسودّة وأنشئ فاتورةً جديدة.',
                R.m(
                  ['balance', $balance],
                  [
                    'discount',
                    Money.format(
                      R.at($now, 'discount'),
                      await Money.of(R.int(R.prop($invoice, 'business_id')))
                    ),
                  ],
                  ['points', R.at($now, 'points')]
                )
              )
            : F.__(
                'تغيّر رصيد نقاط العميل أو قواعد الاستبدال منذ كُتبت المسودّة — الرصيد الآن :balance نقطة، ولا خصمَ بالنقاط عليها الآن. ألغِ المسودّة وأنشئ فاتورةً جديدة.',
                R.m(['balance', $balance])
              )
        )
      }
    )($base, $other)
    $quote = Loyalty.quote($rules, R.int(R.prop($customer, 'points')), $base, $other, $points)
    if (
      !R.same(R.at($quote, 'points'), $points) ||
      F.abs(R.num(R.at($quote, 'discount')) - R.num(R.prop($invoice, 'loyalty_discount'))) > 0.0005
    ) {
      R.raise(await $refuse())
    }
    try {
      await Loyalty.spend(
        $customer,
        $points,
        'استبدال على فاتورة عميل ' +
          R.s(R.t((_t1 = R.prop($invoice, 'number'))) ? _t1 : '#' + R.s(R.prop($invoice, 'id'))),
        R.m(
          ['customer_invoice_id', R.prop($invoice, 'id')],
          ['source_key', CustomerInvoices.redeemKey($invoice)]
        )
      )
    } catch (err: any) {
      if (R.isA(err, 'Illuminate\\Validation\\ValidationException')) {
        R.raise(await $refuse())
      } else throw err
    }
  }

  static async withLoyalty($lines: any, $discount: any): Promise<any> {
    let $nets: any,
      $i: any,
      $line: any,
      $qty: any,
      $grossB: any,
      $ownB: any,
      $d: any,
      $cents: any,
      $sum: any,
      $shares: any,
      $share: any
    $lines = R.cp($lines)
    $discount = R.num($discount)
    $discount = F.round($discount, 3)
    if (R.cmp($discount, 0) <= 0) {
      return $lines
    }
    $nets = R.l()
    L12: for (const [k12, v12] of R.each($lines)) {
      $i = k12
      $line = v12
      $qty = F.round(R.num(R.at($line, 'quantity') ?? 1), 3)
      if (R.cmp($qty, 0) <= 0) {
        continue L12
      }
      $grossB = R.call(
        Baisa.halfUp(
          R.call(BigInteger.of(Baisa.of($qty)), 'multipliedBy', [
            Baisa.of(R.num(R.at($line, 'unit_price') ?? 0)),
          ]),
          BigInteger.of(1000)
        ),
        'toInt',
        []
      )
      $ownB = F.min(Baisa.of(R.num(R.at($line, 'discount') ?? 0)), $grossB)
      if (R.num($grossB) - R.num($ownB) > 0) {
        $nets = R.put($nets, [$i], R.m(['own', $ownB], ['net', R.num($grossB) - R.num($ownB)]))
      }
    }
    $d = Baisa.of($discount)
    $cents = F.array_map(($n: any): any => R.at($n, 'net'), R.cp($nets))
    $sum = F.array_sum($cents)
    if (R.cmp($sum, $d) < 0) {
      R.raise(
        ValidationException.withMessages(
          R.m(['redeem_points', F.__('خصم النقاط أكبر من قيمة البنود.')])
        )
      )
    }
    $shares = await Baisa.spread($d, $cents)
    L13: for (const [k13, v13] of R.each($shares)) {
      $i = k13
      $share = v13
      $lines = R.put(
        $lines,
        [$i, 'discount'],
        R.cp(Baisa.toMoney(R.add(R.at(R.at($nets, $i), 'own'), $share)))
      )
      $lines = R.put($lines, [$i, 'loyalty_discount'], R.cp(R.div(R.num($share), 1000)))
    }
    return $lines
  }

  static async writeItems($invoice: any, $items: any): Promise<any> {
    let $written: any, $item: any, $group: any, $parent: any, $row: any
    $written = R.l()
    L14: for (const [, v14] of R.each($items)) {
      $item = R.cp(v14)
      $group = R.at($item, 'group') ?? null
      $parent = R.at($item, 'parent') ?? null
      R.unset($item, ['group'])
      R.unset($item, ['parent'])
      $row = await CustomerInvoiceItem.query().create(
        R.add(
          $item,
          R.m(
            ['customer_invoice_id', R.prop($invoice, 'id')],
            ['parent_item_id', $parent != null ? (R.at($written, $parent) ?? null) : null]
          )
        )
      )
      if ($group != null) {
        $written = R.put($written, [$group], R.cp(R.prop($row, 'id')))
      }
    }
  }

  static async writtenByKey($businessId: any, $requestKey: any, $fingerprint: any): Promise<any> {
    let $held: any
    $businessId = R.int($businessId)
    $requestKey = R.s($requestKey)
    $fingerprint = R.s($fingerprint)
    $held = await R.call(
      R.call(CustomerCreditNote.query().where('business_id', $businessId), 'where', [
        'request_key',
        $requestKey,
      ]),
      'first',
      [R.l('id', 'request_fingerprint')]
    )
    return $held == null
      ? null
      : F.hash_equals(R.s(R.prop($held, 'request_fingerprint')), $fingerprint)
  }
}
R.register(CustomerInvoices)
