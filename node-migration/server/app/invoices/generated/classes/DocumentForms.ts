// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'

export class DocumentForms {
  static fqcn = 'App\\Support\\DocumentForms'
  static get PREFILL(): any {
    return R.once(this, 'PREFILL', () =>
      R.m(
        ['org', 'biz'],
        ['person', 'name'],
        ['store', 'biz'],
        ['biz', 'biz'],
        ['phone', 'phone'],
        ['email', 'email'],
        ['cr', 'cr']
      )
    )
  }
  static get INPUTS(): any {
    return R.once(this, 'INPUTS', () => R.l('field', 'checks', 'table', 'yesno'))
  }

  static asksClient($form: any): any {
    let $part: any
    L1: for (const [, v1] of R.each(DocumentForms.inputs($form, 'client'))) {
      $part = v1
      if (R.at($part, 'kind') === 'field') {
        return true
      }
    }
    return false
  }

  static async clean($form: any, $input: any, $by: any): Promise<any> {
    let $out: any, $part: any, $k: any, $v: any, _t1: any, $value: any
    $by = R.s($by)
    $out = R.l()
    L2: for (const [, v2] of R.each(DocumentForms.inputs($form, $by))) {
      $part = v2
      $k = R.at($part, 'k')
      if (!F.array_key_exists($k, $input)) {
        continue L2
      }
      $v = R.at($input, $k)
      $value =
        ((_t1 = R.at($part, 'kind')),
        _t1 === 'field'
          ? DocumentForms.text($v, (R.at($part, 'type') ?? 'text') === 'textarea' ? 2000 : 500)
          : _t1 === 'yesno'
            ? F.in_array($v, R.l('yes', 'no'), true)
              ? $v
              : null
            : _t1 === 'checks'
              ? await DocumentForms.picked($v, F.count(R.at($part, 'items') ?? R.l()))
              : _t1 === 'table'
                ? DocumentForms.table($part, $v)
                : null)
      if ($value != null && $value !== '' && !R.same($value, R.l())) {
        $out = R.put($out, [$k], R.cp($value))
      }
    }
    return $out
  }

  static consent($form: any): any {
    let _t1: any
    if (!R.t($form)) {
      return null
    }
    return R.t(
      (_t1 = F.trim(
        F.implode(
          '\n',
          F.array_filter(
            R.l(F.trim(R.s(R.at($form, 'consent') ?? '')), F.trim(R.s(R.at($form, 'agree') ?? '')))
          )
        )
      ))
    )
      ? _t1
      : null
  }

  static inputs($form: any, $by: any): any {
    let $out: any, $section: any, $part: any
    $by = R.s($by)
    $out = R.l()
    L3: for (const [, v3] of R.each(R.at($form, 'sections') ?? R.l())) {
      $section = v3
      if (!!R.t(R.at($section, 'after'))) {
        continue L3
      }
      L4: for (const [, v4] of R.each(R.at($section, 'parts') ?? R.l())) {
        $part = v4
        if (
          F.in_array(R.at($part, 'kind') ?? '', DocumentForms.INPUTS, true) &&
          R.same(R.at($part, 'by') ?? '', $by)
        ) {
          $out = R.put($out, [R.NEXT], R.cp($part))
        }
      }
    }
    return $out
  }

  static missing($form: any, $answers: any): any {
    let $missing: any, $part: any
    $missing = R.l()
    L5: for (const [, v5] of R.each(DocumentForms.inputs($form, 'client'))) {
      $part = v5
      if (
        R.at($part, 'kind') === 'field' &&
        !!R.t(R.at($part, 'req')) &&
        F.trim(R.s(R.at($answers, R.at($part, 'k')) ?? '')) === ''
      ) {
        $missing = R.put($missing, [R.NEXT], R.cp(R.at($part, 'label')))
      }
    }
    return $missing
  }

  static async picked($v: any, $count: any): Promise<any> {
    let $ids: any, $i: any
    $count = R.int($count)
    if (!F.is_array($v)) {
      return R.l()
    }
    $ids = R.l()
    L6: for (const [, v6] of R.each($v)) {
      $i = v6
      if (R.t(F.is_scalar($i)) && R.t(F.ctype_digit(R.s($i))) && R.cmp(R.int($i), $count) < 0) {
        $ids = R.put($ids, [R.int($i)], R.int($i))
      }
    }
    F.ksort($ids)
    return await F.array_values(R.cp($ids))
  }

