// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Business } from './Business.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { FinancialCorrection } from './FinancialCorrection.js'
import { User } from './User.js'
import { Customer } from './Customer.js'
import { CustomerInvoiceEdits } from './CustomerInvoiceEdits.js'
import { BooksPeriod } from './BooksPeriod.js'
import { Activity } from './Activity.js'
import { Permissions } from './Permissions.js'
import { CustomerInvoices } from './CustomerInvoices.js'
import { CustomerPaymentLink } from './CustomerPaymentLink.js'
import { NeedsApproval } from './NeedsApproval.js'
import { CustomerCreditNote } from './CustomerCreditNote.js'
import { BoutiqueInvoiceDues } from './BoutiqueInvoiceDues.js'
import { BoutiqueAmountCap } from './BoutiqueAmountCap.js'
import { ManualInvoiceAdjustments } from './ManualInvoiceAdjustments.js'
import { Setting } from './Setting.js'
import { CustomerInvoiceRevision } from './CustomerInvoiceRevision.js'
import {
  R,
  F,
  RuntimeException,
  AuthorizationException,
  DB,
  ValidationException,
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

  static async approve($correction: any, $approver: any, $note: any = null): Promise<any> {
    let $bid: any, $stale: any, $row: any
    if ($note != null) $note = R.s($note)
    $bid = R.int(R.prop($correction, 'business_id'))
    $stale = false
    $row = await DB.transaction(async () => {
      let $row: any,
        $invoice: any,
        $requester: any,
        _t1c1: any,
        $done: any,
        $e: any,
        _t2c1: any,
        $what: any
      await R.call(R.call(Business.query().whereKey($bid), 'lockForUpdate', []), 'first', [])
      $row = await FinancialCorrections.lockPending($correction, $bid)
      await FinancialCorrections.assertDecider($row, $approver, $bid)
      $invoice = await R.call(
        R.call(CustomerInvoice.query().where('business_id', $bid), 'lockForUpdate', []),
        'findOrFail',
        [R.prop($row, 'customer_invoice_id')]
      )
      if (!R.same(await FinancialCorrections.fingerprint($invoice), R.prop($row, 'fingerprint'))) {
        await R.call(
          R.call($row, 'forceFill', [
            R.m(
              ['status', FinancialCorrection.STALE],
              ['decided_by', R.prop($approver, 'id')],
              ['decided_at', F.now()],
              ['decision_note', F.__('تغيّرت الفاتورة بعد الطلب — لم يُنفَّذ.')]
            ),
          ]),
          'save',
          []
        )
        $stale = true
        return $row
      }
      $requester = await R.call(User.query().where('business_id', $bid), 'find', [
        R.prop($row, 'requested_by'),
      ])
      if (!R.t($requester) || R.prop($requester, 'status') === 'معطل') {
        R.raise(
          new RuntimeException(
            F.__('مقدّم الطلب لم يعد موظفًا نشطًا في النشاط — ارفض الطلب، ويُطلب التصحيح من جديد.')
          )
        )
      }
      FinancialCorrections._executing = $row
      try {
        $done =
          ((_t1c1 = R.prop($row, 'kind')),
          R.same(_t1c1, FinancialCorrection.INVOICE_REPLACE)
            ? await CustomerInvoiceEdits.replace(
                $invoice,
                await R.call(Customer.query().where('business_id', $bid), 'findOrFail', [
                  R.int(R.at(R.prop($row, 'payload'), 'customer_id')),
                ]),
                R.s(R.at(R.prop($row, 'payload'), 'reason')),
                $requester,
                $row
              )
            : R.same(_t1c1, FinancialCorrection.CREDIT_NOTE)
              ? await FinancialCorrections.issueApprovedCreditNote($invoice, $row, $requester)
              : R.same(_t1c1, FinancialCorrection.INVOICE_CANCEL)
                ? await FinancialCorrections.cancelApproved($invoice, $row, $requester)
                : await CustomerInvoiceEdits.apply(
                    $invoice,
                    R.prop($row, 'payload'),
                    $requester,
                    $row
                  ))
      } catch (err: any) {
        if (R.isA(err, 'Illuminate\\Auth\\Access\\AuthorizationException')) {
          $e = err
          R.raise(
            new AuthorizationException(
              F.__(
                'مقدّم الطلب لم يعد يملك هذا التعديل — :why',
                R.m(['why', R.call($e, 'getMessage', [])])
              )
            )
          )
        } else throw err
      } finally {
        FinancialCorrections._executing = null
      }
      await R.call(
        R.call($row, 'forceFill', [
          R.m(
            ['status', FinancialCorrection.APPROVED],
            ['decided_by', R.prop($approver, 'id')],
            ['decided_at', F.now()],
            ['decision_note', FinancialCorrections.note($note)],
            [
              'customer_invoice_revision_id',
              R.isA($done, 'App\\Models\\CustomerInvoiceRevision') ? R.prop($done, 'id') : null,
            ],
            [
              'replacement_invoice_id',
              R.isA($done, 'App\\Models\\CustomerInvoice') &&
              R.same(R.prop($row, 'kind'), FinancialCorrection.INVOICE_REPLACE)
                ? R.prop($done, 'id')
                : null,
            ],
            [
              'customer_credit_note_id',
              R.isA($done, 'App\\Models\\CustomerCreditNote') ? R.prop($done, 'id') : null,
            ]
          ),
        ]),
        'save',
        []
      )
      $what =
        ((_t2c1 = R.prop($row, 'kind')),
        R.same(_t2c1, FinancialCorrection.INVOICE_REPLACE)
          ? 'إلغاء فاتورة عميل ' + R.s(R.prop($invoice, 'number')) + ' وإصدار بديلتها'
          : R.same(_t2c1, FinancialCorrection.CREDIT_NOTE)
            ? 'إشعار دائن ' +
              R.s(R.prop($done, 'number')) +
              ' على فاتورة عميل ' +
              R.s(R.prop($invoice, 'number'))
            : R.same(_t2c1, FinancialCorrection.INVOICE_CANCEL)
              ? 'إلغاء فاتورة عميل ' + R.s(R.prop($invoice, 'number'))
              : 'تصحيح فاتورة عميل ' +
                R.s(R.prop($invoice, 'number')) +
                ' (التعديل ' +
                R.s(await R.prop($done, 'revision')) +
                ')')
      await Activity.log(
        'updated',
        BooksPeriod.fit(
          'اعتمد ' + R.s($what) + ' طلبه ' + R.s(R.prop($requester, 'name')),
          R.s($note)
        ),
        R.m(
          ['subject_id', R.prop($invoice, 'id')],
          ['subject_type', 'customer_invoice'],
          ['business_id', $bid]
        )
      )
      return $row
    })
    if (R.t($stale)) {
      R.raise(
        new RuntimeException(
          F.__(
            'تغيّرت الفاتورة بعد طلب التصحيح (تحصيل أو إشعار أو رابط دفع أو تعديل آخر) — لم يُنفَّذ، وأُغلق الطلب. يُطلب التصحيح من جديد على الفاتورة كما هي الآن.'
          )
        )
      )
    }
    return $row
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

  static async assertDecider($row: any, $approver: any, $bid: any): Promise<any> {
    $bid = R.int($bid)
    if (!R.same(R.int(R.prop($approver, 'business_id')), $bid)) {
      R.raise(new AuthorizationException(F.__('هذا الطلب ليس من نشاطك.')))
    }
    if (R.prop($approver, 'status') === 'معطل') {
      R.raise(new AuthorizationException(F.__('حسابك معطّل — لا تبتّ في طلبات التصحيح.')))
    }
    if (R.same(R.int(R.prop($approver, 'id')), R.int(R.prop($row, 'requested_by')))) {
      R.raise(
        new AuthorizationException(
          F.__('لا تعتمد طلبًا قدّمته أنت ولا ترفضه — يبتّ فيه موظفٌ آخر يملك الاعتماد، أو اسحبه.')
        )
      )
    }
    if (!R.t(await R.call($approver, 'may', [Permissions.FINANCIAL_CORRECTION_APPROVE]))) {
      R.raise(new AuthorizationException(F.__('ليس لديك صلاحية اعتماد التصحيحات المالية.')))
    }
  }

  static async cancelApproved($invoice: any, $row: any, $requester: any): Promise<any> {
    if (!R.t(await R.call($requester, 'may', [Permissions.CUSTOMER_INVOICE_CANCEL]))) {
      R.raise(
        new AuthorizationException(
          R.at(Permissions.actionLabels(), Permissions.CUSTOMER_INVOICE_CANCEL) ??
            Permissions.CUSTOMER_INVOICE_CANCEL
        )
      )
    }
    return await CustomerInvoices.cancel(
      $invoice,
      R.s(R.at(R.prop($row, 'payload'), 'reason')),
      R.int(R.prop($requester, 'id'))
    )
  }

  static creditNoteToken($token: any): any {
    $token = R.s($token)
    return F.strlen('credit-note:' + R.s($token)) <= 64
      ? 'credit-note:' + R.s($token)
      : 'credit-note:' + F.substr(F.sha1($token), 0, 40)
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

  static async issueApprovedCreditNote($invoice: any, $row: any, $requester: any): Promise<any> {
    let $pieces: any, $items: any, $answered: any, $returnLines: any, $why: any
    if (!R.t(await R.call($requester, 'may', [Permissions.CUSTOMER_CREDIT_NOTE]))) {
      R.raise(
        new AuthorizationException(
          R.at(Permissions.actionLabels(), Permissions.CUSTOMER_CREDIT_NOTE) ??
            Permissions.CUSTOMER_CREDIT_NOTE
        )
      )
    }
    $pieces = !!R.t(R.at(R.prop($row, 'payload'), 'pieces'))
      ? R.arr(R.at(R.prop($row, 'payload'), 'pieces'))
      : null
    $items = null
    $answered = null
    if (
      R.same(R.s(R.at(R.prop($row, 'payload'), 'basis')), CustomerCreditNote.RETURN) &&
      ($pieces != null || R.t(R.call(await BoutiqueInvoiceDues.lines($invoice), 'isNotEmpty', [])))
    ) {
      $answered = $pieces ?? R.l()
      $returnLines = !!R.t(R.at(R.prop($row, 'payload'), 'lines'))
        ? R.at(R.prop($row, 'payload'), 'lines')
        : null
      if (
        ($why = await BoutiqueInvoiceDues.returnRefusal(
          $invoice,
          $pieces ?? R.l(),
          $returnLines == null ? R.num(R.at(R.prop($row, 'payload'), 'amount')) : null
        )) != null
      ) {
        R.raise(new RuntimeException($why))
      }
      if ($pieces != null) {
        $items = await BoutiqueInvoiceDues.noteItems($invoice, $pieces)
        $items = R.same($items, R.l()) ? null : $items
      }
    }
    if (
      !R.t(R.at(R.prop($row, 'payload'), 'lines')) &&
      ($why = await BoutiqueAmountCap.refusal(
        $invoice,
        $items,
        R.num(R.at(R.prop($row, 'payload'), 'amount')),
        R.at(R.prop($row, 'payload'), 'order_id') != null
          ? R.int(R.at(R.prop($row, 'payload'), 'order_id'))
          : null,
        R.at(R.prop($row, 'payload'), 'basis') ?? null,
        R.num(R.at(R.prop($row, 'payload'), 'tax_amount') ?? 0)
      )) != null
    ) {
      R.raise(new RuntimeException(F.__('لا يُنفَّذ طلبُ الإشعار هذا: :why', R.m(['why', $why]))))
    }
    return await CustomerInvoices.creditNote(
      $invoice,
      R.num(R.at(R.prop($row, 'payload'), 'amount')),
      R.num(R.at(R.prop($row, 'payload'), 'tax_amount') ?? 0),
      R.s(R.at(R.prop($row, 'payload'), 'reason')),
      R.int(R.prop($requester, 'id')),
      undefined,
      undefined,
      R.s(R.at(R.prop($row, 'payload'), 'basis')),
      $items,
      R.at(R.prop($row, 'payload'), 'order_id') != null
        ? R.int(R.at(R.prop($row, 'payload'), 'order_id'))
        : null,
      undefined,
      !!R.t(R.at(R.prop($row, 'payload'), 'lines')) ? R.at(R.prop($row, 'payload'), 'lines') : null,
      $answered,
      R.s(R.prop($row, 'edit_token')),
      CustomerInvoices.creditNoteFingerprint(
        R.int(R.prop($invoice, 'business_id')),
        R.int(R.prop($invoice, 'id')),
        R.arr(R.prop($row, 'payload'))
      )
    )
  }

  static async lockPending($correction: any, $bid: any): Promise<any> {
    let $row: any
    $bid = R.int($bid)
    $row = await R.call(
      R.call(FinancialCorrection.query().where('business_id', $bid), 'lockForUpdate', []),
      'findOrFail',
      [R.prop($correction, 'id')]
    )
    if (!R.t(R.call($row, 'isPending', []))) {
      R.raise(new RuntimeException(F.__('بُتّ في هذا الطلب من قبل — لا يُعتمد ولا يُرفض مرّتين.')))
    }
    return $row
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

  static note($note: any): any {
    if ($note != null) $note = R.s($note)
    $note = F.trim(R.s($note))
    return $note === '' ? null : F.mb_substr($note, 0, 255)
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

  static async reject($correction: any, $approver: any, $reason: any): Promise<any> {
    let $bid: any
    $reason = R.s($reason)
    $bid = R.int(R.prop($correction, 'business_id'))
    $reason = F.trim($reason)
    if (F.mb_strlen($reason) < 3) {
      R.raise(
        ValidationException.withMessages(
          R.m(['reason', F.__('اكتب سبب رفض التصحيح — يراه مقدّم الطلب.')])
        )
      )
    }
    return await DB.transaction(async () => {
      let $row: any
      $row = await FinancialCorrections.lockPending($correction, $bid)
      await FinancialCorrections.assertDecider($row, $approver, $bid)
      await R.call(
        R.call($row, 'forceFill', [
          R.m(
            ['status', FinancialCorrection.REJECTED],
            ['decided_by', R.prop($approver, 'id')],
            ['decided_at', F.now()],
            ['decision_note', FinancialCorrections.note($reason)]
          ),
        ]),
        'save',
        []
      )
      await Activity.log(
        'updated',
        BooksPeriod.fit(
          'رفض طلب تصحيح فاتورة عميل ' + R.s(R.at(R.prop($row, 'summary'), 'number') ?? ''),
          $reason
        ),
        R.m(
          ['subject_id', R.prop($row, 'customer_invoice_id')],
          ['subject_type', 'customer_invoice'],
          ['business_id', $bid]
        )
      )
      return $row
    })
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

  static async requestCancel($invoice: any, $reason: any, $user: any): Promise<any> {
    let $bid: any
    $reason = R.s($reason)
    $bid = R.int(R.prop($invoice, 'business_id'))
    $reason = F.trim($reason)
    return await DB.transaction(async () => {
      let $locked: any, $token: any, $twin: any, $why: any
      await R.call(R.call(Business.query().whereKey($bid), 'lockForUpdate', []), 'first', [])
      $locked = await R.call(
        R.call(CustomerInvoice.query().where('business_id', $bid), 'lockForUpdate', []),
        'findOrFail',
        [R.prop($invoice, 'id')]
      )
      $token =
        'cancel:' +
        R.s(R.prop($locked, 'id')) +
        ':' +
        R.s(
          await R.call(
            R.call(
              R.call(FinancialCorrection.query().where('business_id', $bid), 'where', [
                'customer_invoice_id',
                R.prop($locked, 'id'),
              ]),
              'where',
              ['status', '!=', FinancialCorrection.PENDING]
            ),
            'count',
            []
          )
        )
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
      if (!R.same(R.prop($locked, 'status'), CustomerInvoice.ISSUED)) {
        R.raise(new RuntimeException(F.__('الإلغاء بالاعتماد لفاتورةٍ صادرة.')))
      }
      if (R.cmp(await R.call($locked, 'paidTotal', []), 0) > 0) {
        R.raise(
          new RuntimeException(
            F.__(
              'سُدِّد من هذه الفاتورة :n — ألغِ التحصيل أو أصدر إشعار دائن قبل الإلغاء.',
              R.m(['n', await R.call($locked, 'paidTotal', [])])
            )
          )
        )
      }
      if (R.t(($why = await ManualInvoiceAdjustments.cancelRefusal($locked)))) {
        R.raise(new RuntimeException($why))
      }
      if (($why = await FinancialCorrections.nobodyToApprove($bid, $user)) != null) {
        R.raise(new RuntimeException($why))
      }
      return await FinancialCorrections.open(
        $locked,
        FinancialCorrection.INVOICE_CANCEL,
        R.m(['reason', $reason]),
        R.m(
          ['kind', FinancialCorrection.INVOICE_CANCEL],
          ['number', R.prop($locked, 'number')],
          ['customer_before', R.prop($locked, 'customer_name')],
          ['total', F.round(R.num(R.prop($locked, 'total')), 3)]
        ),
        $reason,
        $token,
        $user,
        'طلب إلغاء فاتورة عميل ' + R.s(R.prop($locked, 'number')) + ' بانتظار الاعتماد'
      )
    })
  }

  static async requestCreditNote($invoice: any, $data: any, $user: any): Promise<any> {
    let $bid: any, $token: any, $amount: any, $tax: any, $reason: any
    $bid = R.int(R.prop($invoice, 'business_id'))
    $token = FinancialCorrections.creditNoteToken(R.s(R.at($data, 'token')))
    $amount = F.round(R.num(R.at($data, 'amount') ?? 0), 3)
    $tax = F.round(R.num(R.at($data, 'tax_amount') ?? 0), 3)
    $reason = F.trim(R.s(R.at($data, 'reason')))
    return await DB.transaction(
      (
        ($amount: any, $tax: any): any =>
        async () => {
          let $locked: any,
            $twin: any,
            $forOrder: any,
            $lines: any,
            $ret: any,
            _t1c1: any,
            $pieces: any,
            $why: any
          await R.call(R.call(Business.query().whereKey($bid), 'lockForUpdate', []), 'first', [])
          $locked = await R.call(
            R.call(CustomerInvoice.query().where('business_id', $bid), 'lockForUpdate', []),
            'findOrFail',
            [R.prop($invoice, 'id')]
          )
          if (
            R.t(
              ($twin = await FinancialCorrections.twin($bid, $token, R.int(R.prop($locked, 'id'))))
            )
          ) {
            return $twin
          }
          if (R.t(await FinancialCorrections.pendingFor($locked))) {
            R.raise(
              new RuntimeException(
                F.__(
                  'على هذه الفاتورة طلب تصحيح مالي بانتظار الاعتماد — يُعتمد أو يُرفض أو يُسحب أولًا.'
                )
              )
            )
          }
          if (!R.same(R.prop($locked, 'status'), CustomerInvoice.ISSUED)) {
            R.raise(new RuntimeException(F.__('لا يتجاوز إشعارُ الدائن قيمةَ الفاتورة.')))
          }
          $forOrder =
            R.at($data, 'order_id') != null &&
            R.at($data, 'order_id') != null &&
            R.at($data, 'order_id') !== ''
              ? R.int(R.at($data, 'order_id'))
              : null
          $lines = !!R.t(R.at($data, 'lines')) ? F.array_values(R.at($data, 'lines')) : null
          if ($lines != null) {
            $ret = await CustomerInvoices.returnLines($locked, $lines)
            ;((_t1c1 = R.l(R.at($ret, 'amount'), R.at($ret, 'tax'))),
              ($amount = R.at(_t1c1, 0)),
              ($tax = R.at(_t1c1, 1)),
              _t1c1)
          }
          await CustomerInvoices.assertManualCreditNote(
            $locked,
            $amount,
            $tax,
            R.s(R.at($data, 'basis')),
            $forOrder,
            $lines != null
          )
          $pieces =
            R.same(R.at($data, 'basis'), CustomerCreditNote.RETURN) && !!R.t(R.at($data, 'pieces'))
              ? R.arr(R.at($data, 'pieces'))
              : null
          if (
            R.same(R.at($data, 'basis'), CustomerCreditNote.RETURN) &&
            ($why = await BoutiqueInvoiceDues.returnRefusal(
              $locked,
              $pieces ?? R.l(),
              $lines == null ? $amount : null
            )) != null
          ) {
            R.raise(new RuntimeException($why))
          }
          if (
            R.same(R.at($data, 'basis'), CustomerCreditNote.RETURN) &&
            $lines == null &&
            ($why = await CustomerInvoices.bareReturnRefusal(
              $locked,
              null,
              $pieces ?? R.l(),
              $amount
            )) != null
          ) {
            R.raise(new RuntimeException($why))
          }
          if (
            $lines == null &&
            ($why = await BoutiqueAmountCap.refusal(
              $locked,
              $pieces == null ? null : await BoutiqueInvoiceDues.noteItems($locked, $pieces),
              $amount,
              $forOrder,
              R.s(R.at($data, 'basis')),
              $tax
            )) != null
          ) {
            R.raise(new RuntimeException($why))
          }
          if (($why = await FinancialCorrections.nobodyToApprove($bid, $user)) != null) {
            R.raise(new RuntimeException($why))
          }
          return await FinancialCorrections.open(
            $locked,
            FinancialCorrection.CREDIT_NOTE,
            R.m(
              ['amount', $amount],
              ['tax_amount', $tax],
              ['reason', $reason],
              ['basis', R.s(R.at($data, 'basis'))],
              ['order_id', $forOrder],
              ['lines', $lines],
              ['pieces', $pieces]
            ),
            R.m(
              ['kind', FinancialCorrection.CREDIT_NOTE],
              ['number', R.prop($locked, 'number')],
              ['basis', R.s(R.at($data, 'basis'))],
              [
                'documents',
                R.m(['credit', R.m(['amount', $amount], ['tax', $tax])], ['debit', null]),
              ],
              ['total', F.round(R.num(R.prop($locked, 'total')), 3)]
            ),
            $reason,
            $token,
            $user,
            'طلب إشعار دائن بمبلغ ' +
              R.s($amount) +
              ' على فاتورة عميل ' +
              R.s(R.prop($locked, 'number')) +
              ' بانتظار الاعتماد'
          )
        }
      )($amount, $tax)
    )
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

  static async withdraw($correction: any, $user: any): Promise<any> {
    let $bid: any
    $bid = R.int(R.prop($correction, 'business_id'))
    return await DB.transaction(async () => {
      let $row: any
      $row = await FinancialCorrections.lockPending($correction, $bid)
      if (!R.same(R.int(R.prop($row, 'requested_by')), R.int(R.prop($user, 'id')))) {
        R.raise(new AuthorizationException(F.__('يسحب الطلبَ مقدّمُه وحده — والمعتمدُ يرفضه بسبب.')))
      }
      await R.call(
        R.call($row, 'forceFill', [
          R.m(
            ['status', FinancialCorrection.WITHDRAWN],
            ['decided_by', R.prop($user, 'id')],
            ['decided_at', F.now()]
          ),
        ]),
        'save',
        []
      )
      await Activity.log(
        'updated',
        'سحب طلب تصحيح فاتورة عميل ' + R.s(R.at(R.prop($row, 'summary'), 'number') ?? ''),
        R.m(
          ['subject_id', R.prop($row, 'customer_invoice_id')],
          ['subject_type', 'customer_invoice'],
          ['business_id', $bid]
        )
      )
      return $row
    })
  }
}
R.register(FinancialCorrections)
