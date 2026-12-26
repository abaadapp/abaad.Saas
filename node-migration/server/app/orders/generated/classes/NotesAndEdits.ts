// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { ProductVariant } from '../../../invoices/generated/classes/ProductVariant.js'
import { ProductAddons } from './ProductAddons.js'
import { Addon } from '../../../invoices/generated/classes/Addon.js'
import { Demo } from './Demo.js'
import { SalesChannel } from '../../../invoices/generated/classes/SalesChannel.js'
import { SaleLines } from './SaleLines.js'
import { Product } from '../../../invoices/generated/classes/Product.js'
import { R, F } from '../../render/runtime.js'
import { NotesAndEdits as Base } from '../../../invoices/generated/classes/NotesAndEdits.js'
import { extend } from '../../render/extend.js'

export const NotesAndEdits: any = extend(
  Base,
  class extends (Base as any) {
    static get PRODUCT_NOTE_MAX(): any {
      return R.once(this, 'PRODUCT_NOTE_MAX', () => 500)
    }

    static async catalog($businessId: any, $channel: any = null): Promise<any> {
      let $variants: any, $addonMap: any, $allAddons: any
      $businessId = R.int($businessId)
      if ($channel != null) $channel = R.s($channel)
      $variants = R.call(
        await R.call(
          R.call(
            R.call(
              R.call(ProductVariant.query().where('business_id', $businessId), 'where', [
                'active',
                true,
              ]),
              'orderBy',
              ['sort_order']
            ),
            'orderBy',
            ['id']
          ),
          'get',
          []
        ),
        'groupBy',
        ['product_id']
      )
      $addonMap = await ProductAddons.map($businessId)
      $allAddons = await R.call(
        R.call(Addon.query().where('business_id', $businessId), 'orderBy', ['id']),
        'get',
        []
      )
      return R.call(
        R.call(
          await R.call(
            await R.call(
              R.call(
                R.call(
                  R.call(
                    R.call(Product.query().where('business_id', $businessId), 'where', [
                      'active',
                      true,
                    ]),
                    'when',
                    [
                      R.same($channel, SalesChannel.POS),
                      ($q: any): any => R.call($q, 'where', ['pos_enabled', true]),
                    ]
                  ),
                  'where',
                  [
                    ($q: any): any =>
                      R.call(R.call($q, 'whereNull', ['is_gift_card']), 'orWhere', [
                        'is_gift_card',
                        false,
                      ]),
                  ]
                ),
                'orderBy',
                ['name']
              ),
              'get',
              []
            ),
            'map',
            [
              async ($p: any) =>
                R.m(
                  ['id', R.int(R.prop($p, 'id'))],
                  ['name', Demo.ln(R.prop($p, 'name'), R.prop($p, 'name_en'))],
                  ['price', R.num(R.call($p, 'sellingPrice', []))],
                  [
                    'variants',
                    R.call(
                      R.call(
                        R.call(R.at($variants, R.prop($p, 'id')) ?? F.collect(), 'map', [
                          ($v: any): any =>
                            R.m(
                              ['id', R.int(R.prop($v, 'id'))],
                              ['name', Demo.ln(R.prop($v, 'name'), R.prop($v, 'name_en'))],
                              ['price', R.num(R.prop($v, 'price'))]
                            ),
                        ]),
                        'values',
                        []
                      ),
                      'all',
                      []
                    ),
                  ],
                  [
                    'addons',
                    R.call(
                      R.call(
                        R.call(
                          await ProductAddons.for(
                            $p,
                            $allAddons,
                            $addonMap,
                            R.same($channel, SalesChannel.POS) ? SaleLines.POS : null
                          ),
                          'map',
                          [
                            ($a: any): any =>
                              R.m(
                                ['id', R.int(R.prop($a, 'id'))],
                                ['name', Demo.ln(R.prop($a, 'name'), R.prop($a, 'name_en'))],
                                ['price', R.num(R.prop($a, 'price'))]
                              ),
                          ]
                        ),
                        'values',
                        []
                      ),
                      'all',
                      []
                    ),
                  ]
                ),
            ]
          ),
          'values',
          []
        ),
        'all',
        []
      )
    }

    static async screen(
      $businessId: any,
      $mayEdit: any,
      $sameDay: any,
      $cancelled: any = false,
      $channel: any = null
    ): Promise<any> {
      let $lines: any
      $businessId = R.int($businessId)
      $mayEdit = R.t($mayEdit)
      $sameDay = R.t($sameDay)
      $cancelled = R.t($cancelled)
      if ($channel != null) $channel = R.s($channel)
      if (!R.t(await NotesAndEdits.on($businessId))) {
        return null
      }
      $lines = R.t($mayEdit) && R.t($sameDay) && !R.t($cancelled)
      return R.m(
        ['lines', $lines],
        ['notes', R.t($mayEdit) && !R.t($cancelled)],
        ['catalog', R.t($lines) ? await NotesAndEdits.catalog($businessId, $channel) : R.l()]
      )
    }
  }
)