  static prefill($form: any, $client: any): any {
    let $out: any, $part: any, $from: any
    $out = R.l()
    L7: for (const [, v7] of R.each(DocumentForms.inputs($form, 'client'))) {
      $part = v7
      $from = R.at(DocumentForms.PREFILL, R.at($part, 'k')) ?? null
      if (R.at($part, 'kind') === 'field' && R.t($from) && (R.at($client, $from) ?? '') !== '') {
        $out = R.put($out, [R.at($part, 'k')], R.s(R.at($client, $from)))
      }
    }
    return $out
  }

  static render($form: any, $values: any): any {
    let $fee: any, $map: any
    $form = R.cp($form)
    if (!R.t($form)) {
      return null
    }
    $fee = R.at($values, 'fee') ?? null
    $map = R.m(
      ['{fee}', $fee == null ? '—' : F.number_format(R.num($fee), 3, '.', '')],
      [
        '{fee_short}',
        $fee == null ? '—' : F.rtrim(F.rtrim(F.number_format(R.num($fee), 3, '.', ''), '0'), '.'),
      ],
      ['{provider}', F.trim(R.s(R.at($values, 'provider') ?? ''))]
    )
    F.array_walk_recursive(
      $form,
      R.byref(($v: any): any => {
        if (F.is_string($v) && F.str_contains($v, '{')) {
          $v = F.strtr($v, $map)
        }
        return $v
      })
    )
    if (R.at($form, 'highlights') != null) {
      $form = R.put(
        $form,
        ['highlights'],
        R.cp(
          F.array_values(
            F.array_filter(
              R.at($form, 'highlights'),
              ($h: any): any => F.trim(R.s(R.at($h, 'text') ?? '')) !== ''
            )
          )
        )
      )
    }
    return $form
  }

  static showsAmount($form: any): any {
    let $section: any, $part: any
    L8: for (const [, v8] of R.each(R.at($form, 'sections') ?? R.l())) {
      $section = v8
      L9: for (const [, v9] of R.each(R.at($section, 'parts') ?? R.l())) {
        $part = v9
        if ((R.at($part, 'kind') ?? '') === 'amount') {
          return true
        }
      }
    }
    return false
  }

  static table($part: any, $v: any): any {
    let $types: any,
      $picks: any,
      $rows: any,
      $any: any,
      $r: any,
      $in: any,
      $row: any,
      $c: any,
      $type: any,
      $cell: any,
      _t1: any,
      $value: any
    if (!F.is_array($v)) {
      return R.l()
    }
    $types = R.at($part, 'types') ?? R.l()
    $picks = R.at($part, 'picks') ?? R.l()
    $rows = R.l()
    $any = false
    L10: for (const [, v10] of R.each(F.array_keys(R.at($part, 'rows') ?? R.l()))) {
      $r = v10
      $in = F.is_array(R.at($v, $r) ?? null) ? R.at($v, $r) : R.l()
      $row = R.l()
      L11: for (const [k11, v11] of R.each($types)) {
        $c = k11
        $type = v11
        $cell = R.at($in, $c) ?? null
        $value =
          ((_t1 = $type),
          _t1 === 'check'
            ? F.in_array($cell, R.l('1', 1, true, 'on'), true)
              ? '1'
              : ''
            : _t1 === 'pick'
              ? F.is_string($cell) && F.in_array($cell, $picks, true)
                ? $cell
                : ''
              : (DocumentForms.text($cell, 200) ?? ''))
        $any = R.t($any) || $value !== ''
        $row = R.put($row, [R.NEXT], R.cp($value))
      }
      $rows = R.put($rows, [R.NEXT], R.cp($row))
    }
    return R.t($any) ? $rows : R.l()
  }

  static text($v: any, $max: any): any {
    $max = R.int($max)
    if (!R.t(F.is_scalar($v))) {
      return null
    }
    $v = F.trim(R.s($v))
    return $v === '' ? null : F.mb_substr($v, 0, $max)
  }
}
R.register(DocumentForms)
