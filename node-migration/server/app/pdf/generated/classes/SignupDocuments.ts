// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { SignupRequest } from './SignupRequest.js'
import { Refusal } from './Refusal.js'
import { Activity } from './Activity.js'
import { SignupRequestDocument } from './SignupRequestDocument.js'
import { PlatformPaper } from './PlatformPaper.js'
import { R, F, RuntimeException, Storage, Log } from '../../runtime/index.js'
import { Pdf } from '../../native/pdf.js'

export class SignupDocuments {
  static fqcn = 'App\\Support\\Signup\\SignupDocuments'
  static get PDF_ARCHIVED(): any {
    return R.once(this, 'PDF_ARCHIVED', () => 'archived')
  }
  static get PDF_FAILED(): any {
    return R.once(this, 'PDF_FAILED', () => 'failed')
  }

  static async archive($doc: any): Promise<any> {
    let $bytes: any, $ref: any, $path: any, $e: any
    if (
      R.same(R.prop($doc, 'pdf_status'), SignupDocuments.PDF_ARCHIVED) &&
      (await SignupDocuments.archived($doc)) != null
    ) {
      return $doc
    }
    try {
      $bytes = R.s(R.call(await SignupDocuments.render($doc), 'getContent', []))
      if (F.strncmp($bytes, '%PDF', 4) !== 0) {
        R.raise(new RuntimeException('المحرّك لم يُخرج ملفّ PDF'))
      }
      $ref = await R.call(
        SignupRequest.query().whereKey(R.prop($doc, 'signup_request_id')),
        'value',
        ['ref']
      )
      $path =
        'signup-requests/' +
        R.s($ref) +
        '/' +
        R.s(R.prop($doc, 'number')) +
        '-r' +
        R.s(await R.prop($doc, 'revision')) +
        '.pdf'
      if (
        !R.t(R.call(Storage.disk('local'), 'put', [$path, $bytes])) ||
        !R.same(R.call(Storage.disk('local'), 'size', [$path]), F.strlen($bytes))
      ) {
        R.raise(new RuntimeException('لم يُكتب الملفُّ على القرص كاملًا'))
      }
      await R.call($doc, 'update', [
        R.m(
          ['pdf_path', $path],
          ['pdf_status', SignupDocuments.PDF_ARCHIVED],
          ['pdf_error', null],
          ['pdf_sha256', F.hash('sha256', $bytes)],
          ['pdf_archived_at', F.now()]
        ),
      ])
    } catch (err: any) {
      err = R.caught(err)
      {
        $e = err
        Log.error(
          'signup document pdf archive failed',
          R.m(
            ['doc', R.prop($doc, 'id')],
            ['number', R.prop($doc, 'number')],
            ['error', R.call($e, 'getMessage', [])]
          )
        )
        await R.call($doc, 'update', [
          R.m(
            ['pdf_status', SignupDocuments.PDF_FAILED],
            ['pdf_error', F.mb_substr(Refusal.message($e), 0, 255)]
          ),
        ])
        await Activity.log(
          'updated',
          'تعذّرت أرشفة ملفّ الوثيقة ' + R.s(R.prop($doc, 'number')) + ' — تُعاد من ملفّ الطلب',
          R.m(
            ['business_id', null],
            ['subject_id', R.prop($doc, 'signup_request_id')],
            ['subject_type', 'signup_request']
          )
        )
      }
    }
    return await R.call($doc, 'fresh', [])
  }

  static async archived($doc: any): Promise<any> {
    let $bytes: any
    if (
      !R.same(R.prop($doc, 'pdf_status'), SignupDocuments.PDF_ARCHIVED) ||
      !R.t(R.prop($doc, 'pdf_path')) ||
      !R.t(await R.call(Storage.disk('local'), 'exists', [R.prop($doc, 'pdf_path')]))
    ) {
      return null
    }
    $bytes = R.s(await R.call(Storage.disk('local'), 'get', [R.prop($doc, 'pdf_path')]))
    return R.prop($doc, 'pdf_sha256') != null &&
      R.t(F.hash_equals(R.prop($doc, 'pdf_sha256'), F.hash('sha256', $bytes)))
      ? $bytes
      : null
  }

