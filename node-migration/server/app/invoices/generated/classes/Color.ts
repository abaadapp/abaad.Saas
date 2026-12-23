// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'

export class Color {
  static fqcn = 'App\\Support\\Color'

  static contrast($a: any, $b: any): any {
    let $la: any, $lb: any
    $a = R.s($a)
    $b = R.s($b)
    $la = Color.luminance($a)
    $lb = Color.luminance($b)
    return R.div(R.num(R.add(F.max($la, $lb), 0.05)), R.num(R.add(F.min($la, $lb), 0.05)))
  }

  static darken($hex: any, $amount: any): any {
    $hex = R.s($hex)
    $amount = R.num($amount)
    return Color.mix($hex, '#000000', $amount)
  }

  static luminance($hex: any): any {
    let _t1: any, $r: any, $g: any, $b: any, $channel: any
    $hex = R.s($hex)
    ;((_t1 = Color.rgb($hex)), ($r = R.at(_t1, 0)), ($g = R.at(_t1, 1)), ($b = R.at(_t1, 2)), _t1)
    $channel = ($c: any): any => {
      $c = R.num($c)
      $c = R.div(R.num($c), 255)
      return R.cmp($c, 0.03928) <= 0
        ? R.div(R.num($c), 12.92)
        : R.div(R.num(R.add($c, 0.055)), 1.055) ** 2.4
    }
    return (
      0.2126 * R.num($channel($r)) + 0.7152 * R.num($channel($g)) + 0.0722 * R.num($channel($b))
    )
  }

  static mix($a: any, $b: any, $weight: any): any {
    let _t1: any, $r1: any, $g1: any, $b1: any, _t2: any, $r2: any, $g2: any, $b2: any, $w: any
    $a = R.s($a)
    $b = R.s($b)
    $weight = R.num($weight)
    ;((_t1 = Color.rgb($a)), ($r1 = R.at(_t1, 0)), ($g1 = R.at(_t1, 1)), ($b1 = R.at(_t1, 2)), _t1)
    ;((_t2 = Color.rgb($b)), ($r2 = R.at(_t2, 0)), ($g2 = R.at(_t2, 1)), ($b2 = R.at(_t2, 2)), _t2)
    $w = F.max(0, F.min(1, $weight))
    return Color.toHex(
      R.add($r1, (R.num($r2) - R.num($r1)) * R.num($w)),
      R.add($g1, (R.num($g2) - R.num($g1)) * R.num($w)),
      R.add($b1, (R.num($b2) - R.num($b1)) * R.num($w))
    )
  }

  static normalize($value: any, $fallback: any): any {
    let $raw: any, $m: any, _t1: any, $r: any, $g: any, $b: any
    $fallback = R.s($fallback)
    $raw = F.mb_strtolower(F.trim(R.s(R.t(F.is_scalar($value)) ? $value : '')))
    if (F.preg_match('/^#([0-9a-f]{3})$/', $raw, (m: any) => ($m = m)) === 1) {
      ;((_t1 = F.str_split(R.at($m, 1))),
        ($r = R.at(_t1, 0)),
        ($g = R.at(_t1, 1)),
        ($b = R.at(_t1, 2)),
        _t1)
      return '' + '#' + R.s($r) + R.s($r) + R.s($g) + R.s($g) + R.s($b) + R.s($b)
    }
    return F.preg_match('/^#[0-9a-f]{6}$/', $raw) === 1 ? $raw : $fallback
  }

  static readableOn($background: any): any {
    $background = R.s($background)
    return R.cmp(Color.contrast('#ffffff', $background), Color.contrast('#111111', $background)) >=
      0
      ? '#ffffff'
      : '#111111'
  }

  static rgb($hex: any): any {
    $hex = R.s($hex)
    $hex = F.ltrim(Color.normalize($hex, '#000000'), '#')
    return R.l(
      R.num(F.hexdec(F.substr($hex, 0, 2))),
      R.num(F.hexdec(F.substr($hex, 2, 2))),
      R.num(F.hexdec(F.substr($hex, 4, 2)))
    )
  }

  static toHex($r: any, $g: any, $b: any): any {
    $r = R.num($r)
    $g = R.num($g)
    $b = R.num($b)
    return F.sprintf(
      '#%02x%02x%02x',
      R.int(F.round(F.max(0, F.min(255, $r)))),
      R.int(F.round(F.max(0, F.min(255, $g)))),
      R.int(F.round(F.max(0, F.min(255, $b))))
    )
  }
}
R.register(Color)
