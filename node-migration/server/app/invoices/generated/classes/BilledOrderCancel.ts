// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { CustomerInvoices } from './CustomerInvoices.js'
import { CustomerCreditNote } from './CustomerCreditNote.js'
import { BoutiquePartialReturns } from './BoutiquePartialReturns.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { Ledger } from './Ledger.js'
import { Books } from './Books.js'
import { R, F, DB } from '../../render/runtime.js'

export class BilledOrderCancel {
  static fqcn = 'App\\Support\\BilledOrderCancel'
  static get ROUNDING(): any {
    return R.once(this, 'ROUNDING', () => 0.0005)
  }

  static async cuts($order: any): Promise<any> {
    let $t: any
    $t = await BilledOrderCancel.scopedTotals($order)
    if (R.cmp(R.at($t, 'amount'), 0) <= 0) {
      return null
    }
    return R.add(
      R.m(
        ['receivable', R.at($t, 'amount')],
        [
          (await BilledOrderCancel.revenueKey($order)) ?? 'sales',
          F.round(R.num(R.at($t, 'amount')) - R.num(R.at($t, 'tax')), 3),
        ]
      ),
      R.cmp(R.at($t, 'tax'), 0) > 0 ? R.m(['tax_payable', R.at($t, 'tax')]) : R.l()
    )
  }

  static async cutsFit($order: any): Promise<any> {
    let $cuts: any, $entry: any, $lines: any, $key: any, $amount: any, $line: any, $own: any
    $cuts = await BilledOrderCancel.cuts($order)
    if ($cuts == null) {
      return true
    }
    $entry = await BilledOrderCancel.saleEntry($order)
    if ($entry == null) {
      return false
    }
    $lines = await R.call(R.call(R.call($entry, 'lines', []), 'with', ['account']), 'get', [])
    L1: for (const [k1, v1] of R.each($cuts)) {
      $key = k1
      $amount = v1
      $line = await R.call($lines, 'first', [
        (
          ($key: any): any =>
          async ($l: any) =>
            R.same(R.prop(await R.prop($l, 'account'), 'system_key'), $key)
        )($key),
      ])
      $own =
        $line == null
          ? 0
          : R.num($key === 'receivable' ? R.prop($line, 'debit') : R.prop($line, 'credit'))
      if (R.cmp(R.add($own, 0.0005), $amount) < 0) {
        return false
      }
    }
    return true
  }

  static async isScoped($note: any): Promise<any> {
    return (
      R.same(R.prop($note, 'source'), CustomerInvoices.NOTE_MANUAL) &&
      !R.same(R.prop($note, 'basis'), CustomerCreditNote.RETURN) &&
      (await R.prop($note, 'orderLink')) != null
    )
  }

