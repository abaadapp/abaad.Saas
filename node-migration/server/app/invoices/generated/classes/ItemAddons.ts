// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Demo } from './Demo.js'
import { R, F } from '../../render/runtime.js'

export class ItemAddons {
  static fqcn = 'App\\Support\\ItemAddons'

  static async addons($item: any): Promise<any> {
    if (R.t(R.call($item, 'relationLoaded', ['addons']))) {
      return await R.prop($item, 'addons')
    }
    return R.t(R.prop($item, 'exists')) ? await R.prop($item, 'addons') : F.collect()
  }

  static names($rows: any): any {
    return R.call(
      R.call(F.collect($rows), 'map', [
        ($r: any): any =>
          R.cmp(R.at($r, 'qty'), 1) > 0
            ? R.s(R.at($r, 'name')) + ' × ' + R.s(R.at($r, 'qty'))
            : R.at($r, 'name'),
      ]),
      'implode',
      ['، ']
    )
  }

  static async of($item: any): Promise<any> {
    let $addons: any, $rows: any, $charged: any, $snapshots: any
    $addons = await ItemAddons.addons($item)
    if (R.t(R.call($addons, 'isEmpty', []))) {
      return R.m(['mode', 'none'], ['rows', R.l()], ['names', ''], ['total', 0])
    }
    $rows = R.call(
      R.call(
        R.call($addons, 'map', [
          ($a: any): any =>
            R.m(
              ['name', Demo.ln(R.prop($a, 'name'), R.prop($a, 'name_en'))],
              ['qty', R.int(R.prop($a, 'quantity'))],
              ['unit', F.round(R.num(R.prop($a, 'unit_price')), 3)],
              ['total', F.round(R.num(R.prop($a, 'total')), 3)]
            ),
        ]),
        'values',
        []
      ),
      'all',
      []
    )
    $charged = F.round(R.num(R.prop($item, 'addons_total')), 3)
    $snapshots = F.round(R.num(F.array_sum(F.array_column($rows, 'total'))), 3)
    return R.m(
      [
        'mode',
        R.cmp($charged, 0) > 0 && F.abs(R.num($charged) - R.num($snapshots)) < 0.0005
          ? 'priced'
          : R.cmp($charged, 0) > 0
            ? 'bundled'
            : 'included',
      ],
      ['rows', $rows],
      ['names', ItemAddons.names($rows)],
      ['total', $charged]
    )
  }
}
R.register(ItemAddons)
