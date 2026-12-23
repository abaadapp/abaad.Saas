// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { RecipeItem } from './RecipeItem.js'
import { R } from '../../render/runtime.js'

export class Recipe {
  static fqcn = 'App\\Support\\Recipe'

  static async forLine($product: any, $variant: any = null, $preloaded: any = null): Promise<any> {
    let $rows: any, $own: any
    $rows =
      $preloaded ??
      (await R.call(
        R.call(
          R.call(RecipeItem.query().where('product_id', R.prop($product, 'id')), 'orderBy', [
            'sort_order',
          ]),
          'orderBy',
          ['id']
        ),
        'get',
        []
      ))
    if (R.t($variant)) {
      $own = R.call($rows, 'where', ['variant_id', R.prop($variant, 'id')])
      if (R.t(R.call($own, 'isNotEmpty', []))) {
        return R.call($own, 'values', [])
      }
    }
    return R.call(R.call($rows, 'whereNull', ['variant_id']), 'values', [])
  }

  static async has($product: any, $variant: any = null, $preloaded: any = null): Promise<any> {
    return R.call(await Recipe.forLine($product, $variant, $preloaded), 'isNotEmpty', [])
  }
}
R.register(Recipe)
