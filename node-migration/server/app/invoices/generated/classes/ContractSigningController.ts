// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { PlatformDocuments } from './PlatformDocuments.js'
import { UnifiedAgreement } from './UnifiedAgreement.js'
import { PlatformDocument } from './PlatformDocument.js'
import { DocumentForms } from './DocumentForms.js'
import { Refusal } from './Refusal.js'
import { R, F, Validator, Str } from '../../render/runtime.js'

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

  async sign($request: any, $token: any): Promise<any> {
    let $doc: any,
      $json: any,
      $page: any,
      $validator: any,
      $keep: any,
      $data: any,
      $copyKey: any,
      $e: any,
      _t1: any,
      $copy: any
    $token = R.s($token)
    $doc = await this.find($token)
    $json = R.call($request, 'expectsJson', [])
    $page = F.route('documents.sign', $token)
    $validator = Validator.make(
      R.call($request, 'all', []),
      R.m(
        ['client', R.l('nullable', 'array')],
        ['client.*', R.l('nullable', 'string', 'max:190')],
        ['answers', R.l('nullable', 'array')],
        [
          'signer_role',
          R.l(R.prop($doc, 'kind') != null ? 'required' : 'nullable', 'string', 'max:120'),
        ],
        ['agree', R.l('accepted')],
        [
          'signature',
          R.l(
            'required',
            'string',
            'max:' + R.s(R.int(R.num(PlatformDocuments.MAX_SIGNATURE_BYTES) * 1.4))
          ),
        ]
      ),
      R.m(
        ['agree.accepted', F.__('وافق على الشروط والأحكام')],
        ['signature.required', F.__('أضف توقيعك.')],
        ['signer_role.required', F.__('اكتب صفتك في الشركة.')]
      ),
      R.m(
        ['client', F.__('بيانات العميل')],
        ['answers', F.__('إجابات النموذج')],
        ['agree', F.__('الموافقة')],
        ['signature', F.__('التوقيع')]
      )
    )
    $keep = R.call($request, 'except', [R.l('signature')])
    if (R.t(await R.call($validator, 'fails', []))) {
      return R.t($json)
        ? R.call(F.response(), 'json', [
            R.m(['message', await R.call(R.call($validator, 'errors', []), 'first', [])]),
            422,
          ])
        : R.call(R.call(F.back(), 'withInput', [$keep]), 'withErrors', [$validator])
    }
    $data = R.call($validator, 'validated', [])
    $copyKey = Str.random(40)
    try {
      await PlatformDocuments.sign(
        $doc,
        R.at($data, 'client') ?? R.l(),
        R.at($data, 'signature'),
        R.call($request, 'ip', []),
        R.call($request, 'userAgent', []),
        $copyKey,
        R.at($data, 'answers') ?? R.l(),
        R.at($data, 'signer_role') ?? null
      )
    } catch (err: any) {
      if (R.isA(err, 'App\\Support\\AlreadySigned')) {
        $e = err
        return R.t($json)
          ? R.call(F.response(), 'json', [
              R.m(['message', R.call($e, 'getMessage', [])], ['redirect', $page]),
              409,
            ])
          : R.call(R.call(F.back(), 'withInput', [$keep]), 'withErrors', [
              R.m(['sign', R.call($e, 'getMessage', [])]),
            ])
      } else if (R.isA(err, 'RuntimeException')) {
        $e = err
        return R.t($json)
          ? R.call(F.response(), 'json', [R.m(['message', Refusal.message($e)]), 422])
          : R.call(R.call(F.back(), 'withInput', [$keep]), 'withErrors', [
              R.m(['sign', Refusal.message($e)]),
            ])
      } else throw err
    }
    R.call(F.session(), 'flash', ['done', true])
    $copy = F.cookie(
      PlatformDocument.COPY_COOKIE,
      $copyKey,
      R.num(PlatformDocument.COPY_DAYS) * 24 * 60,
      R.t((_t1 = F.parse_url($page, 5))) ? _t1 : '/',
      null,
      R.call($request, 'isSecure', []),
      true,
      false,
      'lax'
    )
    return R.call(
      R.t($json)
        ? R.call(F.response(), 'json', [R.m(['ok', true], ['redirect', $page])])
        : F.redirect($page),
      'withCookie',
      [$copy]
    )
  }
}
R.register(ContractSigningController)
