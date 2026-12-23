// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { BankAccount } from './BankAccount.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { CollectionRefused } from './CollectionRefused.js'
import { CustomerPaymentAllocation } from './CustomerPaymentAllocation.js'
import { Baisa } from './Baisa.js'
import { Business } from './Business.js'
import { CustomerPayment } from './CustomerPayment.js'
import { Cheques } from './Cheques.js'
import { Bank } from './Bank.js'
import { Ledger } from './Ledger.js'
import { PaymentMethods } from './PaymentMethods.js'
import { Customer } from './Customer.js'
import { CollectionLooksRepeated } from './CollectionLooksRepeated.js'
import { CollectionRows } from './CollectionRows.js'
import { BoutiqueInvoiceDues } from './BoutiqueInvoiceDues.js'
import { Activity } from './Activity.js'
import { CustomerInvoicePreparations } from './CustomerInvoicePreparations.js'
import { R, F, RuntimeException, DB, Carbon } from '../../render/runtime.js'
import { Contention } from '../../render/contention.js'

export class CustomerPayments {
  static fqcn = 'App\\Support\\CustomerPayments'
  static get METHODS(): any {
    return R.once(this, 'METHODS', () => R.l('نقدي', 'بطاقة', 'تحويل', 'شيك'))
  }
  static get PAYMOB(): any {
    return R.once(this, 'PAYMOB', () => 'Paymob')
  }
  static get SOURCE(): any {
    return R.once(this, 'SOURCE', () => 'تحصيل عميل')
  }
  static get REPEAT_WINDOW_SECONDS(): any {
    return R.once(this, 'REPEAT_WINDOW_SECONDS', () => 600)
  }

  static async accountFor($businessId: any, $method: any, $given: any): Promise<any> {
    let $owned: any
    $businessId = R.int($businessId)
    $method = R.s($method)
    if (CustomerPayments.sideFor($method) !== 'bank') {
      return null
    }
    if ($given != null && $given !== '') {
      $owned = await R.call(
        R.call(BankAccount.query().where('business_id', $businessId), 'whereKey', [$given]),
        'exists',
        []
      )
      if (!R.t($owned)) {
        R.raise(new RuntimeException(F.__('هذا الحساب البنكي ليس من حسابات متجرك.')))
      }
      return R.int($given)
    }
    return await R.call(
      R.call(
        R.call(BankAccount.query().where('business_id', $businessId), 'where', ['active', true]),
        'where',
        ['is_primary', true]
      ),
      'value',
      ['id']
    )
  }

