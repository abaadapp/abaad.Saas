// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { PlatformDocument } from './PlatformDocument.js'
import { Plan } from './Plan.js'
import { Setting } from './Setting.js'
import { AlreadySigned } from './AlreadySigned.js'
import { UnifiedAgreement } from './UnifiedAgreement.js'
import { DocumentForms } from './DocumentForms.js'
import { Activity } from './Activity.js'
import { Billing } from './Billing.js'
import { R, F, Str, Storage, Log, RuntimeException, DB, Carbon } from '../../render/runtime.js'
import { Pdf } from '../../../pdf/native/pdf.js'

export class PlatformDocuments {
  static fqcn = 'App\\Support\\PlatformDocuments'
  static get FIELDS(): any {
    return R.once(this, 'FIELDS', () =>
      R.l(
        R.m(['k', 'name'], ['ar', 'اسم العميل'], ['en', 'Full name'], ['req', true]),
        R.m(['k', 'biz'], ['ar', 'اسم النشاط'], ['en', 'Business name'], ['req', true]),
        R.m(
          ['k', 'cr'],
          ['ar', 'السجل التجاري'],
          ['en', 'CR number'],
          ['req', true],
          ['dir', 'ltr']
        ),
        R.m(
          ['k', 'civil'],
          ['ar', 'الرقم المدني'],
          ['en', 'Civil ID'],
          ['req', true],
          ['dir', 'ltr']
        ),
        R.m(
          ['k', 'phone'],
          ['ar', 'الهاتف'],
          ['en', 'Phone'],
          ['req', true],
          ['dir', 'ltr'],
          ['type', 'tel']
        ),
        R.m(
          ['k', 'email'],
          ['ar', 'البريد الإلكتروني'],
          ['en', 'Email'],
          ['req', false],
          ['dir', 'ltr'],
          ['type', 'email']
        ),
        R.m(['k', 'addr'], ['ar', 'العنوان'], ['en', 'Address'], ['req', false]),
        R.m(
          ['k', 'branches'],
          ['ar', 'عدد الفروع'],
          ['en', 'Branches'],
          ['req', false],
          ['dir', 'ltr'],
          ['type', 'number']
        )
      )
    )
  }
  static get CONSENT(): any {
    return R.once(
      this,
      'CONSENT',
      () =>
        'أقر بأن البيانات أعلاه صحيحة، وأوافق على الشروط والأحكام الواردة في هذا المستند، وأن رسم توقيعي هنا وضغطي «إرسال التوقيع» توقيع مني على هذا المستند.'
    )
  }
  static get MAX_SIGNATURE_BYTES(): any {
    return R.once(this, 'MAX_SIGNATURE_BYTES', () => 400000)
  }
  static get TIMEZONE(): any {
    return R.once(this, 'TIMEZONE', () => 'Asia/Muscat')
  }
  static get DEFAULT_DAYS(): any {
    return R.once(this, 'DEFAULT_DAYS', () => 14)
  }
  static get CYCLES(): any {
    return R.once(this, 'CYCLES', () =>
      R.m(
        [
          'monthly',
          R.m(
            ['label', 'شهري'],
            ['en', 'Monthly'],
            ['unit', 'شهريًا'],
            ['months', 1],
            ['duration', 'شهر واحد']
          ),
        ],
        [
          'semiannual',
          R.m(
            ['label', 'نصف سنوي'],
            ['en', 'Semi-annual'],
            ['unit', 'كل ستة أشهر'],
            ['months', 6],
            ['duration', '6 أشهر']
          ),
        ],
        [
          'yearly',
          R.m(
            ['label', 'سنوي'],
            ['en', 'Yearly'],
            ['unit', 'سنويًا'],
            ['months', 12],
            ['duration', '12 شهرًا']
          ),
        ]
      )
    )
  }

