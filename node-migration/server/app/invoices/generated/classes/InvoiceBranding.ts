// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Setting } from './Setting.js'
import { Customer } from './Customer.js'
import { Business } from './Business.js'
import { Digits } from './Digits.js'
import { StoreImageUpload } from './StoreImageUpload.js'
import { R, F, DB, Storage } from '../../render/runtime.js'

export class InvoiceBranding {
  static fqcn = 'App\\Support\\InvoiceBranding'
  static get LANGUAGES(): any {
    return R.once(this, 'LANGUAGES', () => R.l('ar', 'en'))
  }
  static get DEFAULT_CUSTOMER(): any {
    return R.once(this, 'DEFAULT_CUSTOMER', () => 'default_customer_id')
  }
  static get INLINE_MAX(): any {
    return R.once(this, 'INLINE_MAX', () => 2097152)
  }
  static get NAME(): any {
    return R.once(this, 'NAME', () => 'invoice_display_name')
  }
  static get LANGUAGE(): any {
    return R.once(this, 'LANGUAGE', () => 'invoice_language')
  }

  static async defaultCustomerId($businessId: any): Promise<any> {
    let $id: any, $exists: any
    $businessId = R.int($businessId)
    $id = await R.call(
      R.call(Setting.query().where('business_id', $businessId), 'where', [
        'key',
        InvoiceBranding.DEFAULT_CUSTOMER,
      ]),
      'value',
      ['value']
    )
    if (F.blank($id)) {
      return null
    }
    $exists = await R.call(
      R.call(Customer.query().where('business_id', $businessId), 'whereKey', [$id]),
      'exists',
      []
    )
    return R.t($exists) ? R.int($id) : null
  }

  static async language($businessId: any): Promise<any> {
    let $saved: any
    $businessId = R.int($businessId)
    $saved = R.s(
      await R.call(
        R.call(Setting.query().where('business_id', $businessId), 'where', [
          'key',
          InvoiceBranding.LANGUAGE,
        ]),
        'value',
        ['value']
      )
    )
    return F.in_array($saved, InvoiceBranding.LANGUAGES, true)
      ? $saved
      : R.call(F.app(), 'getLocale', [])
  }

  static async logo($businessId: any): Promise<any> {
    let $raw: any, $disk: any, _t1: any
    $businessId = R.int($businessId)
    $raw = await R.call(R.call(DB.table('businesses'), 'where', ['id', $businessId]), 'value', [
      'logo',
    ])
    $raw = F.is_string($raw) ? F.trim($raw) : ''
    if ($raw === '') {
      return null
    }
    if (F.str_starts_with($raw, 'http') || F.str_starts_with($raw, 'data:')) {
      return $raw
    }
    $disk = Storage.disk('public')
    try {
      if (
        R.t(await R.call($disk, 'exists', [$raw])) &&
        R.cmp(R.call($disk, 'size', [$raw]), InvoiceBranding.INLINE_MAX) <= 0
      ) {
        return (
          'data:' +
          R.s(R.t((_t1 = R.call($disk, 'mimeType', [$raw]))) ? _t1 : 'image/png') +
          ';base64,' +
          R.s(F.base64_encode(await R.call($disk, 'get', [$raw])))
        )
      }
    } catch (err: any) {
      {
      }
    }
    return F.url(R.call($disk, 'url', [$raw]))
  }

  static async logoUrl($businessId: any): Promise<any> {
    let $raw: any
    $businessId = R.int($businessId)
    $raw = await R.call(R.call(DB.table('businesses'), 'where', ['id', $businessId]), 'value', [
      'logo',
    ])
    $raw = F.is_string($raw) ? F.trim($raw) : ''
    if ($raw === '') {
      return null
    }
    return F.str_starts_with($raw, 'http') || F.str_starts_with($raw, 'data:')
      ? $raw
      : R.call(Storage.disk('public'), 'url', [$raw])
  }

