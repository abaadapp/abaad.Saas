// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { BoutiquePriceAgreement } from './BoutiquePriceAgreement.js'
import { BoutiqueSwitches } from './BoutiqueSwitches.js'
import { AccountingPolicies } from './AccountingPolicies.js'
import { R, F, Carbon } from '../../render/runtime.js'

export class BoutiquePolicy {
  static fqcn = 'App\\Support\\BoutiquePolicy'
  static get COLLECTED(): any {
    return R.once(this, 'COLLECTED', () => 'collected')
  }

  static async applying(
    $businessId: any,
    $product: any,
    $variantId: any,
    $at: any = null
  ): Promise<any> {
    let $rows: any
    $businessId = R.int($businessId)
    if ($variantId != null) $variantId = R.int($variantId)
    if (
      $product == null ||
      R.prop($product, 'boutique_id') == null ||
      !R.t(await BoutiquePolicy.on($businessId, $at))
    ) {
      return null
    }
    $rows = await BoutiquePolicy.linesOf(
      $businessId,
      R.int(R.prop($product, 'boutique_id')),
      R.int(R.prop($product, 'id'))
    )
    return await BoutiquePolicy.resolve(
      $rows,
      R.call($at ?? F.now(), 'toDateString', []),
      $variantId
    )
  }

  static async lastDays($rows: any): Promise<any> {
    let $out: any, $r: any, $days: any, $next: any
    $out = R.l()
    L1: for (const [, v1] of R.each($rows)) {
      $r = v1
      $days = R.l()
      if (R.prop($r, 'ends_on') != null) {
        $days = R.put($days, [R.NEXT], R.cp(R.call(R.prop($r, 'ends_on'), 'toDateString', [])))
      }
      if ((await R.prop($r, 'ending')) != null) {
        $days = R.put(
          $days,
          [R.NEXT],
          R.cp(
            R.call(
              R.call(
                R.call(R.prop(await R.prop($r, 'ending'), 'effective_on'), 'copy', []),
                'subDay',
                []
              ),
              'toDateString',
              []
            )
          )
        )
      }
      if (R.prop($r, 'ends_on') == null) {
        $next = await R.call(
          R.call(
            R.call($rows, 'filter', [
              (
                ($r: any): any =>
                ($o: any): any =>
                  R.prop($o, 'ends_on') == null &&
                  R.same(
                    R.prop($o, 'variant_id') == null ? null : R.int(R.prop($o, 'variant_id')),
                    R.prop($r, 'variant_id') == null ? null : R.int(R.prop($r, 'variant_id'))
                  ) &&
                  R.cmp(
                    R.call(R.prop($o, 'starts_on'), 'toDateString', []),
                    R.call(R.prop($r, 'starts_on'), 'toDateString', [])
                  ) > 0
              )($r),
            ]),
            'map',
            [($o: any): any => R.call(R.prop($o, 'starts_on'), 'toDateString', [])]
          ),
          'min',
          []
        )
        if ($next != null) {
          $days = R.put(
            $days,
            [R.NEXT],
            R.cp(R.call(R.call(Carbon.parse($next), 'subDay', []), 'toDateString', []))
          )
        }
      }
      $out = R.put($out, [R.prop($r, 'id')], R.cp(R.same($days, R.l()) ? null : F.min(R.cp($days))))
    }
    return $out
  }

  static async linesOf($businessId: any, $boutiqueId: any, $productId: any): Promise<any> {
    $businessId = R.int($businessId)
    $boutiqueId = R.int($boutiqueId)
    $productId = R.int($productId)
    return await R.call(
      R.call(
        R.call(
          R.call(BoutiquePriceAgreement.query().where('business_id', $businessId), 'where', [
            'boutique_id',
            $boutiqueId,
          ]),
          'where',
          ['product_id', $productId]
        ),
        'with',
        ['ending']
      ),
      'get',
      []
    )
  }

  static async on($businessId: any, $at: any = null): Promise<any> {
    let $since: any
    $businessId = R.int($businessId)
    $since = await AccountingPolicies.since($businessId, BoutiqueSwitches.AGREED_PRICE)
    return $since != null && R.t(R.call($since, 'lte', [$at ?? F.now()]))
  }

  static async resolve($rows: any, $day: any, $variantId: any = null): Promise<any> {
    let $last: any
    $day = R.s($day)
    if ($variantId != null) $variantId = R.int($variantId)
    $last = await BoutiquePolicy.lastDays($rows)
    return await R.call(
      R.call(
        R.call($rows, 'filter', [
          ($r: any): any =>
            (R.prop($r, 'variant_id') == null ||
              ($variantId != null && R.same(R.int(R.prop($r, 'variant_id')), $variantId))) &&
            R.cmp(R.call(R.prop($r, 'starts_on'), 'toDateString', []), $day) <= 0 &&
            (R.at($last, R.prop($r, 'id')) == null ||
              R.cmp(R.at($last, R.prop($r, 'id')), $day) >= 0),
        ]),
        'sort',
        [
          ($x: any, $y: any): any =>
            R.cmp(
              R.l(
                R.prop($x, 'variant_id') == null ? 1 : 0,
                R.prop($x, 'ends_on') == null ? 1 : 0,
                R.call(R.prop($y, 'starts_on'), 'toDateString', []),
                R.prop($y, 'id')
              ),
              R.l(
                R.prop($y, 'variant_id') == null ? 1 : 0,
                R.prop($y, 'ends_on') == null ? 1 : 0,
                R.call(R.prop($x, 'starts_on'), 'toDateString', []),
                R.prop($x, 'id')
              )
            ),
        ]
      ),
      'first',
      []
    )
  }
}
R.register(BoutiquePolicy)