  static async archive($doc: any): Promise<any> {
    let $bytes: any, $path: any, $saved: any
    if (!R.same(R.prop($doc, 'status'), PlatformDocument.SIGNED) || R.t(R.prop($doc, 'pdf_path'))) {
      return null
    }
    $bytes = R.s(R.call(await PlatformDocuments.pdf($doc), 'getContent', []))
    $path = 'documents/' + R.s(R.prop($doc, 'id')) + '/signed-' + R.s(Str.random(16)) + '.pdf'
    R.call(Storage.disk('local'), 'put', [$path, $bytes])
    $saved = await R.call(
      R.call(PlatformDocument.query().whereKey(R.prop($doc, 'id')), 'whereNull', ['pdf_path']),
      'update',
      [R.m(['pdf_path', $path], ['pdf_hash', F.hash('sha256', $bytes)])]
    )
    if (R.t($saved)) {
      R.call($doc, 'forceFill', [R.m(['pdf_path', $path], ['pdf_hash', F.hash('sha256', $bytes)])])
    } else {
      await R.call(Storage.disk('local'), 'delete', [$path])
      await R.call($doc, 'refresh', [])
    }
  }

  static clean($client: any): any {
    let $out: any, $k: any, $v: any
    $out = R.l()
    L1: for (const [, v1] of R.each(PlatformDocuments.keys())) {
      $k = v1
      $v = F.trim(R.s(R.at($client, $k) ?? ''))
      if ($v !== '') {
        $out = R.put($out, [$k], R.cp(F.mb_substr($v, 0, 190)))
      }
    }
    return $out
  }

  static date($at: any): any {
    return R.t($at)
      ? R.call(R.call(R.call($at, 'copy', []), 'timezone', [F.config('app.timezone')]), 'format', [
          'Y-m-d H:i',
        ])
      : '—'
  }

  static day($at: any): any {
    return R.t($at) ? R.call($at, 'format', ['Y-m-d']) : '—'
  }

  static decodeSignature($dataUrl: any): any {
    $dataUrl = R.s($dataUrl)
    return F.signature_bytes($dataUrl)
  }

  static async findByToken($token: any): Promise<any> {
    $token = R.s($token)
    if ($token === '' || F.strlen($token) > 128) {
      return null
    }
    return (
      (await R.call(
        R.call(
          PlatformDocument.query().where('token_hash', F.hash('sha256', $token)),
          'whereNotNull',
          ['kind']
        ),
        'first',
        []
      )) ??
      (await R.call(
        R.call(PlatformDocument.query().where('token', $token), 'whereNull', ['kind']),
        'first',
        []
      ))
    )
  }

  static async hash($doc: any, $png: any = null): Promise<any> {
    let $signed: any
    if ($png != null) $png = R.s($png)
    $png ??= R.t(R.prop($doc, 'signature_path'))
      ? R.s(await R.call(Storage.disk('local'), 'get', [R.prop($doc, 'signature_path')]))
      : ''
    $signed = R.m(
      ['number', R.prop($doc, 'number')],
      ['issued', R.call(F.optional(R.prop($doc, 'created_at')), 'format', ['Y-m-d'])],
      ['renews', R.prop($doc, 'renews_document_id')],
      ['provider', R.prop($doc, 'provider')],
      ['service', R.prop($doc, 'service')],
      ['title', R.prop($doc, 'title')],
      ['title_en', R.prop($doc, 'title_en')],
      ['terms', R.prop($doc, 'terms')],
      ['plan', await R.prop($doc, 'plan')],
      [
        'term',
        R.l(
          R.call(F.optional(R.prop($doc, 'term_starts_on')), 'format', ['Y-m-d']),
          R.call(F.optional(R.prop($doc, 'term_ends_on')), 'format', ['Y-m-d'])
        ),
      ],
      ['amount', R.prop($doc, 'amount') == null ? null : R.s(R.prop($doc, 'amount'))],
      ['amount_label', R.prop($doc, 'amount_label')],
      ['client', R.prop($doc, 'client')],
      ['consent', R.prop($doc, 'consent_text')],
      ['agreed_at', R.call(F.optional(R.prop($doc, 'agreed_at')), 'format', ['Y-m-d H:i:s'])],
      ['signed_at', R.call(F.optional(R.prop($doc, 'signed_at')), 'format', ['Y-m-d H:i:s'])],
      ['signer_ip', R.prop($doc, 'signer_ip')],
      ['signer_agent', R.prop($doc, 'signer_agent')],
      ['signature', F.hash('sha256', $png)]
    )
    if (R.prop($doc, 'kind') != null) {
      $signed = R.add(
        $signed,
        R.m(
          ['kind', R.prop($doc, 'kind')],
          ['id', R.prop($doc, 'id')],
          ['language', R.prop($doc, 'language')],
          ['signer_role', R.prop($doc, 'signer_role')],
          ['consent_version', R.prop($doc, 'consent_version')],
          ['composed', R.prop($doc, 'composed')],
          ['terms_versions', R.prop($doc, 'terms_versions')],
          ['source_hash', R.prop($doc, 'source_hash')],
          ['signup_document_id', R.prop($doc, 'signup_document_id')],
          ['parent', R.prop($doc, 'parent_document_id')],
          ['orders', R.prop($doc, 'order_ids')],
          ['signature_path', R.prop($doc, 'signature_path')]
        )
      )
    }
    if (R.t(R.prop($doc, 'form'))) {
      $signed = R.add(
        $signed,
        R.m(
          ['form', R.prop($doc, 'form')],
          ['team', R.prop($doc, 'team')],
          ['answers', R.prop($doc, 'answers')]
        )
      )
    }
    return F.hash('sha256', F.json_encode(R.cp($signed), 256))
  }