  static async name($businessId: any): Promise<any> {
    let $display: any
    $businessId = R.int($businessId)
    $display = F.trim(
      R.s(
        await R.call(
          R.call(Setting.query().where('business_id', $businessId), 'where', [
            'key',
            InvoiceBranding.NAME,
          ]),
          'value',
          ['value']
        )
      )
    )
    if ($display !== '') {
      return $display
    }
    return F.trim(
      R.s((await R.call(Business.query().whereKey($businessId), 'value', ['name'])) ?? '')
    )
  }

  static async paper($businessId: any): Promise<any> {
    let $row: any
    $businessId = R.int($businessId)
    $row = await R.call(R.call(DB.table('businesses'), 'where', ['id', $businessId]), 'first', [
      R.l('type', 'city', 'phone', 'email'),
    ])
    return R.m(
      ['name', await InvoiceBranding.name($businessId)],
      ['logo', await InvoiceBranding.logo($businessId)],
      ['type', R.prop($row, 'type') ?? ''],
      ['city', R.prop($row, 'city') ?? ''],
      ['phone', R.prop($row, 'phone') ?? ''],
      ['email', R.prop($row, 'email') ?? '']
    )
  }

  static async render($businessId: any, $language: any, $draw: any): Promise<any> {
    let $lang: any, $was: any, $drawn: any
    $businessId = R.int($businessId)
    if ($language != null) $language = R.s($language)
    $lang = F.in_array($language, InvoiceBranding.LANGUAGES, true)
      ? $language
      : await InvoiceBranding.language($businessId)
    $was = R.call(F.app(), 'getLocale', [])
    R.call(F.app(), 'setLocale', [$lang])
    try {
      $drawn = await R.fn($draw)()
      return F.is_string($drawn) ? Digits.western($drawn) : $drawn
    } finally {
      R.call(F.app(), 'setLocale', [$was])
    }
  }

  static async save($businessId: any, $data: any): Promise<any> {
    let $key: any, $field: any
    $businessId = R.int($businessId)
    L1: for (const [k1, v1] of R.each(
      R.m([InvoiceBranding.NAME, 'display_name'], [InvoiceBranding.LANGUAGE, 'language'])
    )) {
      $key = k1
      $field = v1
      if (!F.array_key_exists($field, $data)) {
        continue L1
      }
      await Setting.query().updateOrCreate(
        R.m(['business_id', $businessId], ['key', $key]),
        R.m(['value', R.s(R.at($data, $field) ?? '')])
      )
    }
  }

  static async settings($businessId: any): Promise<any> {
    let $rows: any
    $businessId = R.int($businessId)
    $rows = await R.call(
      R.call(Setting.query().where('business_id', $businessId), 'whereIn', [
        'key',
        R.l(InvoiceBranding.NAME, InvoiceBranding.LANGUAGE, InvoiceBranding.DEFAULT_CUSTOMER),
      ]),
      'pluck',
      ['value', 'key']
    )
    return R.m(
      ['display_name', R.s(R.at($rows, InvoiceBranding.NAME) ?? '')],
      ['language', await InvoiceBranding.language($businessId)],
      ['logo', await InvoiceBranding.logoUrl($businessId)],
      ['default_customer_id', await InvoiceBranding.defaultCustomerId($businessId)],
      [
        'legal_name',
        R.s((await R.call(Business.query().whereKey($businessId), 'value', ['name'])) ?? ''),
      ]
    )
  }

  static async storeLogo($business: any, $file: any, $remove: any = false): Promise<any> {
    let $old: any, $now: any
    $remove = R.t($remove)
    $old = R.call($business, 'getRawOriginal', ['logo'])
    if ($file != null) {
      R.setProp($business, 'logo', await StoreImageUpload.storeShrunk($file, 'logos', 1024))
    } else if (R.t($remove)) {
      R.setProp($business, 'logo', null)
    } else {
      return false
    }
    await R.call($business, 'save', [])
    $now = R.call($business, 'getRawOriginal', ['logo'])
    if (F.filled($old) && !R.same($old, $now)) {
      try {
        await R.call(Storage.disk('public'), 'delete', [$old])
      } catch (err: any) {
        {
        }
      }
    }
    return true
  }
}
R.register(InvoiceBranding)
