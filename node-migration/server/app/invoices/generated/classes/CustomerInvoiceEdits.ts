// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { CustomerInvoiceRevision } from './CustomerInvoiceRevision.js'
import { BooksPeriod } from './BooksPeriod.js'
import { Permissions } from './Permissions.js'
import { Business } from './Business.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { FinancialCorrection } from './FinancialCorrection.js'
import { NeedsApproval } from './NeedsApproval.js'
import { CustomerInvoices } from './CustomerInvoices.js'
import { Activity } from './Activity.js'
import { Boutique } from './Boutique.js'
import { Product } from './Product.js'
import { Branch } from './Branch.js'
import { InvoiceLineDetails } from './InvoiceLineDetails.js'
import { Customer } from './Customer.js'
import { Vat } from './Vat.js'
import { Money } from './Money.js'
import { AccountingPolicies } from './AccountingPolicies.js'
import { InvoiceCorrectionsSwitch } from './InvoiceCorrectionsSwitch.js'
import { FinancialCorrections } from './FinancialCorrections.js'
import { CustomerInvoicePreparations } from './CustomerInvoicePreparations.js'
import { CustomerFlags } from './CustomerFlags.js'
import { CustomerPaymentLink } from './CustomerPaymentLink.js'
import { PointTransaction } from './PointTransaction.js'
import { PaymentLinks } from './PaymentLinks.js'
import { CustomerInvoiceItem } from './CustomerInvoiceItem.js'
import {
  R,
  F,
  RuntimeException,
  AuthorizationException,
  ValidationException,
  DB,
  Carbon,
} from '../../render/runtime.js'

export class CustomerInvoiceEdits {
  static fqcn = 'App\\Support\\CustomerInvoiceEdits'
  static get OPEN_BASES(): any {
    return R.once(this, 'OPEN_BASES', () => R.l(CustomerInvoiceRevision.ERROR))
  }
  static get BASIS_LABELS(): any {
    return R.once(this, 'BASIS_LABELS', () =>
      R.m(
        [CustomerInvoiceRevision.ERROR, 'تصحيح خطأ في الفاتورة'],
        [CustomerInvoiceRevision.RETURN, 'إرجاع أو إلغاء جزئي']
      )
    )
  }
  static get REASON_MAX(): any {
    return R.once(this, 'REASON_MAX', () => BooksPeriod.REASON_MAX)
  }
  static get POLICY(): any {
    return R.once(this, 'POLICY', () => 'invoice_corrections')
  }
  static get AFTER_ISSUE(): any {
    return R.once(this, 'AFTER_ISSUE', () => R.l('internal_notes'))
  }
  static get BOUND(): any {
    return R.once(this, 'BOUND', () => R.l('customer_id', 'issued_at', 'branch_id'))
  }
  static get PLAIN(): any {
    return R.once(this, 'PLAIN', () =>
      R.l(
        'due_at',
        'payment_terms_days',
        'po_number',
        'contract_number',
        'external_reference',
        'department',
        'cost_center',
        'attention_to',
        'notes',
        'internal_notes'
      )
    )
  }
  static get LABELS(): any {
    return R.once(this, 'LABELS', () =>
      R.m(
        ['customer_id', 'العميل'],
        ['issued_at', 'تاريخ الفاتورة'],
        ['due_at', 'تاريخ الاستحقاق'],
        ['payment_terms_days', 'شروط الدفع (أيام)'],
        ['branch_id', 'الفرع'],
        ['po_number', 'مرجع العميل (أمر الشراء)'],
        ['contract_number', 'رقم العقد'],
        ['external_reference', 'رقم المرجع'],
        ['department', 'القسم / الإدارة'],
        ['cost_center', 'مركز التكلفة'],
        ['attention_to', 'موجه إلى / عناية'],
        ['notes', 'ملاحظات للعميل'],
        ['internal_notes', 'ملاحظات داخلية']
      )
    )
  }

  static actionFor($kind: any): any {
    let _t1: any
    $kind = R.s($kind)
    return (
      (_t1 = $kind),
      R.same(_t1, CustomerInvoiceRevision.DRAFT)
        ? Permissions.CUSTOMER_INVOICE_EDIT_DRAFT
        : R.same(_t1, CustomerInvoiceRevision.PAID)
          ? Permissions.CUSTOMER_INVOICE_EDIT_PAID
          : Permissions.CUSTOMER_INVOICE_EDIT_ISSUED
    )
  }