  static async allocate(
    $payment: any,
    $explicit: any,
    $auto: any = true,
    $exact: any = false,
    $leaveExcess: any = false
  ): Promise<any> {
    let $left: any,
      $ids: any,
      $invoiceId: any,
      $invoice: any,
      _t1: any,
      $outstanding: any,
      $wanted: any,
      $share: any
    $auto = R.t($auto)
    $exact = R.t($exact)
    $leaveExcess = R.t($leaveExcess)
    $exact = R.t($exact) && !R.same($explicit, R.l())
    $leaveExcess = R.t($leaveExcess) && R.t($exact)
    $left = F.round(R.num(R.prop($payment, 'amount')), 3)
    if (R.same($explicit, R.l()) && !R.t($auto)) {
      return null
    }
    $ids = !R.same($explicit, R.l())
      ? F.array_keys($explicit)
      : R.call(
          await R.call(
            R.call(
              R.call(
                R.call(
                  R.call(
                    CustomerInvoice.query().where('business_id', R.prop($payment, 'business_id')),
                    'where',
                    ['customer_id', R.prop($payment, 'customer_id')]
                  ),
                  'live',
                  []
                ),
                'orderBy',
                ['due_at']
              ),
              'orderBy',
              ['id']
            ),
            'pluck',
            ['id']
          ),
          'all',
          []
        )
    L1: for (const [, v1] of R.each($ids)) {
      $invoiceId = v1
      if (R.cmp($left, 0) <= 0) {
        break L1
      }
      $invoice = await R.call(
        R.call(
          R.call(
            CustomerInvoice.query().where('business_id', R.prop($payment, 'business_id')),
            'whereKey',
            [$invoiceId]
          ),
          'lockForUpdate',
          []
        ),
        'first',
        []
      )
      if (!R.t($invoice) || !R.same(R.prop($invoice, 'status'), CustomerInvoice.ISSUED)) {
        if (R.t($exact)) {
          R.raise(
            new CollectionRefused(
              R.t($invoice)
                ? F.__(
                    'الفاتورة :n ليست صادرة — لا يُحصَّل عليها.',
                    R.m([
                      'n',
                      R.t((_t1 = R.prop($invoice, 'number'))) ? _t1 : R.prop($invoice, 'id'),
                    ])
                  )
                : F.__('هذه الفاتورة ليست من فواتير متجرك.')
            )
          )
        }
        continue L1
      }
      if (!R.same(R.int(R.prop($invoice, 'customer_id')), R.int(R.prop($payment, 'customer_id')))) {
        R.raise(
          new RuntimeException(
            F.__('الفاتورة :n ليست على هذا العميل.', R.m(['n', R.prop($invoice, 'number')]))
          )
        )
      }
      $outstanding = await R.call($invoice, 'outstanding', [])
      $wanted = !R.same($explicit, R.l())
        ? F.round(R.num(R.at($explicit, $invoiceId)), 3)
        : $outstanding
      if (R.t($leaveExcess) && R.cmp($outstanding, 0.0005) <= 0) {
        R.raise(
          new CollectionRefused(
            F.__(
              'الفاتورة :n مدفوعة بالكامل — لا يُترك عليها زائدٌ رصيدًا. لدفعةٍ مقدّمة سجّل «تحصيلًا على حساب العميل».',
              R.m(['n', R.prop($invoice, 'number')])
            )
          )
        )
      }
      if (R.t($exact) && !R.t($leaveExcess) && R.cmp($wanted, R.add($outstanding, 0.0005)) > 0) {
        R.raise(
          new CollectionRefused(
            R.cmp($outstanding, 0.0005) <= 0
              ? F.__(
                  'الفاتورة :n مدفوعة بالكامل — لا يُحصَّل عليها شيء.',
                  R.m(['n', R.prop($invoice, 'number')])
                )
              : F.__(
                  'المتبقي على الفاتورة :n هو :left — لا يُحصَّل عليها أكثر منه.',
                  R.m(['n', R.prop($invoice, 'number')], ['left', F.number_format($outstanding, 3)])
                )
          )
        )
      }
      $share = F.round(F.min($wanted, $outstanding, $left), 3)
      if (R.cmp($share, 0) <= 0) {
        continue L1
      }
      await CustomerPaymentAllocation.query().create(
        R.m(
          ['customer_payment_id', R.prop($payment, 'id')],
          ['customer_invoice_id', R.prop($invoice, 'id')],
          ['amount', $share]
        )
      )
      $left = F.round(R.num($left) - R.num($share), 3)
    }
  }

  static fingerprint(
    $businessId: any,
    $customerId: any,
    $amount: any,
    $method: any,
    $data: any,
    $allocations: any,
    $leaveExcess: any,
    $userId: any,
    $confirmedNew: any = false
  ): any {
    let $spread: any, $invoiceId: any, $share: any, $text: any
    $businessId = R.int($businessId)
    $customerId = R.int($customerId)
    $amount = R.num($amount)
    $method = R.s($method)
    $leaveExcess = R.t($leaveExcess)
    if ($userId != null) $userId = R.int($userId)
    $confirmedNew = R.t($confirmedNew)
    $spread = R.l()
    L2: for (const [k2, v2] of R.each($allocations)) {
      $invoiceId = k2
      $share = v2
      $spread = R.put($spread, [R.int($invoiceId)], R.cp(Baisa.of(R.num($share))))
    }
    F.ksort($spread)
    $text = ($k: any): any => {
      $k = R.s($k)
      return F.trim(R.s(R.at($data, $k) ?? ''))
    }
    return F.hash(
      'sha256',
      F.json_encode(
        R.m(
          ['business', $businessId],
          ['customer', $customerId],
          ['amount', Baisa.of($amount)],
          ['method', $method],
          [
            'bank_account',
            F.filled(R.at($data, 'bank_account_id') ?? null)
              ? R.int(R.at($data, 'bank_account_id'))
              : null,
          ],
          ['occurred_at', $text('occurred_at')],
          ['cheque_due_at', $text('cheque_due_at')],
          ['external_reference', $text('external_reference')],
          ['notes', $text('notes')],
          ['invoices', R.cp($spread)],
          ['auto', R.t(R.at($data, 'auto_allocate') ?? true)],
          ['leave_excess', $leaveExcess],
          ['user', $userId],
          ['confirmed_new', $confirmedNew]
        ),
        256
      )
    )
  }

