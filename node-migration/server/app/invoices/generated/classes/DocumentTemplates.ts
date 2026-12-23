// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { PaperSize } from './PaperSize.js'
import { Setting } from './Setting.js'
import { R, F } from '../../render/runtime.js'

export class DocumentTemplates {
  static fqcn = 'App\\Support\\DocumentTemplates'
  static get DEFAULT_FOOTER(): any {
    return R.once(this, 'DEFAULT_FOOTER', () => 'شكرًا لزيارتكم\nنتشرف بخدمتكم دائمًا')
  }
  static get FONTS(): any {
    return R.once(this, 'FONTS', () => R.l('صغير', 'عادي', 'كبير'))
  }
  static get TYPES(): any {
    return R.once(this, 'TYPES', () =>
      R.m(
        [
          'sale',
          R.m(
            ['label', 'فاتورة البيع'],
            ['desc', 'الإيصال الحراري وفاتورة A4 والفاتورة الضريبية — قالبٌ واحد يحكم الثلاث'],
            ['section', 'المبيعات'],
            ['legacy', true],
            ['paper', true],
            ['strip', true],
            ['localized', true],
            [
              'fields',
              R.m(
                ['show_logo', true],
                ['show_branch', true],
                ['show_employee', true],
                ['show_customer', true],
                ['show_datetime', true],
                ['show_items_count', true],
                ['show_vat_no', false],
                ['show_qr', true],
                ['show_phone', true],
                ['show_website', false],
                ['show_payment_status', false]
              ),
            ]
          ),
        ],
        [
          'customer_invoice',
          R.m(
            ['label', 'فاتورة العميل'],
            ['desc', 'الورقة التي تُرسَل إلى الشركات والجهات مقابل بضاعةٍ أو خدمة'],
            ['section', 'المبيعات'],
            ['footer', ''],
            ['fields', R.m(['show_logo', true], ['show_vat_no', true], ['show_notes', true])]
          ),
        ],
        [
          'delivery',
          R.m(
            ['label', 'سند تسليم'],
            ['desc', 'يمشي مع الشحنة ويُوقَّع عند الاستلام — أصنافٌ بلا أسعار'],
            ['section', 'المبيعات'],
            [
              'fields',
              R.m(
                ['show_logo', true],
                ['show_branch', true],
                ['show_employee', true],
                ['show_customer', true],
                ['show_datetime', true],
                ['show_items_count', true],
                ['show_prices', false],
                ['show_notes', true],
                ['show_signature', true]
              ),
            ]
          ),
        ],
        [
          'purchase',
          R.m(
            ['label', 'أمر شراء'],
            ['desc', 'يُرسل إلى المورّد بما يُطلب منه وكميّاته'],
            ['section', 'المشتريات'],
            ['footer', ''],
            [
              'fields',
              R.m(
                ['show_logo', true],
                ['show_supplier', true],
                ['show_branch', false],
                ['show_datetime', true],
                ['show_items_count', true],
                ['show_prices', true],
                ['show_notes', true],
                ['show_vat_no', true],
                ['show_signature', false]
              ),
            ]
          ),
        ],
        [
          'grn',
          R.m(
            ['label', 'سند استلام بضاعة'],
            ['desc', 'يُوقَّع عند باب المخزن حين تصل الشحنة'],
            ['section', 'المشتريات'],
            ['footer', ''],
            [
              'fields',
              R.m(
                ['show_logo', true],
                ['show_supplier', true],
                ['show_branch', true],
                ['show_employee', true],
                ['show_datetime', true],
                ['show_items_count', true],
                ['show_prices', false],
                ['show_notes', true],
                ['show_signature', true]
              ),
            ]
          ),
        ],
        [
          'supplier_invoice',
          R.m(
            ['label', 'فاتورة المورّد'],
            ['desc', 'سندُ ما على المتجر لمورّده — مرجعُه وتواريخه ومبالغه'],
            ['section', 'المشتريات'],
            ['footer', ''],
            [
              'fields',
              R.m(
                ['show_logo', true],
                ['show_supplier', true],
                ['show_datetime', true],
                ['show_vat_no', true],
                ['show_notes', true]
              ),
            ]
          ),
        ],
        [
          'credit_note',
          R.m(
            ['label', 'إشعار دائن'],
            ['desc', 'يُنقص ذمّةَ العميل عمّا رُدّ أو خُصم من فاتورةٍ صدرت'],
            ['section', 'المبيعات'],
            ['footer', ''],
            ['fields', R.m(['show_logo', true], ['show_vat_no', true], ['show_notes', true])]
          ),
        ],
        [
          'quotation',
          R.m(
            ['label', 'عرض سعر'],
            ['desc', 'يُعرض على الجهة بأسعاره وصلاحيته — ويصير فاتورةً إن قُبل'],
            ['section', 'المبيعات'],
            ['footer', ''],
            [
              'fields',
              R.m(
                ['show_logo', true],
                ['show_vat_no', true],
                ['show_notes', true],
                ['show_signature', true]
              ),
            ]
          ),
        ],
        [
          'customer_receipt',
          R.m(
            ['label', 'سند قبض'],
            ['desc', 'إقرارٌ بقبض مبلغٍ من عميل — وما سُدِّد به من فواتير'],
            ['section', 'المبيعات'],
            ['footer', ''],
            [
              'fields',
              R.m(
                ['show_logo', true],
                ['show_datetime', true],
                ['show_vat_no', true],
                ['show_notes', true],
                ['show_signature', true]
              ),
            ]
          ),
        ]
      )
    )
  }