  static async apply($invoice: any, $input: any, $user: any, $approving: any = null): Promise<any> {
    let $bid: any, $token: any
    $bid = R.int(R.prop($invoice, 'business_id'))
    $token = R.s(R.at($input, 'edit_token'))
    return await DB.transaction(async () => {
      let $locked: any, $twin: any, $plan: any, $reason: any, $number: any
      await R.call(R.call(Business.query().whereKey($bid), 'lockForUpdate', []), 'first', [])
      $locked = await R.call(
        R.call(CustomerInvoice.query().where('business_id', $bid), 'lockForUpdate', []),
        'findOrFail',
        [R.prop($invoice, 'id')]
      )
      $twin = await R.call(
        R.call(CustomerInvoiceRevision.query().where('business_id', $bid), 'where', [
          'edit_token',
          $token,
        ]),
        'first',
        []
      )
      if (R.t($twin)) {
        if (!R.same(R.int(R.prop($twin, 'customer_invoice_id')), R.int(R.prop($locked, 'id')))) {
          R.raise(
            new RuntimeException(
              F.__('رمز النموذج هذا استُعمل لفاتورة أخرى — افتح شاشة التعديل من جديد.')
            )
          )
        }
        return $twin
      }
      if (
        $approving == null &&
        R.t(
          await R.call(
            R.call(FinancialCorrection.query().where('business_id', $bid), 'where', [
              'edit_token',
              $token,
            ]),
            'exists',
            []
          )
        )
      ) {
        R.raise(
          new NeedsApproval(F.__('هذا التصحيح يحتاج اعتماد شخص ثانٍ — أُرسل للاعتماد ولم يُنفَّذ بعد.'))
        )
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
      $plan = await CustomerInvoiceEdits.plan($locked, $input, $user, $approving)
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
      if (
        R.t(R.at(R.at($plan, 'approval'), 'required')) &&
        ($approving == null ||
          !R.same(R.int(R.prop($approving, 'customer_invoice_id')), R.int(R.prop($locked, 'id'))))
      ) {
        R.raise(
          new NeedsApproval(F.__('هذا التصحيح يحتاج اعتماد شخص ثانٍ — أُرسل للاعتماد ولم يُنفَّذ بعد.'))
        )
      }
      $reason = F.trim(R.s(R.at($input, 'reason') ?? ''))
      if (R.t(R.at($plan, 'needs_reason')) && $reason === '') {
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
      $number = R.int(await R.prop($locked, 'revision')) + 1
      return R.same(R.prop($locked, 'status'), CustomerInvoice.DRAFT)
        ? await CustomerInvoiceEdits.applyDraft($locked, $plan, $reason, $number, $token, $user)
        : await CustomerInvoiceEdits.applyCorrection(
            $locked,
            $plan,
            $reason,
            $number,
            $token,
            $user
          )
    })
  }

  static async applyCorrection(
    $locked: any,
    $plan: any,
    $reason: any,
    $number: any,
    $token: any,
    $user: any
  ): Promise<any> {
    let $bid: any,
      $head: any,
      $after: any,
      $revision: any,
      $d: any,
      $c: any,
      $update: any,
      $field: any
    $reason = R.s($reason)
    $number = R.int($number)
    $token = R.s($token)
    $bid = R.int(R.prop($locked, 'business_id'))
    $head = await CustomerInvoiceEdits.head($locked)
    $after = R.at($plan, 'state_after') ?? R.at($plan, 'state_before')
    $revision = await CustomerInvoiceRevision.query().create(
      R.m(
        ['business_id', $bid],
        ['customer_invoice_id', R.prop($locked, 'id')],
        ['revision', $number],
        ['kind', R.at($plan, 'kind')],
        ['basis', R.t(R.at($plan, 'money_changed')) ? R.at($plan, 'basis') : null],
        ['reason', $reason !== '' ? $reason : null],
        ['before', R.add($head, R.at($plan, 'state_before'))],
        [
          'after',
          F.array_merge(
            $head,
            $after,
            F.array_intersect_key(
              R.at($plan, 'header'),
              F.array_flip(CustomerInvoiceEdits.AFTER_ISSUE)
            )
          ),
        ],
        [
          'changes',
          R.m(
            ['fields', R.at($plan, 'changes')],
            ['lines', R.at($plan, 'lines')],
            ['money', R.at($plan, 'money')],
            ['documents', R.at($plan, 'documents')],
            ['stock', R.at($plan, 'stock')],
            ['vat', R.at($plan, 'vat')]
          ),
        ],
        ['total_before', R.at(R.at($plan, 'money'), 'total_before')],
        ['total_after', R.at(R.at($plan, 'money'), 'total_after')],
        ['tax_before', R.at(R.at($plan, 'money'), 'tax_before')],
        ['tax_after', R.at(R.at($plan, 'money'), 'tax_after')],
        ['paid_at_edit', R.at(R.at($plan, 'money'), 'paid')],
        ['credited_at_edit', R.at(R.at($plan, 'money'), 'credited')],
        ['edit_token', $token],
        ['created_by', R.prop($user, 'id')]
      )
    )
    if (R.at(R.at($plan, 'documents'), 'debit') != null) {
      $d = R.at(R.at($plan, 'documents'), 'debit')
      await CustomerInvoices.debitNote(
        $locked,
        R.at($d, 'amount'),
        R.at($d, 'tax'),
        $reason,
        R.at($d, 'lines'),
        R.at($plan, 'basis'),
        R.prop($revision, 'id'),
        R.prop($user, 'id')
      )
    }
    if (R.at(R.at($plan, 'documents'), 'credit') != null) {
      $c = R.at(R.at($plan, 'documents'), 'credit')
      await CustomerInvoices.creditNote(
        $locked,
        R.at($c, 'amount'),
        R.at($c, 'tax'),
        $reason,
        R.prop($user, 'id'),
        undefined,
        undefined,
        R.at($plan, 'basis'),
        R.at($c, 'lines'),
        undefined,
        R.prop($revision, 'id')
      )
    }
    $update = R.m(['revision', $number])
    L1: for (const [, v1] of R.each(CustomerInvoiceEdits.AFTER_ISSUE)) {
      $field = v1
      $update = R.put($update, [$field], R.cp(R.at(R.at($plan, 'header'), $field)))
    }
    await R.call(R.call($locked, 'forceFill', [R.cp($update)]), 'save', [])
    await Activity.log(
      'updated',
      BooksPeriod.fit(
        'صحّح فاتورة عميل ' +
          R.s(R.prop($locked, 'number')) +
          ' (التعديل ' +
          R.s($number) +
          '): ' +
          R.s(R.at(R.at($plan, 'money'), 'total_before')) +
          ' ← ' +
          R.s(R.at(R.at($plan, 'money'), 'total_after')),
        $reason !== '' ? $reason : null
      ),
      R.m(
        ['subject_id', R.prop($locked, 'id')],
        ['subject_type', 'customer_invoice'],
        ['business_id', $bid]
      )
    )
    return $revision
  }

  static async applyDraft(
    $locked: any,
    $plan: any,
    $reason: any,
    $number: any,
    $token: any,
    $user: any
  ): Promise<any> {
    let $bid: any, $before: any, $revision: any
    $reason = R.s($reason)
    $number = R.int($number)
    $token = R.s($token)
    $bid = R.int(R.prop($locked, 'business_id'))
    $before = await CustomerInvoiceEdits.snapshot($locked)
    await CustomerInvoiceEdits.write($locked, $plan)
    await R.call(R.call($locked, 'forceFill', [R.m(['revision', $number])]), 'save', [])
    $locked = await R.call($locked, 'fresh', [R.l('items')])
    $revision = await CustomerInvoiceRevision.query().create(
      R.m(
        ['business_id', $bid],
        ['customer_invoice_id', R.prop($locked, 'id')],
        ['revision', $number],
        ['kind', CustomerInvoiceRevision.DRAFT],
        ['reason', $reason !== '' ? $reason : null],
        ['before', $before],
        ['after', await CustomerInvoiceEdits.snapshot($locked)],
        [
          'changes',
          R.m(
            ['fields', R.at($plan, 'changes')],
            ['lines', R.at($plan, 'lines')],
            ['money', R.at($plan, 'money')],
            ['stock', R.at($plan, 'stock')]
          ),
        ],
        ['total_before', R.at(R.at($plan, 'money'), 'total_before')],
        ['total_after', F.round(R.num(R.prop($locked, 'total')), 3)],
        ['tax_before', R.at(R.at($plan, 'money'), 'tax_before')],
        ['tax_after', F.round(R.num(R.prop($locked, 'tax_total')), 3)],
        ['edit_token', $token],
        ['created_by', R.prop($user, 'id')]
      )
    )
    await Activity.log(
      'updated',
      BooksPeriod.fit(
        'عدّل مسودة فاتورة عميل (التعديل ' +
          R.s($number) +
          '): ' +
          R.s(R.at(R.at($plan, 'money'), 'total_before')) +
          ' ← ' +
          R.s(F.round(R.num(R.prop($locked, 'total')), 3)),
        $reason !== '' ? $reason : null
      ),
      R.m(
        ['subject_id', R.prop($locked, 'id')],
        ['subject_type', 'customer_invoice'],
        ['business_id', $bid]
      )
    )
    return $revision
  }

  static async assertMayReplace($invoice: any, $user: any): Promise<any> {
    let $actions: any, $action: any
    $actions = R.l(Permissions.CUSTOMER_INVOICE_CANCEL, Permissions.CUSTOMER_INVOICE_EDIT_ISSUED)
    if (
      R.same(R.prop($invoice, 'status'), CustomerInvoice.ISSUED) &&
      R.t(await CustomerInvoiceEdits.prior($invoice))
    ) {
      $actions = R.put($actions, [R.NEXT], R.cp(Permissions.CUSTOMER_INVOICE_CORRECT_PERIOD))
    }
    L2: for (const [, v2] of R.each($actions)) {
      $action = v2
      if (!R.t(await R.call($user, 'may', [$action]))) {
        R.raise(
          new AuthorizationException(
            F.__(
              'لا تملك صلاحية هذا التعديل: :a',
              R.m(['a', R.at(Permissions.actionLabels(), $action) ?? $action])
            )
          )
        )
      }
    }
  }

  static attributes(): any {
    return R.m(
      ['customer_id', F.__('العميل')],
      ['issued_at', F.__('تاريخ الفاتورة')],
      ['due_at', F.__('تاريخ الاستحقاق')],
      ['items', F.__('بنود الفاتورة')],
      ['reason', F.__('سبب التعديل')],
      ['basis', F.__('أساس التصحيح')],
      ['branch_id', F.__('الفرع')],
      ['edit_token', F.__('رمز النموذج')],
      ['expected_revision', F.__('نسخة الفاتورة')]
    )
  }

  static async boutiquePieceRefusal($bid: any, $expanded: any): Promise<any> {
    let $ids: any, $piece: any
    $bid = R.int($bid)
    $ids = R.call(
      R.call(
        R.call(
          R.call(await R.call(F.collect($expanded), 'pluck', ['product_id']), 'filter', []),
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
      return null
    }
    $piece = await R.call(
      R.call(
        R.call(Product.query().where('business_id', $bid), 'whereIn', [
          'id',
          R.call($ids, 'all', []),
        ]),
        'whereIn',
        ['boutique_id', R.call(Boutique.query().where('business_id', $bid), 'select', ['id'])]
      ),
      'first',
      [R.l('id', 'name')]
    )
    return $piece == null
      ? null
      : F.__(
          '«:p» قطعة بوتيك — لا تضاف بإشعار مدين بعد: يُحفظ سعرها وعمولتها وصاحبها يوم الإشعار حين يُوصل نظام البوتيك بفواتير العملاء. بِعها بطلب فيُحفظ مستحق صاحبها ساعة البيع.',
          R.m(['p', R.prop($piece, 'name')])
        )
  }

  static async branch($bid: any, $invoice: any, $input: any): Promise<any> {
    let $branchId: any
    $bid = R.int($bid)
    $branchId = F.filled(R.at($input, 'branch_id') ?? null)
      ? R.int(R.at($input, 'branch_id'))
      : null
    if (
      $branchId != null &&
      !R.t(
        await R.call(
          R.call(Branch.query().where('business_id', $bid), 'whereKey', [$branchId]),
          'exists',
          []
        )
      )
    ) {
      R.raise(
        ValidationException.withMessages(R.m(['branch_id', F.__('هذا الفرع ليس من فروع متجرك.')]))
      )
    }
    return R.l(
      $branchId,
      !R.same(
        $branchId,
        R.prop($invoice, 'branch_id') != null ? R.int(R.prop($invoice, 'branch_id')) : null
      )
    )
  }

  static async branchRefused(
    $user: any,
    $invoice: any,
    $branchId: any,
    $changed: any
  ): Promise<any> {
    if ($branchId != null) $branchId = R.int($branchId)
    $changed = R.t($changed)
    return (
      R.t($changed) &&
      $user != null &&
      (($branchId != null && !R.t(await R.call($user, 'worksAt', [$branchId]))) ||
        (R.prop($invoice, 'branch_id') != null &&
          !R.t(await R.call($user, 'worksAt', [R.int(R.prop($invoice, 'branch_id'))]))))
    )
  }

  static async correctionLines(
    $invoice: any,
    $state: any,
    $input: any,
    $revision: any
  ): Promise<any> {
    let $none: any,
      $bid: any,
      $current: any,
      $rates: any,
      $returned: any,
      $proposed: any,
      $blockers: any,
      $seen: any,
      $quantities: any,
      $pos: any,
      $line: any,
      $key: any,
      $was: any,
      $next: any,
      _t1: any,
      $rate: any,
      $expanded: any,
      $piece: any,
      $groups: any,
      $k: any,
      $new: any,
      $newKey: any,
      $removed: any,
      $diff: any
    $revision = R.int($revision)
    $none = R.m(
      ['changed', false],
      ['quantities', false],
      ['proposed', R.l()],
      ['diff', R.l()],
      ['blockers', R.l()]
    )
    if ($input == null) {
      return $none
    }
    $bid = R.int(R.prop($invoice, 'business_id'))
    $current = R.call(F.collect(R.at($state, 'lines')), 'keyBy', ['key'])
    $rates = R.call(
      R.call(
        R.call(await R.call($current, 'pluck', ['tax_rate']), 'map', [
          ($r: any): any => F.round(R.num($r), 3),
        ]),
        'unique',
        []
      ),
      'values',
      []
    )
    $returned = await CustomerInvoices.returnedQuantities($invoice)
    $proposed = R.l()
    $blockers = R.l()
    $seen = R.l()
    $quantities = false
    L3: for (const [k3, v3] of R.each(F.array_values($input))) {
      $pos = k3
      $line = R.cp(v3)
      $key = F.filled(R.at($line, 'key') ?? null)
        ? R.s(R.at($line, 'key'))
        : F.filled(R.at($line, 'item_id') ?? null)
          ? 'i' + R.s(R.int(R.at($line, 'item_id')))
          : null
      if ($key != null) {
        $was = await R.call($current, 'get', [$key])
        if (!R.t($was) || R.at($seen, $key) != null) {
          R.raise(
            ValidationException.withMessages(R.m(['items', F.__('بندٌ ليس من هذه الفاتورة.')]))
          )
        }
        $seen = R.put($seen, [$key], true)
        $next = R.cp($was)
        $next = R.put($next, ['quantity'], R.cp(F.round(R.num(R.at($line, 'quantity')), 3)))
        if (R.at($was, 'addon_id') == null) {
          $next = R.put($next, ['unit_price'], R.cp(F.round(R.num(R.at($line, 'unit_price')), 3)))
        }
        ;((_t1 = CustomerInvoiceEdits.pointsShareFollows(
          $was,
          R.cp($next),
          R.num(R.at($line, 'discount') ?? 0)
        )),
          ($next = R.put($next, ['discount'], R.at(_t1, 0))),
          ($next = R.put($next, ['loyalty_discount'], R.at(_t1, 1))),
          _t1)
        if (
          R.cmp(R.at($returned, $key) ?? 0, 0) > 0 &&
          R.t(CustomerInvoiceEdits.lineDiffers($was, R.cp($next)))
        ) {
          $blockers = R.put(
            $blockers,
            [R.NEXT],
            R.cp(
              F.__(
                'رُدّ من البند «:d» بإشعار إرجاع — لا يُصحَّح بعد إرجاعه.',
                R.m(['d', R.at($was, 'description')])
              )
            )
          )
        }
        if (
          F.filled(R.at($line, 'description') ?? null) &&
          !R.same(F.trim(R.s(R.at($line, 'description'))), R.s(R.at($was, 'description')))
        ) {
          $blockers = R.put(
            $blockers,
            [R.NEXT],
            R.cp(
              F.__(
                'وصف البند «:d» من بيانات الفاتورة المطبوعة — لا يتغيّر بعد الإصدار. احذف البند وأضف الصحيح، فيصدر بهما مستندا التصحيح.',
                R.m(['d', R.at($was, 'description')])
              )
            )
          )
        }
        if (
          F.array_key_exists('tax_rate', R.cp($line)) &&
          R.at($line, 'tax_rate') != null &&
          R.at($line, 'tax_rate') !== '' &&
          F.abs(R.num(R.at($line, 'tax_rate')) - R.num(R.at($was, 'tax_rate'))) >= 0.0005
        ) {
          $blockers = R.put(
            $blockers,
            [R.NEXT],
            R.cp(
              F.__(
                'نسبة ضريبة البند «:d» لا تتغيّر على فاتورة صادرة — تغيير المعاملة الضريبية قرار للمحاسب الضريبي.',
                R.m(['d', R.at($was, 'description')])
              )
            )
          )
        }
        if (F.abs(R.num(R.at($next, 'quantity')) - R.num(R.at($was, 'quantity'))) >= 0.0005) {
          $quantities = true
        }
        $proposed = R.put($proposed, [R.NEXT], R.cp($next))
        continue L3
      }
      if (
        F.trim(R.s(R.at($line, 'description') ?? '')) === '' &&
        !R.t(R.at($line, 'product_id')) &&
        !R.t(R.at($line, 'addon_id'))
      ) {
        R.raise(ValidationException.withMessages(R.m(['items', F.__('اكتب وصف البند الجديد.')])))
      }
      $rate =
        F.array_key_exists('tax_rate', R.cp($line)) &&
        R.at($line, 'tax_rate') != null &&
        R.at($line, 'tax_rate') !== ''
          ? F.round(R.num(R.at($line, 'tax_rate')), 3)
          : null
      if ($rate == null && (await R.call($rates, 'count', [])) === 1) {
        $rate = R.num(await R.call($rates, 'first', []))
      }
      if (
        $rate == null ||
        !R.t(
          R.call($rates, 'contains', [
            (
              ($rate: any): any =>
              ($r: any): any =>
                F.abs(R.num($r) - R.num($rate)) < 0.0005
            )($rate),
          ])
        )
      ) {
        $blockers = R.put(
          $blockers,
          [R.NEXT],
          R.cp(
            F.__(
              'البند الجديد بنسبة ضريبة من نسب الفاتورة نفسها (:r) — لا تُضاف إليها معاملة ضريبية أخرى.',
              R.m([
                'r',
                R.call(
                  R.call($rates, 'map', [
                    ($r: any): any =>
                      F.rtrim(F.rtrim(F.number_format($r, 3, '.', ''), '0'), '.') + '%',
                  ]),
                  'implode',
                  ['، ']
                ),
              ])
            )
          )
        )
        $rate = R.num(await R.call($rates, 'first', []))
      }
      $line = R.cp(F.array_diff_key(R.cp($line), R.m(['item_id', true], ['key', true])))
      $line = R.put($line, ['tax_rate'], R.cp($rate))
      $expanded = await InvoiceLineDetails.expand($bid, R.l(R.cp($line)))
      await CustomerInvoices.assertLinesBelong($bid, $expanded)
      if (($piece = await CustomerInvoiceEdits.boutiquePieceRefusal($bid, $expanded)) != null) {
        $blockers = R.put($blockers, [R.NEXT], R.cp($piece))
      }
      $quantities = true
      $groups = R.l()
      L4: for (const [k4, v4] of R.each($expanded)) {
        $k = k4
        $new = v4
        $newKey = 'r' + R.s($revision) + '-' + R.s($pos) + '-' + R.s($k)
        if ((R.at($new, 'group') ?? null) != null) {
          $groups = R.put($groups, [R.at($new, 'group')], R.cp($newKey))
        }
        $proposed = R.put(
          $proposed,
          [R.NEXT],
          R.m(
            ['key', $newKey],
            [
              'parent_key',
              (R.at($new, 'parent') ?? null) != null
                ? (R.at($groups, R.at($new, 'parent')) ?? null)
                : null,
            ],
            ['item_id', null],
            ['product_id', R.at($new, 'product_id') ?? null],
            ['addon_id', !!R.t(R.at($new, 'addon_id')) ? R.int(R.at($new, 'addon_id')) : null],
            ['order_item_id', null],
            ['description', R.s(R.at($new, 'description') ?? '')],
            ['quantity', F.round(R.num(R.at($new, 'quantity') ?? 1), 3)],
            ['unit_price', F.round(R.num(R.at($new, 'unit_price') ?? 0), 3)],
            ['discount', F.round(R.num(R.at($new, 'discount') ?? 0), 3)],
            ['loyalty_discount', 0],
            ['tax_rate', F.round(R.num(R.at($new, 'tax_rate') ?? $rate), 3)],
            ['details', R.at($new, 'details') ?? null]
          )
        )
      }
    }
    $removed = R.call(
      R.call(
        await R.call(R.call($current, 'keys', []), 'reject', [
          (
            ($seen: any): any =>
            ($k: any): any =>
              R.at($seen, $k) != null
          )(R.cp($seen)),
        ]),
        'values',
        []
      ),
      'all',
      []
    )
    if (!R.same($removed, R.l())) {
      $quantities = true
    }
    L5: for (const [, v5] of R.each($removed)) {
      $key = v5
      if (R.cmp(R.at($returned, $key) ?? 0, 0) > 0) {
        $blockers = R.put(
          $blockers,
          [R.NEXT],
          R.cp(
            F.__(
              'رُدّ من البند «:d» بإشعار إرجاع — لا يُصحَّح بعد إرجاعه.',
              R.m(['d', R.at(await R.call($current, 'get', [$key]), 'description')])
            )
          )
        )
      }
    }
    L6: for (const [, v6] of R.each($current)) {
      $line = R.cp(v6)
      if (
        R.at($line, 'parent_key') != null &&
        R.at($seen, R.at($line, 'key')) != null &&
        F.in_array(R.at($line, 'parent_key'), $removed, true)
      ) {
        R.raise(
          ValidationException.withMessages(
            R.m([
              'items',
              F.__(
                'حُذف صنفٌ وبقيت إضافته «:a» — احذف إضافاته معه.',
                R.m(['a', R.at($line, 'description')])
              ),
            ])
          )
        )
      }
    }
    if (R.same($proposed, R.l())) {
      R.raise(
        ValidationException.withMessages(
          R.m(['items', F.__('الفاتورة تحتاج بندًا واحدًا على الأقل.')])
        )
      )
    }
    $diff = R.l()
    L7: for (const [, v7] of R.each($proposed)) {
      $line = R.cp(v7)
      $was = await R.call($current, 'get', [R.at($line, 'key')])
      if ($was == null) {
        $diff = R.put(
          $diff,
          [R.NEXT],
          R.m(
            ['change', 'added'],
            ['key', R.at($line, 'key')],
            ['before', null],
            ['after', CustomerInvoiceEdits.lineShown(R.cp($line))]
          )
        )
      } else if (R.t(CustomerInvoiceEdits.lineDiffers($was, R.cp($line)))) {
        $diff = R.put(
          $diff,
          [R.NEXT],
          R.m(
            ['change', 'changed'],
            ['key', R.at($line, 'key')],
            ['before', CustomerInvoiceEdits.lineShown($was)],
            ['after', CustomerInvoiceEdits.lineShown(R.cp($line))]
          )
        )
      }
    }
    L8: for (const [, v8] of R.each($removed)) {
      $key = v8
      $diff = R.put(
        $diff,
        [R.NEXT],
        R.m(
          ['change', 'removed'],
          ['key', $key],
          ['before', CustomerInvoiceEdits.lineShown(await R.call($current, 'get', [$key]))],
          ['after', null]
        )
      )
    }
    return R.m(
      ['changed', !R.same($diff, R.l())],
      ['quantities', $quantities],
      ['proposed', R.cp($proposed)],
      ['diff', R.cp($diff)],
      ['blockers', R.cp($blockers)]
    )
  }

  static async correctionsShown($invoice: any): Promise<any> {
    return (
      R.t(await CustomerInvoiceEdits.on(R.int(R.prop($invoice, 'business_id')))) ||
      R.int(await R.prop($invoice, 'revision')) > 0 ||
      R.prop($invoice, 'replaces_invoice_id') != null ||
      R.t(
        await R.call(
          R.call(
            CustomerInvoice.query().where('business_id', R.prop($invoice, 'business_id')),
            'where',
            ['replaces_invoice_id', R.prop($invoice, 'id')]
          ),
          'exists',
          []
        )
      ) ||
      R.t(await R.call(R.call($invoice, 'debitNotes', []), 'exists', [])) ||
      R.t(
        await R.call(
          R.call(R.call($invoice, 'creditNotes', []), 'whereNotNull', ['revision_id']),
          'exists',
          []
        )
      )
    )
  }

  static async customer($bid: any, $input: any): Promise<any> {
    let $customer: any
    $bid = R.int($bid)
    $customer = await R.call(
      R.call(R.call(Customer.query().withTrashed(), 'where', ['business_id', $bid]), 'whereKey', [
        R.at($input, 'customer_id') ?? 0,
      ]),
      'first',
      []
    )
    if (!R.t($customer)) {
      R.raise(
        ValidationException.withMessages(
          R.m(['customer_id', F.__('هذا العميل ليس من عملاء متجرك.')])
        )
      )
    }
    return $customer
  }

  static async deltas($bid: any, $state: any, $proposed: any, $inclusive: any): Promise<any> {
    let $totals: any,
      $after: any,
      $n: any,
      $line: any,
      $row: any,
      $before: any,
      $now: any,
      $credit: any,
      $debit: any,
      $silent: any,
      $key: any,
      $was: any,
      $is: any,
      $total: any,
      $tax: any,
      $sum: any,
      $expected: any
    $bid = R.int($bid)
    $inclusive = R.t($inclusive)
    $totals = await CustomerInvoices.compute($bid, $proposed, null, $inclusive)
    if (!R.same(F.count(R.at($totals, 'items')), F.count($proposed))) {
      R.raise(new RuntimeException(F.__('تعذّر حساب بنود الفاتورة — أعد المحاولة.')))
    }
    $after = R.l()
    L9: for (const [k9, v9] of R.each($proposed)) {
      $n = k9
      $line = v9
      $row = R.at(R.at($totals, 'items'), $n)
      $after = R.put(
        $after,
        [R.NEXT],
        R.cp(
          F.array_merge(
            $line,
            R.m(
              ['quantity', R.at($row, 'quantity')],
              ['unit_price', R.at($row, 'unit_price')],
              ['discount', R.at($row, 'discount')],
              ['tax_rate', R.at($row, 'tax_rate')],
              ['tax_amount', R.at($row, 'tax_amount')],
              ['line_total', R.at($row, 'line_total')]
            )
          )
        )
      )
    }
    $before = R.call(F.collect(R.at($state, 'lines')), 'keyBy', ['key'])
    $now = R.call(F.collect(R.cp($after)), 'keyBy', ['key'])
    $credit = R.l()
    $debit = R.l()
    $silent = R.l()
    L10: for (const [, v10] of R.each(
      R.call(R.call(R.call($before, 'keys', []), 'merge', [R.call($now, 'keys', [])]), 'unique', [])
    )) {
      $key = v10
      $was = await R.call($before, 'get', [$key])
      $is = await R.call($now, 'get', [$key])
      $total = F.round(
        R.num(R.at($is, 'line_total') ?? 0) - R.num(R.at($was, 'line_total') ?? 0),
        3
      )
      $tax = F.round(R.num(R.at($is, 'tax_amount') ?? 0) - R.num(R.at($was, 'tax_amount') ?? 0), 3)
      if (F.abs($total) < 0.0005 && F.abs($tax) < 0.0005) {
        if ($was != null && $is != null && R.t(CustomerInvoiceEdits.lineDiffers($was, $is))) {
          $silent = R.put($silent, [R.NEXT], R.s(R.at($was, 'description')))
        }
        continue L10
      }
      $row = CustomerInvoiceEdits.noteLine($was, $is, $total, $tax)
      if (R.cmp($total, 0) < 0 || (R.same($total, 0) && R.cmp($tax, 0) < 0)) {
        $credit = R.put($credit, [R.NEXT], R.cp($row))
      } else {
        $debit = R.put($debit, [R.NEXT], R.cp($row))
      }
    }
    $sum = F.round(F.array_sum(F.array_column(R.cp($after), 'line_total')), 3)
    $expected = F.round(
      R.add(
        R.num(R.at($state, 'total')) - R.num(F.array_sum(F.array_column(R.cp($credit), 'total'))),
        F.array_sum(F.array_column(R.cp($debit), 'total'))
      ),
      3
    )
    if (F.abs(R.num($sum) - R.num($expected)) >= 0.0015) {
      R.raise(
        new RuntimeException(F.__('تعذّر مطابقة مستندات التصحيح ببنود الفاتورة — لم يُكتب شيء.'))
      )
    }
    return R.m(
      [
        'after',
        R.m(
          ['lines', R.cp($after)],
          ['subtotal', R.at($totals, 'subtotal')],
          ['discount_total', R.at($totals, 'discount')],
          ['tax_total', R.at($totals, 'tax')],
          ['total', R.at($totals, 'total')]
        ),
      ],
      ['credit', R.cp($credit)],
      ['debit', R.cp($debit)],
      ['silent', R.cp($silent)]
    )
  }

  static document($lines: any): any {
    let $amount: any, $tax: any
    if (R.same($lines, R.l())) {
      return null
    }
    $amount = F.round(F.array_sum(F.array_column($lines, 'total')), 3)
    $tax = F.round(F.array_sum(F.array_column($lines, 'tax')), 3)
    if (R.cmp($amount, 0.0005) < 0 && R.cmp($tax, 0.0005) < 0) {
      return null
    }
    return R.m(
      ['amount', $amount],
      ['tax', $tax],
      ['net', F.round(R.num($amount) - R.num($tax), 3)],
      ['lines', $lines]
    )
  }

  static async draftLines($invoice: any, $input: any): Promise<any> {
    let $existing: any,
      $asIs: any,
      $bid: any,
      $compute: any,
      $kept: any,
      $diff: any,
      $seen: any,
      $pos: any,
      $line: any,
      $m: any,
      $id: any,
      $item: any,
      $next: any,
      $was: any,
      $expanded: any,
      $new: any,
      $removed: any,
      $order: any,
      $reordered: any
    $existing = R.call(await R.prop($invoice, 'items'), 'keyBy', ['id'])
    $asIs = R.call(
      R.call(
        R.call($existing, 'map', [($i: any): any => CustomerInvoiceEdits.itemLine($i)]),
        'values',
        []
      ),
      'all',
      []
    )
    if ($input == null) {
      return R.m(
        ['changed', false],
        ['compute', $asIs],
        ['kept', R.l()],
        ['removed', R.l()],
        ['diff', R.l()]
      )
    }
    $bid = R.int(R.prop($invoice, 'business_id'))
    $compute = R.l()
    $kept = R.l()
    $diff = R.l()
    $seen = R.l()
    L11: for (const [k11, v11] of R.each(F.array_values($input))) {
      $pos = k11
      $line = R.cp(v11)
      $id = F.filled(R.at($line, 'item_id') ?? null)
        ? R.int(R.at($line, 'item_id'))
        : R.t(F.preg_match('/^i(\\d+)$/', R.s(R.at($line, 'key') ?? ''), (m: any) => ($m = m)))
          ? R.int(R.at($m, 1))
          : null
      if ($id != null) {
        $item = await R.call($existing, 'get', [$id])
        if (!R.t($item) || R.at($seen, $id) != null) {
          R.raise(
            ValidationException.withMessages(R.m(['items', F.__('بندٌ ليس من هذه الفاتورة.')]))
          )
        }
        $seen = R.put($seen, [$id], true)
        $next = R.cp(CustomerInvoiceEdits.itemLine($item))
        $next = R.put($next, ['quantity'], R.cp(F.round(R.num(R.at($line, 'quantity')), 3)))
        $next = R.put($next, ['discount'], R.cp(F.round(R.num(R.at($line, 'discount') ?? 0), 3)))
        if (
          F.array_key_exists('tax_rate', R.cp($line)) &&
          R.at($line, 'tax_rate') != null &&
          R.at($line, 'tax_rate') !== ''
        ) {
          $next = R.put($next, ['tax_rate'], R.cp(F.round(R.num(R.at($line, 'tax_rate')), 3)))
        }
        if (R.prop($item, 'addon_id') == null) {
          $next = R.put($next, ['unit_price'], R.cp(F.round(R.num(R.at($line, 'unit_price')), 3)))
          if (F.filled(R.at($line, 'description') ?? null)) {
            $next = R.put($next, ['description'], R.cp(F.trim(R.s(R.at($line, 'description')))))
          }
        }
        $compute = R.put($compute, [R.NEXT], R.cp($next))
        $kept = R.put($kept, [R.NEXT], R.m(['id', $id], ['position', $pos]))
        $was = CustomerInvoiceEdits.itemLine($item)
        if (R.t(CustomerInvoiceEdits.lineDiffers($was, R.cp($next)))) {
          $diff = R.put(
            $diff,
            [R.NEXT],
            R.m(
              ['change', 'changed'],
              ['key', 'i' + R.s($id)],
              ['before', CustomerInvoiceEdits.lineShown($was)],
              ['after', CustomerInvoiceEdits.lineShown(R.cp($next))]
            )
          )
        }
        continue L11
      }
      if (
        F.trim(R.s(R.at($line, 'description') ?? '')) === '' &&
        !R.t(R.at($line, 'product_id')) &&
        !R.t(R.at($line, 'addon_id'))
      ) {
        R.raise(ValidationException.withMessages(R.m(['items', F.__('اكتب وصف البند الجديد.')])))
      }
      $line = R.cp(F.array_diff_key(R.cp($line), R.m(['item_id', true], ['key', true])))
      if ((R.at($line, 'tax_rate') ?? null) == null || R.at($line, 'tax_rate') === '') {
        R.unset($line, ['tax_rate'])
      }
      $expanded = await InvoiceLineDetails.expand($bid, R.l(R.cp($line)))
      await CustomerInvoices.assertLinesBelong($bid, $expanded)
      L12: for (const [, v12] of R.each($expanded)) {
        $new = R.cp(v12)
        if ((R.at($new, 'group') ?? null) != null) {
          $new = R.put($new, ['group'], 'n' + R.s($pos) + '-' + R.s(R.at($new, 'group')))
        }
        if ((R.at($new, 'parent') ?? null) != null) {
          $new = R.put($new, ['parent'], 'n' + R.s($pos) + '-' + R.s(R.at($new, 'parent')))
        }
        $compute = R.put($compute, [R.NEXT], R.cp($new))
        $diff = R.put(
          $diff,
          [R.NEXT],
          R.m(
            ['change', 'added'],
            ['key', null],
            ['before', null],
            ['after', CustomerInvoiceEdits.lineShown(R.cp($new))]
          )
        )
      }
    }
    $removed = R.call(
      R.call(
        R.call(
          await R.call(R.call($existing, 'keys', []), 'reject', [
            (
              ($seen: any): any =>
              ($id: any): any =>
                R.at($seen, R.int($id)) != null
            )(R.cp($seen)),
          ]),
          'map',
          [($id: any): any => R.int($id)]
        ),
        'values',
        []
      ),
      'all',
      []
    )
    L13: for (const [, v13] of R.each($existing)) {
      $item = v13
      if (
        R.prop($item, 'parent_item_id') != null &&
        R.at($seen, R.int(R.prop($item, 'id'))) != null &&
        F.in_array(R.int(R.prop($item, 'parent_item_id')), $removed, true)
      ) {
        R.raise(
          ValidationException.withMessages(
            R.m([
              'items',
              F.__(
                'حُذف صنفٌ وبقيت إضافته «:a» — احذف إضافاته معه.',
                R.m(['a', R.prop($item, 'description')])
              ),
            ])
          )
        )
      }
    }
    L14: for (const [, v14] of R.each($removed)) {
      $id = v14
      $diff = R.put(
        $diff,
        [R.NEXT],
        R.m(
          ['change', 'removed'],
          ['key', 'i' + R.s($id)],
          [
            'before',
            CustomerInvoiceEdits.lineShown(
              CustomerInvoiceEdits.itemLine(await R.call($existing, 'get', [$id]))
            ),
          ],
          ['after', null]
        )
      )
    }
    if (R.same($compute, R.l())) {
      R.raise(
        ValidationException.withMessages(
          R.m(['items', F.__('الفاتورة تحتاج بندًا واحدًا على الأقل.')])
        )
      )
    }
    $order = R.call(await R.call(F.collect(R.cp($kept)), 'pluck', ['id']), 'all', [])
    $reordered = !R.same(
      $order,
      R.call(
        R.call(
          await R.call(
            R.call(R.call($existing, 'keys', []), 'map', [($id: any): any => R.int($id)]),
            'reject',
            [($id: any): any => F.in_array($id, $removed, true)]
          ),
          'values',
          []
        ),
        'all',
        []
      )
    )
    return R.m(
      ['changed', !R.same($diff, R.l()) || R.t($reordered)],
      ['compute', R.cp($compute)],
      ['kept', R.cp($kept)],
      ['removed', $removed],
      ['diff', R.cp($diff)]
    )
  }

  static due($input: any, $issued: any): any {
    let $due: any
    $due = F.filled(R.at($input, 'due_at') ?? null)
      ? R.call(Carbon.parse(R.at($input, 'due_at')), 'toDateString', [])
      : null
    if ($due != null && R.cmp($due, R.call($issued, 'toDateString', [])) < 0) {
      R.raise(
        ValidationException.withMessages(
          R.m(['due_at', F.__('تاريخ الاستحقاق قبل تاريخ الفاتورة.')])
        )
      )
    }
    return $due
  }

  static async head($invoice: any): Promise<any> {
    return R.m(
      ['number', R.prop($invoice, 'number')],
      ['status', R.prop($invoice, 'status')],
      ['customer_id', R.prop($invoice, 'customer_id')],
      ['customer_name', R.prop($invoice, 'customer_name')],
      ['issued_at', R.call(F.optional(R.prop($invoice, 'issued_at')), 'toDateString', [])],
      ['due_at', R.call(F.optional(R.prop($invoice, 'due_at')), 'toDateString', [])],
      ['payment_terms_days', R.prop($invoice, 'payment_terms_days')],
      ['branch_id', R.prop($invoice, 'branch_id')],
      ['po_number', R.prop($invoice, 'po_number')],
      ['contract_number', R.prop($invoice, 'contract_number')],
      ['external_reference', R.prop($invoice, 'external_reference')],
      ['department', R.prop($invoice, 'department')],
      ['cost_center', R.prop($invoice, 'cost_center')],
      ['attention_to', R.prop($invoice, 'attention_to')],
      ['notes', await R.prop($invoice, 'notes')],
      ['internal_notes', R.prop($invoice, 'internal_notes')]
    )
  }

  static header($input: any, $issued: any, $due: any, $branchId: any, $customer: any): any {
    let $out: any, $field: any, $value: any
    if ($due != null) $due = R.s($due)
    if ($branchId != null) $branchId = R.int($branchId)
    $out = R.m(
      ['customer_id', R.int(R.prop($customer, 'id'))],
      ['issued_at', R.call($issued, 'toDateString', [])],
      ['due_at', $due],
      [
        'payment_terms_days',
        F.filled(R.at($input, 'payment_terms_days') ?? null)
          ? R.int(R.at($input, 'payment_terms_days'))
          : null,
      ],
      ['branch_id', $branchId]
    )
    L15: for (const [, v15] of R.each(
      R.l(
        'po_number',
        'contract_number',
        'external_reference',
        'department',
        'cost_center',
        'attention_to',
        'notes',
        'internal_notes'
      )
    )) {
      $field = v15
      $value = R.at($input, $field) ?? null
      $out = R.put(
        $out,
        [$field],
        R.cp(F.is_string($value) && F.trim($value) !== '' ? F.trim($value) : null)
      )
    }
    return $out
  }

  static async headerChanges(
    $invoice: any,
    $header: any,
    $oldIssued: any,
    $bid: any
  ): Promise<any> {
    let $changes: any, $field: any, $before: any, $after: any
    $bid = R.int($bid)
    $changes = R.l()
    L16: for (const [, v16] of R.each(
      R.m(R.spread(CustomerInvoiceEdits.BOUND), R.spread(CustomerInvoiceEdits.PLAIN))
    )) {
      $field = v16
      $before = CustomerInvoiceEdits.scalar(
        $field === 'issued_at'
          ? R.call($oldIssued, 'toDateString', [])
          : $field === 'due_at'
            ? R.call(F.optional(R.prop($invoice, 'due_at')), 'toDateString', [])
            : await R.propd($invoice, $field)
      )
      $after = CustomerInvoiceEdits.scalar(R.at($header, $field))
      if (!R.same($before, $after)) {
        $changes = R.put(
          $changes,
          [R.NEXT],
          R.m(
            ['field', $field],
            ['label', F.__(R.at(CustomerInvoiceEdits.LABELS, $field))],
            ['before', await CustomerInvoiceEdits.shown($field, $before, $bid)],
            ['after', await CustomerInvoiceEdits.shown($field, $after, $bid)]
          )
        )
      }
    }
    return $changes
  }

  static async inclusiveOf($invoice: any): Promise<any> {
    let $lines: any, $matches: any, $current: any
    await R.call($invoice, 'loadMissing', ['items'])
    $lines = R.call(
      R.call(await R.prop($invoice, 'items'), 'map', [
        ($i: any): any =>
          R.m(
            ['quantity', R.num(R.prop($i, 'quantity'))],
            ['unit_price', R.num(R.prop($i, 'unit_price'))],
            ['discount', R.num(R.prop($i, 'discount'))],
            ['tax_rate', R.num(R.prop($i, 'tax_rate'))]
          ),
      ]),
      'all',
      []
    )
    $matches = async ($inclusive: any) => {
      $inclusive = R.t($inclusive)
      return await R.fn(async () => {
        let $t: any
        $t = await CustomerInvoices.compute(
          R.int(R.prop($invoice, 'business_id')),
          $lines,
          null,
          $inclusive
        )
        return (
          F.abs(R.num(R.at($t, 'total')) - R.num(R.prop($invoice, 'total'))) < 0.0005 &&
          F.abs(R.num(R.at($t, 'tax')) - R.num(R.prop($invoice, 'tax_total'))) < 0.0005
        )
      })()
    }
    $current = await Vat.inclusive(R.int(R.prop($invoice, 'business_id')))
    if (R.t(await $matches($current))) {
      return $current
    }
    return R.t(await $matches(!R.t($current))) ? !R.t($current) : null
  }

  static itemLine($item: any): any {
    return R.m(
      ['item_id', R.int(R.prop($item, 'id'))],
      ['product_id', R.prop($item, 'product_id')],
      ['addon_id', R.prop($item, 'addon_id')],
      ['order_item_id', R.prop($item, 'order_item_id')],
      ['description', R.s(R.prop($item, 'description'))],
      ['quantity', F.round(R.num(R.prop($item, 'quantity')), 3)],
      ['unit_price', F.round(R.num(R.prop($item, 'unit_price')), 3)],
      [
        'discount',
        F.round(R.num(R.prop($item, 'discount')) - R.num(R.prop($item, 'loyalty_discount')), 3),
      ],
      ['tax_rate', F.round(R.num(R.prop($item, 'tax_rate')), 3)],
      ['details', R.prop($item, 'details')]
    )
  }

  static async kind($invoice: any): Promise<any> {
    if (R.same(R.prop($invoice, 'status'), CustomerInvoice.DRAFT)) {
      return CustomerInvoiceRevision.DRAFT
    }
    return R.cmp(await R.call($invoice, 'paidTotal', []), 0) > 0
      ? CustomerInvoiceRevision.PAID
      : CustomerInvoiceRevision.ISSUED
  }

  static lineDiffers($a: any, $b: any): any {
    let $k: any
    L17: for (const [, v17] of R.each(R.l('quantity', 'unit_price', 'discount', 'tax_rate'))) {
      $k = v17
      if (F.abs(R.num(R.at($a, $k)) - R.num(R.at($b, $k))) >= 0.0005) {
        return true
      }
    }
    return !R.same(R.s(R.at($a, 'description')), R.s(R.at($b, 'description')))
  }

  static lineShown($line: any): any {
    return R.m(
      ['description', R.s(R.at($line, 'description') ?? '')],
      ['quantity', F.round(R.num(R.at($line, 'quantity') ?? 0), 3)],
      ['unit_price', F.round(R.num(R.at($line, 'unit_price') ?? 0), 3)],
      ['discount', F.round(R.num(R.at($line, 'discount') ?? 0), 3)],
      [
        'tax_rate',
        F.array_key_exists('tax_rate', $line) && R.at($line, 'tax_rate') != null
          ? F.round(R.num(R.at($line, 'tax_rate')), 3)
          : null,
      ]
    )
  }

  static async loyaltyOnDraft(
    $invoice: any,
    $customer: any,
    $lines: any,
    $asked: any
  ): Promise<any> {
    let $points: any, $bid: any, $agreed: any, $quote: any, $now: any, $currency: any
    $asked = R.t($asked)
    $points = R.int(R.prop($invoice, 'loyalty_points'))
    if (R.cmp($points, 0) <= 0 || !R.t($asked)) {
      return R.l($lines, null)
    }
    $bid = R.int(R.prop($invoice, 'business_id'))
    $agreed = F.round(R.num(R.prop($invoice, 'loyalty_discount')), 3)
    $quote = await CustomerInvoices.loyaltyQuote(
      $bid,
      (await R.call($customer, 'fresh', [])) ?? $customer,
      $lines,
      $points
    )
    if (
      !R.same(R.at($quote, 'points'), $points) ||
      F.abs(R.num(R.at($quote, 'discount')) - R.num($agreed)) > 0.0005
    ) {
      $now = await CustomerInvoices.loyaltyQuote(
        $bid,
        (await R.call($customer, 'fresh', [])) ?? $customer,
        $lines
      )
      $currency = await Money.of($bid)
      return R.l(
        $lines,
        F.__(
          'المسودّة مكتوبةٌ باستبدال :points نقطة بخصم :agreed، والتعديلُ يغيّر ما يجوز منها: الرصيد الآن :balance نقطة، والمتاح على البنود الجديدة :now_discount مقابل :now_points نقطة. لا يُحفظ التعديل — ألغِ المسودّة وأنشئ فاتورةً جديدة بالنقاط المتاحة.',
          R.m(
            ['points', $points],
            ['agreed', Money.format($agreed, $currency)],
            ['balance', R.int(R.at($now, 'balance'))],
            ['now_discount', Money.format(R.at($now, 'max_discount'), $currency)],
            ['now_points', R.int(R.at($now, 'max_points'))]
          )
        )
      )
    }
    try {
      return R.l(await CustomerInvoices.withLoyalty($lines, R.at($quote, 'discount')), null)
    } catch (err: any) {
      if (R.isA(err, 'Illuminate\\Validation\\ValidationException')) {
        return R.l(
          $lines,
          F.__(
            'خصم النقاط على المسودّة أكبر من قيمة بنودها الجديدة — لا يُحفظ التعديل. ألغِ المسودّة وأنشئ فاتورةً جديدة.'
          )
        )
      } else throw err
    }
  }

  static async mayOpen($user: any, $invoice: any): Promise<any> {
    return (
      $user != null &&
      !R.same(R.prop($invoice, 'status'), CustomerInvoice.CANCELLED) &&
      R.t(
        await R.call($user, 'may', [
          CustomerInvoiceEdits.actionFor(await CustomerInvoiceEdits.kind($invoice)),
        ])
      )
    )
  }

  static async missing($user: any, $actions: any): Promise<any> {
    return R.t($user)
      ? F.array_values(
          await F.array_filter($actions, async ($a: any) => !R.t(await R.call($user, 'may', [$a])))
        )
      : $actions
  }

  static noteLine($was: any, $is: any, $total: any, $tax: any): any {
    let $line: any
    $total = R.num($total)
    $tax = R.num($tax)
    $line = $is ?? $was
    return R.m(
      ['key', R.at($line, 'key')],
      ['change', $was == null ? 'added' : $is == null ? 'removed' : 'changed'],
      ['description', R.s(R.at($line, 'description'))],
      ['quantity_before', $was != null ? F.round(R.num(R.at($was, 'quantity')), 3) : null],
      ['quantity_after', $is != null ? F.round(R.num(R.at($is, 'quantity')), 3) : null],
      ['unit_price_before', $was != null ? F.round(R.num(R.at($was, 'unit_price')), 3) : null],
      ['unit_price_after', $is != null ? F.round(R.num(R.at($is, 'unit_price')), 3) : null],
      ['discount_before', $was != null ? F.round(R.num(R.at($was, 'discount')), 3) : null],
      ['discount_after', $is != null ? F.round(R.num(R.at($is, 'discount')), 3) : null],
      ['tax_rate', F.round(R.num(R.at($line, 'tax_rate')), 3)],
      ['taxable', F.round(F.abs(R.num($total) - R.num($tax)), 3)],
      ['tax', F.round(F.abs($tax), 3)],
      ['total', F.round(F.abs($total), 3)]
    )
  }

  static async offReason($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    return R.t(await AccountingPolicies.killed(CustomerInvoiceEdits.POLICY))
      ? InvoiceCorrectionsSwitch.pausedReason()
      : F.__(
          'تعديل فواتير العملاء وتصحيحها بعد كتابتها مطفأ لهذا المتجر — سياسة محاسبية جديدة لا تُشغَّل إلا بعد اعتماد المحاسب، من «الإعدادات ← السياسات المحاسبية».'
        )
  }

  static async on($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    return await AccountingPolicies.on($businessId, CustomerInvoiceEdits.POLICY)
  }

  static async periodRefusal($invoice: any): Promise<any> {
    let $bid: any, $taxed: any, $closed: any
    $bid = R.int(R.prop($invoice, 'business_id'))
    $taxed = R.t(await Vat.enabled($bid)) || R.num(R.prop($invoice, 'tax_total')) > 0
    if (R.t($taxed) && R.t(await Vat.isFiled($bid, R.prop($invoice, 'issued_at')))) {
      return F.__(
        'الفاتورة في فترة ضريبية قُدّم إقرارها حتى :d — استبدالها يلغيها ويعكس ضريبتها بلا مستند تصحيح، وقد يحتاج ذلك إقرارًا معدّلًا. القرار للمحاسب الضريبي، وتبقى الفاتورة كما صدرت.',
        R.m(['d', R.call(await Vat.filedThrough($bid), 'toDateString', [], true)])
      )
    }
    $closed = await BooksPeriod.closedThrough($bid)
    if ($closed != null && R.t(R.call($closed, 'gte', [R.call(F.now(), 'startOfDay', [])]))) {
      return F.__(
        'الدفاتر مقفلة حتى :d — لا يُعكس قيد الفاتورة اليوم، فلا تُلغى ولا تُستبدل.',
        R.m(['d', R.call($closed, 'toDateString', [])])
      )
    }
    return null
  }

  static async plan($invoice: any, $input: any, $user: any, $approving: any = null): Promise<any> {
    let $plan: any, $off: any
    if (R.same(R.prop($invoice, 'status'), CustomerInvoice.CANCELLED)) {
      R.raise(new RuntimeException(F.__('الفاتورة ملغاة — لا تُعدَّل.')))
    }
    await R.call($invoice, 'loadMissing', ['items', 'orders', 'preparation'])
    $plan = R.cp(
      R.same(R.prop($invoice, 'status'), CustomerInvoice.DRAFT)
        ? await CustomerInvoiceEdits.planDraft($invoice, $input, $user)
        : await CustomerInvoiceEdits.planCorrection($invoice, $input, $user)
    )
    $off = R.t(await CustomerInvoiceEdits.on(R.int(R.prop($invoice, 'business_id'))))
      ? null
      : await CustomerInvoiceEdits.offReason(R.int(R.prop($invoice, 'business_id')))
    if ($off != null && !F.in_array($off, R.at($plan, 'blockers'), true)) {
      $plan = R.put($plan, ['blockers'], R.m([R.NEXT, $off], R.spread(R.at($plan, 'blockers'))))
    }
    return await FinancialCorrections.gate($invoice, R.cp($plan), $user, $approving)
  }

  static async planCorrection($invoice: any, $input: any, $user: any): Promise<any> {
    let $bid: any,
      $kind: any,
      $blockers: any,
      $fromOrder: any,
      $state: any,
      $customer: any,
      _t1: any,
      $branchId: any,
      $issued: any,
      $oldIssued: any,
      $due: any,
      $header: any,
      $all: any,
      $changes: any,
      $printed: any,
      $lines: any,
      $itemsChanged: any,
      $inclusive: any,
      $calc: any,
      $name: any,
      $credit: any,
      $debit: any,
      $moneyChanged: any,
      $paid: any,
      $credited: any,
      $debited: any,
      $before: any,
      $after: any,
      $taxBefore: any,
      $taxAfter: any,
      $owed: any,
      $unlinked: any,
      $standing: any,
      $why: any,
      $prep: any,
      $basis: any,
      $closed: any,
      $prior: any,
      $actions: any
    $bid = R.int(R.prop($invoice, 'business_id'))
    $kind = await CustomerInvoiceEdits.kind($invoice)
    $blockers = R.l()
    $fromOrder = R.call(await R.prop($invoice, 'orders'), 'isNotEmpty', [])
    $state = await CustomerInvoiceEdits.state($invoice)
    $customer = await CustomerInvoiceEdits.customer($bid, $input)
    ;((_t1 = await CustomerInvoiceEdits.branch($bid, $invoice, $input)),
      ($branchId = R.at(_t1, 0)),
      _t1)
    $issued = R.call(Carbon.parse(R.at($input, 'issued_at')), 'startOfDay', [])
    $oldIssued = R.t(R.prop($invoice, 'issued_at'))
      ? R.call(Carbon.parse(R.prop($invoice, 'issued_at')), 'startOfDay', [])
      : R.call($issued, 'copy', [])
    $due = CustomerInvoiceEdits.due($input, $issued)
    $header = CustomerInvoiceEdits.header($input, $issued, $due, $branchId, $customer)
    $all = await CustomerInvoiceEdits.headerChanges($invoice, $header, $oldIssued, $bid)
    $changes = F.array_values(
      F.array_filter($all, ($c: any): any =>
        F.in_array(R.at($c, 'field'), CustomerInvoiceEdits.AFTER_ISSUE, true)
      )
    )
    $printed = F.array_values(
      F.array_filter(
        $all,
        ($c: any): any => !F.in_array(R.at($c, 'field'), CustomerInvoiceEdits.AFTER_ISSUE, true)
      )
    )
    if (R.t(R.call(F.collect($printed), 'contains', ['field', 'customer_id']))) {
      $blockers = R.put(
        $blockers,
        [R.NEXT],
        R.cp(
          F.__(
            'اسم العميل ورقمه الضريبي من بيانات الفاتورة الصادرة — لا يتغيّران عليها. استعمل «إلغاء وإصدار بديلة» لفاتورة لم يُقبض منها شيء، أو أصدر إشعارًا دائنًا ثم فاتورة جديدة للعميل الصحيح.'
          )
        )
      )
    } else if (!R.same($printed, R.l())) {
      $blockers = R.put(
        $blockers,
        [R.NEXT],
        R.cp(
          F.__(
            'لا تتغيّر بيانات الفاتورة الصادرة المطبوعة عليها (:f) — التصحيح بعد الإصدار مستندٌ مستقل لا إعادة كتابة للفاتورة. يُعدَّل هنا البنود والملاحظات الداخلية.',
            R.m(['f', F.implode('، ', F.array_column($printed, 'label'))])
          )
        )
      )
    }
    $lines = await CustomerInvoiceEdits.correctionLines(
      $invoice,
      $state,
      R.at($input, 'items') ?? null,
      R.int(await R.prop($invoice, 'revision')) + 1
    )
    $blockers = R.m(R.spread($blockers), R.spread(R.at($lines, 'blockers')))
    $itemsChanged = R.at($lines, 'changed')
    $inclusive = R.t($itemsChanged) ? await CustomerInvoiceEdits.inclusiveOf($invoice) : null
    if (R.t($itemsChanged) && $inclusive == null) {
      $blockers = R.put(
        $blockers,
        [R.NEXT],
        R.cp(
          F.__(
            'تعذّر معرفة قاعدة ضريبة هذه الفاتورة من بنودها (شاملة أم مضافة) — لا يُحسب مستند تصحيحها بقاعدةٍ غير قاعدتها. أصدر إشعارًا دائنًا بمبلغه من صفحة الفاتورة.'
          )
        )
      )
    }
    $calc =
      R.t($itemsChanged) && $inclusive != null
        ? await CustomerInvoiceEdits.deltas($bid, $state, R.at($lines, 'proposed'), $inclusive)
        : R.m(['after', null], ['credit', R.l()], ['debit', R.l()], ['silent', R.l()])
    L18: for (const [, v18] of R.each(R.at($calc, 'silent'))) {
      $name = v18
      $blockers = R.put(
        $blockers,
        [R.NEXT],
        R.cp(
          F.__(
            'تغيّرت كمية «:d» أو سعرها ولم يتغيّر مبلغها — لا يصدر مستند تصحيح بلا مبلغ. اترك البند كما هو.',
            R.m(['d', $name])
          )
        )
      )
    }
    $credit = CustomerInvoiceEdits.document(R.at($calc, 'credit'))
    $debit = CustomerInvoiceEdits.document(R.at($calc, 'debit'))
    $moneyChanged = $credit != null || $debit != null
    $paid = await R.call($invoice, 'paidTotal', [])
    $credited = await R.call($invoice, 'creditedTotal', [])
    $debited = await R.call($invoice, 'debitedTotal', [])
    $before = await R.call($invoice, 'effectiveTotal', [])
    $after = F.round(
      R.add(R.num($before) - R.num(R.at($credit, 'amount') ?? 0), R.at($debit, 'amount') ?? 0),
      3
    )
    $taxBefore = F.round(
      R.num(R.prop($invoice, 'tax_total')) +
        R.num(await R.call(R.call($invoice, 'debitNotes', []), 'sum', ['tax_amount'])) -
        R.num(await R.call(R.call($invoice, 'creditNotes', []), 'sum', ['tax_amount'])),
      3
    )
    $taxAfter = F.round(
      R.add(R.num($taxBefore) - R.num(R.at($credit, 'tax') ?? 0), R.at($debit, 'tax') ?? 0),
      3
    )
    $owed = F.round(R.num($after) - R.num($paid), 3)
    $unlinked = F.round(
      R.num(
        await R.call(
          R.call(R.call($invoice, 'creditNotes', []), 'whereNull', ['revision_id']),
          'sum',
          ['amount']
        )
      ),
      3
    )
    if (
      R.at($calc, 'after') != null &&
      R.cmp(R.add(R.at(R.at($calc, 'after'), 'total'), 0.0005), $unlinked) < 0
    ) {
      $blockers = R.put(
        $blockers,
        [R.NEXT],
        R.cp(
          F.__(
            'على الفاتورة إشعارات دائنة يدوية بـ :n — لا تنزل بنودها تحتها.',
            R.m(['n', F.number_format($unlinked, 3)])
          )
        )
      )
    }
    $standing = await CustomerInvoiceEdits.standing($invoice)
    if (R.t($fromOrder) && R.t($itemsChanged) && R.at($standing, 'order') != null) {
      $blockers = R.put($blockers, [R.NEXT], R.cp(R.at($standing, 'order')))
    }
    if (R.t($moneyChanged)) {
      L19: for (const [, v19] of R.each(R.l('link', 'filed', 'closed'))) {
        $why = v19
        if (R.at($standing, $why) != null) {
          $blockers = R.put($blockers, [R.NEXT], R.cp(R.at($standing, $why)))
        }
      }
    }
    $prep = await R.prop($invoice, 'preparation')
    if (
      R.t(R.at($lines, 'quantities')) &&
      $prep != null &&
      !F.in_array(R.prop($prep, 'status'), CustomerInvoicePreparations.CLOSED, true)
    ) {
      $blockers = R.put(
        $blockers,
        [R.NEXT],
        R.cp(
          F.__(
            'على الفاتورة طلب تجهيز لم يُسلَّم — لا تتغيّر أصنافها ولا كمياتها تحت من يجهّزها. يُصحَّح السعر والخصم هنا، والكمية بعد التسليم.'
          )
        )
      )
    }
    $basis = F.in_array(R.at($input, 'basis') ?? null, CustomerInvoiceRevision.BASES, true)
      ? R.at($input, 'basis')
      : null
    if ($basis != null && !F.in_array($basis, CustomerInvoiceEdits.OPEN_BASES, true)) {
      $blockers = R.put(
        $blockers,
        [R.NEXT],
        R.cp(
          F.__(
            'الإرجاع والإلغاء الجزئي ليسا تصحيحًا لخطأ، ولم يُفتح مسارهما بعد: المادة 48 من اللائحة تشترط للإلغاء إشعارًا مدينًا يشير إلى الفاتورة، واسترجاع السلع وإعادة المقابل خلال ثلاثة أشهر. يُفتح بعد قرار المحاسب الضريبي.'
          )
        )
      )
    }
    $closed = await BooksPeriod.closedThrough($bid)
    $prior = await CustomerInvoiceEdits.prior($invoice)
    $actions = R.l(CustomerInvoiceEdits.actionFor($kind))
    if (R.t($moneyChanged) && R.t($prior)) {
      $actions = R.put($actions, [R.NEXT], R.cp(Permissions.CUSTOMER_INVOICE_CORRECT_PERIOD))
    }
    return R.m(
      ['kind', $kind],
      ['from_order', $fromOrder],
      ['changed', !R.same($changes, R.l()) || R.t($moneyChanged)],
      ['money_changed', $moneyChanged],
      ['items_changed', $itemsChanged],
      ['changes', $changes],
      ['lines', R.at($lines, 'diff')],
      ['header', $header],
      ['state_before', $state],
      ['state_after', R.at($calc, 'after')],
      [
        'money',
        R.m(
          ['total_before', $before],
          ['total_after', $after],
          ['tax_before', $taxBefore],
          ['tax_after', $taxAfter],
          ['difference', F.round(R.num($after) - R.num($before), 3)],
          ['tax_difference', F.round(R.num($taxAfter) - R.num($taxBefore), 3)],
          ['paid', $paid],
          ['credited', $credited],
          ['debited', $debited],
          ['outstanding_before', F.max(0, F.round(R.num($before) - R.num($paid), 3))],
          ['outstanding_after', F.max(0, $owed)],
          ['customer_credit', R.cmp($owed, -0.0005) < 0 ? F.round(-R.num($owed), 3) : 0]
        ),
      ],
      ['documents', R.m(['credit', $credit], ['debit', $debit])],
      [
        'period',
        R.m(
          ['note_date', R.call(F.now(), 'toDateString', [])],
          ['prior', $prior],
          ['closed_through', R.call($closed, 'toDateString', [], true)],
          ['filed_through', R.call(await Vat.filedThrough($bid), 'toDateString', [], true)]
        ),
      ],
      ['stock', CustomerInvoiceEdits.stock($fromOrder)],
      ['needs_reason', $moneyChanged],
      ['needs_basis', $moneyChanged],
      ['basis', $basis],
      ['vat', await Vat.enabled($bid)],
      ['actions', R.cp($actions)],
      ['missing_actions', await CustomerInvoiceEdits.missing($user, R.cp($actions))],
      ['blockers', F.array_values(F.array_unique(R.cp($blockers)))]
    )
  }

  static async planDraft($invoice: any, $input: any, $user: any): Promise<any> {
    let $bid: any,
      $blockers: any,
      $fromOrder: any,
      $customer: any,
      $customerChanged: any,
      _t1: any,
      $branchId: any,
      $branchChanged: any,
      $issued: any,
      $oldIssued: any,
      $dateChanged: any,
      $due: any,
      $lines: any,
      $itemsChanged: any,
      _t2: any,
      $computeLines: any,
      $loyaltyRefusal: any,
      $totals: any,
      $newTotal: any,
      $newTax: any,
      $moneyChanged: any,
      $header: any,
      $changes: any,
      $actions: any
    $bid = R.int(R.prop($invoice, 'business_id'))
    $blockers = R.l()
    $fromOrder = R.call(await R.prop($invoice, 'orders'), 'isNotEmpty', [])
    $customer = await CustomerInvoiceEdits.customer($bid, $input)
    $customerChanged = !R.same(
      R.int(R.prop($customer, 'id')),
      R.int(R.prop($invoice, 'customer_id'))
    )
    ;((_t1 = await CustomerInvoiceEdits.branch($bid, $invoice, $input)),
      ($branchId = R.at(_t1, 0)),
      ($branchChanged = R.at(_t1, 1)),
      _t1)
    $issued = R.call(Carbon.parse(R.at($input, 'issued_at')), 'startOfDay', [])
    $oldIssued = R.t(R.prop($invoice, 'issued_at'))
      ? R.call(Carbon.parse(R.prop($invoice, 'issued_at')), 'startOfDay', [])
      : R.call($issued, 'copy', [])
    $dateChanged = !R.same(
      R.call($issued, 'toDateString', []),
      R.call($oldIssued, 'toDateString', [])
    )
    $due = CustomerInvoiceEdits.due($input, $issued)
    $lines = await CustomerInvoiceEdits.draftLines($invoice, R.at($input, 'items') ?? null)
    $itemsChanged = R.at($lines, 'changed')
    ;((_t2 = await CustomerInvoiceEdits.loyaltyOnDraft(
      $invoice,
      $customer,
      R.at($lines, 'compute'),
      R.t($itemsChanged) || R.t($customerChanged)
    )),
      ($computeLines = R.at(_t2, 0)),
      ($loyaltyRefusal = R.at(_t2, 1)),
      _t2)
    if ($loyaltyRefusal != null) {
      $blockers = R.put($blockers, [R.NEXT], R.cp($loyaltyRefusal))
    }
    $totals =
      R.t($itemsChanged) && $loyaltyRefusal == null
        ? await CustomerInvoices.compute($bid, $computeLines, null, await Vat.inclusive($bid))
        : null
    $newTotal = R.t($totals) ? R.at($totals, 'total') : F.round(R.num(R.prop($invoice, 'total')), 3)
    $newTax = R.t($totals) ? R.at($totals, 'tax') : F.round(R.num(R.prop($invoice, 'tax_total')), 3)
    $moneyChanged =
      $totals != null &&
      (F.abs(R.num(R.at($totals, 'total')) - R.num(R.prop($invoice, 'total'))) >= 0.0005 ||
        F.abs(R.num(R.at($totals, 'tax')) - R.num(R.prop($invoice, 'tax_total'))) >= 0.0005 ||
        F.abs(R.num(R.at($totals, 'subtotal')) - R.num(R.prop($invoice, 'subtotal'))) >= 0.0005 ||
        F.abs(R.num(R.at($totals, 'discount')) - R.num(R.prop($invoice, 'discount_total'))) >=
          0.0005)
    $header = CustomerInvoiceEdits.header($input, $issued, $due, $branchId, $customer)
    $changes = await CustomerInvoiceEdits.headerChanges($invoice, $header, $oldIssued, $bid)
    if (
      R.t($fromOrder) &&
      (R.t($itemsChanged) || R.t($customerChanged) || R.t($dateChanged) || R.t($branchChanged))
    ) {
      $blockers = R.put(
        $blockers,
        [R.NEXT],
        R.cp(
          F.__(
            'هذه الفاتورة مولودة من طلب: بنودها ومبلغها وتاريخها وعميلها وفرعها من الطلب وقيده ومخزونه. صحّح الطلب نفسه — ويبقى تعديل المراجع والملاحظات والاستحقاق هنا.'
          )
        )
      )
    }
    if (R.t($customerChanged)) {
      await CustomerFlags.assertSellable(
        $customer,
        await CustomerFlags.settings($bid),
        null,
        null,
        'customer_id'
      )
    }
    if (R.t(await CustomerInvoiceEdits.branchRefused($user, $invoice, $branchId, $branchChanged))) {
      $blockers = R.put(
        $blockers,
        [R.NEXT],
        R.cp(F.__('لست مُسنَدًا إلى هذا الفرع — لا تُنقل الفاتورة إليه ولا منه إلّا ممّن يعمل فيه.'))
      )
    }
    $actions = R.l(Permissions.CUSTOMER_INVOICE_EDIT_DRAFT)
    return R.m(
      ['kind', CustomerInvoiceRevision.DRAFT],
      ['from_order', $fromOrder],
      ['changed', !R.same($changes, R.l()) || R.t($itemsChanged)],
      ['money_changed', $moneyChanged],
      ['items_changed', $itemsChanged],
      ['changes', $changes],
      ['lines', R.at($lines, 'diff')],
      ['header', $header],
      ['customer', $customer],
      ['customer_changed', $customerChanged],
      ['totals', $totals],
      ['compute_lines', $computeLines],
      ['kept', R.at($lines, 'kept')],
      ['removed', R.at($lines, 'removed')],
      [
        'money',
        R.m(
          ['total_before', F.round(R.num(R.prop($invoice, 'total')), 3)],
          ['total_after', $newTotal],
          ['tax_before', F.round(R.num(R.prop($invoice, 'tax_total')), 3)],
          ['tax_after', $newTax],
          ['difference', F.round(R.num($newTotal) - R.num(R.prop($invoice, 'total')), 3)],
          ['tax_difference', F.round(R.num($newTax) - R.num(R.prop($invoice, 'tax_total')), 3)],
          ['paid', 0],
          ['credited', 0],
          ['debited', 0],
          ['outstanding_before', 0],
          ['outstanding_after', 0],
          ['customer_credit', 0]
        ),
      ],
      ['documents', R.m(['credit', null], ['debit', null])],
      [
        'period',
        R.m(
          ['note_date', null],
          ['prior', false],
          [
            'closed_through',
            R.call(await BooksPeriod.closedThrough($bid), 'toDateString', [], true),
          ],
          ['filed_through', R.call(await Vat.filedThrough($bid), 'toDateString', [], true)]
        ),
      ],
      ['stock', CustomerInvoiceEdits.stock($fromOrder)],
      ['needs_reason', false],
      ['needs_basis', false],
      ['basis', null],
      ['actions', $actions],
      ['missing_actions', await CustomerInvoiceEdits.missing($user, $actions)],
      ['blockers', F.array_values(F.array_unique(R.cp($blockers)))]
    )
  }

  static pointsShareFollows($was: any, $next: any, $manual: any): any {
    let $share: any, $before: any, $after: any
    $manual = R.num($manual)
    $manual = F.round($manual, 3)
    $share = F.round(R.num(R.at($was, 'loyalty_discount') ?? 0), 3)
    if (R.cmp($share, 0) <= 0) {
      return R.l($manual, 0)
    }
    $before =
      R.num(R.at($was, 'quantity')) * R.num(R.at($was, 'unit_price')) -
      (R.num(R.at($was, 'discount')) - R.num($share))
    $after = R.num(R.at($next, 'quantity')) * R.num(R.at($next, 'unit_price')) - R.num($manual)
    $share =
      R.cmp($before, 0) > 0
        ? F.min($share, F.round(R.div(R.num($share) * R.num(F.max(0, $after)), R.num($before)), 3))
        : 0
    return R.l(F.round(R.add($manual, $share), 3), $share)
  }

  static async prior($invoice: any): Promise<any> {
    let $supplied: any, $closed: any
    $supplied = R.call(Carbon.parse(R.prop($invoice, 'issued_at')), 'startOfDay', [])
    $closed = await BooksPeriod.closedThrough(R.int(R.prop($invoice, 'business_id')))
    return (
      R.t(R.call($supplied, 'lt', [R.call(F.now(), 'startOfMonth', [])])) ||
      ($closed != null && R.t(R.call($supplied, 'lte', [$closed])))
    )
  }

  static async replace(
    $invoice: any,
    $customer: any,
    $reason: any,
    $user: any,
    $approving: any = null
  ): Promise<any> {
    let $bid: any
    $reason = R.s($reason)
    if (!R.t(await CustomerInvoiceEdits.on(R.int(R.prop($invoice, 'business_id'))))) {
      R.raise(
        new RuntimeException(
          await CustomerInvoiceEdits.offReason(R.int(R.prop($invoice, 'business_id')))
        )
      )
    }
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
      let $locked: any, $why: any, $lines: any, $draft: any
      await R.call(R.call(Business.query().whereKey($bid), 'lockForUpdate', []), 'first', [])
      if (!R.t(await CustomerInvoiceEdits.on($bid))) {
        R.raise(new RuntimeException(await CustomerInvoiceEdits.offReason($bid)))
      }
      $locked = await R.call(
        R.call(CustomerInvoice.query().where('business_id', $bid), 'lockForUpdate', []),
        'findOrFail',
        [R.prop($invoice, 'id')]
      )
      await R.call($locked, 'loadMissing', ['items', 'orders', 'preparation'])
      if (
        R.t(await FinancialCorrections.required($bid)) &&
        ($approving == null ||
          !R.same(R.int(R.prop($approving, 'customer_invoice_id')), R.int(R.prop($locked, 'id'))))
      ) {
        R.raise(
          new NeedsApproval(
            F.__('هذا الاستبدال يحتاج اعتماد شخص ثانٍ — أُرسل للاعتماد ولم يُنفَّذ بعد.')
          )
        )
      }
      if (R.t(await FinancialCorrections.pendingFor($locked, $approving))) {
        R.raise(
          new RuntimeException(
            F.__('على هذه الفاتورة طلب تصحيح مالي بانتظار الاعتماد — يُعتمد أو يُرفض أو يُسحب أولًا.')
          )
        )
      }
      if (($why = await CustomerInvoiceEdits.replaceRefusal($locked, $customer)) != null) {
        R.raise(new RuntimeException($why))
      }
      await CustomerFlags.assertSellable(
        $customer,
        await CustomerFlags.settings($bid),
        null,
        null,
        'customer_id'
      )
      $lines = R.call(
        R.call(
          R.call(await R.prop($locked, 'items'), 'map', [
            ($i: any): any =>
              R.m(
                ['product_id', R.prop($i, 'product_id')],
                ['addon_id', R.prop($i, 'addon_id')],
                ['description', R.s(R.prop($i, 'description'))],
                ['quantity', R.num(R.prop($i, 'quantity'))],
                ['unit_price', R.num(R.prop($i, 'unit_price'))],
                ['discount', R.num(R.prop($i, 'discount'))],
                ['tax_rate', R.num(R.prop($i, 'tax_rate'))],
                ['details', R.prop($i, 'details')],
                ['group', 'g' + R.s(R.prop($i, 'id'))],
                [
                  'parent',
                  R.prop($i, 'parent_item_id') != null
                    ? 'g' + R.s(R.prop($i, 'parent_item_id'))
                    : null,
                ]
              ),
          ]),
          'values',
          []
        ),
        'all',
        []
      )
      await CustomerInvoices.cancel(
        $locked,
        BooksPeriod.fit(F.__('استُبدلت لعميل آخر'), $reason),
        R.prop($user, 'id')
      )
      $draft = await CustomerInvoices.create(
        $bid,
        $customer,
        R.m(
          ['issued_at', R.call(F.now(), 'toDateString', [])],
          ['payment_terms_days', R.prop($locked, 'payment_terms_days')],
          ['branch_id', R.prop($locked, 'branch_id')],
          ['po_number', R.prop($locked, 'po_number')],
          ['contract_number', R.prop($locked, 'contract_number')],
          ['external_reference', R.prop($locked, 'external_reference')],
          ['department', R.prop($locked, 'department')],
          ['cost_center', R.prop($locked, 'cost_center')],
          ['attention_to', R.prop($locked, 'attention_to')],
          ['notes', await R.prop($locked, 'notes')],
          ['internal_notes', R.prop($locked, 'internal_notes')]
        ),
        $lines,
        R.prop($user, 'id')
      )
      await R.call(
        R.call($draft, 'forceFill', [R.m(['replaces_invoice_id', R.prop($locked, 'id')])]),
        'save',
        []
      )
      await Activity.log(
        'created',
        BooksPeriod.fit(
          'استبدل فاتورة عميل ' + R.s(R.prop($locked, 'number')) + ' بمسودة لعميل آخر',
          $reason
        ),
        R.m(
          ['subject_id', R.prop($draft, 'id')],
          ['subject_type', 'customer_invoice'],
          ['business_id', $bid]
        )
      )
      return $draft
    })
  }

  static async replaceRefusal($locked: any, $customer: any): Promise<any> {
    let $bid: any, $why: any
    $bid = R.int(R.prop($locked, 'business_id'))
    await R.call($locked, 'loadMissing', ['items', 'orders', 'preparation'])
    if (!R.same(R.prop($locked, 'status'), CustomerInvoice.ISSUED)) {
      return F.__('الاستبدال لفاتورةٍ صادرة — والمسودّةُ يُغيَّر عميلُها من «تعديل الفاتورة».')
    }
    if (!R.same(R.int(R.prop($customer, 'business_id')), $bid)) {
      R.raise(
        ValidationException.withMessages(
          R.m(['customer_id', F.__('هذا العميل ليس من عملاء متجرك.')])
        )
      )
    }
    if (R.same(R.int(R.prop($customer, 'id')), R.int(R.prop($locked, 'customer_id')))) {
      R.raise(
        ValidationException.withMessages(
          R.m(['customer_id', F.__('هذا عميل الفاتورة نفسه — اختر العميل الصحيح.')])
        )
      )
    }
    $why =
      (await CustomerInvoiceEdits.periodRefusal($locked)) ??
      (R.t(R.call(await R.prop($locked, 'orders'), 'isNotEmpty', []))
        ? F.__('هذه الفاتورة مولودة من طلب — يُصحَّح الطلب نفسه.')
        : R.cmp(await R.call($locked, 'paidTotal', []), 0) > 0 ||
            R.t(await R.call(R.call($locked, 'allocations', []), 'exists', []))
          ? F.__(
              'قُبض من هذه الفاتورة مال باسم عميلها — لا تُستبدل. أصدر إشعارًا دائنًا لعميلها، ثم فاتورة جديدة للعميل الصحيح.'
            )
          : R.t(await R.call(R.call($locked, 'creditNotes', []), 'exists', [])) ||
              R.t(await R.call(R.call($locked, 'debitNotes', []), 'exists', []))
            ? F.__(
                'على الفاتورة إشعارات تصحيح — لا تُستبدل. أصدر إشعارًا دائنًا بالباقي، ثم فاتورة جديدة للعميل الصحيح.'
              )
            : R.t(
                  await R.call(
                    R.call(CustomerPaymentLink.query().where('business_id', $bid), 'where', [
                      'customer_invoice_id',
                      R.prop($locked, 'id'),
                    ]),
                    'exists',
                    []
                  )
                )
              ? F.__(
                  'للفاتورة روابط دفع باسم عميلها — ألغها أوّلًا، أو أصدر إشعارًا دائنًا ثم فاتورة جديدة.'
                )
              : R.t(
                    await R.call(
                      PointTransaction.query().where('customer_invoice_id', R.prop($locked, 'id')),
                      'exists',
                      []
                    )
                  )
                ? F.__('للفاتورة نقاط ولاء باسم عميلها — لا تُستبدل.')
                : (await R.prop($locked, 'preparation')) != null
                  ? F.__('على الفاتورة طلب تجهيز — ألغه أوّلًا من صفحتها، فلا يُجهَّز لعميلٍ غير عميلها.')
                  : null)
    return $why
  }

  static rules(): any {
    return R.m(
      ['expected_revision', R.l('required', 'integer', 'min:0')],
      ['edit_token', R.l('required', 'string', 'max:64')],
      ['reason', R.l('nullable', 'string', 'max:' + R.s(CustomerInvoiceEdits.REASON_MAX))],
      ['basis', R.l('nullable', 'string', 'in:' + F.implode(',', CustomerInvoiceRevision.BASES))],
      ['customer_id', R.l('required', 'integer')],
      ['issued_at', R.l('required', 'date')],
      ['due_at', R.l('nullable', 'date')],
      ['payment_terms_days', R.l('nullable', 'integer', 'min:0', 'max:365')],
      ['branch_id', R.l('nullable', 'integer')],
      ['po_number', R.l('nullable', 'string', 'max:60')],
      ['contract_number', R.l('nullable', 'string', 'max:60')],
      ['external_reference', R.l('nullable', 'string', 'max:60')],
      ['department', R.l('nullable', 'string', 'max:120')],
      ['cost_center', R.l('nullable', 'string', 'max:60')],
      ['attention_to', R.l('nullable', 'string', 'max:120')],
      ['notes', R.l('nullable', 'string', 'max:2000')],
      ['internal_notes', R.l('nullable', 'string', 'max:2000')],
      ['items', R.l('nullable', 'array', 'min:1', 'max:1000')],
      ['items.*.key', R.l('nullable', 'string', 'max:40')],
      ['items.*.item_id', R.l('nullable', 'integer')],
      ['items.*.product_id', R.l('nullable', 'integer')],
      ['items.*.addon_id', R.l('nullable', 'integer', 'prohibits:items.*.product_id')],
      ['items.*.description', R.l('nullable', 'string', 'max:255')],
      ['items.*.quantity', R.l('required', 'numeric', 'gt:0', 'max:999999')],
      ['items.*.unit_price', R.l('required', 'numeric', 'min:0', 'max:99999999')],
      ['items.*.discount', R.l('nullable', 'numeric', 'min:0')],
      ['items.*.tax_rate', R.l('nullable', 'numeric', 'min:0', 'max:100')],
      R.spread(InvoiceLineDetails.rules())
    )
  }

  static scalar($value: any): any {
    if (R.isA($value, 'Illuminate\\Support\\Carbon')) {
      return R.call($value, 'toDateString', [])
    }
    return $value == null || $value === '' ? null : R.s($value)
  }

  static async shown($field: any, $value: any, $bid: any): Promise<any> {
    let _t1: any
    $field = R.s($field)
    if ($value != null) $value = R.s($value)
    $bid = R.int($bid)
    if ($value == null) {
      return null
    }
    return (
      (_t1 = $field),
      _t1 === 'customer_id'
        ? R.s(
            (await R.call(
              R.call(
                R.call(Customer.query().withTrashed(), 'where', ['business_id', $bid]),
                'whereKey',
                [$value]
              ),
              'value',
              ['name']
            )) ?? $value
          )
        : _t1 === 'branch_id'
          ? R.s(
              (await R.call(
                R.call(
                  R.call(Branch.query().withTrashed(), 'where', ['business_id', $bid]),
                  'whereKey',
                  [$value]
                ),
                'value',
                ['name']
              )) ?? $value
            )
          : $value
    )
  }

  static async snapshot($invoice: any): Promise<any> {
    await R.call($invoice, 'loadMissing', ['items'])
    return R.add(
      await CustomerInvoiceEdits.head($invoice),
      R.m(
        ['subtotal', F.round(R.num(R.prop($invoice, 'subtotal')), 3)],
        ['discount_total', F.round(R.num(R.prop($invoice, 'discount_total')), 3)],
        ['tax_total', F.round(R.num(R.prop($invoice, 'tax_total')), 3)],
        ['total', F.round(R.num(R.prop($invoice, 'total')), 3)],
        [
          'items',
          R.call(
            R.call(
              R.call(await R.prop($invoice, 'items'), 'map', [
                ($i: any): any =>
                  R.m(
                    ['id', R.prop($i, 'id')],
                    ['parent_item_id', R.prop($i, 'parent_item_id')],
                    ['product_id', R.prop($i, 'product_id')],
                    ['addon_id', R.prop($i, 'addon_id')],
                    ['order_item_id', R.prop($i, 'order_item_id')],
                    ['description', R.prop($i, 'description')],
                    ['quantity', F.round(R.num(R.prop($i, 'quantity')), 3)],
                    ['unit_price', F.round(R.num(R.prop($i, 'unit_price')), 3)],
                    ['discount', F.round(R.num(R.prop($i, 'discount')), 3)],
                    ['tax_rate', F.round(R.num(R.prop($i, 'tax_rate')), 3)],
                    ['tax_amount', F.round(R.num(R.prop($i, 'tax_amount')), 3)],
                    ['line_total', F.round(R.num(R.prop($i, 'line_total')), 3)],
                    ['details', R.prop($i, 'details')]
                  ),
              ]),
              'values',
              []
            ),
            'all',
            []
          ),
        ]
      )
    )
  }

  static async standing($invoice: any): Promise<any> {
    let $bid: any, $reasons: any, $pendingLink: any, $closed: any
    if (!R.t(await CustomerInvoiceEdits.on(R.int(R.prop($invoice, 'business_id'))))) {
      return R.m([
        'paused',
        await CustomerInvoiceEdits.offReason(R.int(R.prop($invoice, 'business_id'))),
      ])
    }
    if (R.same(await CustomerInvoiceEdits.kind($invoice), CustomerInvoiceRevision.DRAFT)) {
      return R.l()
    }
    $bid = R.int(R.prop($invoice, 'business_id'))
    $reasons = R.l()
    if (R.t(await R.call(R.call($invoice, 'orders', []), 'exists', []))) {
      $reasons = R.put(
        $reasons,
        ['order'],
        R.cp(
          F.__(
            'هذه الفاتورة مولودة من طلب: بنودها ومبلغها وقيدها ومخزونها من الطلب. صحّح الطلب نفسه فيتبعه قيده ومخزونه — ويُعدَّل هنا ما لا يُطبع.'
          )
        )
      )
    }
    $pendingLink = await R.call(
      R.call(
        R.call(
          R.call(CustomerPaymentLink.query().where('business_id', $bid), 'where', [
            'customer_invoice_id',
            R.prop($invoice, 'id'),
          ]),
          'where',
          ['status', CustomerPaymentLink.PENDING]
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
      'exists',
      []
    )
    if (R.t($pendingLink) || R.t(await PaymentLinks.doubt($invoice))) {
      $reasons = R.put(
        $reasons,
        ['link'],
        R.cp(
          F.__(
            'على الفاتورة رابطُ دفعٍ لم يُدفع بعد أو محاولةٌ لم تُعرف نتيجتُها — ألغِ الرابط أوّلًا من «المالية ← روابط الدفع»، فلا يُطلب من العميل مبلغٌ غير ما عليه.'
          )
        )
      )
    }
    if (R.t(await Vat.isFiled($bid, R.prop($invoice, 'issued_at')))) {
      $reasons = R.put(
        $reasons,
        ['filed'],
        R.cp(
          F.__(
            'الفاتورة في فترة ضريبية قُدّم إقرارها حتى :d — تصحيح خطأ فيها قد يحتاج إقرارًا معدّلًا. القرار للمحاسب الضريبي قبل إصدار مستند التصحيح.',
            R.m(['d', R.call(await Vat.filedThrough($bid), 'toDateString', [], true)])
          )
        )
      )
    }
    $closed = await BooksPeriod.closedThrough($bid)
    if ($closed != null && R.t(R.call($closed, 'gte', [R.call(F.now(), 'startOfDay', [])]))) {
      $reasons = R.put(
        $reasons,
        ['closed'],
        R.cp(
          F.__(
            'الدفاتر مقفلة حتى :d — لا يُقيَّد مستند تصحيح اليوم.',
            R.m(['d', R.call($closed, 'toDateString', [])])
          )
        )
      )
    }
    return $reasons
  }

  static async state($invoice: any): Promise<any> {
    let $last: any
    $last = await R.call(
      R.call(
        R.call(
          CustomerInvoiceRevision.query().where('customer_invoice_id', R.prop($invoice, 'id')),
          'where',
          ['kind', '!=', CustomerInvoiceRevision.DRAFT]
        ),
        'orderByDesc',
        ['revision']
      ),
      'first',
      []
    )
    if (R.t($last) && R.at(R.prop($last, 'after'), 'lines') != null) {
      return R.m(
        ['lines', F.array_values(R.at(R.prop($last, 'after'), 'lines'))],
        ['subtotal', F.round(R.num(R.at(R.prop($last, 'after'), 'subtotal') ?? 0), 3)],
        ['discount_total', F.round(R.num(R.at(R.prop($last, 'after'), 'discount_total') ?? 0), 3)],
        ['tax_total', F.round(R.num(R.at(R.prop($last, 'after'), 'tax_total') ?? 0), 3)],
        ['total', F.round(R.num(R.at(R.prop($last, 'after'), 'total') ?? 0), 3)]
      )
    }
    await R.call($invoice, 'loadMissing', ['items'])
    return R.m(
      [
        'lines',
        R.call(
          R.call(
            R.call(await R.prop($invoice, 'items'), 'map', [
              ($i: any): any =>
                R.m(
                  ['key', 'i' + R.s(R.prop($i, 'id'))],
                  [
                    'parent_key',
                    R.prop($i, 'parent_item_id') != null
                      ? 'i' + R.s(R.prop($i, 'parent_item_id'))
                      : null,
                  ],
                  ['item_id', R.int(R.prop($i, 'id'))],
                  ['product_id', R.prop($i, 'product_id')],
                  ['addon_id', R.prop($i, 'addon_id')],
                  ['order_item_id', R.prop($i, 'order_item_id')],
                  ['description', R.s(R.prop($i, 'description'))],
                  ['quantity', F.round(R.num(R.prop($i, 'quantity')), 3)],
                  ['unit_price', F.round(R.num(R.prop($i, 'unit_price')), 3)],
                  ['discount', F.round(R.num(R.prop($i, 'discount')), 3)],
                  ['loyalty_discount', F.round(R.num(R.prop($i, 'loyalty_discount')), 3)],
                  ['tax_rate', F.round(R.num(R.prop($i, 'tax_rate')), 3)],
                  ['tax_amount', F.round(R.num(R.prop($i, 'tax_amount')), 3)],
                  ['line_total', F.round(R.num(R.prop($i, 'line_total')), 3)],
                  ['details', R.prop($i, 'details')]
                ),
            ]),
            'values',
            []
          ),
          'all',
          []
        ),
      ],
      ['subtotal', F.round(R.num(R.prop($invoice, 'subtotal')), 3)],
      ['discount_total', F.round(R.num(R.prop($invoice, 'discount_total')), 3)],
      ['tax_total', F.round(R.num(R.prop($invoice, 'tax_total')), 3)],
      ['total', F.round(R.num(R.prop($invoice, 'total')), 3)]
    )
  }

  static stock($fromOrder: any): any {
    $fromOrder = R.t($fromOrder)
    return R.m(
      ['moves', false],
      [
        'why',
        R.t($fromOrder)
          ? F.__('مخزون هذه الفاتورة خرج مع طلبها، ولا تُعدَّل كمياتها من هنا — فلا حركة مخزون.')
          : F.__(
              'الفاتورة اليدوية لا تُخرج بضاعة من المخزون ولا تُقيّد تكلفة — فتعديل كمياتها لا يحرّك المخزون.'
            ),
      ]
    )
  }

  static async write($invoice: any, $plan: any): Promise<any> {
    let $header: any,
      $update: any,
      $c: any,
      _t1: any,
      _t2: any,
      $totals: any,
      $computed: any,
      $fresh: any,
      $n: any,
      $line: any,
      $row: any
    $header = R.at($plan, 'header')
    $update = R.cp($header)
    if (R.t(R.at($plan, 'customer_changed'))) {
      $c = R.at($plan, 'customer')
      $update = R.add(
        $update,
        R.m(
          ['customer_name', R.t((_t1 = R.prop($c, 'legal_name'))) ? _t1 : R.prop($c, 'name')],
          ['customer_tax_number', R.prop($c, 'tax_number')],
          ['customer_cr', R.prop($c, 'commercial_registration')],
          [
            'customer_address',
            R.t((_t2 = R.prop($c, 'billing_address'))) ? _t2 : R.prop($c, 'address'),
          ]
        )
      )
    }
    if (R.t(R.at($plan, 'items_changed')) && R.at($plan, 'totals') != null) {
      $totals = R.at($plan, 'totals')
      $computed = R.at($totals, 'items')
      if (!R.same(F.count($computed), F.count(R.at($plan, 'compute_lines')))) {
        R.raise(new RuntimeException(F.__('تعذّر حساب بنود الفاتورة — أعد المحاولة.')))
      }
      await R.call(
        R.call(
          R.call(
            CustomerInvoiceItem.query().where('customer_invoice_id', R.prop($invoice, 'id')),
            'whereIn',
            ['id', R.at($plan, 'removed')]
          ),
          'whereNotNull',
          ['parent_item_id']
        ),
        'delete',
        []
      )
      await R.call(
        R.call(
          CustomerInvoiceItem.query().where('customer_invoice_id', R.prop($invoice, 'id')),
          'whereIn',
          ['id', R.at($plan, 'removed')]
        ),
        'delete',
        []
      )
      $fresh = R.l()
      L20: for (const [k20, v20] of R.each(R.at($plan, 'compute_lines'))) {
        $n = k20
        $line = v20
        $row = R.at($computed, $n)
        if (R.at($line, 'item_id') != null) {
          await R.call(
            R.call(
              CustomerInvoiceItem.query().where('customer_invoice_id', R.prop($invoice, 'id')),
              'whereKey',
              [R.at($line, 'item_id')]
            ),
            'update',
            [
              R.m(
                ['description', R.at($row, 'description')],
                ['quantity', R.at($row, 'quantity')],
                ['unit_price', R.at($row, 'unit_price')],
                ['discount', R.at($row, 'discount')],
                ['loyalty_discount', R.at($row, 'loyalty_discount') ?? 0],
                ['tax_rate', R.at($row, 'tax_rate')],
                ['tax_amount', R.at($row, 'tax_amount')],
                ['line_total', R.at($row, 'line_total')],
                ['sort_order', R.at($row, 'sort_order')]
              ),
            ]
          )
          continue L20
        }
        $fresh = R.put($fresh, [R.NEXT], R.cp($row))
      }
      if (!R.same($fresh, R.l())) {
        await CustomerInvoices.writeItems($invoice, R.cp($fresh))
      }
      $update = R.add(
        $update,
        R.m(
          ['subtotal', R.at($totals, 'subtotal')],
          ['discount_total', R.at($totals, 'discount')],
          ['tax_total', R.at($totals, 'tax')],
          ['total', R.at($totals, 'total')]
        )
      )
    }
    await R.call(R.call($invoice, 'forceFill', [R.cp($update)]), 'save', [])
  }
}
R.register(CustomerInvoiceEdits)
