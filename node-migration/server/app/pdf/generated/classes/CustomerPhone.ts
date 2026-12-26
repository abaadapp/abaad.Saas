// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Digits } from './Digits.js'
import { WhatsAppPhone } from './WhatsAppPhone.js'
import { FlowerOrder } from './FlowerOrder.js'
import { R, F, DB, Cache } from '../../runtime/index.js'

export class CustomerPhone {
  static fqcn = 'App\\Support\\CustomerPhone'
  static get TTL(): any {
    return R.once(this, 'TTL', () => 600)
  }
  static get OMAN_DIGITS(): any {
    return R.once(this, 'OMAN_DIGITS', () => 8)
  }
  static get MISSING(): any {
    return R.once(this, 'MISSING', () => 'missing')
  }
  static get STATUS_MISSING(): any {
    return R.once(this, 'STATUS_MISSING', () => 'missing')
  }
  static get SHORT(): any {
    return R.once(this, 'SHORT', () => 'short')
  }
  static get STATUS_INCOMPLETE(): any {
    return R.once(this, 'STATUS_INCOMPLETE', () => 'incomplete')
  }
  static get UNMARKED(): any {
    return R.once(this, 'UNMARKED', () => 'unmarked')
  }
  static get STATUS_COUNTRY(): any {
    return R.once(this, 'STATUS_COUNTRY', () => 'country')
  }
  static get STATUS_INVALID(): any {
    return R.once(this, 'STATUS_INVALID', () => 'invalid')
  }
  static get INVISIBLE(): any {
    return R.once(
      this,
      'INVISIBLE',
      () =>
        '/[\\x{00A0}\\x{2000}-\\x{200F}\\x{202A}-\\x{202F}\\x{205F}\\x{2066}-\\x{2069}\\x{3000}\\x{FEFF}]/u'
    )
  }
  static get CHARS(): any {
    return R.once(this, 'CHARS', () => 'chars')
  }
  static get OMAN(): any {
    return R.once(this, 'OMAN', () => '968')
  }
  static get FOREIGN(): any {
    return R.once(this, 'FOREIGN', () => 'foreign')
  }
  static get EIGHT_DIGIT_CODES(): any {
    return R.once(this, 'EIGHT_DIGIT_CODES', () =>
      R.l('290', '500', '676', '677', '682', '686', '688')
    )
  }
  static get NO_CODE(): any {
    return R.once(this, 'NO_CODE', () => 'nocode')
  }
  static get LONG(): any {
    return R.once(this, 'LONG', () => 'long')
  }

  static foreign($digits: any): any {
    let $n: any
    $digits = R.s($digits)
    $n = F.strlen($digits)
    if (F.str_starts_with($digits, '0') || R.cmp($n, 8) < 0 || R.cmp($n, 15) > 0) {
      return CustomerPhone.FOREIGN
    }
    if ($n === 8) {
      return F.in_array(F.substr($digits, 0, 3), CustomerPhone.EIGHT_DIGIT_CODES, true)
        ? null
        : CustomerPhone.NO_CODE
    }
    return null
  }

  static key($businessId: any): any {
    $businessId = R.int($businessId)
    return 'customer-phone-review-ids:' + R.s($businessId)
  }

  static omani($local: any): any {
    $local = R.s($local)
    return R.cmp(F.strlen($local), CustomerPhone.OMAN_DIGITS) < 0
      ? CustomerPhone.SHORT
      : R.cmp(F.strlen($local), CustomerPhone.OMAN_DIGITS) > 0
        ? CustomerPhone.LONG
        : null
  }

  static plainEightDigits(): any {
    let _t1: any
    return (
      (_t1 = R.call(DB.connection(), 'getDriverName', [])),
      _t1 === 'pgsql'
        ? "phone ~ '^[0-9]{8}$'"
        : _t1 === 'sqlite'
          ? "phone GLOB '" + R.s(F.str_repeat('[0-9]', CustomerPhone.OMAN_DIGITS)) + "'"
          : _t1 === 'mysql' || _t1 === 'mariadb'
            ? "phone REGEXP '^[0-9]{8}$'"
            : null
    )
  }