  static async intact($doc: any): Promise<any> {
    if (R.prop($doc, 'content_hash') == null) {
      return false
    }
    if (
      R.prop($doc, 'kind') != null &&
      !F.str_starts_with(
        R.s(R.prop($doc, 'signature_path')),
        'documents/' + R.s(R.prop($doc, 'id')) + '/'
      )
    ) {
      return false
    }
    return F.hash_equals(R.prop($doc, 'content_hash'), await PlatformDocuments.hash($doc))
  }

  static issuedOn($doc: any): any {
    return R.t(R.prop($doc, 'created_at'))
      ? R.call(
          R.call(R.call(R.prop($doc, 'created_at'), 'copy', []), 'timezone', [
            PlatformDocuments.TIMEZONE,
          ]),
          'format',
          ['Y/m/d']
        )
      : '—'
  }

  static keys(): any {
    return F.array_column(PlatformDocuments.FIELDS, 'k')
  }

  static label($client: any): any {
    let $who: any
    $who = F.implode(
      ' — ',
      F.array_filter(R.l(R.at($client, 'name') ?? null, R.at($client, 'biz') ?? null))
    )
    return F.mb_substr(
      F.implode(' · ', F.array_filter(R.l($who, R.at($client, 'phone') ?? null))),
      0,
      250
    )
  }

  static limits($plan: any): any {
    let $part: any
    $part = ($n: any, $one: any, $many: any): any => {
      $one = R.s($one)
      $many = R.s($many)
      return R.int($n) === 1 ? $one : 'حتى ' + F.number_format(R.int($n)) + ' ' + R.s($many)
    }
    return F.implode(
      ' · ',
      R.l(
        R.prop($plan, 'max_branches') == null
          ? 'فروع غير محدودة'
          : $part(R.prop($plan, 'max_branches'), 'فرع واحد', 'فروع'),
        R.prop($plan, 'max_employees') == null
          ? 'مستخدمون بلا حد'
          : $part(R.prop($plan, 'max_employees'), 'مستخدم واحد', 'مستخدم'),
        R.prop($plan, 'max_products') == null
          ? 'منتجات غير محدودة'
          : $part(R.prop($plan, 'max_products'), 'منتج واحد', 'منتج')
      )
    )
  }

