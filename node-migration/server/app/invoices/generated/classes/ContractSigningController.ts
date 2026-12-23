// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { PlatformDocuments } from './PlatformDocuments.js'
import { UnifiedAgreement } from './UnifiedAgreement.js'
import { PlatformDocument } from './PlatformDocument.js'
import { DocumentForms } from './DocumentForms.js'
import { R, F } from '../../render/runtime.js'

export class ContractSigningController extends Controller {
  static fqcn = 'App\\Http\\Controllers\\ContractSigningController'

  async find($token: any): Promise<any> {
    let $doc: any
    $token = R.s($token)
    $doc = await PlatformDocuments.findByToken($token)
    F.abort_if($doc == null, 404)
    if (R.prop($doc, 'kind') != null) {
      await UnifiedAgreement.cancelIfSuperseded($doc)
    }
    return $doc
  }

  async pdf($request: any, $token: any): Promise<any> {
    let $doc: any, $paper: any
    $token = R.s($token)
    $doc = await this.find($token)
    F.abort_unless(
      R.call($doc, 'holdsCopy', [R.call($request, 'cookie', [PlatformDocument.COPY_COOKIE])]),
      404
    )
    $paper = await PlatformDocuments.paper($doc)
    R.call(R.prop($paper, 'headers'), 'set', ['Cache-Control', 'no-store, private'])
    return $paper
  }

  async show($request: any, $token: any): Promise<any> {
    let $doc: any, $readable: any, _t1: any, $form: any
    $token = R.s($token)
    $doc = await this.find($token)
    if (
      R.prop($doc, 'viewed_at') == null &&
      R.same(R.prop($doc, 'status'), PlatformDocument.SENT)
    ) {
      await R.call(
        R.call(PlatformDocument.query().whereKey(R.prop($doc, 'id')), 'whereNull', ['viewed_at']),
        'update',
        [R.m(['viewed_at', F.now()])]
      )
    }
    $readable = R.call($doc, 'readable', [
      R.call($request, 'cookie', [PlatformDocument.COPY_COOKIE]),
    ])
    $form = R.t((_t1 = R.prop($doc, 'form'))) ? _t1 : null
    if (R.prop($doc, 'kind') != null) {
      R.call(F.app(), 'setLocale', [R.prop($doc, 'language') === 'en' ? 'en' : 'ar'])
      return R.call(
        R.call(
          R.call(F.response(), 'view', [
            'public.sign-agreement',
            R.m(
              ['doc', $doc],
              ['token', $token],
              ['readable', $readable],
              ['provider', PlatformDocuments.providerOf($doc)],
              ['consent', await UnifiedAgreement.consent(R.s(R.prop($doc, 'language')))],
              [
                'signature',
                R.t($readable) && R.same(R.prop($doc, 'status'), PlatformDocument.SIGNED)
                  ? await PlatformDocuments.signatureDataUri($doc)
                  : null,
              ],
              [
                'intact',
                R.same(R.prop($doc, 'status'), PlatformDocument.SIGNED)
                  ? await PlatformDocuments.intact($doc)
                  : null,
              ]
            ),
          ]),
          'header',
          ['Cache-Control', 'no-store, private']
        ),
        'header',
        ['X-Robots-Tag', 'noindex, nofollow']
      )
    }
    return R.call(
      R.call(F.response(), 'view', [
        'public.sign',
        R.m(
          ['doc', $doc],
          ['token', $token],
          ['readable', $readable],
          ['provider', PlatformDocuments.providerOf($doc)],
          ['fields', PlatformDocuments.FIELDS],
          ['consent', PlatformDocuments.CONSENT],
          [
            'signature',
            R.t($readable) && R.same(R.prop($doc, 'status'), PlatformDocument.SIGNED)
              ? await PlatformDocuments.signatureDataUri($doc)
              : null,
          ],
          ['form', R.t($readable) ? $form : null],
          ['team', R.prop($doc, 'team') ?? R.l()],
          [
            'answers',
            R.same(R.prop($doc, 'status'), PlatformDocument.SIGNED)
              ? (R.prop($doc, 'answers') ?? R.l())
              : F.array_replace(
                  DocumentForms.prefill($form, R.prop($doc, 'client') ?? R.l()),
                  R.arr(F.old('answers', R.l()))
                ),
          ],
          ['asksClient', DocumentForms.asksClient($form)],
          ['amountInForm', DocumentForms.showsAmount($form)]
        ),
      ]),
      'header',
      ['Cache-Control', 'no-store, private']
    )
  }
}
R.register(ContractSigningController)
