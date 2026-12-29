// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { PlatformDocuments } from './PlatformDocuments.js'
import { Invoice } from './Invoice.js'
import { Billing } from './Billing.js'
import { Activity } from './Activity.js'
import { PlatformAttachment } from './PlatformAttachment.js'
import { PlatformDocument } from './PlatformDocument.js'
import { UnifiedAgreement } from './UnifiedAgreement.js'
import { R, F, RuntimeException, DomainException, Storage } from '../../render/runtime.js'
import { Pdf } from '../../../pdf/native/pdf.js'

export class SubscriptionFile {
  static fqcn = 'App\\Support\\Platform\\SubscriptionFile'
  static get FULL(): any {
    return R.once(this, 'FULL', () => 'subscription_file')
  }
  static get FINAL_INVOICE(): any {
    return R.once(this, 'FINAL_INVOICE', () => 'final_invoice')
  }

  static async agreementPdf($doc: any): Promise<any> {
    let $bytes: any
    $bytes = R.s(R.call(await PlatformDocuments.paper($doc), 'getContent', []))
    if (F.strncmp($bytes, '%PDF', 4) !== 0) {
      R.raise(new RuntimeException('تعذّر قراءة ملفّ الاتفاقية ' + R.s(R.prop($doc, 'number'))))
    }
    return $bytes
  }

  static async full($business: any, $withAddenda: any = false, $invoice: any = null): Promise<any> {
    let $parts: any,
      $files: any,
      $doc: any,
      $ref: any,
      $name: any,
      $kept: any,
      $bytes: any,
      $row: any
    $withAddenda = R.t($withAddenda)
    $parts = await SubscriptionFile.parts($business, $invoice)
    if (!R.same(R.at($parts, 'missing'), R.l())) {
      R.raise(new DomainException(F.implode(' ', R.at($parts, 'missing'))))
    }
    $files = R.l(await SubscriptionFile.invoicePdf(R.at($parts, 'invoice')))
    L1: for (const [, v1] of R.each(
      F.array_filter(
        R.m(
          [R.NEXT, R.at($parts, 'agreement')],
          R.spread(R.at($parts, 'own')),
          R.spread(R.t($withAddenda) ? R.at($parts, 'addenda') : R.l())
        )
      )
    )) {
      $doc = v1
      $files = R.put($files, [R.NEXT], R.cp(await SubscriptionFile.agreementPdf($doc)))
    }
    $ref = F.hash(
      'sha256',
      F.implode(
        '|',
        F.array_map(($b: any): any => {
          $b = R.s($b)
          return F.hash('sha256', $b)
        }, R.cp($files))
      )
    )
    $name = 'subscription-' + R.s(R.prop(R.at($parts, 'invoice'), 'number')) + '.pdf'
    if (
      ($kept = await SubscriptionFile.kept(R.prop($business, 'id'), SubscriptionFile.FULL, $ref)) !=
      null
    ) {
      return R.m(
        ['bytes', $kept],
        ['name', $name],
        [
          'attachment',
          await SubscriptionFile.row(R.prop($business, 'id'), SubscriptionFile.FULL, $ref),
        ]
      )
    }
    $bytes = await SubscriptionFile.merge(R.cp($files))
    $row = await SubscriptionFile.keep(
      R.prop($business, 'id'),
      SubscriptionFile.FULL,
      $ref,
      $name,
      $bytes,
      R.s(F.__('ملفّ الاشتراك الكامل — نسخةٌ للتسليم')) +
        ' (' +
        R.s(R.prop(R.at($parts, 'invoice'), 'number')) +
        ')'
    )
    return R.m(['bytes', $bytes], ['name', $name], ['attachment', $row])
  }

  static async invoiceOf($business: any): Promise<any> {
    return (
      (await R.call(
        R.call(
          R.call(Invoice.query().where('business_id', R.prop($business, 'id')), 'whereNotNull', [
            'signup_document_id',
          ]),
          'orderBy',
          ['id']
        ),
        'first',
        []
      )) ??
      (await R.call(
        R.call(
          R.call(Invoice.query().where('business_id', R.prop($business, 'id')), 'where', [
            'kind',
            Billing.KIND_SUBSCRIPTION,
          ]),
          'orderBy',
          ['id']
        ),
        'first',
        []
      ))
    )
  }

