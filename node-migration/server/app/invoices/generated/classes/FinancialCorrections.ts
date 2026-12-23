// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Permissions } from './Permissions.js'
import { User } from './User.js'
import { CustomerInvoiceEdits } from './CustomerInvoiceEdits.js'
import { CustomerPaymentLink } from './CustomerPaymentLink.js'
import { CustomerInvoices } from './CustomerInvoices.js'
import { NeedsApproval } from './NeedsApproval.js'
import { FinancialCorrection } from './FinancialCorrection.js'
import { BooksPeriod } from './BooksPeriod.js'
import { Activity } from './Activity.js'
import { Business } from './Business.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { Setting } from './Setting.js'
import { CustomerInvoiceRevision } from './CustomerInvoiceRevision.js'
import {
  R,
  F,
  RuntimeException,
  AuthorizationException,
  ValidationException,
  DB,
} from '../../render/runtime.js'

export class FinancialCorrections {
  static fqcn = 'App\\Support\\FinancialCorrections'
  static get SETTING(): any {
    return R.once(this, 'SETTING', () => 'dual_approval_corrections')
  }
  static get _executing(): any {
    return R.sget(this, 'executing', () => null)
  }
  static set _executing(v: any) {
    R.sset(this, 'executing', v)
  }

  static async approvers($businessId: any, $except: any = null): Promise<any> {
    $businessId = R.int($businessId)
    if ($except != null) $except = R.int($except)
    return await R.call(
      await R.call(
        await R.call(
          R.call(
            R.call(
              R.call(User.query().where('business_id', $businessId), 'where', [
                'role',
                '!=',
                'super_admin',
              ]),
              'where',
              [
                ($q: any): any =>
                  R.call(R.call($q, 'whereNull', ['status']), 'orWhere', ['status', '!=', 'معطل']),
              ]
            ),
            'when',
            [$except != null, ($q: any): any => R.call($q, 'whereKeyNot', [$except])]
          ),
          'get',
          []
        ),
        'filter',
        [async ($u: any) => await R.call($u, 'may', [Permissions.FINANCIAL_CORRECTION_APPROVE])]
      ),
      'count',
      []
    )
  }

  static async fingerprint($invoice: any): Promise<any> {
    await R.call($invoice, 'loadMissing', ['items'])
    return F.hash(
      'sha256',
      R.s(
        F.json_encode(
          R.m(
            ['sheet', await CustomerInvoiceEdits.snapshot($invoice)],
            ['status', R.prop($invoice, 'status')],
            ['revision', R.int(await R.prop($invoice, 'revision'))],
            ['customer', R.int(R.prop($invoice, 'customer_id'))],
            ['paid', F.round(await R.call($invoice, 'paidTotal', []), 3)],
            ['credited', F.round(await R.call($invoice, 'creditedTotal', []), 3)],
            ['debited', F.round(await R.call($invoice, 'debitedTotal', []), 3)],
            [
              'links',
              R.call(
                await R.call(
                  R.call(
                    R.call(
                      CustomerPaymentLink.query().where(
                        'business_id',
                        R.prop($invoice, 'business_id')
                      ),
                      'where',
                      ['customer_invoice_id', R.prop($invoice, 'id')]
                    ),
                    'orderBy',
                    ['id']
                  ),
                  'pluck',
                  ['status', 'id']
                ),
                'all',
                []
              ),
            ],
            ['entry', R.prop(await CustomerInvoices.liveEntry($invoice), 'id')]
          ),
          256
        )
      )
    )
  }