  static async nextNumber($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    return await DB.transaction(async () => {
      let $last: any, $n: any
      await R.call(R.call(Business.query().whereKey($businessId), 'lockForUpdate', []), 'first', [])
      $last = await R.call(
        R.call(
          R.call(CustomerPayment.query().where('business_id', $businessId), 'where', [
            'number',
            'like',
            'RCPT-%',
          ]),
          'orderByDesc',
          ['id']
        ),
        'value',
        ['number']
      )
      $n = R.t($last) ? R.int(F.substr($last, 5)) + 1 : 1
      return 'RCPT-' + R.s(F.str_pad(R.s($n), 6, '0', 0))
    })
  }

  static async post($payment: any, $userId: any): Promise<any> {
    let $target: any, $side: any
    if ($userId != null) $userId = R.int($userId)
    if (R.t(Cheques.isCheque(R.s(R.prop($payment, 'method'))))) {
      $target = Cheques.account(R.int(R.prop($payment, 'business_id')))
    } else {
      $side = CustomerPayments.sideFor(R.s(R.prop($payment, 'method')))
      $target =
        $side === 'bank'
          ? ((await Bank.leaf(
              R.int(R.prop($payment, 'business_id')),
              R.prop($payment, 'bank_account_id')
            )) ?? 'bank')
          : $side
    }
    return await Ledger.post(
      R.int(R.prop($payment, 'business_id')),
      R.s(F.__('تحصيل ')) + R.s(R.prop($payment, 'number')),
      R.l(
        R.m(['account', $target], ['debit', F.round(R.num(R.prop($payment, 'amount')), 3)]),
        R.m(['account', 'receivable'], ['credit', F.round(R.num(R.prop($payment, 'amount')), 3)])
      ),
      Carbon.parse(R.prop($payment, 'occurred_at')),
      CustomerPayments.SOURCE,
      null,
      $userId,
      $payment
    )
  }

  static async record(
    $businessId: any,
    $customer: any,
    $amount: any,
    $data: any,
    $allocations: any = R.l(),
    $userId: any = null,
    $requestKey: any = null,
    $exact: any = false,
    $leaveExcess: any = false,
    $askBeforeRepeat: any = false,
    $confirmedNew: any = false
  ): Promise<any> {
    let $asked: any,
      $method: any,
      $bankAccountId: any,
      $fingerprint: any,
      $signature: any,
      $written: any,
      $payment: any
    $businessId = R.int($businessId)
    $amount = R.num($amount)
    if ($userId != null) $userId = R.int($userId)
    if ($requestKey != null) $requestKey = R.s($requestKey)
    $exact = R.t($exact)
    $leaveExcess = R.t($leaveExcess)
    $askBeforeRepeat = R.t($askBeforeRepeat)
    $confirmedNew = R.t($confirmedNew)
    $amount = F.round($amount, 3)
    $requestKey = F.filled($requestKey) ? F.mb_substr(F.trim(R.s($requestKey)), 0, 64) : null
    if (!R.same(R.int(R.prop($customer, 'business_id')), $businessId)) {
      R.raise(new RuntimeException(F.__('هذا العميل ليس من عملاء متجرك.')))
    }
    if (R.cmp($amount, 0) <= 0) {
      R.raise(new RuntimeException(F.__('مبلغ التحصيل يجب أن يكون أكبر من صفر.')))
    }
    $asked = R.same(R.at($data, 'method') ?? '', PaymentMethods.TRANSFER)
      ? 'تحويل'
      : (R.at($data, 'method') ?? '')
    $method = F.in_array(
      $asked,
      R.m(R.spread(CustomerPayments.METHODS), [R.NEXT, CustomerPayments.PAYMOB]),
      true
    )
      ? $asked
      : 'نقدي'
    $bankAccountId = await CustomerPayments.accountFor(
      $businessId,
      $method,
      R.at($data, 'bank_account_id') ?? null
    )
    if (
      R.t($exact) &&
      !R.same($allocations, R.l()) &&
      !R.same(F.round(F.array_sum(F.array_map('floatval', $allocations)), 3), $amount)
    ) {
      R.raise(new CollectionRefused(F.__('مبلغ التحصيل لا يطابق ما خُصّص للفواتير.')))
    }
    if (R.t($leaveExcess) && (!R.t($exact) || F.count($allocations) !== 1)) {
      R.raise(new CollectionRefused(F.__('ترك الزائد رصيدًا يكون لتحصيلٍ على فاتورةٍ واحدة بعينها.')))
    }
    $fingerprint =
      $requestKey == null
        ? null
        : CustomerPayments.fingerprint(
            $businessId,
            R.int(R.prop($customer, 'id')),
            $amount,
            $method,
            $data,
            $allocations,
            $leaveExcess,
            $userId,
            $confirmedNew
          )
    $signature =
      R.t($askBeforeRepeat) && $requestKey != null
        ? CustomerPayments.signature(
            $businessId,
            R.int(R.prop($customer, 'id')),
            $amount,
            $method,
            $allocations
          )
        : null
    if (
      $requestKey != null &&
      R.t(
        ($written = await CustomerPayments.written($businessId, $requestKey, $fingerprint, $userId))
      )
    ) {
      return $written
    }
    $payment = await Contention.attempt(
      async () =>
        await CustomerPayments.write(
          $businessId,
          $customer,
          $amount,
          $data,
          $allocations,
          $method,
          $bankAccountId,
          $userId,
          $requestKey,
          $exact,
          $fingerprint,
          $leaveExcess,
          $signature,
          R.t($askBeforeRepeat) && !R.t($confirmedNew)
        )
    )
    if ($payment != null) {
      return $payment
    }
    if (
      $requestKey != null &&
      R.t(
        ($written = await CustomerPayments.written($businessId, $requestKey, $fingerprint, $userId))
      )
    ) {
      return $written
    }
    R.raise(new RuntimeException(F.__('تعذّر تسجيل التحصيل الآن — أعد المحاولة.')))
  }