  static async invoicePdf($invoice: any): Promise<any> {
    let $paid: any, $kept: any, $bytes: any, $lost: any
    $paid = R.same(R.prop($invoice, 'status'), Billing.PAID)
    if (
      R.t($paid) &&
      ($kept = await SubscriptionFile.kept(
        R.prop($invoice, 'business_id'),
        SubscriptionFile.FINAL_INVOICE,
        R.prop($invoice, 'number')
      )) != null
    ) {
      return $kept
    }
    $bytes = R.s(
      R.call(
        await R.call(F.app('App\\Http\\Controllers\\PdfController'), 'platformInvoice', [
          R.prop($invoice, 'number'),
        ]),
        'getContent',
        []
      )
    )
    if (F.strncmp($bytes, '%PDF', 4) !== 0) {
      R.raise(
        new RuntimeException('المحرّك لم يُخرج ملفّ PDF للفاتورة ' + R.s(R.prop($invoice, 'number')))
      )
    }
    if (R.t($paid)) {
      $lost =
        (await SubscriptionFile.row(
          R.prop($invoice, 'business_id'),
          SubscriptionFile.FINAL_INVOICE,
          R.prop($invoice, 'number')
        )) != null
      await SubscriptionFile.keep(
        R.prop($invoice, 'business_id'),
        SubscriptionFile.FINAL_INVOICE,
        R.prop($invoice, 'number'),
        'invoice-' + R.s(R.prop($invoice, 'number')) + '.pdf',
        $bytes,
        R.t($lost)
          ? F.__(
              'الفاتورة النهائيّة — أُعيد توليدُها من لقطتها المجمَّدة (الأصلُ المحفوظ ضاع أو تغيّرت بصمتُه)'
            )
          : F.__('الفاتورة النهائيّة — حُفظت تلقائيًّا')
      )
      if (R.t($lost)) {
        await Activity.log(
          'updated',
          'أصلُ الفاتورة ' +
            R.s(R.prop($invoice, 'number')) +
            ' المحفوظ ضاع أو تغيّرت بصمتُه — أُعيد توليدُ نسخةٍ من لقطتها المجمَّدة وحُفظت',
          R.m(
            ['business_id', null],
            ['subject_id', R.prop($invoice, 'business_id')],
            ['subject_type', 'business']
          )
        )
      }
    }
    return $bytes
  }

  static async keep(
    $businessId: any,
    $kind: any,
    $ref: any,
    $name: any,
    $bytes: any,
    $note: any
  ): Promise<any> {
    let $path: any
    $businessId = R.int($businessId)
    $kind = R.s($kind)
    $ref = R.s($ref)
    $name = R.s($name)
    $bytes = R.s($bytes)
    $note = R.s($note)
    $path =
      'platform-files/' +
      R.s($businessId) +
      '/' +
      R.s($kind) +
      '-' +
      F.substr(F.hash('sha256', $ref), 0, 16) +
      '-' +
      R.s(F.bin2hex(F.random_bytes(4))) +
      '.pdf'
    if (
      !R.t(R.call(Storage.disk('local'), 'put', [$path, $bytes])) ||
      !R.same(R.call(Storage.disk('local'), 'size', [$path]), F.strlen($bytes))
    ) {
      R.raise(new RuntimeException('لم يُكتب الملفُّ على القرص كاملًا'))
    }
    return await PlatformAttachment.query().create(
      R.m(
        ['business_id', $businessId],
        ['kind', $kind],
        ['ref', $ref],
        ['name', $name],
        ['path', $path],
        ['mime', 'application/pdf'],
        ['size', F.strlen($bytes)],
        ['sha256', F.hash('sha256', $bytes)],
        ['note', $note],
        ['uploaded_by', R.call(F.auth(), 'id', [])],
        ['uploaded_by_name', R.prop(R.call(F.auth(), 'user', []), 'name') ?? F.__('النظام')]
      )
    )
  }

  static async kept($businessId: any, $kind: any, $ref: any): Promise<any> {
    let $row: any, $bytes: any
    $businessId = R.int($businessId)
    $kind = R.s($kind)
    $ref = R.s($ref)
    $row = await SubscriptionFile.row($businessId, $kind, $ref)
    if (
      $row == null ||
      !R.t(await R.call(Storage.disk('local'), 'exists', [R.prop($row, 'path')]))
    ) {
      return null
    }
    $bytes = R.s(await R.call(Storage.disk('local'), 'get', [R.prop($row, 'path')]))
    return R.prop($row, 'sha256') != null &&
      R.t(F.hash_equals(R.prop($row, 'sha256'), F.hash('sha256', $bytes)))
      ? $bytes
      : null
  }