  static async paper($doc: any): Promise<any> {
    let $e: any, $bytes: any
    if (R.same(R.prop($doc, 'status'), PlatformDocument.SIGNED)) {
      if (
        !R.t(R.prop($doc, 'pdf_path')) ||
        !R.t(await R.call(Storage.disk('local'), 'exists', [R.prop($doc, 'pdf_path')]))
      ) {
        if (R.t(R.prop($doc, 'pdf_path'))) {
          Log.warning('archived document paper missing', R.m(['document', R.prop($doc, 'id')]))
          await R.call(PlatformDocument.query().whereKey(R.prop($doc, 'id')), 'update', [
            R.m(['pdf_path', null], ['pdf_hash', null]),
          ])
          R.call($doc, 'forceFill', [R.m(['pdf_path', null], ['pdf_hash', null])])
        }
        try {
          await PlatformDocuments.archive($doc)
        } catch (err: any) {
          {
            $e = err
            Log.warning(
              'signed document paper not archived',
              R.m(['document', R.prop($doc, 'id')], ['error', R.call($e, 'getMessage', [])])
            )
          }
        }
      }
      if (
        R.t(R.prop($doc, 'pdf_path')) &&
        R.t(await R.call(Storage.disk('local'), 'exists', [R.prop($doc, 'pdf_path')]))
      ) {
        $bytes = R.s(await R.call(Storage.disk('local'), 'get', [R.prop($doc, 'pdf_path')]))
        if (
          R.t(R.prop($doc, 'pdf_hash')) &&
          R.t(F.hash_equals(R.prop($doc, 'pdf_hash'), F.hash('sha256', $bytes)))
        ) {
          return F.response(
            $bytes,
            200,
            R.m(
              ['Content-Type', 'application/pdf'],
              ['Content-Disposition', 'inline; filename="' + R.s(R.prop($doc, 'number')) + '.pdf"']
            )
          )
        }
        Log.warning(
          'archived document paper does not match its hash',
          R.m(['document', R.prop($doc, 'id')])
        )
      }
    }
    return await PlatformDocuments.pdf($doc)
  }

  static async pdf($doc: any, $preview: any = false): Promise<any> {
    let $was: any, $html: any
    $preview = R.t($preview)
    $was = R.call(F.app(), 'getLocale', [])
    if (
      R.prop($doc, 'kind') != null &&
      F.in_array(R.prop($doc, 'language'), R.l('ar', 'en'), true)
    ) {
      R.call(F.app(), 'setLocale', [R.prop($doc, 'language')])
    }
    try {
      $html = await R.call(
        F.view(
          R.prop($doc, 'kind') != null ? 'pdf.platform-agreement' : 'pdf.platform-document',
          R.m(
            ['doc', $doc],
            ['provider', PlatformDocuments.providerOf($doc)],
            ['fields', PlatformDocuments.FIELDS],
            ['signature', await PlatformDocuments.signatureDataUri($doc)],
            ['preview', $preview]
          )
        ),
        'render',
        []
      )
      return await Pdf.a4($html, R.prop($doc, 'number'))
    } finally {
      R.call(F.app(), 'setLocale', [$was])
    }
  }

  static planSnapshot($plan: any, $cycle: any): any {
    let _t1: any, $price: any
    $cycle = R.s($cycle)
    $cycle = F.array_key_exists($cycle, PlatformDocuments.CYCLES) ? $cycle : 'monthly'
    $price =
      ((_t1 = $cycle),
      _t1 === 'yearly'
        ? R.num(R.prop($plan, 'yearly_price'))
        : _t1 === 'semiannual'
          ? R.at(
              Plan.cyclePrices(
                R.prop($plan, 'monthly_price'),
                R.prop($plan, 'semiannual_price'),
                R.prop($plan, 'yearly_price')
              ),
              'semiannual'
            )
          : R.num(R.prop($plan, 'monthly_price')))
    return R.m(
      ['plan_id', R.prop($plan, 'id')],
      ['name', R.prop($plan, 'name')],
      ['cycle', $cycle],
      ['cycle_label', R.at(R.at(PlatformDocuments.CYCLES, $cycle), 'label')],
      ['unit', R.at(R.at(PlatformDocuments.CYCLES, $cycle), 'unit')],
      ['duration', R.at(R.at(PlatformDocuments.CYCLES, $cycle), 'duration')],
      ['price', F.number_format($price, 3, '.', '')],
      ['limits', PlatformDocuments.limits($plan)]
    )
  }

  static previewNumber(): any {
    return 'AB-' + R.s(R.call(F.now(PlatformDocuments.TIMEZONE), 'format', ['Ym'])) + '-0000'
  }