  static problem($raw: any): any {
    let $text: any, $digits: any, $international: any
    if ($raw != null) $raw = R.s($raw)
    $text = F.trim(R.s(F.preg_replace(CustomerPhone.INVISIBLE, ' ', R.s($raw))))
    if ($text === '') {
      return CustomerPhone.MISSING
    }
    $text = R.s(Digits.western($text))
    if (
      !R.t(F.preg_match('/^\\+?\\s*[0-9(][0-9\\s().-]*$/', $text)) ||
      !R.t(F.preg_match('/[0-9]/', $text))
    ) {
      return CustomerPhone.CHARS
    }
    $digits = R.s(F.preg_replace('/\\D+/', '', $text))
    if (F.str_starts_with($text, '+') || F.str_starts_with($digits, '00')) {
      $international = F.str_starts_with($text, '+') ? $digits : F.substr($digits, 2)
      return F.str_starts_with($international, CustomerPhone.OMAN)
        ? CustomerPhone.omani(F.substr($international, F.strlen(CustomerPhone.OMAN)))
        : CustomerPhone.foreign($international)
    }
    if (F.strlen($digits) > 9 && F.str_starts_with($digits, CustomerPhone.OMAN)) {
      return CustomerPhone.omani(F.substr($digits, F.strlen(CustomerPhone.OMAN)))
    }
    if (
      !R.same(
        R.s(F.config('whatsapp.default_country_code', CustomerPhone.OMAN)),
        CustomerPhone.OMAN
      )
    ) {
      return R.t(WhatsAppPhone.isValid($digits)) ? null : CustomerPhone.FOREIGN
    }
    if (R.cmp(F.strlen($digits), CustomerPhone.OMAN_DIGITS) > 0) {
      return CustomerPhone.UNMARKED
    }
    return CustomerPhone.omani($digits)
  }

  static async reviewIds($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    return await Cache.remember(
      CustomerPhone.key($businessId),
      CustomerPhone.TTL,
      async () => await CustomerPhone.scan($businessId)
    )
  }

  static async scan($businessId: any): Promise<any> {
    let $query: any, $plain: any, $ids: any, $row: any
    $businessId = R.int($businessId)
    $query = R.call(
      R.call(
        R.call(R.call(DB.table('customers'), 'where', ['business_id', $businessId]), 'whereNull', [
          'deleted_at',
        ]),
        'select',
        [R.l('id', 'name', 'phone', 'contact_phone')]
      ),
      'orderBy',
      ['id']
    )
    $plain = CustomerPhone.plainEightDigits()
    if ($plain != null) {
      R.call($query, 'where', [
        ($q: any): any =>
          R.call(R.call($q, 'whereNull', ['phone']), 'orWhereRaw', ['NOT (' + R.s($plain) + ')']),
      ])
    }
    $ids = R.l()
    L1: for (const [, v1] of R.each(await R.call($query, 'cursor', []))) {
      $row = v1
      if (
        CustomerPhone.status(
          R.prop($row, 'phone'),
          R.prop($row, 'contact_phone'),
          R.prop($row, 'name')
        ) != null
      ) {
        $ids = R.put($ids, [R.NEXT], R.int(R.prop($row, 'id')))
      }
    }
    return $ids
  }

  static status($phone: any, $contactPhone: any = null, $name: any = null): any {
    let $raw: any, $problem: any, _t1: any
    if ($phone != null) $phone = R.s($phone)
    if ($contactPhone != null) $contactPhone = R.s($contactPhone)
    if ($name != null) $name = R.s($name)
    $raw = F.filled($phone) ? $phone : $contactPhone
    $problem = CustomerPhone.problem($raw)
    if (
      R.same($problem, CustomerPhone.MISSING) &&
      R.same(F.trim(R.s($name)), FlowerOrder.WALK_IN)
    ) {
      return null
    }
    return (
      (_t1 = $problem),
      R.same(_t1, null)
        ? null
        : R.same(_t1, CustomerPhone.MISSING)
          ? CustomerPhone.STATUS_MISSING
          : R.same(_t1, CustomerPhone.SHORT)
            ? CustomerPhone.STATUS_INCOMPLETE
            : R.same(_t1, CustomerPhone.UNMARKED)
              ? CustomerPhone.STATUS_COUNTRY
              : CustomerPhone.STATUS_INVALID
    )
  }
}
R.register(CustomerPhone)
