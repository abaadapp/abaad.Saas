// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { RecipeItem } from './RecipeItem.js'
import { Product } from './Product.js'
import { R, F } from '../../render/runtime.js'

export class Recipe {
  static fqcn = 'App\\Support\\Recipe'

  static async consumptionFor(
    $product: any,
    $variant: any,
    $qty: any,
    $preloaded: any = null
  ): Promise<any> {
    let $out: any, $row: any, $id: any
    $qty = R.int($qty)
    $out = R.l()
    L1: for (const [, v1] of R.each(await Recipe.forLine($product, $variant, $preloaded))) {
      $row = v1
      $id = R.int(R.prop($row, 'component_product_id'))
      $out = R.put(
        $out,
        [$id],
        R.cp(
          R.add(R.at($out, $id) ?? 0, R.num(R.call($row, 'effectiveQuantity', [])) * R.num($qty))
        )
      )
    }
    return $out
  }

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

  static async unitCost(
    $product: any,
    $variant: any = null,
    $preloaded: any = null,
    $costs: any = null
  ): Promise<any> {
    let $rows: any
    $rows = await Recipe.forLine($product, $variant, $preloaded)
    if (R.t(R.call($rows, 'isEmpty', []))) {
      return 0
    }
    if ($costs == null) {
      $costs = R.call(
        R.call(
          await R.call(
            Product.query().whereIn(
              'id',
              R.call(await R.call($rows, 'pluck', ['component_product_id']), 'unique', [])
            ),
            'pluck',
            ['cost', 'id']
          ),
          'map',
          [($c: any): any => R.num($c)]
        ),
        'all',
        []
      )
    }
    return F.round(
      await R.call($rows, 'sum', [
        ($r: any): any =>
          R.num(R.call($r, 'effectiveQuantity', [])) *
          R.num(R.at($costs, R.prop($r, 'component_product_id')) ?? 0),
      ]),
      3
    )
  }

  static units($consumed: any): any {
    $consumed = R.num($consumed)
    return R.int(F.ceil(F.round($consumed, 4)))
  }
}
R.register(Recipe)
