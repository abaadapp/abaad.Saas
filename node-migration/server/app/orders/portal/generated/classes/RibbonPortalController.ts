// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { Controller } from '../../../../website/front/generated/classes/Controller.js'
import { Access } from './Access.js'
import { Texts } from './Texts.js'
import { InvoiceBranding } from './InvoiceBranding.js'
import { RibbonPortal_Account } from './RibbonPortal_Account.js'
import { Business } from '../../../../website/front/generated/classes/Business.js'
import { Storefront } from '../../../../website/front/generated/classes/Storefront.js'
import { SiteTexts } from './SiteTexts.js'
import { RibbonPortal_Paper } from './RibbonPortal_Paper.js'
import { R, F, CookieJar, Invokable } from '../../runtime.js'

export class RibbonPortalController extends Controller {
  static fqcn = 'App\\Http\\Controllers\\Store\\RibbonPortalController'
  static sig: Record<string, string[]> = {
    index: ['*request'],
    login: ['*request'],
    logout: ['*request'],
    data: ['*request'],
    points: ['*request'],
    paper: ['*request', 'kind', 'id'],
    sheet: ['*request', 'kind', 'id'],
    pdf: ['*request', 'kind', 'id'],
    logo: ['*request'],
  }
  static get LANG(): any {
    return R.once(this, 'LANG', () => 'rb_my_lang')
  }

  async business($request: any): Promise<any> {
    return R.int(await R.call(R.prop($request, 'attributes'), 'get', ['portal_business']))
  }

  async customer($request: any): Promise<any> {
    return await R.prop(await R.prop(await this.session($request), 'link'), 'customer')
  }

  async door($request: any): Promise<any> {
    let $response: any
    $response = R.call(F.response(), 'view', [
      'portal.ribbon.door',
      await this.page($request, null),
    ])
    return Access.raw($request) == null
      ? $response
      : R.call($response, 'withCookie', [Access.cookie($request, null)])
  }

  async frame($request: any, $customer: any): Promise<any> {
    let $lang: any
    $lang = this.lang($request, $customer)
    R.call(F.app(), 'setLocale', [$lang])
    return R.m(
      ['lang', $lang],
      ['dir', $lang === 'en' ? 'ltr' : 'rtl'],
      [
        't',
        ($key: any, $with: any = R.l()): any => {
          $key = R.s($key)
          return Texts.say($lang, $key, $with)
        },
      ],
      ['shop', await InvoiceBranding.name(await this.business($request))],
      ['nonce', R.s(await R.call(R.prop($request, 'attributes'), 'get', ['portal_nonce']))],
      ['inSite', false]
    )
  }

  async index($request: any): Promise<any> {
    let $pick: any, $session: any, $customer: any, $frame: any, $account: any
    if (F.in_array(($pick = R.call($request, 'query', ['lang'])), Texts.LANGS, true)) {
      return R.call(R.call(F.redirect(), 'route', ['my.index', R.l(), 303]), 'withCookie', [
        this.langCookie($request, $pick),
      ])
    }
    $session = await this.session($request)
    $customer = await R.prop(await R.prop($session, 'link'), 'customer')
    if ($customer == null) {
      return await this.door($request)
    }
    $frame = await this.page($request, $customer)
    $account = new RibbonPortal_Account($customer, R.at($frame, 'lang'))
    return R.call(
      R.call(F.response(), 'view', [
        'portal.ribbon.account',
        R.add(
          $frame,
          R.m(
            ['summary', await R.call($account, 'summary', [])],
            ['purchases', await R.call($account, 'purchases', [])],
            ['points', await R.call($account, 'points', [])],
            ['rules', await R.call($account, 'rules', [])],
            ['updated', R.call(F.now(), 'format', ['H:i:s'])]
          )
        ),
      ]),
      'withCookie',
      [Access.cookie($request, await Access.held($request, $session))]
    )
  }

  lang($request: any, $customer: any): any {
    let $lang: any
    L1: for (const [, v1] of R.each(
      R.l(R.call($request, 'cookie', [RibbonPortalController.LANG]), R.prop($customer, 'language'))
    )) {
      $lang = v1
      if (F.in_array($lang, Texts.LANGS, true)) {
        return $lang
      }
    }
    return 'ar'
  }

  langCookie($request: any, $lang: any): any {
    $lang = R.s($lang)
    return CookieJar.make(
      RibbonPortalController.LANG,
      $lang,
      60 * 24 * 365,
      '/my',
      null,
      R.t(R.call($request, 'isSecure', [])) || R.t(R.call(F.app(), 'isProduction', [])),
      true,
      false,
      'lax'
    )
  }

  async page($request: any, $customer: any): Promise<any> {
    let $frame: any, $business: any, $chrome: any
    $frame = await this.frame($request, $customer)
    $business = await Business.query().find(await this.business($request))
    if (
      $business == null ||
      !R.t(await Storefront.serving($business)) ||
      !R.same(await Storefront.serves($business), Storefront.SERVES_THEME)
    ) {
      return $frame
    }
    $chrome = await R.call(
      F.app('App\\Http\\Controllers\\Store\\RibbonController'),
      'portalChrome',
      [$business, R.at($frame, 'lang')]
    )
    return R.add(
      R.add(
        R.m(
          ['t', Invokable.of(new SiteTexts(R.at($chrome, 't'), R.at($frame, 'lang')))],
          ['inSite', true],
          ['cspNonce', R.at($frame, 'nonce')],
          ['portalCurrent', true]
        ),
        $frame
      ),
      $chrome
    )
  }

  async paper($request: any, $kind: any, $id: any): Promise<any> {
    let $pick: any, $customer: any, $document: any
    $kind = R.s($kind)
    $id = R.int($id)
    if (F.in_array(($pick = R.call($request, 'query', ['lang'])), Texts.LANGS, true)) {
      return R.call(R.call(F.redirect(), 'to', [R.call($request, 'url', []), 303]), 'withCookie', [
        this.langCookie($request, $pick),
      ])
    }
    $customer = await this.customer($request)
    if ($customer == null) {
      return R.call(F.redirect(), 'route', ['my.index', R.l(), 303])
    }
    $document = await RibbonPortal_Paper.find($customer, $kind, $id)
    F.abort_if($document == null, 404)
    return R.call(F.response(), 'view', [
      'portal.ribbon.paper',
      R.add(
        await this.page($request, $customer),
        R.m(['kind', $kind], ['id', $id], ['number', RibbonPortal_Paper.number($document)])
      ),
    ])
  }

  async session($request: any): Promise<any> {
    return await Access.session(await this.business($request), $request)
  }
}
R.register(RibbonPortalController)