  static async repeated($payment: any, $signature: any): Promise<any> {
    $signature = R.s($signature)
    return await R.call(
      R.call(
        R.call(
          R.call(
            R.call(
              R.call(
                R.call(
                  R.call(
                    CustomerPayment.query().where('business_id', R.prop($payment, 'business_id')),
                    'where',
                    ['customer_id', R.prop($payment, 'customer_id')]
                  ),
                  'where',
                  ['request_signature', $signature]
                ),
                'whereKeyNot',
                [R.prop($payment, 'id')]
              ),
              'whereNull',
              ['cancelled_at']
            ),
            'where',
            [
              ($q: any): any =>
                R.call(R.call($q, 'whereNull', ['cheque_status']), 'orWhere', [
                  'cheque_status',
                  '!=',
                  Cheques.BOUNCED,
                ]),
            ]
          ),
          'where',
          [
            'created_at',
            '>=',
            R.call(F.now(), 'subSeconds', [CustomerPayments.REPEAT_WINDOW_SECONDS]),
          ]
        ),
        'orderByDesc',
        ['id']
      ),
      'first',
      []
    )
  }

  static sideFor($method: any): any {
    let _t1: any
    $method = R.s($method)
    return (
      (_t1 = $method),
      _t1 === 'نقدي' ? 'cash' : R.same(_t1, CustomerPayments.PAYMOB) ? 'paymob_clearing' : 'bank'
    )
  }

  static signature(
    $businessId: any,
    $customerId: any,
    $amount: any,
    $method: any,
    $allocations: any
  ): any {
    let $invoices: any
    $businessId = R.int($businessId)
    $customerId = R.int($customerId)
    $amount = R.num($amount)
    $method = R.s($method)
    $invoices = R.cp(F.array_map('intval', F.array_keys($allocations)))
    F.sort($invoices)
    return F.hash(
      'sha256',
      F.json_encode(
        R.m(
          ['business', $businessId],
          ['customer', $customerId],
          ['invoices', R.cp($invoices)],
          ['amount', Baisa.of($amount)],
          ['method', $method]
        ),
        256
      )
    )
  }