  static async provider(): Promise<any> {
    let $s: any, $get: any
    $s = await R.call(
      R.call(Setting.query().whereNull('business_id'), 'whereIn', [
        'key',
        R.l(
          'official_email',
          'phone',
          'website',
          'legal_name',
          'legal_trade_name',
          'legal_cr',
          'legal_address'
        ),
      ]),
      'pluck',
      ['value', 'key']
    )
    $get = async ($k: any) => {
      $k = R.s($k)
      return F.trim(R.s(await R.call($s, 'get', [$k])))
    }
    return R.m(
      ['name', await $get('legal_name')],
      ['legal_name', await $get('legal_name')],
      ['trade_name', await $get('legal_trade_name')],
      ['cr', await $get('legal_cr')],
      ['address', await $get('legal_address')],
      ['email', await $get('official_email')],
      ['phone', await $get('phone')],
      ['website', await $get('website')]
    )
  }

  static providerLine($provider: any): any {
    return F.implode(
      ' — ',
      F.array_filter(
        R.l(
          F.trim(R.s(R.at($provider, 'legal_name') ?? '')),
          (R.at($provider, 'trade_name') ?? '') !== ''
            ? 'الاسم التجاري للمنصة: ' + R.s(R.at($provider, 'trade_name'))
            : null,
          (R.at($provider, 'cr') ?? '') !== ''
            ? 'السجل التجاري رقم ' + R.s(R.at($provider, 'cr'))
            : null
        )
      )
    )
  }

  static providerName($provider: any): any {
    let _t1: any
    return R.t((_t1 = F.trim(R.s(R.at($provider, 'trade_name') ?? ''))))
      ? _t1
      : F.trim(R.s(R.at($provider, 'name') ?? ''))
  }

  static providerOf($doc: any): any {
    return R.add(
      R.prop($doc, 'provider') ?? R.l(),
      R.m(
        ['name', ''],
        ['legal_name', ''],
        ['trade_name', ''],
        ['cr', ''],
        ['address', ''],
        ['email', ''],
        ['phone', ''],
        ['website', '']
      )
    )
  }