  static async gate($invoice: any, $plan: any, $user: any, $approving: any): Promise<any> {
    let $bid: any, $required: any, $why: any
    $plan = R.cp($plan)
    $bid = R.int(R.prop($invoice, 'business_id'))
    if (R.t(await FinancialCorrections.pendingFor($invoice, $approving))) {
      $plan = R.put(
        $plan,
        ['blockers', R.NEXT],
        R.cp(F.__('على هذه الفاتورة طلب تصحيح مالي بانتظار الاعتماد — يُعتمد أو يُرفض أو يُسحب أولًا.'))
      )
    }
    $required =
      R.t(await FinancialCorrections.required($bid)) &&
      R.t(FinancialCorrections.touchesMoney(R.cp($plan)))
    $plan = R.put($plan, ['approval'], R.m(['required', $required]))
    if (
      R.t($required) &&
      $approving == null &&
      $user != null &&
      ($why = await FinancialCorrections.nobodyToApprove($bid, $user)) != null
    ) {
      $plan = R.put($plan, ['blockers', R.NEXT], R.cp($why))
    }
    return $plan
  }

  static async guard($invoice: any, $kind: any): Promise<any> {
    let $executing: any
    $kind = R.s($kind)
    $executing = FinancialCorrections._executing
    if (
      $executing != null &&
      R.same(R.int(R.prop($executing, 'customer_invoice_id')), R.int(R.prop($invoice, 'id')))
    ) {
      return null
    }
    if (R.t(await FinancialCorrections.pendingFor($invoice))) {
      R.raise(
        new RuntimeException(
          F.__('على هذه الفاتورة طلب تصحيح مالي بانتظار الاعتماد — يُعتمد أو يُرفض أو يُسحب أولًا.')
        )
      )
    }
    if (R.t(await FinancialCorrections.required(R.int(R.prop($invoice, 'business_id'))))) {
      R.raise(
        new NeedsApproval(
          R.same($kind, FinancialCorrection.INVOICE_CANCEL)
            ? F.__('إلغاء هذه الفاتورة يحتاج اعتماد شخص ثانٍ — أُرسل للاعتماد ولم تُلغَ بعد.')
            : F.__('إشعار الدائن هذا يحتاج اعتماد شخص ثانٍ — أُرسل للاعتماد ولم يصدر بعد.')
        )
      )
    }
  }

  static async mayDecide($user: any, $row: any): Promise<any> {
    return (
      $user != null &&
      R.t(R.call($row, 'isPending', [])) &&
      R.same(R.int(R.prop($user, 'business_id')), R.int(R.prop($row, 'business_id'))) &&
      !R.same(R.int(R.prop($user, 'id')), R.int(R.prop($row, 'requested_by'))) &&
      R.t(await R.call($user, 'may', [Permissions.FINANCIAL_CORRECTION_APPROVE]))
    )
  }

  static async nobodyToApprove($businessId: any, $requester: any): Promise<any> {
    $businessId = R.int($businessId)
    return (await FinancialCorrections.approvers($businessId, R.int(R.prop($requester, 'id')))) ===
      0
      ? F.__(
          'الاعتماد الثنائي مفعّل، ولا يملك «اعتماد تصحيح مالي» موظفٌ نشطٌ غيرك — فلا يُرسل طلبٌ لا يعتمده أحد. امنح الصلاحية لموظف آخر من ملفه، أو يطفئ صاحب النشاط الاعتماد الثنائي من الإعدادات.'
        )
      : null
  }

  static async open(
    $locked: any,
    $kind: any,
    $payload: any,
    $summary: any,
    $reason: any,
    $token: any,
    $user: any,
    $log: any
  ): Promise<any> {
    let $row: any
    $kind = R.s($kind)
    $reason = R.s($reason)
    $token = R.s($token)
    $log = R.s($log)
    $row = await FinancialCorrection.query().create(
      R.m(
        ['business_id', R.prop($locked, 'business_id')],
        ['kind', $kind],
        ['customer_invoice_id', R.prop($locked, 'id')],
        ['status', FinancialCorrection.PENDING],
        ['expected_revision', R.int(await R.prop($locked, 'revision'))],
        ['fingerprint', await FinancialCorrections.fingerprint($locked)],
        ['payload', $payload],
        ['summary', $summary],
        ['reason', F.mb_substr($reason, 0, 255)],
        ['edit_token', F.mb_substr($token, 0, 64)],
        ['requested_by', R.prop($user, 'id')]
      )
    )
    await Activity.log(
      'created',
      BooksPeriod.fit($log, $reason),
      R.m(
        ['subject_id', R.prop($locked, 'id')],
        ['subject_type', 'customer_invoice'],
        ['business_id', R.prop($locked, 'business_id')]
      )
    )
    return $row
  }

