// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { CustomerPaymentLink } from './CustomerPaymentLink.js'
import { PaymentLinks } from './PaymentLinks.js'
import { CustomerCreditNote } from './CustomerCreditNote.js'
import { Vat } from './Vat.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { R, F, ValidationException } from '../../render/runtime.js'

export class ManualInvoiceAdjustments {
  static fqcn = 'App\\Support\\ManualInvoiceAdjustments'
  static get ROUNDING(): any {
    return R.once(this, 'ROUNDING', () => 0.001)
  }

  static async asked($invoice: any): Promise<any> {
    let $pending: any, $doubt: any
    $pending = R.num(
      await R.call(
        R.call(
          R.call(
            R.call(
              R.call(
                CustomerPaymentLink.query().where('business_id', R.prop($invoice, 'business_id')),
                'where',
                ['customer_invoice_id', R.prop($invoice, 'id')]
              ),
              'where',
              ['status', CustomerPaymentLink.PENDING]
            ),
            'where',
            ['is_live', true]
          ),
          'where',
          [
            ($q: any): any =>
              R.call(R.call($q, 'whereNull', ['expires_at']), 'orWhere', [
                'expires_at',
                '>',
                F.now(),
              ]),
          ]
        ),
        'sum',
        ['amount']
      )
    )
    $doubt = await PaymentLinks.doubt($invoice)
    return F.round(
      R.add(
        $pending,
        R.t($doubt) && R.t(R.prop($doubt, 'is_live')) ? R.num(R.prop($doubt, 'amount')) : 0
      ),
      3
    )
  }

  static async assertCreditNote(
    $invoice: any,
    $amount: any,
    $tax: any,
    $basis: any,
    $namesLines: any = false
  ): Promise<any> {
    let $refuse: any,
      $bid: any,
      $taxed: any,
      $room: any,
      $asked: any,
      $left: any,
      $rate: any,
      $most: any
    $amount = R.num($amount)
    $tax = R.num($tax)
    if ($basis != null) $basis = R.s($basis)
    $namesLines = R.t($namesLines)
    $refuse = ($field: any, $why: any): any => {
      $field = R.s($field)
      $why = R.s($why)
      return R.raise(ValidationException.withMessages(R.m([$field, $why])))
    }
    if (!F.in_array($basis, CustomerCreditNote.BASES, true)) {
      await $refuse(
        'basis',
        F.__('اختر سبب الإشعار: تصحيح خطأ، أو إرجاع أو إلغاء توريد، أو خصم بعد البيع.')
      )
    }
    $bid = R.int(R.prop($invoice, 'business_id'))
    $taxed = R.t(await Vat.enabled($bid)) || R.num(R.prop($invoice, 'tax_total')) > 0
    if (
      R.same($basis, CustomerCreditNote.ERROR) &&
      R.t($taxed) &&
      R.t(await Vat.isFiled($bid, R.prop($invoice, 'issued_at')))
    ) {
      await $refuse(
        'basis',
        F.__(
          'الفاتورة في فترة ضريبية قُدّم إقرارها حتى :d — تصحيح خطأ فيها قد يحتاج إقرارًا معدّلًا، والقرار للمحاسب الضريبي قبل إصدار المستند. والإرجاع أو الخصم بعد الإقرار يُصدر بسببه.',
          R.m(['d', R.call(await Vat.filedThrough($bid), 'toDateString', [], true)])
        )
      )
    }
    $room = await R.call($invoice, 'amountLeft', [])
    if (R.cmp($amount, R.add($room, R.div(R.num(ManualInvoiceAdjustments.ROUNDING), 2))) > 0) {
      await $refuse(
        'amount',
        !R.same(R.prop($invoice, 'status'), CustomerInvoice.ISSUED)
          ? F.__('لا يتجاوز إشعارُ الدائن قيمةَ الفاتورة.')
          : R.cmp($room, 0) <= 0
            ? F.__('رُدّت الفاتورة كلها بإشعارات سابقة — لا يصدر عليها إشعار آخر.')
            : F.__(
                'لا تتجاوز الإشعارات قيمة الفاتورة — الباقي منها :n.',
                R.m(['n', F.number_format($room, 3)])
              )
      )
    }
    $asked = await ManualInvoiceAdjustments.asked($invoice)
    if (
      R.cmp($asked, 0) > 0 &&
      R.cmp(
        $asked,
        R.add(
          F.round(R.num(await R.call($invoice, 'outstanding', [])) - R.num($amount), 3),
          ManualInvoiceAdjustments.ROUNDING
        )
      ) > 0
    ) {
      await $refuse(
        'amount',
        F.__(
          'على الفاتورة رابط دفع بـ :n لم يُدفع بعد أو محاولة لم تُعرف نتيجتها — والإشعار يُنزل ما عليها تحته. ألغِ الرابط أولًا، فلا يُطلب من العميل أكثر مما عليه.',
          R.m(['n', F.number_format($asked, 3)])
        )
      )
    }
    $left = await R.call($invoice, 'taxLeft', [])
    if (R.cmp($tax, R.add($left, ManualInvoiceAdjustments.ROUNDING)) > 0) {
      await $refuse(
        'tax_amount',
        R.cmp($left, 0) <= 0
          ? F.__('لم يبقَ على الفاتورة ضريبة — لا يحمل إشعارها ضريبة.')
          : F.__(
              'لا تتجاوز ضريبة الإشعارات ضريبة الفاتورة — الباقي منها :n.',
              R.m(['n', F.number_format($left, 3)])
            )
      )
    }
    $rate = await R.call(R.call($invoice, 'items', []), 'max', ['tax_rate'])
    if (
      !R.t($namesLines) &&
      $rate != null &&
      R.num($rate) > 0 &&
      R.num(await R.call(R.call($invoice, 'items', []), 'min', ['tax_rate'])) > 0 &&
      R.cmp($tax, 0) <= 0 &&
      R.cmp(await R.call($invoice, 'taxLeft', []), ManualInvoiceAdjustments.ROUNDING) > 0 &&
      F.round(R.div(R.num($amount) * R.num($rate), 100 + R.num($rate)), 3) >= 0.001
    ) {
      await $refuse(
        'tax_amount',
        F.__(
          'إشعار الدائن على فاتورة ضريبية يحمل تعديل ضريبتها (اللائحة التنفيذية م155) — اكتب ضريبة الإشعار، وأقصاها :n.',
          R.m([
            'n',
            F.number_format(
              F.round(R.div(R.num($amount) * R.num($rate), 100 + R.num($rate)), 3),
              3
            ),
          ])
        )
      )
    }
    if ($rate != null) {
      $most = F.round(R.div(R.num($amount) * R.num($rate), 100 + R.num($rate)), 3)
      if (R.cmp($tax, R.add($most, ManualInvoiceAdjustments.ROUNDING)) > 0) {
        await $refuse(
          'tax_amount',
          F.__(
            'ضريبة الإشعار أكبر مما يحمله مبلغه بأعلى نسبة في الفاتورة (:r٪) — أقصاها :n.',
            R.m(
              ['r', F.rtrim(F.rtrim(F.number_format(R.num($rate), 2, '.', ''), '0'), '.')],
              ['n', F.number_format($most, 3)]
            )
          )
        )
      }
    }
  }

