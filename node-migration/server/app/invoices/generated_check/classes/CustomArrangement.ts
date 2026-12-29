// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { CustomOrderField } from './CustomOrderField.js'
import { Demo } from './Demo.js'
import { R, F } from '../../render/runtime.js'

export class CustomArrangement {
  static fqcn = 'App\\Support\\CustomArrangement'
  static get SNAPSHOT_VERSION(): any {
    return R.once(this, 'SNAPSHOT_VERSION', () => 2)
  }
  static get LEGACY_FIELDS(): any {
    return R.once(this, 'LEGACY_FIELDS', () =>
      R.m(
        ['colors', R.l('ألوان الورد', 'Flower Colors', false)],
        ['packaging_label', R.l('لون التغليف', 'Packaging Color', false)],
        ['florist_notes', R.l('ملاحظات المنسق', 'Florist Notes', true)]
      )
    )
  }

  static consumption($components: any, $units: any): any {
    let $out: any, $c: any, $pid: any, $qty: any
    $units = R.int($units)
    if (R.cmp($units, 1) < 0) {
      return R.l()
    }
    $out = R.l()
    L1: for (const [, v1] of R.each($components)) {
      $c = v1
      $pid = R.int(R.prop(R.at($c, 'product'), 'id') ?? R.at($c, 'product_id') ?? 0)
      $qty = R.num(R.at($c, 'quantity') ?? 0)
      if (R.cmp($pid, 0) > 0 && R.cmp($qty, 0) > 0) {
        $out = R.put($out, [$pid], R.cp(R.add(R.at($out, $pid) ?? 0, R.num($qty) * R.num($units))))
      }
    }
    return $out
  }

  static legacyAsFields($data: any): any {
    let $out: any, $key: any, $ar: any, $en: any, $internal: any, $raw: any, $values: any
    $out = R.l()
    L2: for (const [k2, v2] of R.each(CustomArrangement.LEGACY_FIELDS)) {
      $key = k2
      $ar = R.at(v2, 0)
      $en = R.at(v2, 1)
      $internal = R.at(v2, 2)
      $raw = R.at($data, $key) ?? null
      $values = F.is_array($raw)
        ? F.array_values(
            F.array_filter(
              F.array_map(
                ($v: any): any => R.m(['label', F.trim(R.s($v))], ['label_en', null]),
                $raw
              ),
              ($v: any): any => R.at($v, 'label') !== ''
            )
          )
        : F.filled($raw)
          ? R.l(R.m(['label', F.trim(R.s($raw))], ['label_en', null]))
          : R.l()
      if (!R.t($values)) {
        continue L2
      }
      $out = R.put(
        $out,
        [R.NEXT],
        R.m(
          ['label', $ar],
          ['label_en', $en],
          ['type', F.is_array($raw) ? CustomOrderField.MULTI_SELECT : CustomOrderField.SHORT_TEXT],
          ['internal', $internal],
          ['values', $values]
        )
      )
    }
    return $out
  }

  static paperLines($details: any): any {
    let $out: any, $f: any, $values: any
    $out = R.l()
    L3: for (const [, v3] of R.each(R.at(CustomArrangement.view($details), 'fields'))) {
      $f = v3
      $values = F.array_values(
        F.array_filter(R.at($f, 'values'), ($v: any): any => F.trim(R.s($v)) !== '')
      )
      if (R.t(R.at($f, 'internal')) || R.same($values, R.l())) {
        continue L3
      }
      $out = R.put(
        $out,
        [R.NEXT],
        R.m(['label', R.s(R.at($f, 'label'))], ['value', F.implode(' · ', $values)])
      )
    }
    return $out
  }

  static view($details: any): any {
    let $legacy: any, $fields: any
    $details ??= R.l()
    $legacy = R.cmp(R.int(R.at($details, 'v') ?? 1), CustomArrangement.SNAPSHOT_VERSION) < 0
    $fields = R.t($legacy)
      ? CustomArrangement.legacyAsFields($details)
      : (R.at($details, 'fields') ?? R.l())
    return R.m(
      [
        'template',
        R.at($details, 'template') != null
          ? Demo.ln(
              R.at(R.at($details, 'template'), 'name') ?? null,
              R.at(R.at($details, 'template'), 'name_en') ?? null
            )
          : null,
      ],
      [
        'base_label',
        R.at($details, 'base_label') != null
          ? Demo.ln(
              R.at(R.at($details, 'base_label'), 'label') ?? null,
              R.at(R.at($details, 'base_label'), 'label_en') ?? null
            )
          : null,
      ],
      [
        'base_value',
        R.at($details, 'base_value') != null
          ? R.num(R.at($details, 'base_value'))
          : R.at($details, 'flower_value') != null
            ? R.num(R.at($details, 'flower_value'))
            : null,
      ],
      [
        'fields',
        F.array_map(
          ($f: any): any =>
            R.m(
              ['label', Demo.ln(R.at($f, 'label') ?? null, R.at($f, 'label_en') ?? null)],
              ['internal', R.t(R.at($f, 'internal') ?? false)],
              [
                'values',
                F.array_map(
                  ($v: any): any =>
                    Demo.ln(R.at($v, 'label') ?? null, R.at($v, 'label_en') ?? null),
                  R.at($f, 'values') ?? R.l()
                ),
              ]
            ),
          F.array_values($fields)
        ),
      ]
    )
  }
}
R.register(CustomArrangement)