  static async pendingFor($invoice: any, $except: any = null): Promise<any> {
    return await R.call(
      R.call(
        R.call(
          R.call(
            FinancialCorrection.query().where('business_id', R.prop($invoice, 'business_id')),
            'where',
            ['customer_invoice_id', R.prop($invoice, 'id')]
          ),
          'where',
          ['status', FinancialCorrection.PENDING]
        ),
        'when',
        [$except, ($q: any): any => R.call($q, 'whereKeyNot', [R.prop($except, 'id')])]
      ),
      'first',
      []
    )
  }

  static async present($row: any, $viewer: any): Promise<any> {
    return R.m(
      ['id', R.prop($row, 'id')],
      ['kind', R.prop($row, 'kind')],
      ['status', R.prop($row, 'status')],
      ['reason', R.prop($row, 'reason')],
      ['summary', R.prop($row, 'summary')],
      [
        'invoice',
        R.t(R.call($row, 'relationLoaded', ['invoice'])) && R.t(await R.prop($row, 'invoice'))
          ? R.m(
              ['id', R.prop(await R.prop($row, 'invoice'), 'id')],
              ['number', R.prop(await R.prop($row, 'invoice'), 'number')]
            )
          : R.m(
              ['id', R.prop($row, 'customer_invoice_id')],
              ['number', R.at(R.prop($row, 'summary'), 'number') ?? null]
            ),
      ],
      ['requested_by', R.prop(await R.prop($row, 'requester'), 'name')],
      ['requested_at', R.call(F.optional(R.prop($row, 'created_at')), 'format', ['Y-m-d H:i'])],
      ['decided_by', R.prop(await R.prop($row, 'decider'), 'name')],
      ['decided_at', R.call(F.optional(R.prop($row, 'decided_at')), 'format', ['Y-m-d H:i'])],
      ['decision_note', R.prop($row, 'decision_note')],
      ['revision', await R.prop(await R.prop($row, 'revision'), 'revision')],
      [
        'replacement',
        R.t(R.prop($row, 'replacement_invoice_id'))
          ? R.m(['id', R.int(R.prop($row, 'replacement_invoice_id'))])
          : null,
      ],
      [
        'credit_note',
        R.t(R.prop($row, 'customer_credit_note_id'))
          ? R.m(
              ['id', R.int(R.prop($row, 'customer_credit_note_id'))],
              ['number', R.prop(await R.prop($row, 'creditNote'), 'number')]
            )
          : null,
      ],
      ['may_decide', await FinancialCorrections.mayDecide($viewer, $row)],
      [
        'may_withdraw',
        $viewer != null &&
          R.t(R.call($row, 'isPending', [])) &&
          R.same(R.int(R.prop($viewer, 'id')), R.int(R.prop($row, 'requested_by'))),
      ]
    )
  }