  static async refusal($order: any): Promise<any> {
    let $why: any, $invoice: any, $notes: any, $unknown: any, $mine: any, $scoped: any
    if (R.t(($why = await BoutiquePartialReturns.nettedRefusal($order)))) {
      return $why
    }
    $invoice = await R.call(
      R.call(
        R.call(
          CustomerInvoice.query().where('business_id', R.prop($order, 'business_id')),
          'where',
          ['status', CustomerInvoice.ISSUED]
        ),
        'whereHas',
        ['orders', ($q: any): any => R.call($q, 'whereKey', [R.prop($order, 'id')])]
      ),
      'first',
      []
    )
    if (!R.t($invoice)) {
      return null
    }
    $notes = await R.call(
      R.call(R.call(R.call($invoice, 'creditNotes', []), 'with', ['orderLink']), 'orderBy', ['id']),
      'get',
      []
    )
    $unknown = await R.call(
      await R.call($notes, 'filter', [
        async ($n: any) =>
          !(
            R.same(R.prop($n, 'source'), CustomerInvoices.NOTE_ORDER_CANCELLED) &&
            R.prop($n, 'order_id') != null
          ) && !R.t(await R.prop($n, 'orderLink')),
      ]),
      'pluck',
      ['number']
    )
    if (R.t(R.call($unknown, 'isNotEmpty', []))) {
      return F.__(
        'الطلب :order في الفاتورة :invoice، وعليها إشعار دائن (:notes) لا يُعرف أي طلب يخص — وإلغاء الطلب يعكس إيراده وضريبته مرة أخرى. راجع التسوية مع المحاسب قبل الإلغاء، وإن عادت البضاعة فسجّلها بتعديل مخزون.',
        R.m(
          ['order', R.prop($order, 'number')],
          ['invoice', R.prop($invoice, 'number')],
          ['notes', R.call($unknown, 'implode', ['، '])]
        )
      )
    }
    $mine = await R.call(
      await R.call($notes, 'filter', [
        async ($n: any) =>
          R.same(
            R.int(R.prop(await R.prop($n, 'orderLink'), 'order_id')),
            R.int(R.prop($order, 'id'))
          ) && !R.t(await BilledOrderCancel.isScoped($n)),
      ]),
      'pluck',
      ['number']
    )
    $scoped = await BilledOrderCancel.scopedTotals($order)
    if (R.t(R.call($mine, 'isNotEmpty', []))) {
      return F.__(
        'الطلب :order في الفاتورة :invoice رُدّ منه بإشعار دائن سُمّي عنه (:notes) — إلغاؤه يعكس إيراده وضريبته مرة أخرى. ما بقي منه يُرَدّ بإشعار إرجاع آخر يسمّيه، وإن عادت البضاعة فسجّلها بتعديل مخزون.',
        R.m(
          ['order', R.prop($order, 'number')],
          ['invoice', R.prop($invoice, 'number')],
          ['notes', R.call($mine, 'implode', ['، '])]
        )
      )
    }
    if (!R.t(await BilledOrderCancel.cutsFit($order))) {
      return F.__(
        'الطلب :order في الفاتورة :invoice سُمّي عنه خصمٌ أو تصحيح، وقيدُ بيعته لا يتّسع لعكسه جزئيًّا — لا يُلغى تلقائيًّا. راجع التسوية مع المحاسب قبل الإلغاء.',
        R.m(['order', R.prop($order, 'number')], ['invoice', R.prop($invoice, 'number')])
      )
    }
    if (
      R.cmp(
        R.num(R.prop($order, 'total')) - R.num(R.at($scoped, 'amount')),
        R.add(await R.call($invoice, 'amountLeft', []), BilledOrderCancel.ROUNDING)
      ) > 0 ||
      R.cmp(
        R.num(R.prop($order, 'tax')) - R.num(R.at($scoped, 'tax')),
        R.add(await R.call($invoice, 'taxLeft', []), BilledOrderCancel.ROUNDING)
      ) > 0
    ) {
      return F.__(
        'الطلب :order في الفاتورة :invoice، ولم يبقَ منها ما يغطي مبلغه وضريبته — إلغاؤه ينقص أكثر مما بقي عليها. راجع التسوية مع المحاسب قبل الإلغاء.',
        R.m(['order', R.prop($order, 'number')], ['invoice', R.prop($invoice, 'number')])
      )
    }
    return null
  }

  static async revenueKey($order: any): Promise<any> {
    let $entry: any
    $entry = await BilledOrderCancel.saleEntry($order)
    if ($entry == null) {
      return null
    }
    return R.prop(
      await R.prop(
        await R.call(
          R.call(
            await R.call(
              await R.call(R.call(R.call($entry, 'lines', []), 'with', ['account']), 'get', []),
              'filter',
              [
                async ($l: any) =>
                  R.num(R.prop($l, 'credit')) > 0 &&
                  R.same(R.prop(await R.prop($l, 'account'), 'type'), Ledger.REVENUE_TYPE) &&
                  R.prop(await R.prop($l, 'account'), 'system_key') !== 'tax_payable',
              ]
            ),
            'sortByDesc',
            [($l: any): any => R.num(R.prop($l, 'credit'))]
          ),
          'first',
          []
        ),
        'account'
      ),
      'system_key'
    )
  }

  static async saleEntry($order: any): Promise<any> {
    let $entries: any
    $entries = R.call(await Books.liveEntriesFor($order), 'filter', [
      ($e: any): any => R.same(R.prop($e, 'source'), Books.SALE),
    ])
    return (await R.call($entries, 'count', [])) === 1 ? await R.call($entries, 'first', []) : null
  }

  static async scopedNotes($order: any): Promise<any> {
    return await R.call(
      R.call(
        R.call(
          R.call(
            R.call(
              CustomerCreditNote.query().where('business_id', R.prop($order, 'business_id')),
              'where',
              ['source', CustomerInvoices.NOTE_MANUAL]
            ),
            'where',
            [
              ($q: any): any =>
                R.call(R.call($q, 'whereNull', ['basis']), 'orWhere', [
                  'basis',
                  '<>',
                  CustomerCreditNote.RETURN,
                ]),
            ]
          ),
          'whereIn',
          [
            'id',
            R.call(
              R.call(DB.table('customer_credit_note_orders'), 'where', [
                'order_id',
                R.prop($order, 'id'),
              ]),
              'select',
              ['customer_credit_note_id']
            ),
          ]
        ),
        'orderBy',
        ['id']
      ),
      'get',
      []
    )
  }

  static async scopedTotals($order: any): Promise<any> {
    let $notes: any
    $notes = await BilledOrderCancel.scopedNotes($order)
    return R.m(
      ['amount', F.round(R.num(await R.call($notes, 'sum', ['amount'])), 3)],
      ['tax', F.round(R.num(await R.call($notes, 'sum', ['tax_amount'])), 3)]
    )
  }
}
R.register(BilledOrderCancel)