  static async sign(
    $document: any,
    $client: any,
    $signature: any,
    $ip: any,
    $agent: any,
    $copyKey: any = null,
    $answers: any = R.l(),
    $signerRole: any = null
  ): Promise<any> {
    let $png: any, $doc: any, $e: any
    $client = R.cp($client)
    $signature = R.s($signature)
    if ($ip != null) $ip = R.s($ip)
    if ($agent != null) $agent = R.s($agent)
    if ($copyKey != null) $copyKey = R.s($copyKey)
    if ($signerRole != null) $signerRole = R.s($signerRole)
    $png = PlatformDocuments.decodeSignature($signature)
    R.unset($client, ['phone'])
    $doc = await DB.transaction(async () => {
      let $doc: any,
        $unified: any,
        $role: any,
        _t1c1: any,
        $form: any,
        $given: any,
        $values: any,
        $missing: any,
        $path: any,
        _t2c1: any
      $doc = await R.call(
        R.call(PlatformDocument.query().whereKey(R.prop($document, 'id')), 'lockForUpdate', []),
        'firstOrFail',
        []
      )
      if (R.same(R.prop($doc, 'status'), PlatformDocument.SIGNED)) {
        R.raise(new AlreadySigned(F.__('وُقِّع هذا المستند من قبل.')))
      }
      if (!R.t(R.call($doc, 'signable', []))) {
        R.raise(new RuntimeException(F.__('هذا الرابط لم يعد صالحًا للتوقيع.')))
      }
      $unified = R.prop($doc, 'kind') != null
      $role = R.t($unified) ? F.mb_substr(F.trim(R.s($signerRole)), 0, 120) : null
      if (R.t($unified) && R.t(await UnifiedAgreement.superseded($doc))) {
        R.raise(new RuntimeException(F.__('هذا الرابط لم يعد صالحًا للتوقيع.')))
      }
      $form = R.t((_t1c1 = R.prop($doc, 'form'))) ? _t1c1 : null
      $given = R.t($form) ? await DocumentForms.clean($form, $answers, 'client') : R.l()
      if (R.t($unified)) {
        $values = F.array_merge(
          R.prop($doc, 'client') ?? R.l(),
          F.array_intersect_key(PlatformDocuments.clean(R.cp($client)), R.m(['name', 1]))
        )
        $missing = R.l()
        if ((R.at($values, 'name') ?? '') === '') {
          $missing = R.put($missing, [R.NEXT], R.cp(F.__('اسم الموقّع')))
        }
        if ($role === '') {
          $missing = R.put($missing, [R.NEXT], R.cp(F.__('صفة الموقّع')))
        }
      } else if (R.t(DocumentForms.asksClient($form))) {
        $values = R.prop($doc, 'client') ?? R.l()
        $missing = R.cp(DocumentForms.missing($form, $given))
      } else {
        $values = F.array_merge(
          R.prop($doc, 'client') ?? R.l(),
          PlatformDocuments.clean(R.cp($client))
        )
        $missing = R.cp(
          F.array_map(
            ($f: any): any => R.at($f, 'ar'),
            F.array_values(
              F.array_filter(
                PlatformDocuments.FIELDS,
                (
                  ($values: any): any =>
                  ($f: any): any =>
                    R.t(R.at($f, 'req')) && (R.at($values, R.at($f, 'k')) ?? '') === ''
                )($values)
              )
            )
          )
        )
      }
      if (R.t($missing)) {
        R.raise(
          new RuntimeException(
            F.__('أكمل: :fields', R.m(['fields', F.implode('، ', R.cp($missing))]))
          )
        )
      }
      $path = 'documents/' + R.s(R.prop($doc, 'id')) + '/signature-' + R.s(Str.random(24)) + '.png'
      if (!R.t(R.call(Storage.disk('local'), 'put', [$path, $png]))) {
        R.raise(new RuntimeException(F.__('تعذّر حفظ التوقيع الآن — أعد الإرسال بعد قليل.')))
      }
      R.call($doc, 'forceFill', [
        R.m(
          ['client', $values],
          ['client_label', PlatformDocuments.label($values)],
          ['status', PlatformDocument.SIGNED],
          ['signed_at', F.now()],
          ['agreed_at', F.now()],
          [
            'consent_text',
            R.t($unified)
              ? await UnifiedAgreement.consent(R.s(R.prop($doc, 'language')))
              : (DocumentForms.consent($form) ?? PlatformDocuments.CONSENT),
          ],
          ['signer_role', $role],
          ['consent_version', R.t($unified) ? UnifiedAgreement.CONSENT_VERSION : null],
          ['answers', R.t($form) ? (R.t((_t2c1 = $given)) ? _t2c1 : null) : null],
          [
            'copy_key_hash',
            $copyKey != null && $copyKey !== '' ? F.hash('sha256', $copyKey) : null,
          ],
          ['signer_ip', R.t($ip) ? F.mb_substr($ip, 0, 45) : null],
          ['signer_agent', R.t($agent) ? F.mb_substr($agent, 0, 512) : null],
          ['signature_path', $path]
        ),
      ])
      R.setProp($doc, 'content_hash', await PlatformDocuments.hash($doc, $png))
      await R.call($doc, 'save', [])
      await Activity.log(
        'updated',
        'وقّع العميل المستند: ' +
          R.s(R.prop($doc, 'number')) +
          ' — ' +
          R.s(R.at($values, 'biz') ?? R.at($values, 'name') ?? ''),
        R.m(
          ['business_id', null],
          ['subject_id', R.prop($doc, 'id')],
          ['subject_type', 'App\\Models\\PlatformDocument']
        )
      )
      return $doc
    })
    try {
      await PlatformDocuments.archive($doc)
    } catch (err: any) {
      {
        $e = err
        Log.warning(
          'signed document paper not archived',
          R.m(['document', R.prop($doc, 'id')], ['error', R.call($e, 'getMessage', [])])
        )
      }
    }
    return $doc
  }

  static async signatureDataUri($doc: any): Promise<any> {
    if (
      !R.t(R.prop($doc, 'signature_path')) ||
      !R.t(await R.call(Storage.disk('local'), 'exists', [R.prop($doc, 'signature_path')]))
    ) {
      return null
    }
    return (
      'data:image/png;base64,' +
      R.s(
        F.base64_encode(
          R.s(await R.call(Storage.disk('local'), 'get', [R.prop($doc, 'signature_path')]))
        )
      )
    )
  }

  static termEnd($start: any, $cycle: any): any {
    $cycle = R.s($cycle)
    return R.call(Carbon.instance(Billing.extend($start, $cycle)), 'startOfDay', [])
  }
}
R.register(PlatformDocuments)
