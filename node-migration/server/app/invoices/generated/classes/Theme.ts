// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Color } from './Color.js'
import { R, F } from '../../render/runtime.js'

export class Theme {
  static fqcn = 'App\\Support\\Document\\Theme'
  static get HAIRLINE(): any {
    return R.once(this, 'HAIRLINE', () => 0.74)
  }
  static get GEOMETRY(): any {
    return R.once(this, 'GEOMETRY', () =>
      R.m(
        ['spacing', 6],
        ['field_line', 14.6],
        ['field_gap', 21.6],
        ['section_gap', 15],
        ['radius', 3],
        ['radius_lg', 6],
        ['cover_height', 108],
        ['logo_height', 40],
        ['text_xs', 10],
        ['text_sm', 11],
        ['text_base', 12],
        ['text_md', 13],
        ['text_lg', 18],
        ['text_xl', 24],
        ['text_currency', 14],
        ['text_display', 28.8]
      )
    )
  }
  static get DEFAULTS(): any {
    return R.once(this, 'DEFAULTS', () => R.m(['primary', '#111827'], ['accent', '']))
  }
  static get PRINT_CONTRAST(): any {
    return R.once(this, 'PRINT_CONTRAST', () => 6)
  }

  static css($tokens: any): any {
    let $lines: any, $key: any, $value: any, $name: any
    $lines = R.l()
    L1: for (const [k1, v1] of R.each($tokens)) {
      $key = k1
      $value = v1
      if ($key === 'scale') {
        continue L1
      }
      $name = F.str_replace('_', '-', $key)
      $lines = R.put(
        $lines,
        [R.NEXT],
        R.cp(
          R.t(F.is_float($value)) || R.t(F.is_int($value))
            ? '' + '        --document-' + R.s($name) + ': ' + R.s($value) + 'pt;'
            : '' + '        --document-' + R.s($name) + ': ' + R.s($value) + ';'
        )
      )
    }
    return F.implode('\n', R.cp($lines))
  }

  static ink($color: any, $on: any = '#ffffff'): any {
    let $out: any, $i: any
    $color = R.s($color)
    $on = R.s($on)
    $out = $color
    L2: for (
      $i = 0;
      R.cmp($i, 20) < 0 && R.cmp(Color.contrast($out, $on), Theme.PRINT_CONTRAST) < 0;
      ($i = R.num($i) + 1) - 1
    ) {
      $out = Color.darken($out, 0.08)
    }
    return $out
  }

  static normalize($input: any, $current: any = R.l()): any {
    let $base: any
    $base = F.array_merge(Theme.DEFAULTS, F.array_intersect_key($current, Theme.DEFAULTS))
    return R.m(
      ['primary', Color.normalize(R.at($input, 'primary') ?? null, R.at($base, 'primary'))],
      [
        'accent',
        F.array_key_exists('accent', $input)
          ? Color.normalize(R.at($input, 'accent'), '')
          : R.at($base, 'accent'),
      ]
    )
  }

  static tokens($brand: any = R.l(), $scale: any = 1): any {
    let $primary: any, $accentRaw: any, $accent: any, $ink: any, $paper: any
    $scale = R.num($scale)
    $primary = Color.normalize(R.at($brand, 'primary') ?? null, R.at(Theme.DEFAULTS, 'primary'))
    $accentRaw = Color.normalize(R.at($brand, 'accent') ?? null, '')
    $accent = $accentRaw !== '' ? $accentRaw : Color.mix($primary, '#ffffff', 0.3)
    $ink = '#354058'
    $paper = '#ffffff'
    return R.m(
      ['primary', $primary],
      ['accent', $accent],
      ['primary_ink', Theme.ink($primary, $paper)],
      ['accent_ink', Theme.ink($accent, $paper)],
      ['on_primary', Color.readableOn($primary)],
      ['on_accent', Color.readableOn($accent)],
      ['primary_wash', Color.mix($primary, $paper, 0.94)],
      ['primary_tint', Color.mix($primary, $paper, 0.88)],
      ['primary_edge', Color.mix($primary, $paper, 0.8)],
      ['text', $ink],
      ['muted', Color.mix($ink, $paper, 0.42)],
      ['faint', Color.mix($ink, $paper, 0.6)],
      ['second', '#8898b3'],
      ['background', $paper],
      ['surface', '#fafafa'],
      ['border', '#cbd5e1'],
      ['rule', '#cbd5e1'],
      ['radius', R.at(Theme.GEOMETRY, 'radius')],
      ['radius_lg', R.at(Theme.GEOMETRY, 'radius_lg')],
      ['spacing', R.at(Theme.GEOMETRY, 'spacing')],
      ['cover_height', R.at(Theme.GEOMETRY, 'cover_height')],
      ['logo_height', R.at(Theme.GEOMETRY, 'logo_height')],
      ['scale', $scale]
    )
  }
}
R.register(Theme)