  static async request($invoice: any, $input: any, $user: any): Promise<any> {
    let $bid: any, $token: any
    $bid = R.int(R.prop($invoice, 'business_id'))
    $token = R.s(R.at($input, 'edit_token'))
    return await DB.transaction(async () => {
      let $locked: any, $twin: any, $plan: any, $reason: any
      await R.call(R.call(Business.query().whereKey($bid), 'lockForUpdate', []), 'first', [])
      $locked = await R.call(
        R.call(CustomerInvoice.query().where('business_id', $bid), 'lockForUpdate', []),
        'findOrFail',
        [R.prop($invoice, 'id')]
      )
      if (
        R.t(($twin = await FinancialCorrections.twin($bid, $token, R.int(R.prop($locked, 'id')))))
      ) {
        return $twin
      }
      if (
        !R.same(R.int(await R.prop($locked, 'revision')), R.int(R.at($input, 'expected_revision')))
      ) {
        R.raise(
          new RuntimeException(
            F.__(
              'عُدّلت هذه الفاتورة بعد أن فتحتها (التعديل :n) — افتحها من جديد لترى ما تغيّر، ثمّ أعد تعديلك.',
              R.m(['n', R.int(await R.prop($locked, 'revision'))])
            )
          )
        )
      }
      $plan = await CustomerInvoiceEdits.plan($locked, $input, $user)
      if (!R.same(R.at($plan, 'missing_actions'), R.l())) {
        R.raise(
          new AuthorizationException(
            F.__(
              'لا تملك صلاحية هذا التعديل: :a',
              R.m([
                'a',
                F.implode(
                  '، ',
                  F.array_map(
                    ($a: any): any => R.at(Permissions.actionLabels(), $a) ?? $a,
                    R.at($plan, 'missing_actions')
                  )
                ),
              ])
            )
          )
        )
      }
      if (!R.same(R.at($plan, 'blockers'), R.l())) {
        R.raise(new RuntimeException(R.at(R.at($plan, 'blockers'), 0)))
      }
      if (!R.t(R.at($plan, 'changed'))) {
        R.raise(new RuntimeException(F.__('لم يتغيّر شيء في الفاتورة.')))
      }
      if (!R.t(R.at(R.at($plan, 'approval'), 'required'))) {
        R.raise(new RuntimeException(F.__('هذا التعديل لا يحتاج اعتمادًا — احفظه مباشرة.')))
      }
      $reason = F.trim(R.s(R.at($input, 'reason') ?? ''))
      if ($reason === '') {
        R.raise(
          ValidationException.withMessages(
            R.m([
              'reason',
              F.__('اكتب سبب تصحيح الفاتورة — يُطبع على مستند التصحيح ويُحفظ في السجل.'),
            ])
          )
        )
      }
      if (R.t(R.at($plan, 'needs_basis')) && R.at($plan, 'basis') == null) {
        R.raise(ValidationException.withMessages(R.m(['basis', F.__('اختر أساس التصحيح.')])))
      }
      return await FinancialCorrections.open(
        $locked,
        FinancialCorrection.INVOICE_EDIT,
        $input,
        FinancialCorrections.summary($plan, $locked),
        $reason,
        $token,
        $user,
        'طلب تصحيح فاتورة عميل ' +
          R.s(R.prop($locked, 'number')) +
          ' بانتظار الاعتماد: ' +
          R.s(R.at(R.at($plan, 'money'), 'total_before')) +
          ' ← ' +
          R.s(R.at(R.at($plan, 'money'), 'total_after'))
      )
    })
  }

