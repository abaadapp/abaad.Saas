// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Demo } from './Demo.js'
import { Business } from './Business.js'
import { Boutiques } from './Boutiques.js'
import { Product } from './Product.js'
import { ListFilters } from './ListFilters.js'
import { Search } from './Search.js'
import { Sort } from './Sort.js'
import { CategoryName } from './CategoryName.js'
import { ImageVariants } from './ImageVariants.js'
import { WebsiteSoldOut } from './WebsiteSoldOut.js'
import { R, F } from '../../render/runtime.js'

export class ProductsList {
  static fqcn = 'App\\Support\\Lists\\ProductsList'
  static get SORTS(): any {
    return R.once(this, 'SORTS', () =>
      R.m(
        ['name', 'name'],
        ['price', 'price'],
        ['cost', 'cost'],
        ['qty', 'quantity'],
        ['active', 'active']
      )
    )
  }

  static async bid(): Promise<any> {
    return R.prop(R.call(F.auth(), 'user', []), 'business_id') ?? (await Demo.bid())
  }

  static async boutiques(): Promise<any> {
    return await Boutiques.options(await Business.query().find(await ProductsList.bid()))
  }

  static async query($request: any, $boutiques: any = null): Promise<any> {
    let $q: any
    $boutiques ??= await ProductsList.boutiques()
    $q = R.call(
      R.call(Product.query().where('business_id', await ProductsList.bid()), 'with', ['category']),
      'when',
      [
        !R.same($boutiques, R.l()),
        ($w: any): any => R.call($w, 'with', ['boutique:id,name,name_en']),
      ]
    )
    await ListFilters.products($q, $request)
    await Sort.apply($q, $request, ProductsList.SORTS, ($w: any): any =>
      R.call(
        Search.rank($w, R.l('sku', 'barcode'), R.l('name', 'name_en'), Search.term($request)),
        'orderByDesc',
        ['id']
      )
    )
    R.call($q, 'orderByDesc', ['id'])
    return $q
  }

  static async row($p: any, $boutiques: any): Promise<any> {
    return R.m(
      ['id', R.prop($p, 'id')],
      ['name', R.prop($p, 'name')],
      ['cat', R.prop(await R.prop($p, 'category'), 'name') ?? '—'],
      ['label', Demo.ln(R.prop($p, 'name'), R.prop($p, 'name_en'))],
      [
        'cat_label',
        R.t(await R.prop($p, 'category'))
          ? CategoryName.display(
              R.prop(await R.prop($p, 'category'), 'name'),
              R.prop(await R.prop($p, 'category'), 'name_en'),
              R.call(F.app(), 'getLocale', [])
            )
          : '—',
      ],
      ['price', R.num(R.prop($p, 'price'))],
      ['cost', R.num(R.prop($p, 'cost'))],
      ['qty', R.prop($p, 'quantity')],
      ['sku', R.prop($p, 'sku')],
      ['barcode', R.prop($p, 'barcode')],
      ['image', ImageVariants.url(R.call($p, 'getRawOriginal', ['image']), ImageVariants.THUMB)],
      ['stock_status', R.prop($p, 'stock_status')],
      ['active', R.t(R.prop($p, 'active'))],
      ['pos_enabled', R.t(R.prop($p, 'pos_enabled') ?? true)],
      ['published', R.t(R.prop($p, 'published') ?? true)],
      ['website_sold_out', WebsiteSoldOut.of($p)],
      ['alert', R.prop($p, 'alert_qty')],
      ['tax', R.num(R.prop($p, 'tax'))],
      ['discount', R.num(R.prop($p, 'discount'))],
      ['tracks_stock', R.call($p, 'tracksStock', [])],
      R.spread(
        !R.same($boutiques, R.l())
          ? R.m(['boutique', R.call(await R.prop($p, 'boutique'), 'label', [], true)])
          : R.l()
      )
    )
  }

  static async rows($request: any): Promise<any> {
    let $boutiques: any
    $boutiques = await ProductsList.boutiques()
    return R.call(
      await R.call(await R.call(await ProductsList.query($request, $boutiques), 'get', []), 'map', [
        async ($p: any) => await ProductsList.row($p, $boutiques),
      ]),
      'all',
      []
    )
  }
}
R.register(ProductsList)