  static async linked($invoice: any): Promise<any> {
    let $signed: any, $doc: any
    $signed = ($d: any): any =>
      $d != null && R.same(R.prop($d, 'status'), PlatformDocument.SIGNED) ? $d : null
    $doc = R.t(R.prop($invoice, 'agreement_document_id'))
      ? await PlatformDocument.query().find(R.prop($invoice, 'agreement_document_id'))
      : null
    $doc ??= R.t(R.prop($invoice, 'signup_document_id'))
      ? await R.call(
          R.call(
            R.call(
              R.call(
                PlatformDocument.query().where(
                  'signup_document_id',
                  R.prop($invoice, 'signup_document_id')
                ),
                'where',
                ['kind', PlatformDocument.KIND_AGREEMENT]
              ),
              'where',
              ['status', PlatformDocument.SIGNED]
            ),
            'latest',
            ['id']
          ),
          'first',
          []
        )
      : await UnifiedAgreement.addendumOf($invoice)
    $doc = $signed($doc)
    if ($doc == null) {
      return R.m(['agreement', null], ['own', R.l()], ['addenda', R.l()])
    }
    if (R.same(R.prop($doc, 'kind'), PlatformDocument.KIND_ADDENDUM)) {
      return R.m(
        [
          'agreement',
          $signed(
            R.t(R.prop($doc, 'parent_document_id'))
              ? await PlatformDocument.query().find(R.prop($doc, 'parent_document_id'))
              : null
          ),
        ],
        ['own', R.l($doc)],
        ['addenda', R.l()]
      )
    }
    return R.m(
      ['agreement', $doc],
      ['own', R.l()],
      [
        'addenda',
        R.call(
          await R.call(
            R.call(
              R.call(
                R.call(
                  PlatformDocument.query().where('parent_document_id', R.prop($doc, 'id')),
                  'where',
                  ['kind', PlatformDocument.KIND_ADDENDUM]
                ),
                'where',
                ['status', PlatformDocument.SIGNED]
              ),
              'orderBy',
              ['id']
            ),
            'get',
            []
          ),
          'all',
          []
        ),
      ]
    )
  }

  static async merge($files: any): Promise<any> {
    let $bytes: any
    $bytes = await Pdf.merge($files)
    if (F.strncmp($bytes, '%PDF', 4) !== 0) {
      R.raise(new RuntimeException('تعذّر ضمّ ملفّات الاشتراك'))
    }
    return $bytes
  }

  static async parts($business: any, $invoice: any = null): Promise<any> {
    let $linked: any, $missing: any
    $invoice ??= await SubscriptionFile.invoiceOf($business)
    if (
      $invoice != null &&
      !R.same(R.int(R.prop($invoice, 'business_id')), R.int(R.prop($business, 'id')))
    ) {
      R.raise(new DomainException(F.__('فاتورةٌ لمتجرٍ آخر.')))
    }
    $linked = R.t($invoice)
      ? await SubscriptionFile.linked($invoice)
      : R.m(['agreement', null], ['own', R.l()], ['addenda', R.l()])
    $missing = R.l()
    if ($invoice == null) {
      $missing = R.put($missing, [R.NEXT], R.cp(F.__('لا فاتورةَ اشتراكٍ لهذه الشركة.')))
    } else if (!R.same(R.prop($invoice, 'status'), Billing.PAID)) {
      $missing = R.put(
        $missing,
        [R.NEXT],
        R.cp(
          F.__(
            'الفاتورة :n لم تُسدَّد بعد — الملفُّ الكامل للفاتورة النهائيّة المدفوعة.',
            R.m(['n', R.prop($invoice, 'number')])
          )
        )
      )
    }
    if (R.at($linked, 'agreement') == null && R.same(R.at($linked, 'own'), R.l())) {
      $missing = R.put(
        $missing,
        [R.NEXT],
        R.cp(F.__('لا اتفاقيةَ موقّعةً ولا ملحقَ مرتبطٌ بهذه الفاتورة.'))
      )
    }
    return R.add(R.add(R.m(['invoice', $invoice]), $linked), R.m(['missing', R.cp($missing)]))
  }

  static async pick($business: any, $invoiceId: any = null): Promise<any> {
    if ($invoiceId != null) $invoiceId = R.int($invoiceId)
    return R.t($invoiceId)
      ? await R.call(
          R.call(Invoice.query().where('business_id', R.prop($business, 'id')), 'whereKey', [
            $invoiceId,
          ]),
          'first',
          []
        )
      : await SubscriptionFile.invoiceOf($business)
  }

  static async row($businessId: any, $kind: any, $ref: any): Promise<any> {
    $businessId = R.int($businessId)
    $kind = R.s($kind)
    $ref = R.s($ref)
    return await R.call(
      R.call(
        R.call(
          R.call(PlatformAttachment.query().where('business_id', $businessId), 'where', [
            'kind',
            $kind,
          ]),
          'where',
          ['ref', $ref]
        ),
        'latest',
        ['id']
      ),
      'first',
      []
    )
  }
}
R.register(SubscriptionFile)
