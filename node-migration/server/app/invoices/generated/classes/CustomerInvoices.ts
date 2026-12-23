// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { CustomerInvoice } from './CustomerInvoice.js'
import { Currency } from './Currency.js'
import { CustomerPayments } from './CustomerPayments.js'
import { Vat } from './Vat.js'
import { Baisa } from './Baisa.js'
import { VatLines } from './VatLines.js'
import { CustomerInvoiceItem } from './CustomerInvoiceItem.js'
import { Loyalty } from './Loyalty.js'
import { PointTransaction } from './PointTransaction.js'
import { CustomerCreditNote } from './CustomerCreditNote.js'
import {
  R,
  F,
  Carbon,
  BigInteger,
  RuntimeException,
  ValidationException,
} from '../../render/runtime.js'

export class CustomerInvoices {
  static fqcn = 'App\\Support\\CustomerInvoices'
  static get NOTE_MANUAL(): any {
    return R.once(this, 'NOTE_MANUAL', () => 'يدوي')
  }
  static get NOTE_ORDER_CANCELLED(): any {
    return R.once(this, 'NOTE_ORDER_CANCELLED', () => 'إلغاء طلب')
  }
  static get CREDIT(): any {
    return R.once(this, 'CREDIT', () => 'آجل')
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
    L1: for (const [, v1] of R.each($lines)) {
      $line = v1
      $qty = F.round(R.num(R.at($line, 'quantity') ?? 1), 3)
      $price = F.round(R.num(R.at($line, 'unit_price') ?? 0), 3)
      $lineDiscount = F.round(R.num(R.at($line, 'discount') ?? 0), 3)
      if (R.cmp($qty, 0) <= 0) {
        continue L1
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

  static loyaltyBase($lines: any): any {
    let $base: any, $other: any, $line: any, $qty: any, $gross: any
    $base = 0
    $other = 0
    L2: for (const [, v2] of R.each($lines)) {
      $line = v2
      $qty = F.round(R.num(R.at($line, 'quantity') ?? 1), 3)
      if (R.cmp($qty, 0) <= 0) {
        continue L2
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

  static methods(): any {
    return F.array_merge(R.l(CustomerInvoices.CREDIT), CustomerPayments.METHODS)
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

  static redeemKey($invoice: any): any {
    return 'cinv:' + R.s(R.prop($invoice, 'id')) + ':redeem'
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

  static async returnedQuantities($invoice: any): Promise<any> {
    let $out: any, $rows: any, $row: any
    $out = R.l()
    L3: for (const [, v3] of R.each(
      await R.call(await CustomerInvoices.returnNotes($invoice), 'pluck', ['items'])
    )) {
      $rows = v3
      L4: for (const [, v4] of R.each(R.arr($rows))) {
        $row = v4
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
    L5: for (const [k5, v5] of R.each($lines)) {
      $i = k5
      $line = v5
      $qty = F.round(R.num(R.at($line, 'quantity') ?? 1), 3)
      if (R.cmp($qty, 0) <= 0) {
        continue L5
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
    L6: for (const [k6, v6] of R.each($shares)) {
      $i = k6
      $share = v6
      $lines = R.put(
        $lines,
        [$i, 'discount'],
        R.cp(Baisa.toMoney(R.add(R.at(R.at($nets, $i), 'own'), $share)))
      )
      $lines = R.put($lines, [$i, 'loyalty_discount'], R.cp(R.div(R.num($share), 1000)))
    }
    return $lines
  }
}
R.register(CustomerInvoices)
