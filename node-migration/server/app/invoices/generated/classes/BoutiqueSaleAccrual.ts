// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { JournalEntry } from './JournalEntry.js'
import { Boutique } from './Boutique.js'
import { R, F } from '../../render/runtime.js'

export class BoutiqueSaleAccrual {
  static fqcn = 'App\\Support\\BoutiqueSaleAccrual'
  static get SOURCE(): any {
    return R.once(this, 'SOURCE', () => 'حصة بوتيك يوم البيع')
  }
  static get SOLD_BY_BOUTIQUE(): any {
    return R.once(this, 'SOLD_BY_BOUTIQUE', () => 'boutique')
  }

  static async accountOf(
    $businessId: any,
    $orderId: any,
    $itemId: any,
    $name: any = null
  ): Promise<any> {
    let $line: any
    $businessId = R.int($businessId)
    $orderId = R.int($orderId)
    if ($itemId != null) $itemId = R.int($itemId)
    if ($name != null) $name = R.s($name)
    $line = await R.call(
      R.call(
        await R.call(
          await R.call(
            R.call(
              R.call(
                R.call(
                  R.call(
                    R.call(
                      R.call(
                        R.call(JournalEntry.query().where('business_id', $businessId), 'where', [
                          'sourceable_type',
                          'App\\Models\\Order',
                        ]),
                        'where',
                        ['sourceable_id', $orderId]
                      ),
                      'where',
                      ['source', BoutiqueSaleAccrual.SOURCE]
                    ),
                    'where',
                    ['posted', true]
                  ),
                  'whereNull',
                  ['reverses_id']
                ),
                'whereNull',
                ['reversed_at']
              ),
              'orderBy',
              ['id']
            ),
            'get',
            []
          ),
          'map',
          [
            async ($e: any) =>
              await R.call(
                await R.call(
                  R.call(R.call(R.call($e, 'lines', []), 'where', ['debit', '>', 0]), 'with', [
                    'account',
                  ]),
                  'get',
                  []
                ),
                'first',
                [
                  ($l: any): any =>
                    $itemId != null
                      ? F.str_ends_with(R.s(R.prop($l, 'memo')), BoutiqueSaleAccrual.tag($itemId))
                      : $name != null &&
                        F.str_starts_with(R.s(R.prop($l, 'memo')), R.s($name) + ' · oi:'),
                ]
              ),
          ]
        ),
        'filter',
        []
      ),
      'first',
      []
    )
    return await R.prop($line, 'account')
  }

  static async decide($boutique: any, $at: any = null): Promise<any> {
    let _t1: any
    if (
      $boutique == null ||
      R.same(R.prop($boutique, 'sold_in_name'), BoutiqueSaleAccrual.SOLD_BY_BOUTIQUE)
    ) {
      return null
    }
    return (
      (_t1 = await R.call($boutique, 'classAt', [$at])),
      R.same(_t1, Boutique.CLASS_AGENT)
        ? R.m(['account', 'boutique_shares'], ['class', Boutique.CLASS_AGENT])
        : R.same(_t1, Boutique.CLASS_PRINCIPAL)
          ? R.m(['account', 'consigned_cogs'], ['class', Boutique.CLASS_PRINCIPAL])
          : null
    )
  }

  static tag($itemId: any): any {
    $itemId = R.int($itemId)
    return ' · oi:' + R.s($itemId)
  }
}
R.register(BoutiqueSaleAccrual)
