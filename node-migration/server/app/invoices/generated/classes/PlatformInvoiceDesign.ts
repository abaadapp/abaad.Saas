// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { PlatformBilling } from './PlatformBilling.js'
import { Setting } from './Setting.js'
import { Theme } from './Theme.js'
import { DocumentTemplates } from './DocumentTemplates.js'
import { PlatformDocuments } from './PlatformDocuments.js'
import { DocumentRenderer } from './DocumentRenderer.js'
import { R, F } from '../../render/runtime.js'

export class PlatformInvoiceDesign {
  static fqcn = 'App\\Support\\Platform\\PlatformInvoiceDesign'
  static get FIELDS(): any {
    return R.once(this, 'FIELDS', () =>
      R.l(
        'display_name',
        'language',
        'primary',
        'accent',
        'header',
        'footer',
        'font_scale',
        'show_logo',
        'show_vat_no',
        'show_cr',
        'show_notes',
        'show_bank',
        'payment_instructions'
      )
    )
  }
  static get BOOLS(): any {
    return R.once(this, 'BOOLS', () =>
      R.l('show_logo', 'show_vat_no', 'show_cr', 'show_notes', 'show_bank')
    )
  }
  static get PREFIX(): any {
    return R.once(this, 'PREFIX', () => 'platform_invoice_')
  }

  static async mandatory($d: any): Promise<any> {
    $d = R.cp($d)
    $d = R.put($d, ['show_cr'], true)
    if (R.cmp(await PlatformBilling.vatRate(), 0) > 0) {
      $d = R.put($d, ['show_vat_no'], true)
    }
    return $d
  }

  static async settings(): Promise<any> {
    let $rows: any, $get: any, $flag: any, _t1: any, $out: any, $f: any
    $rows = await R.call(
      R.call(Setting.query().whereNull('business_id'), 'whereIn', [
        'key',
        F.array_map(
          ($f: any): any => R.s(PlatformInvoiceDesign.PREFIX) + R.s($f),
          PlatformInvoiceDesign.FIELDS
        ),
      ]),
      'pluck',
      ['value', 'key']
    )
    $get = async ($f: any) => {
      $f = R.s($f)
      return F.trim(R.s(await R.call($rows, 'get', [R.s(PlatformInvoiceDesign.PREFIX) + R.s($f)])))
    }
    $flag = async ($f: any) => {
      let $v: any
      $f = R.s($f)
      return ($v = await R.call($rows, 'get', [R.s(PlatformInvoiceDesign.PREFIX) + R.s($f)])) ==
        null || $v === ''
        ? true
        : F.filter_var($v, 258)
    }
    $out = R.m(
      ['display_name', await $get('display_name')],
      [
        'language',
        F.in_array(await $get('language'), R.l('ar', 'en'), true)
          ? await $get('language')
          : R.at(await PlatformBilling.settings(), 'signup_quote_language') === 'en'
            ? 'en'
            : 'ar',
      ],
      [
        'primary',
        R.at(
          Theme.normalize(R.m(['primary', R.t((_t1 = await $get('primary'))) ? _t1 : null])),
          'primary'
        ),
      ],
      ['accent', R.at(Theme.normalize(R.m(['accent', await $get('accent')])), 'accent')],
      ['header', await $get('header')],
      ['footer', await $get('footer')],
      [
        'font_scale',
        F.in_array(await $get('font_scale'), DocumentTemplates.FONTS, true)
          ? await $get('font_scale')
          : 'عادي',
      ],
      ['payment_instructions', await $get('payment_instructions')]
    )
    L1: for (const [, v1] of R.each(PlatformInvoiceDesign.BOOLS)) {
      $f = v1
      $out = R.put($out, [$f], R.cp(await $flag($f)))
    }
    return await PlatformInvoiceDesign.mandatory(R.cp($out))
  }

  static async snapshot($override: any = null): Promise<any> {
    let $design: any, $clean: any, $k: any, $v: any, _t1: any, $platform: any, $provider: any
    $design = R.cp(await PlatformInvoiceDesign.settings())
    if (R.t($override)) {
      $clean = F.array_intersect_key($override, F.array_flip(PlatformInvoiceDesign.FIELDS))
      L2: for (const [k2, v2] of R.each($clean)) {
        $k = k2
        $v = v2
        if (F.in_array($k, PlatformInvoiceDesign.BOOLS, true)) {
          $design = R.put($design, [$k], R.t(F.filter_var($v, 258)))
        } else if ($k === 'primary') {
          $design = R.put(
            $design,
            [$k],
            R.cp(R.at(Theme.normalize(R.m(['primary', R.t((_t1 = $v)) ? _t1 : null])), 'primary'))
          )
        } else if ($k === 'accent') {
          $design = R.put(
            $design,
            [$k],
            R.cp(R.at(Theme.normalize(R.m(['accent', R.s($v)])), 'accent'))
          )
        } else if ($k === 'language') {
          $design = R.put($design, [$k], R.cp($v === 'en' ? 'en' : 'ar'))
        } else if ($k === 'font_scale') {
          $design = R.put(
            $design,
            [$k],
            R.cp(F.in_array($v, DocumentTemplates.FONTS, true) ? $v : 'عادي')
          )
        } else {
          $design = R.put($design, [$k], R.cp(F.trim(R.s($v))))
        }
      }
      $design = R.cp(await PlatformInvoiceDesign.mandatory(R.cp($design)))
    }
    $platform = await PlatformBilling.snapshot()
    $provider = await PlatformDocuments.provider()
    return R.m(
      ['design', R.cp($design)],
      [
        'seller',
        R.m(
          ['legal_name', R.at($provider, 'legal_name')],
          ['trade_name', R.at($provider, 'trade_name')],
          ['cr', R.at($provider, 'cr')],
          ['address', R.at($provider, 'address')],
          ['email', R.at($provider, 'email')],
          ['phone', R.at($provider, 'phone')],
          ['website', R.at($provider, 'website')],
          ['app_name', R.at($platform, 'app_name')],
          ['vat_number', R.s(R.at($platform, 'vat_number'))]
        ),
      ],
      [
        'logo',
        R.t(R.at($design, 'show_logo'))
          ? await PlatformBilling.logoData(R.at($platform, 'logo') ?? null)
          : null,
      ],
      ['bank', R.at($platform, 'bank')],
      [
        'payment_instructions',
        R.at($design, 'payment_instructions') !== ''
          ? R.at($design, 'payment_instructions')
          : R.s(R.at($platform, 'payment_methods')),
      ],
      [
        'footer',
        R.at($design, 'footer') !== '' ? R.at($design, 'footer') : R.s(R.at($platform, 'footer')),
      ],
      ['vat_rate', await PlatformBilling.vatRate()],
      [
        'tokens_input',
        R.m(
          ['primary', R.at($design, 'primary')],
          ['accent', R.at($design, 'accent')],
          ['scale', DocumentRenderer.scale(R.at($design, 'font_scale'))]
        ),
      ]
    )
  }
}
R.register(PlatformInvoiceDesign)