  static async cancelRefusal($invoice: any): Promise<any> {
    let $credited: any, $bid: any, $taxed: any
    if (!R.same(R.prop($invoice, 'status'), CustomerInvoice.ISSUED)) {
      return null
    }
    if (R.cmp(await ManualInvoiceAdjustments.asked($invoice), 0) > 0) {
      return F.__(
        'على الفاتورة رابط دفع لم يُدفع بعد أو محاولة لم تُعرف نتيجتها — ألغِ الرابط أولًا من «المالية ← روابط الدفع»، فلا يدفع العميل فاتورة ملغاة.'
      )
    }
    if (
      !R.t(await R.call($invoice, 'coversOrders', [])) &&
      R.t(await R.call(R.call($invoice, 'creditNotes', []), 'exists', []))
    ) {
      $credited = await R.call($invoice, 'creditedTotal', [])
      return F.__(
        'على الفاتورة إشعار دائن بـ :c — إلغاؤها يعكس قيدها كلّه فيُنقص ما أنقصه الإشعار مرّة ثانية. لردّ الباقي أصدر إشعارًا دائنًا بـ :r.',
        R.m(
          ['c', F.number_format($credited, 3, '.', '')],
          [
            'r',
            F.number_format(
              F.max(0, F.round(R.num(R.prop($invoice, 'total')) - R.num($credited), 3)),
              3,
              '.',
              ''
            ),
          ]
        )
      )
    }
    $bid = R.int(R.prop($invoice, 'business_id'))
    $taxed = R.t(await Vat.enabled($bid)) || R.num(R.prop($invoice, 'tax_total')) > 0
    if (
      !R.t(await R.call($invoice, 'coversOrders', [])) &&
      R.t($taxed) &&
      R.t(await Vat.isFiled($bid, R.prop($invoice, 'issued_at')))
    ) {
      return F.__(
        'الفاتورة في فترة ضريبية قُدّم إقرارها حتى :d — إلغاؤها يعكس ضريبتها في الفترة الجارية بلا مستند يشير إليها. إن أُلغي التوريد أو أُرجع بعد الإقرار فأصدر إشعارًا دائنًا بالمبلغ، وإن كان خطأً في الفاتورة فالقرار للمحاسب الضريبي.',
        R.m(['d', R.call(await Vat.filedThrough($bid), 'toDateString', [], true)])
      )
    }
    return null
  }
}
R.register(ManualInvoiceAdjustments)
