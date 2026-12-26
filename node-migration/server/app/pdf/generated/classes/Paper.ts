// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Demo } from './Demo.js'
import { Setting } from './Setting.js'
import { R, F } from '../../runtime/index.js'

export class Paper {
  static fqcn = 'App\\Support\\Paper'
  static get KEEP_WORD(): any {
    return R.once(this, 'KEEP_WORD', () => 24)
  }

  static async brand($business: any, $vatNumber: any = '', $unnamed: any = null): Promise<any> {
    let $get: any,
      $sub: any,
      $lines: any,
      $address: any,
      $phone: any,
      $email: any,
      $vat: any,
      $legal: any,
      $name: any,
      $logo: any
    $vatNumber = R.s($vatNumber)
    if ($unnamed != null) $unnamed = R.s($unnamed)
    $get = async ($key: any) => {
      $key = R.s($key)
      return F.trim(
        R.s(
          F.is_array($business)
            ? (R.at($business, $key) ?? '')
            : ((await R.propd($business, $key)) ?? '')
        )
      )
    }
    $sub = F.array_filter(R.l(await $get('type'), await $get('city')))
    $lines = R.l()
    if (($address = await $get('address')) !== '') {
      $lines = R.put($lines, [R.NEXT], R.cp($address))
    }
    if (($phone = await $get('phone')) !== '') {
      $lines = R.put($lines, [R.NEXT], R.s(F.__('هاتف')) + ': ' + R.s($phone))
    }
    if (($email = await $get('email')) !== '') {
      $lines = R.put($lines, [R.NEXT], R.cp($email))
    }
    if (($vat = F.trim($vatNumber)) !== '') {
      $lines = R.put($lines, [R.NEXT], R.s(F.__('الرقم الضريبي')) + ': ' + R.s($vat))
    }
    $legal = $vat !== '' ? R.l(R.s(F.__('الرقم الضريبي')) + ': ' + R.s($vat)) : R.l()
    $name = Demo.ln(await $get('name'), await $get('name_en'))
    return R.m(
      ['name', $name !== '' ? $name : ($unnamed ?? F.__('نظام Abad POS'))],
      ['sub', F.implode(' — ', $sub)],
      ['logo', ($logo = await $get('logo')) !== '' ? $logo : null],
      ['lines', R.cp($lines)],
      ['contact', F.array_values(F.array_diff(R.cp($lines), $legal))],
      ['legal', $legal]
    )
  }

  static async crNumber($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    return F.trim(
      R.s(
        await R.call(
          R.call(Setting.query().where('business_id', $businessId), 'where', ['key', 'cr_number']),
          'value',
          ['value']
        )
      )
    )
  }

  static dirOf($text: any, $neutral: any = null): any {
    let _t1: any, $ch: any, $c: any
    if ($text != null) $text = R.s($text)
    if ($neutral != null) $neutral = R.s($neutral)
    L1: for (const [, v1] of R.each(
      R.t((_t1 = F.preg_split('//u', R.s($text), -1, 1))) ? _t1 : R.l()
    )) {
      $ch = v1
      $c = F.mb_ord($ch, 'UTF-8')
      if ($c === false) {
        continue L1
      }
      if (
        (R.cmp($c, 1632) >= 0 && R.cmp($c, 1641) <= 0) ||
        (R.cmp($c, 1776) >= 0 && R.cmp($c, 1785) <= 0)
      ) {
        continue L1
      }
      if (
        (R.cmp($c, 1424) >= 0 && R.cmp($c, 2303) <= 0) ||
        (R.cmp($c, 64285) >= 0 && R.cmp($c, 65023) <= 0) ||
        (R.cmp($c, 65136) >= 0 && R.cmp($c, 65279) <= 0)
      ) {
        return 'rtl'
      }
      if (
        (R.cmp($c, 65) >= 0 && R.cmp($c, 90) <= 0) ||
        (R.cmp($c, 97) >= 0 && R.cmp($c, 122) <= 0) ||
        (R.cmp($c, 192) >= 0 && R.cmp($c, 591) <= 0)
      ) {
        return 'ltr'
      }
    }
    return $neutral ?? (R.t(Paper.rtl()) ? 'rtl' : 'ltr')
  }

  static keepWords($text: any): any {
    let _t1: any, $lines: any
    if ($text != null) $text = R.s($text)
    $lines = R.t((_t1 = F.preg_split('/\\r\\n|\\r|\\n/u', F.trim(R.s($text))))) ? _t1 : R.l()
    return F.implode(
      '<br>',
      F.array_map(($line: any): any => {
        let _t1c1: any, $words: any
        $line = R.s($line)
        $words = R.t((_t1c1 = F.preg_split('/[ \\t]+/u', F.trim($line), -1, 1))) ? _t1c1 : R.l()
        return F.implode(
          ' ',
          F.array_map(($w: any): any => {
            $w = R.s($w)
            return R.cmp(F.mb_strlen($w), Paper.KEEP_WORD) <= 0
              ? '<span style="white-space:nowrap">' + F.e($w) + '</span>'
              : F.e($w)
          }, $words)
        )
      }, $lines)
    )
  }

  static pair($key: any): any {
    let $ar: any, $en: any, _t1: any, $first: any, $second: any
    $key = R.s($key)
    $ar = R.s(F.trans($key, R.l(), 'ar'))
    $en = R.s(F.trans($key, R.l(), 'en'))
    ;((_t1 = R.t(Paper.rtl()) ? R.l($ar, $en) : R.l($en, $ar)),
      ($first = R.at(_t1, 0)),
      ($second = R.at(_t1, 1)),
      _t1)
    return R.l($first, R.same($first, $second) ? '' : $second)
  }

  static rtl(): any {
    return R.call(F.app(), 'getLocale', []) !== 'en'
  }

  static async vatNumber($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    return F.trim(
      R.s(
        await R.call(
          R.call(Setting.query().where('business_id', $businessId), 'where', ['key', 'vat_number']),
          'value',
          ['value']
        )
      )
    )
  }
}
R.register(Paper)