  static async find($token: any): Promise<any> {
    let $doc: any
    $token = R.s($token)
    if (F.strlen($token) !== 48 || !R.t(F.ctype_alnum($token))) {
      return null
    }
    $doc = await R.call(
      SignupRequestDocument.query().where('token_hash', F.hash('sha256', $token)),
      'first',
      []
    )
    return R.t($doc) && R.t(SignupDocuments.open($doc)) ? $doc : null
  }

  static async html($doc: any, $with: any = R.l()): Promise<any> {
    let $snap: any, $was: any
    $snap = R.arr(R.prop($doc, 'snapshot'))
    if (R.cmp(R.int(R.at(R.at($snap, 'paper'), 'version') ?? 0), PlatformPaper.VERSION) >= 0) {
      return await PlatformPaper.html($snap, await SignupDocuments.paperDoc($doc), $with)
    }
    $was = R.call(F.app(), 'getLocale', [])
    R.call(F.app(), 'setLocale', [SignupDocuments.languageOf($doc)])
    try {
      return await R.call(
        F.view(
          'pdf.signup-quote',
          R.add(R.m(['doc', $doc], ['snap', R.prop($doc, 'snapshot')]), $with)
        ),
        'render',
        []
      )
    } finally {
      R.call(F.app(), 'setLocale', [$was])
    }
  }

  static languageOf($doc: any): any {
    let $snap: any, $labels: any
    $snap = R.arr(R.prop($doc, 'snapshot'))
    if (F.in_array(R.at($snap, 'language') ?? null, R.l('ar', 'en'), true)) {
      return R.at($snap, 'language')
    }
    $labels = F.implode(
      ' ',
      F.array_map(
        ($l: any): any => R.s(F.is_array($l) ? (R.at($l, 'label') ?? '') : ''),
        R.arr(R.at(R.at($snap, 'quote'), 'limits') ?? R.l())
      )
    )
    return F.trim($labels) !== '' && !R.t(F.preg_match('/\\p{Arabic}/u', $labels)) ? 'en' : 'ar'
  }

  static open($doc: any): any {
    return (
      R.prop($doc, 'token_revoked_at') == null &&
      R.t(R.call(R.prop($doc, 'token_expires_at'), 'isFuture', [])) &&
      R.prop($doc, 'status') === 'issued'
    )
  }

  static async paperDoc($doc: any): Promise<any> {
    let $snap: any, $request: any, $total: any, $paid: any
    $snap = R.arr(R.prop($doc, 'snapshot'))
    $request = await R.prop($doc, 'request')
    $total = R.num(R.at(R.at($snap, 'quote'), 'total') ?? 0)
    $paid = R.prop($request, 'payment_status') === 'paid'
    return R.m(
      ['kind', 'preliminary'],
      ['number', R.prop($doc, 'number')],
      ['language', SignupDocuments.languageOf($doc)],
      ['issued_at', R.at($snap, 'issued_at') ?? null],
      ['due_at', R.at($snap, 'valid_until') ?? null],
      ['status', R.cmp($total, 0) <= 0 ? 'waived' : R.t($paid) ? 'paid' : 'unpaid'],
      ['paid', R.t($paid) ? $total : 0],
      ['remaining', R.t($paid) || R.cmp($total, 0) <= 0 ? 0 : $total],
      ['agreement_number', R.call($request, 'getAttribute', ['agreement_number'], true)],
      ['request_ref', R.prop($request, 'ref')]
    )
  }

  static async render($doc: any): Promise<any> {
    return await Pdf.a4(await SignupDocuments.html($doc), 'quote-' + R.s(R.prop($doc, 'number')))
  }
}
R.register(SignupDocuments)