  static cast($field: any, $raw: any, $default: any): any {
    let $value: any
    $field = R.s($field)
    if (F.str_starts_with($field, 'show_')) {
      if (R.t(F.is_bool($raw))) {
        return $raw
      }
      return $raw == null ? R.t($default) : $raw === '1' || $raw === 1 || $raw === true
    }
    $value = $raw == null ? $default : R.s($raw)
    if ($field === 'font' && !F.in_array($value, DocumentTemplates.FONTS, true)) {
      return $default
    }
    if ($field === 'paper' && !F.in_array($value, DocumentTemplates.papers(), true)) {
      return $default
    }
    if ($field === 'strip' && !F.in_array($value, DocumentTemplates.strips(), true)) {
      return $default
    }
    return $value
  }

  static defaults($type: any): any {
    let $spec: any, $out: any
    $type = R.s($type)
    $spec = R.at(DocumentTemplates.TYPES, $type) ?? R.l()
    $out = R.cp(R.at($spec, 'fields') ?? R.l())
    $out = R.put($out, ['header'], '')
    $out = R.put($out, ['footer'], R.cp(R.at($spec, 'footer') ?? DocumentTemplates.DEFAULT_FOOTER))
    $out = R.put($out, ['font'], 'عادي')
    if ((R.at($spec, 'localized') ?? false) === true) {
      $out = R.put($out, ['header_en'], '')
      $out = R.put($out, ['footer_en'], '')
    }
    if ((R.at($spec, 'paper') ?? false) === true) {
      $out = R.put($out, ['paper'], R.cp(PaperSize.DEFAULT))
    }
    if ((R.at($spec, 'strip') ?? false) === true) {
      $out = R.put($out, ['strip'], R.cp(PaperSize.T80))
    }
    return $out
  }

  static key($type: any, $field: any): any {
    let $spec: any
    $type = R.s($type)
    $field = R.s($field)
    $spec = R.at(DocumentTemplates.TYPES, $type) ?? null
    if ($spec == null) {
      return 'tpl_' + R.s($type) + '_' + R.s($field)
    }
    if ((R.at($spec, 'legacy') ?? false) === true) {
      return $field === 'paper' ? 'paper' : 'tpl_' + R.s($field)
    }
    return 'tpl_' + R.s($type) + '_' + R.s($field)
  }

  static papers(): any {
    return PaperSize.sheets()
  }

  static rules($type: any): any {
    let $rules: any, $field: any, $default: any
    void $default
    $type = R.s($type)
    $rules = R.l()
    L1: for (const [k1, v1] of R.each(DocumentTemplates.defaults($type))) {
      $field = k1
      $default = v1
      $rules = R.put(
        $rules,
        [$field],
        R.cp(
          F.str_starts_with($field, 'show_')
            ? R.l('sometimes', 'boolean')
            : $field === 'font'
              ? R.l('sometimes', 'in:' + F.implode(',', DocumentTemplates.FONTS))
              : $field === 'paper'
                ? R.l('sometimes', 'in:' + F.implode(',', DocumentTemplates.papers()))
                : $field === 'strip'
                  ? R.l('sometimes', 'in:' + F.implode(',', DocumentTemplates.strips()))
                  : $field === 'header' || $field === 'header_en'
                    ? R.l('sometimes', 'nullable', 'string', 'max:120')
                    : R.l('sometimes', 'nullable', 'string', 'max:500')
        )
      )
    }
    return $rules
  }

  static async save($businessId: any, $type: any, $data: any): Promise<any> {
    let $field: any, $value: any
    $businessId = R.int($businessId)
    $type = R.s($type)
    L2: for (const [k2, v2] of R.each($data)) {
      $field = k2
      $value = v2
      if (!F.array_key_exists($field, DocumentTemplates.defaults($type))) {
        continue L2
      }
      await Setting.query().updateOrCreate(
        R.m(['business_id', $businessId], ['key', DocumentTemplates.key($type, $field)]),
        R.m([
          'value',
          F.str_starts_with($field, 'show_') ? (R.t($value) ? '1' : '0') : R.s($value ?? ''),
        ])
      )
    }
  }

  static async settings($businessId: any, $type: any, $override: any = null): Promise<any> {
    let $defaults: any,
      $saved: any,
      $stripKey: any,
      $legacy: any,
      $out: any,
      $field: any,
      $default: any,
      $raw: any
    $businessId = R.int($businessId)
    $type = R.s($type)
    $defaults = DocumentTemplates.defaults($type)
    $saved = R.cp(
      await R.call(
        R.call(Setting.query().where('business_id', $businessId), 'whereIn', [
          'key',
          F.array_map(($f: any): any => DocumentTemplates.key($type, $f), F.array_keys($defaults)),
        ]),
        'pluck',
        ['value', 'key']
      )
    )
    $stripKey = DocumentTemplates.key($type, 'strip')
    if (F.array_key_exists('strip', $defaults) && !R.t(R.call($saved, 'has', [$stripKey]))) {
      $legacy = R.s(R.at($saved, DocumentTemplates.key($type, 'paper')) ?? '')
      if (F.in_array($legacy, DocumentTemplates.strips(), true)) {
        $saved = R.put($saved, [$stripKey], R.cp($legacy))
      }
    }
    $out = R.l()
    L3: for (const [k3, v3] of R.each($defaults)) {
      $field = k3
      $default = v3
      $raw =
        $override != null && F.array_key_exists($field, $override)
          ? R.at($override, $field)
          : (R.at($saved, DocumentTemplates.key($type, $field)) ?? null)
      $out = R.put($out, [$field], R.cp(DocumentTemplates.cast($field, $raw, $default)))
    }
    return $out
  }

  static strips(): any {
    return PaperSize.strips()
  }
}
R.register(DocumentTemplates)