  static async write(
    $businessId: any,
    $customer: any,
    $amount: any,
    $data: any,
    $allocations: any,
    $method: any,
    $bankAccountId: any,
    $userId: any,
    $requestKey: any,
    $exact: any,
    $fingerprint: any = null,
    $leaveExcess: any = false,
    $signature: any = null,
    $askIfRepeated: any = false
  ): Promise<any> {
    $businessId = R.int($businessId)
    $amount = R.num($amount)
    $method = R.s($method)
    if ($bankAccountId != null) $bankAccountId = R.int($bankAccountId)
    if ($userId != null) $userId = R.int($userId)
    if ($requestKey != null) $requestKey = R.s($requestKey)
    $exact = R.t($exact)
    if ($fingerprint != null) $fingerprint = R.s($fingerprint)
    $leaveExcess = R.t($leaveExcess)
    if ($signature != null) $signature = R.s($signature)
    $askIfRepeated = R.t($askIfRepeated)
    return await DB.transaction(async () => {
      let $payment: any, $earlier: any, $entry: any, $paymentId: any
      if (R.t($askIfRepeated)) {
        await R.call(
          R.call(Business.query().whereKey($businessId), 'lockForUpdate', []),
          'first',
          []
        )
        await R.call(
          R.call(
            R.call(Customer.query().whereKey(R.prop($customer, 'id')), 'where', [
              'business_id',
              $businessId,
            ]),
            'lockForUpdate',
            []
          ),
          'first',
          []
        )
      }
      $payment = await CustomerPayment.query().create(
        R.m(
          ['business_id', $businessId],
          ['customer_id', R.prop($customer, 'id')],
          ['request_key', $requestKey],
          ['request_fingerprint', $fingerprint],
          ['request_signature', $signature],
          ['number', await CustomerPayments.nextNumber($businessId)],
          ['amount', $amount],
          ['method', $method],
          ['bank_account_id', $bankAccountId],
          [
            'occurred_at',
            R.at($data, 'occurred_at') != null
              ? R.call(Carbon.parse(R.at($data, 'occurred_at')), 'toDateString', [])
              : R.call(F.now(), 'toDateString', []),
          ],
          ['external_reference', R.at($data, 'external_reference') ?? null],
          ['notes', R.at($data, 'notes') ?? null],
          ['created_by', $userId],
          ['cheque_status', R.t(Cheques.isCheque($method)) ? Cheques.PENDING : null],
          [
            'cheque_due_at',
            R.t(Cheques.isCheque($method)) && F.filled(R.at($data, 'cheque_due_at') ?? null)
              ? R.call(Carbon.parse(R.at($data, 'cheque_due_at')), 'toDateString', [])
              : null,
          ]
        )
      )
      await CustomerPayments.allocate(
        $payment,
        $allocations,
        R.t(R.at($data, 'auto_allocate') ?? true),
        $exact,
        $leaveExcess
      )
      if (
        R.t($askIfRepeated) &&
        $signature != null &&
        R.t(($earlier = await CustomerPayments.repeated($payment, $signature)))
      ) {
        R.raise(new CollectionLooksRepeated($earlier))
      }
      $entry = await CustomerPayments.post($payment, $userId)
      await CollectionRows.record($payment, $entry)
      await BoutiqueInvoiceDues.syncPayment($payment)
      await Activity.log(
        'created',
        'سجّل تحصيلًا ' +
          R.s(R.prop($payment, 'number')) +
          ' من ' +
          R.s(R.prop($customer, 'name')) +
          ' بمبلغ ' +
          R.s($amount),
        R.m(
          ['subject_id', R.prop($payment, 'id')],
          ['subject_type', 'customer_payment'],
          ['business_id', $businessId]
        )
      )
      $paymentId = R.int(R.prop($payment, 'id'))
      await DB.afterCommit(async () => await CustomerInvoicePreparations.afterPayment($paymentId))
      return await R.call($payment, 'fresh', ['allocations'])
    })
  }

  static async written(
    $businessId: any,
    $requestKey: any,
    $fingerprint: any,
    $userId: any
  ): Promise<any> {
    let $payment: any
    $businessId = R.int($businessId)
    $requestKey = R.s($requestKey)
    if ($fingerprint != null) $fingerprint = R.s($fingerprint)
    if ($userId != null) $userId = R.int($userId)
    $payment = await R.call(
      R.call(
        R.call(CustomerPayment.query().where('business_id', $businessId), 'where', [
          'request_key',
          $requestKey,
        ]),
        'with',
        ['allocations']
      ),
      'first',
      []
    )
    if ($payment == null) {
      return null
    }
    if (
      R.prop($payment, 'created_by') != null &&
      !R.same(R.int(R.prop($payment, 'created_by')), R.int($userId))
    ) {
      R.raise(
        new CollectionRefused(
          F.__('مفتاح هذا التحصيل يخصّ محاولةً سجّلها غيرك — افتح نافذة التحصيل من جديد.')
        )
      )
    }
    if (
      $fingerprint != null &&
      R.prop($payment, 'request_fingerprint') != null &&
      !R.t(F.hash_equals(R.s(R.prop($payment, 'request_fingerprint')), $fingerprint))
    ) {
      R.raise(
        new CollectionRefused(
          F.__(
            'مفتاح هذا التحصيل استُعمل لتحصيلٍ بتفاصيل أخرى — لم يُكتب شيء. افتح نافذة التحصيل من جديد.'
          )
        )
      )
    }
    R.setProp($payment, 'replayed', true)
    return $payment
  }
}
R.register(CustomerPayments)