  static async requestReplace(
    $invoice: any,
    $customer: any,
    $reason: any,
    $token: any,
    $user: any
  ): Promise<any> {
    let $bid: any
    $reason = R.s($reason)
    $token = R.s($token)
    $bid = R.int(R.prop($invoice, 'business_id'))
    await CustomerInvoiceEdits.assertMayReplace($invoice, $user)
    $reason = F.trim($reason)
    if ($reason === '') {
      R.raise(
        ValidationException.withMessages(
          R.m(['reason', F.__('اكتب سبب استبدال الفاتورة — يُكتب على إلغائها.')])
        )
      )
    }
    return await DB.transaction(async () => {
      let $locked: any, $twin: any, $why: any
      await R.call(R.call(Business.query().whereKey($bid), 'lockForUpdate', []), 'first', [])
      $locked = await R.call(
        R.call(CustomerInvoice.query().where('business_id', $bid), 'lockForUpdate', []),
        'findOrFail',
        [R.prop($invoice, 'id')]
      )
      await R.call($locked, 'loadMissing', ['items', 'orders', 'preparation'])
      if (
        R.t(($twin = await FinancialCorrections.twin($bid, $token, R.int(R.prop($locked, 'id')))))
      ) {
        return $twin
      }
      if (R.t(await FinancialCorrections.pendingFor($locked))) {
        R.raise(
          new RuntimeException(
            F.__('على هذه الفاتورة طلب تصحيح مالي بانتظار الاعتماد — يُعتمد أو يُرفض أو يُسحب أولًا.')
          )
        )
      }
      if (($why = await CustomerInvoiceEdits.replaceRefusal($locked, $customer)) != null) {
        R.raise(new RuntimeException($why))
      }
      if (($why = await FinancialCorrections.nobodyToApprove($bid, $user)) != null) {
        R.raise(new RuntimeException($why))
      }
      return await FinancialCorrections.open(
        $locked,
        FinancialCorrection.INVOICE_REPLACE,
        R.m(['customer_id', R.int(R.prop($customer, 'id'))], ['reason', $reason]),
        R.m(
          ['kind', FinancialCorrection.INVOICE_REPLACE],
          ['number', R.prop($locked, 'number')],
          ['customer_before', R.prop($locked, 'customer_name')],
          ['customer_after', R.prop($customer, 'name')],
          ['total', F.round(R.num(R.prop($locked, 'total')), 3)]
        ),
        $reason,
        $token,
        $user,
        'طلب إلغاء فاتورة عميل ' +
          R.s(R.prop($locked, 'number')) +
          ' وإصدار بديلة للعميل ' +
          R.s(R.prop($customer, 'name')) +
          ' بانتظار الاعتماد'
      )
    })
  }

  static async required($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    return (
      (await R.call(
        R.call(Setting.query().where('business_id', $businessId), 'where', [
          'key',
          FinancialCorrections.SETTING,
        ]),
        'value',
        ['value']
      )) === '1'
    )
  }

  static summary($plan: any, $invoice: any): any {
    let $doc: any
    $doc = ($d: any): any =>
      $d == null ? null : R.m(['amount', R.at($d, 'amount')], ['tax', R.at($d, 'tax')])
    return R.m(
      ['kind', R.at($plan, 'kind')],
      ['number', R.prop($invoice, 'number')],
      ['basis', R.at($plan, 'basis') ?? null],
      ['money', R.at($plan, 'money')],
      ['changes', R.at($plan, 'changes')],
      ['lines', R.at($plan, 'lines')],
      [
        'documents',
        R.m(
          ['credit', $doc(R.at(R.at($plan, 'documents'), 'credit'))],
          ['debit', $doc(R.at(R.at($plan, 'documents'), 'debit'))]
        ),
      ],
      ['note_date', R.at(R.at($plan, 'period'), 'note_date') ?? null]
    )
  }

  static touchesMoney($plan: any): any {
    return (
      !R.same(R.at($plan, 'kind'), CustomerInvoiceRevision.DRAFT) &&
      ((R.at(R.at($plan, 'documents'), 'credit') ?? null) != null ||
        (R.at(R.at($plan, 'documents'), 'debit') ?? null) != null)
    )
  }

  static async twin($bid: any, $token: any, $invoiceId: any): Promise<any> {
    let $twin: any
    $bid = R.int($bid)
    $token = R.s($token)
    $invoiceId = R.int($invoiceId)
    $twin = await R.call(
      R.call(FinancialCorrection.query().where('business_id', $bid), 'where', [
        'edit_token',
        $token,
      ]),
      'first',
      []
    )
    if (R.t($twin) && !R.same(R.int(R.prop($twin, 'customer_invoice_id')), $invoiceId)) {
      R.raise(
        new RuntimeException(
          F.__('رمز النموذج هذا استُعمل لفاتورة أخرى — افتح شاشة التعديل من جديد.')
        )
      )
    }
    return $twin
  }
}
R.register(FinancialCorrections)
