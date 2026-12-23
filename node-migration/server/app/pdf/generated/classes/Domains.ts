// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Business } from './Business.js'
import { Storefront } from './Storefront.js'
import { WebsiteDomain } from './WebsiteDomain.js'
import { R, F } from '../../runtime/index.js'

export class Domains {
  static fqcn = 'App\\Support\\Website\\Domains'
  static get CUSTOM(): any {
    return R.once(this, 'CUSTOM', () => 'custom')
  }
  static get ACTIVE(): any {
    return R.once(this, 'ACTIVE', () => 'active')
  }
  static get VERIFYING(): any {
    return R.once(this, 'VERIFYING', () => 'verifying')
  }
  static get FAILED(): any {
    return R.once(this, 'FAILED', () => 'failed')
  }

  static async canonical($businessId: any, $slug: any = null): Promise<any> {
    let $custom: any, $pinned: any
    $businessId = R.int($businessId)
    if ($slug != null) $slug = R.s($slug)
    $custom = await Domains.custom($businessId)
    if (
      R.t($custom) &&
      R.t(R.call($custom, 'isActive', [])) &&
      R.t(F.config('storefront.custom_domains'))
    ) {
      return R.call($custom, 'url', [])
    }
    if (($pinned = await Domains.pinnedLabel($businessId)) != null) {
      return 'https://' + R.s(Domains.platformHost($pinned))
    }
    if ($slug == null) {
      $slug = await R.call(Business.query().whereKey($businessId), 'value', ['site_slug'])
    }
    $slug = F.is_string($slug) ? F.trim($slug) : ''
    if ($slug === '') {
      return null
    }
    return R.t(F.config('storefront.subdomains'))
      ? 'https://' + R.s(Domains.platformHost($slug))
      : Storefront.fallbackUrl($slug)
  }

  static async custom($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    return await R.call(
      R.call(WebsiteDomain.query().where('business_id', $businessId), 'where', [
        'type',
        Domains.CUSTOM,
      ]),
      'first',
      []
    )
  }

  static movedShops(): any {
    let $shops: any, $id: any, $slug: any, $clean: any
    $shops = R.l()
    L1: for (const [k1, v1] of R.each(R.arr(F.config('storefront.subdomain_businesses', R.l())))) {
      $id = k1
      $slug = v1
      $clean = F.is_string($slug) ? Storefront.slug($slug) : null
      if (R.t(F.is_int($id)) && R.cmp($id, 0) > 0 && $clean != null) {
        $shops = R.put($shops, [$id], R.cp($clean))
      }
    }
    return $shops
  }

  static async pinHolds($businessId: any, $label: any): Promise<any> {
    let $ids: any
    $businessId = R.int($businessId)
    $label = R.s($label)
    $ids = R.call(
      R.call(
        await R.call(
          R.call(R.call(Business.query(), 'whereKey', [$businessId]), 'orWhere', [
            'site_slug',
            $label,
          ]),
          'pluck',
          ['id']
        ),
        'map',
        [($id: any): any => R.int($id)]
      ),
      'all',
      []
    )
    return R.same($ids, R.l($businessId))
  }

  static async pinnedLabel($businessId: any): Promise<any> {
    let $label: any
    $businessId = R.int($businessId)
    $label = R.at(Domains.movedShops(), $businessId) ?? null
    return $label != null && R.t(await Domains.pinHolds($businessId, $label)) ? $label : null
  }

  static platformHost($slug: any): any {
    if ($slug != null) $slug = R.s($slug)
    $slug = F.mb_strtolower(F.trim(R.s($slug)))
    return $slug !== '' ? R.s($slug) + '.' + R.s(Storefront.domain()) : null
  }
}
R.register(Domains)
