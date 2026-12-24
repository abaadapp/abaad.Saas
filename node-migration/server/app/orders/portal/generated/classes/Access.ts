// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { CustomerPortalSession } from './CustomerPortalSession.js'
import { Portal } from '../../../../website/front/generated/classes/Portal.js'
import { CustomerPortalLink } from './CustomerPortalLink.js'
import { Digits } from '../../../../website/front/generated/classes/Digits.js'
import { WhatsAppPhone } from '../../../../website/front/generated/classes/WhatsAppPhone.js'
import { R, F, Cookie } from '../../runtime.js'

export class Access {
  static fqcn = 'App\\Support\\RibbonPortal\\Access'
  static get DAYS(): any {
    return R.once(this, 'DAYS', () => 90)
  }
  static get COOKIE(): any {
    return R.once(this, 'COOKIE', () => 'rb_my')
  }
  static get REVOKED_CUSTOMER(): any {
    return R.once(this, 'REVOKED_CUSTOMER', () => 'customer_gone')
  }
  static get REVOKED_PHONE(): any {
    return R.once(this, 'REVOKED_PHONE', () => 'phone_changed')
  }
  static get LATE(): any {
    return R.once(this, 'LATE', () => 'stopped')
  }
  static get STOPPED(): any {
    return R.once(this, 'STOPPED', () => 'staff')
  }

  static async close($link: any, $by: any, $why: any): Promise<any> {
    $why = R.s($why)
    await R.call(
      R.call($link, 'forceFill', [
        R.m(['revoked_at', F.now()], ['revoked_by', R.prop($by, 'id')], ['revoked_why', $why]),
      ]),
      'save',
      []
    )
    await R.call(
      R.call(CustomerPortalSession.query().where('link_id', R.prop($link, 'id')), 'whereNull', [
        'revoked_at',
      ]),
      'update',
      [R.m(['revoked_at', F.now()], ['updated_at', F.now()])]
    )
  }

  static cookie($request: any, $raw: any): any {
    if ($raw != null) $raw = R.s($raw)
    return Cookie.create(
      Access.name($request),
      R.s($raw),
      $raw == null ? 1 : R.call(F.now(), 'addDays', [Access.DAYS]),
      R.t(Access.secure($request)) ? '/' : '/' + R.s(Portal.PATH),
      null,
      Access.secure($request),
      true,
      false,
      Cookie.SAMESITE_LAX
    )
  }

  static hash($value: any): any {
    if ($value != null) $value = R.s($value)
    return F.hash('sha256', R.s($value))
  }

  static async held($request: any, $session: any): Promise<any> {
    return await R.call(
      F.collect(R.l(Access.raw($request), Access.read($request, Access.COOKIE))),
      'first',
      [
        ($raw: any): any => {
          if ($raw != null) $raw = R.s($raw)
          return (
            $raw != null && R.t(F.hash_equals(R.prop($session, 'token_hash'), Access.hash($raw)))
          )
        },
      ]
    )
  }

  static links($customer: any): any {
    return R.call(
      R.call(CustomerPortalLink.query(), 'where', [
        'business_id',
        R.prop($customer, 'business_id'),
      ]),
      'where',
      ['customer_id', R.prop($customer, 'id')]
    )
  }

  static name($request: any): any {
    return R.s(R.t(Access.secure($request)) ? '__Host-' : '') + R.s(Access.COOKIE)
  }

  static normalize($raw: any): any {
    $raw = R.s($raw)
    return WhatsAppPhone.normalize(Digits.western($raw))
  }

  static phone($customer: any): any {
    return Access.normalize(Access.shown($customer))
  }

  static phoneHash($normalized: any): any {
    $normalized = R.s($normalized)
    return F.hash_hmac('sha256', 'phone|' + R.s($normalized), Access.secret())
  }

  static raw($request: any): any {
    return Access.read($request, Access.name($request))
  }

  static read($request: any, $name: any): any {
    let $raw: any
    $name = R.s($name)
    $raw = R.call($request, 'cookie', [$name])
    return F.is_string($raw) && R.t(F.preg_match('/^[a-f0-9]{64}$/', $raw)) ? $raw : null
  }

  static secret(): any {
    return F.hash_hmac('sha256', 'ribbon-customer-portal', R.s(F.config('app.key')), true)
  }

  static secure($request: any): any {
    return R.t(R.call($request, 'isSecure', [])) || R.t(R.call(F.app(), 'isProduction', []))
  }

  static async session($businessId: any, $request: any): Promise<any> {
    let $raw: any, $session: any
    $businessId = R.int($businessId)
    L1: for (const [, v1] of R.each(
      F.array_unique(R.l(Access.raw($request), Access.read($request, Access.COOKIE)))
    )) {
      $raw = v1
      $session =
        $raw == null
          ? null
          : await R.call(
              R.call(
                R.call(
                  R.call(
                    R.call(CustomerPortalSession.query().with('link.customer'), 'where', [
                      'token_hash',
                      Access.hash($raw),
                    ]),
                    'where',
                    ['business_id', $businessId]
                  ),
                  'whereNull',
                  ['revoked_at']
                ),
                'where',
                ['expires_at', '>', F.now()]
              ),
              'first',
              []
            )
      if (
        R.t($session) &&
        R.t(await R.prop($session, 'link')) &&
        R.same(
          R.int(R.prop(await R.prop($session, 'link'), 'customer_id')),
          R.int(R.prop($session, 'customer_id'))
        ) &&
        R.t(await Access.stands(await R.prop($session, 'link')))
      ) {
        return await Access.visited($session)
      }
    }
    return null
  }

  static shown($customer: any): any {
    return R.s(
      F.filled(R.prop($customer, 'phone'))
        ? R.prop($customer, 'phone')
        : R.prop($customer, 'contact_phone')
    )
  }

  static async stands($link: any): Promise<any> {
    let $customer: any, $why: any
    if (R.prop($link, 'revoked_at') != null) {
      return false
    }
    $customer = await R.prop($link, 'customer')
    $why =
      $customer == null ||
      !R.same(R.int(R.prop($customer, 'business_id')), R.int(R.prop($link, 'business_id')))
        ? Access.REVOKED_CUSTOMER
        : !R.t(
              F.hash_equals(
                R.prop($link, 'phone_hash'),
                Access.phoneHash(R.s(Access.phone($customer)))
              )
            )
          ? Access.REVOKED_PHONE
          : R.t(await Access.stopped($customer))
            ? Access.LATE
            : null
    if ($why != null) {
      await Access.close($link, null, $why)
      return false
    }
    return true
  }

  static async stopped($customer: any): Promise<any> {
    return await R.call(
      R.call(Access.links($customer), 'where', ['revoked_why', Access.STOPPED]),
      'exists',
      []
    )
  }

  static async visited($session: any): Promise<any> {
    if (
      R.prop($session, 'last_seen_at') == null ||
      R.t(R.call(R.prop($session, 'last_seen_at'), 'lt', [R.call(F.now(), 'subHour', [])]))
    ) {
      await R.call(
        R.call($session, 'forceFill', [
          R.m(['last_seen_at', F.now()], ['expires_at', R.call(F.now(), 'addDays', [Access.DAYS])]),
        ]),
        'save',
        []
      )
      await R.call(
        R.call(await R.prop($session, 'link'), 'forceFill', [R.m(['last_used_at', F.now()])]),
        'save',
        []
      )
    }
    return $session
  }
}
R.register(Access)
