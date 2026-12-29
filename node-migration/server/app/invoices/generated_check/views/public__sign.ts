// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { PlatformDocument } from '../classes/PlatformDocument.js'
import { PlatformDocuments } from '../classes/PlatformDocuments.js'
import { R, F } from '../../render/runtime.js'

export default async function (env: any, v: any): Promise<void> {
  let _t1: any, _t2: any
  env.w('\n')
  v.state = R.call(v.doc, 'state', [])
  v.signed = R.same(v.state, PlatformDocument.SIGNED)
  v.open = R.same(v.state, PlatformDocument.SENT)
  v.client = R.prop(v.doc, 'client') ?? R.l()
  v.plan = await R.prop(v.doc, 'plan')
  v.val = ($k: any): any => {
    $k = R.s($k)
    return F.old('client.' + R.s($k), R.at(v.client, $k) ?? '')
  }
  v.num = 0
  v.next = (): any => {
    return F.str_pad(R.s((v.num = R.num(v.num) + 1)), 2, '0', 0)
  }
  v.form ??= null
  v.preview ??= false
  v.shown = PlatformDocuments.providerName(v.provider)
  v.contact = v.shown !== '' ? v.shown : 'مُرسِل المستند'
  env.w(
    '<!DOCTYPE html>\n<html lang="ar" dir="rtl">\n<head>\n    <meta charset="utf-8">\n    <meta name="viewport" content="width=device-width, initial-scale=1">\n    <meta name="robots" content="noindex, nofollow">\n    <meta name="referrer" content="no-referrer">\n    <title>'
  )
  env.w(F.e(R.prop(v.doc, 'title')))
  if (v.shown !== '') {
    env.w(' — ')
    env.w(F.e(v.shown))
  }
  env.w(
    '</title>\n    <style>\n        :root {\n            --ink: #0f0f0f; --muted: #6b7280; --faint: #9ca3af;\n            --rule: #e7e8ea; --card: #fff; --soft: #f6f6f5;\n            --ok: #047857; --bad: #b91c1c;\n        }\n        * { box-sizing: border-box; }\n        body {\n            margin: 0; padding: 16px 12px 48px;\n            background: #f2f2f1; color: var(--ink);\n            font: 15px/1.7 -apple-system, "Segoe UI", system-ui, "Helvetica Neue", Arial, sans-serif;\n        }\n        .sheet { max-width: 760px; margin: 0 auto; background: var(--card); border: 1px solid var(--rule); border-radius: 18px; overflow: hidden; }\n        .pad { padding: 22px 20px; }\n        .rule { border-top: 1px solid var(--rule); }\n        .muted { color: var(--muted); }\n        .faint { color: var(--faint); }\n        .xs { font-size: 12px; }\n        .sm { font-size: 13.5px; }\n        .ltr { direction: ltr; unicode-bidi: isolate; }\n        .top { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; }\n        .logo { height: 26px; width: auto; display: block; margin-bottom: 6px; }\n        .brand { font-size: 15px; font-weight: 700; }\n        h1 { font-size: 24px; margin: 0; line-height: 1.3; }\n        h1 small { display: block; font-size: 13px; font-weight: 500; color: var(--muted); }\n        .meta { text-align: end; font-size: 13px; color: var(--muted); }\n        .meta b { color: var(--ink); font-weight: 600; }\n        .parties { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }\n        .party { background: var(--soft); border-radius: 12px; padding: 12px 14px; }\n        .party .who { font-weight: 700; font-size: 16px; }\n        h2 { font-size: 15px; margin: 0 0 12px; display: flex; gap: 8px; align-items: baseline; }\n        h2 .n { color: var(--faint); font-variant-numeric: tabular-nums; }\n        h2 .en { color: var(--faint); font-weight: 500; font-size: 12px; }\n        .fields { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 12px; }\n        label.f { display: block; font-size: 12.5px; color: var(--muted); }\n        label.f .req { color: var(--bad); }\n        label.f .en { color: var(--faint); font-size: 11px; margin-inline-start: 4px; }\n        input.t {\n            width: 100%; margin-top: 4px; padding: 10px 12px; font: inherit; font-size: 15px;\n            border: 1px solid var(--rule); border-radius: 10px; background: #fff; color: var(--ink);\n        }\n        input.t:focus { outline: 2px solid #11111122; border-color: var(--ink); }\n        .ro { margin-top: 4px; padding: 10px 12px; border-radius: 10px; background: var(--soft); min-height: 44px; }\n        .plan { display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; border: 1.5px solid var(--ink); border-radius: 14px; padding: 14px 16px; }\n        .plan .name { font-weight: 700; font-size: 17px; }\n        .price { font-size: 22px; font-weight: 800; white-space: nowrap; }\n        .price small { font-size: 13px; font-weight: 500; color: var(--muted); }\n        .term { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 8px; margin-top: 10px; }\n        .term div { background: var(--soft); border-radius: 10px; padding: 8px 12px; }\n        .term span { display: block; font-size: 12px; color: var(--muted); }\n        .term b { font-weight: 700; }\n        ol.terms { margin: 0; padding: 0 18px 0 0; }\n        ol.terms li { margin-bottom: 8px; }\n        ol.terms b { font-weight: 700; }\n        .agree { display: flex; gap: 10px; align-items: flex-start; background: var(--soft); border-radius: 12px; padding: 12px 14px; cursor: pointer; }\n        .agree input { width: 20px; height: 20px; margin-top: 3px; accent-color: #0f0f0f; flex-shrink: 0; }\n        .pad-sig { position: relative; margin-top: 12px; border: 1.5px dashed #c9cbcf; border-radius: 14px; background: #fff; touch-action: none; }\n        canvas#sig { display: block; width: 100%; height: 190px; border-radius: 14px; cursor: crosshair; }\n        .sig-hint { position: absolute; inset-inline: 0; top: 50%; transform: translateY(-50%); text-align: center; color: var(--faint); pointer-events: none; font-size: 14px; }\n        .row { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-top: 8px; flex-wrap: wrap; }\n        .btn {\n            display: inline-flex; align-items: center; justify-content: center; gap: 8px;\n            padding: 12px 18px; border-radius: 12px; border: 1px solid var(--ink); background: var(--ink); color: #fff;\n            font: inherit; font-weight: 700; font-size: 15px; cursor: pointer; text-decoration: none;\n        }\n        .btn.ghost { background: #fff; color: var(--ink); border-color: var(--rule); font-weight: 600; }\n        .btn[disabled] { opacity: .4; cursor: not-allowed; }\n        .wide { width: 100%; }\n        .alert { border-radius: 12px; padding: 12px 14px; font-size: 14px; }\n        .alert.bad { background: #fef2f2; color: #7f1d1d; }\n        .alert.ok { background: #ecfdf5; color: #065f46; }\n        .alert.info { background: var(--soft); color: var(--ink); }\n        .stamp { display: flex; align-items: center; gap: 10px; color: var(--ok); font-weight: 700; }\n        .stamp .tick { width: 30px; height: 30px; border-radius: 50%; background: var(--ok); color: #fff; display: inline-flex; align-items: center; justify-content: center; }\n        .sig-img { max-width: 260px; max-height: 110px; display: block; margin-top: 8px; }\n        .hash { word-break: break-all; }\n        footer { max-width: 760px; margin: 14px auto 0; text-align: center; }\n        .highlights { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 8px; }\n        .highlights div { background: var(--soft); border-radius: 12px; padding: 10px 12px; font-size: 13.5px; }\n        .highlights span { display: block; font-size: 12px; color: var(--muted); }\n        .para { margin: 0 0 10px; }\n        ul.items { margin: 0 0 10px; padding: 0 18px 0 0; }\n        ul.items li { margin-bottom: 4px; }\n        .note { background: var(--soft); border-radius: 10px; padding: 10px 12px; font-size: 13.5px; margin: 8px 0; }\n        .after { font-size: 12.5px; color: var(--muted); margin: -6px 0 10px; }\n        .cols { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }\n        .col { border: 1px solid var(--rule); border-radius: 12px; padding: 10px 12px; }\n        .col-head { font-weight: 700; font-size: 13.5px; margin-bottom: 6px; }\n        .form-field { margin-bottom: 10px; }\n        .checks { margin: 6px 0 10px; }\n        label.check { display: flex; gap: 8px; align-items: flex-start; margin: 4px 0; font-size: 14px; cursor: pointer; }\n        label.check input { width: 18px; height: 18px; margin-top: 3px; accent-color: #0f0f0f; flex-shrink: 0; }\n        .box { width: 18px; height: 18px; border: 1px solid var(--muted); border-radius: 4px; display: inline-flex; align-items: center; justify-content: center; font-size: 12px; flex-shrink: 0; margin-top: 3px; }\n        .yesno { display: flex; gap: 14px; align-items: center; flex-wrap: wrap; margin: 8px 0; }\n        .grid-wrap { overflow-x: auto; margin: 8px 0 10px; }\n        table.grid { width: 100%; border-collapse: collapse; font-size: 13px; min-width: 460px; }\n        table.grid th, table.grid td { border: 1px solid var(--rule); padding: 6px 8px; text-align: start; vertical-align: middle; }\n        table.grid th { background: var(--soft); font-weight: 600; }\n        table.grid .t { margin-top: 0; padding: 6px 8px; font-size: 13px; }\n        table.grid input[type=checkbox] { width: 18px; height: 18px; accent-color: #0f0f0f; }\n        .lead { margin: 0 0 10px; font-size: 14px; }\n        @media (max-width: 560px) {\n            .parties, .fields, .cols { grid-template-columns: 1fr; }\n            .meta { text-align: start; }\n            h1 { font-size: 21px; }\n        }\n        @media print {\n            body { background: #fff; padding: 0; }\n            .sheet { border: none; }\n            .no-print { display: none !important; }\n        }\n    </style>\n</head>\n<body>\n'
  )
  if (R.t(v.preview)) {
    env.w(
      '    <div class="alert info no-print" id="preview-banner" style="max-width:820px; margin:12px auto 0">معاينة من القالب (الإصدار '
    )
    env.w(F.e(R.prop(v.doc, 'template_version')))
    env.w(') كما سيراها العميل — ليست مستندًا صادرًا، ولا يُرسل منها توقيع.</div>\n')
  }
  env.w(
    '<div class="sheet">\n    <div class="pad top">\n        <div>\n            <img class="logo" src="'
  )
  env.w(F.e(F.asset('brand/abaad/logo.svg')))
  env.w('" alt="')
  env.w(F.e(v.shown))
  env.w('">\n            ')
  if (v.shown !== '') {
    env.w('<div class="brand">')
    env.w(F.e(v.shown))
    env.w('</div>')
  }
  env.w('            <div class="xs muted">\n                ')
  if (R.t(R.at(v.provider, 'website'))) {
    env.w('<span class="ltr">')
    env.w(F.e(R.at(v.provider, 'website')))
    env.w('</span>')
  }
  env.w('                ')
  if (R.t(R.at(v.provider, 'phone'))) {
    env.w(' · <span class="ltr">')
    env.w(F.e(R.at(v.provider, 'phone')))
    env.w('</span>')
  }
  env.w('            </div>\n            ')
  if (R.t(R.at(v.provider, 'email'))) {
    env.w('<div class="xs muted ltr">')
    env.w(F.e(R.at(v.provider, 'email')))
    env.w('</div>')
  }
  env.w('        </div>\n        <div class="meta">\n            <h1>')
  env.w(F.e(R.prop(v.doc, 'title')))
  if (R.t(R.prop(v.doc, 'title_en'))) {
    env.w('<small>')
    env.w(F.e(R.prop(v.doc, 'title_en')))
    env.w('</small>')
  }
  env.w('</h1>\n            <div>رقم المستند · No. <b class="ltr" data-testid="document-number">')
  env.w(F.e(R.prop(v.doc, 'number')))
  env.w('</b>')
  if (R.t(v.preview)) {
    env.w(' <span class="xs muted">(معاينة)</span>')
  }
  env.w(
    '</div>\n            <div>تاريخ الإصدار · Issue date <b class="ltr" data-testid="document-issued-on">'
  )
  env.w(F.e(PlatformDocuments.issuedOn(v.doc)))
  env.w('</b></div>\n            ')
  if (R.t(R.prop(v.doc, 'renews_document_id')) && R.t(await R.prop(v.doc, 'renews'))) {
    env.w('                <div class="xs muted">تجديد للعقد · Renews <span class="ltr">')
    env.w(F.e(R.prop(await R.prop(v.doc, 'renews'), 'number')))
    env.w('</span></div>\n            ')
  }
  env.w('        </div>\n    </div>\n\n    ')
  if (R.t(v.readable)) {
    env.w(
      '    <div class="pad rule">\n        <div class="parties">\n            <div class="party">\n                <div class="xs muted">الطرف الأول · مزوّد الخدمة <span class="faint">Provider</span></div>\n                \n                '
    )
    if (F.trim(R.s(R.at(v.provider, 'name'))) !== '') {
      env.w('<div class="who" id="provider-name">')
      env.w(F.e(R.at(v.provider, 'name')))
      env.w('</div>')
    }
    env.w('                ')
    if (R.t(R.at(v.provider, 'trade_name'))) {
      env.w('<div class="xs muted" id="provider-trade">الاسم التجاري للمنصة: ')
      env.w(F.e(R.at(v.provider, 'trade_name')))
      env.w('</div>')
    }
    env.w('                ')
    if (R.t(R.at(v.provider, 'cr'))) {
      env.w('<div class="xs muted" id="provider-cr">السجل التجاري رقم <span class="ltr">')
      env.w(F.e(R.at(v.provider, 'cr')))
      env.w('</span></div>')
    }
    env.w('                ')
    if (R.t(R.at(v.provider, 'address'))) {
      env.w('<div class="xs muted" id="provider-address">')
      env.w(F.e(R.at(v.provider, 'address')))
      env.w('</div>')
    }
    env.w(
      '            </div>\n            <div class="party">\n                <div class="xs muted">الطرف الثاني · العميل <span class="faint">Customer</span></div>\n                <div class="who">'
    )
    env.w(F.e(R.t((_t1 = v.val('name'))) ? _t1 : '—'))
    env.w('</div>\n                <div class="xs muted">')
    env.w(F.e(R.t((_t2 = v.val('biz'))) ? _t2 : 'اسم النشاط'))
    env.w('</div>\n            </div>\n        </div>\n    </div>\n    ')
  }
  env.w('\n    \n    ')
  if (R.same(v.state, PlatformDocument.CANCELLED)) {
    env.w(
      '        <div class="pad rule"><div class="alert bad">أُلغي هذا المستند ولم يعد يقبل التوقيع. تواصل مع '
    )
    env.w(F.e(v.contact))
    env.w(' للحصول على رابط جديد.</div></div>\n    ')
  } else if (v.state === 'expired') {
    env.w('        <div class="pad rule"><div class="alert bad">انتهت صلاحية هذا الرابط. تواصل مع ')
    env.w(F.e(v.contact))
    env.w(' للحصول على رابط جديد.</div></div>\n    ')
  } else if (!R.t(v.readable) && R.t(R.call(v.doc, 'copyOpen', []))) {
    env.w(
      '        \n        <div class="pad rule"><div class="alert info">وُقِّع هذا المستند. ولحماية بيانات العميل وتوقيعه لا تُعرض نسخته الموقَّعة إلا على الجهاز والمتصفح الذي وُقِّع منه. تواصل مع '
    )
    env.w(F.e(v.contact))
    env.w(' للحصول على نسختك.</div></div>\n    ')
  } else if (!R.t(v.readable)) {
    env.w(
      '        <div class="pad rule"><div class="alert info">وُقِّع هذا المستند، وانتهت مدة عرض نسخته عبر هذا الرابط. تواصل مع '
    )
    env.w(F.e(v.contact))
    env.w(' للحصول على نسختك.</div></div>\n    ')
  }
  env.w('\n    ')
  if (R.t(F.session('done'))) {
    env.w(
      '        <div class="pad rule no-print" id="done"><div class="alert ok">شكرًا لك — تم إرسال توقيعك وحفظ المستند موقّعًا، ووصلت نسخته إلى '
    )
    env.w(F.e(v.contact))
    env.w('. نزّل نسختك PDF من أسفل الصفحة.</div></div>\n    ')
  }
  env.w('\n    ')
  if (R.t(v.readable)) {
    env.w('    <form method="POST" action="')
    env.w(F.e(R.t(v.preview) ? '#' : F.route('documents.sign.submit', v.token)))
    env.w('" id="sign-form">\n        ')
    env.w(R.s(F.csrf_field()))
    env.w('\n        ')
    if (R.t(v.form) && (!!R.t(R.at(v.form, 'highlights')) || !!R.t(R.at(v.form, 'intro')))) {
      env.w('            <div class="pad rule">\n                ')
      if (!!R.t(R.at(v.form, 'intro'))) {
        env.w('<p class="para">')
        env.w(F.e(R.at(v.form, 'intro')))
        env.w('</p>')
      }
      env.w('                ')
      if (!!R.t(R.at(v.form, 'highlights'))) {
        env.w('                    <div class="highlights">')
        v.__currentLoopData = R.at(v.form, 'highlights')
        env.addLoop(v.__currentLoopData)
        L1: for (const [, v1] of R.each(v.__currentLoopData)) {
          v.h = v1
          env.incrementLoopIndices()
          v.loop = env.getLastLoop()
          env.w('<div><span>')
          env.w(F.e(R.at(v.h, 'label')))
          env.w('</span>')
          env.w(F.e(R.at(v.h, 'text')))
          env.w('</div>')
        }
        env.popLoop()
        v.loop = env.getLastLoop()
        env.w('</div>\n                ')
      }
      env.w('            </div>\n        ')
    }
    env.w('\n        ')
    if (!R.t(v.asksClient ?? false)) {
      env.w('        <div class="pad rule">\n            <h2><span class="n">')
      env.w(F.e(v.next()))
      env.w(
        ' —</span> بيانات العميل <span class="en">Customer details</span></h2>\n            <div class="fields">\n                '
      )
      v.__currentLoopData = v.fields
      env.addLoop(v.__currentLoopData)
      L2: for (const [, v2] of R.each(v.__currentLoopData)) {
        v.f = v2
        env.incrementLoopIndices()
        v.loop = env.getLastLoop()
        env.w('                    <label class="f">\n                        ')
        env.w(F.e(R.at(v.f, 'ar')))
        if (R.t(R.at(v.f, 'req'))) {
          env.w('<span class="req"> *</span>')
        }
        env.w('<span class="en">')
        env.w(F.e(R.at(v.f, 'en')))
        env.w('</span>\n                        ')
        if (R.t(v.open) && R.at(v.f, 'k') !== 'phone') {
          env.w('                            <input class="t" name="client[')
          env.w(F.e(R.at(v.f, 'k')))
          env.w(']" value="')
          env.w(F.e(v.val(R.at(v.f, 'k'))))
          env.w('"\n                                   type="')
          env.w(F.e(R.at(v.f, 'type') ?? 'text'))
          env.w('" dir="')
          env.w(F.e(R.at(v.f, 'dir') ?? 'rtl'))
          env.w('"\n                                   ')
          if (R.t(R.at(v.f, 'req'))) {
            env.w(' required ')
          }
          env.w(' maxlength="190" autocomplete="off">\n                        ')
        } else {
          env.w('                            <div class="ro" dir="')
          env.w(F.e(R.at(v.f, 'dir') ?? 'rtl'))
          env.w('">')
          env.w(F.e(R.at(v.client, R.at(v.f, 'k')) ?? '—'))
          env.w('</div>\n                        ')
        }
        env.w('                    </label>\n                ')
      }
      env.popLoop()
      v.loop = env.getLastLoop()
      env.w('            </div>\n        </div>\n        ')
    }
    env.w('\n        ')
    v.amountHere = R.prop(v.doc, 'amount') != null && !R.t(v.amountInForm ?? false)
    env.w('        ')
    if (R.t(v.plan) || R.t(v.amountHere)) {
      env.w('            <div class="pad rule">\n                <h2><span class="n">')
      env.w(F.e(v.next()))
      env.w(' —</span> ')
      env.w(F.e(R.t(v.plan) ? 'الباقة ومدة الاشتراك' : 'الخدمة والمبلغ'))
      env.w(' <span class="en">')
      env.w(F.e(R.t(v.plan) ? 'Plan & term' : 'Service & amount'))
      env.w('</span></h2>\n                ')
      if (R.t(v.plan)) {
        env.w(
          '                    <div class="plan">\n                        <div>\n                            <div class="name">'
        )
        env.w(F.e(R.at(v.plan, 'name')))
        env.w(' · ')
        env.w(F.e(R.at(v.plan, 'cycle_label')))
        env.w('</div>\n                            <div class="sm muted">')
        env.w(F.e(R.at(v.plan, 'limits')))
        env.w(
          '</div>\n                        </div>\n                        <div class="price"><span class="ltr">'
        )
        env.w(F.e(R.at(v.plan, 'price')))
        env.w('</span> <small>ر.ع / ')
        env.w(F.e(R.at(v.plan, 'unit')))
        env.w('</small></div>\n                    </div>\n                    ')
        if (R.t(R.prop(v.doc, 'term_starts_on'))) {
          env.w(
            '                        <div class="term" id="term">\n                            <div><span>مدة الاشتراك</span><b>'
          )
          env.w(F.e(R.at(v.plan, 'duration') ?? R.at(v.plan, 'cycle_label')))
          env.w('</b></div>\n                            <div><span>تبدأ في</span><b class="ltr">')
          env.w(F.e(PlatformDocuments.day(R.prop(v.doc, 'term_starts_on'))))
          env.w('</b></div>\n                            <div><span>تنتهي في</span><b class="ltr">')
          env.w(F.e(PlatformDocuments.day(R.prop(v.doc, 'term_ends_on'))))
          env.w('</b></div>\n                        </div>\n                    ')
        }
        env.w('                ')
      }
      env.w('                ')
      if (R.t(v.amountHere)) {
        env.w('                    <div class="plan" ')
        if (R.t(v.plan)) {
          env.w(' style="margin-top:10px" ')
        }
        env.w('>\n                        <div class="name">')
        env.w(F.e(R.prop(v.doc, 'amount_label')))
        env.w('</div>\n                        <div class="price"><span class="ltr">')
        env.w(F.e(F.number_format(R.num(R.prop(v.doc, 'amount')), 3)))
        env.w('</span> <small>ر.ع</small></div>\n                    </div>\n                ')
      }
      env.w('            </div>\n        ')
    }
    env.w('\n        ')
    if (R.t(v.form)) {
      env.w('            ')
      env.w(R.s(await env.render('public.partials.document-form', null, { ...v })))
      env.w('        ')
    } else {
      env.w('            <div class="pad rule">\n                <h2><span class="n">')
      env.w(F.e(v.next()))
      env.w(
        ' —</span> الشروط والأحكام <span class="en">Terms &amp; conditions</span></h2>\n                <ol class="terms">\n                    '
      )
      v.__currentLoopData = R.prop(v.doc, 'terms')
      env.addLoop(v.__currentLoopData)
      L3: for (const [, v3] of R.each(v.__currentLoopData)) {
        v.term = v3
        env.incrementLoopIndices()
        v.loop = env.getLastLoop()
        env.w('                        <li>')
        if (R.t(R.at(v.term, 'h') ?? '')) {
          env.w('<b>')
          env.w(F.e(R.at(v.term, 'h')))
          env.w('</b> ')
        }
        env.w(F.e(R.at(v.term, 'b')))
        env.w('</li>\n                    ')
      }
      env.popLoop()
      v.loop = env.getLastLoop()
      env.w('                </ol>\n            </div>\n        ')
    }
    env.w('\n        <div class="pad rule">\n            <h2><span class="n">')
    env.w(F.e(v.next()))
    env.w(' —</span> التوقيع <span class="en">Signature</span></h2>\n\n            ')
    if (R.t(v.signed)) {
      env.w(
        '                <div class="stamp"><span class="tick">✓</span> تم توقيع المستند · Signed</div>\n                <div class="sm muted" style="margin-top:4px">بتاريخ <span class="ltr">'
      )
      env.w(F.e(PlatformDocuments.date(R.prop(v.doc, 'signed_at'))))
      env.w('</span></div>\n                ')
      if (R.t(v.signature)) {
        env.w('<img class="sig-img" src="')
        env.w(F.e(v.signature))
        env.w('" alt="التوقيع">')
      }
      env.w(
        '                <div class="xs faint hash" style="margin-top:10px">بصمة المستند (SHA-256): <span class="ltr">'
      )
      env.w(F.e(R.prop(v.doc, 'content_hash')))
      env.w(
        '</span></div>\n                <div class="row no-print" style="margin-top:16px">\n                    <a class="btn wide" href="'
      )
      env.w(F.e(F.route('documents.sign.pdf', v.token)))
      env.w(
        '" id="pdf">تنزيل نسختك PDF</a>\n                </div>\n                <p class="xs muted no-print" style="margin:10px 0 0">تبقى نسختك على هذا الجهاز وهذا المتصفح وحدهما حتى <span class="ltr">'
      )
      env.w(F.e(PlatformDocuments.day(R.call(v.doc, 'copyUntil', []))))
      env.w(
        '</span>، فنزّلها الآن واحتفظ بها. من يفتح الرابط من جهاز آخر لا يرى بياناتك ولا توقيعك، وإن مسحت بيانات المتصفح فاطلب نسختك من '
      )
      env.w(F.e(v.contact))
      env.w('.</p>\n            ')
    } else if (R.t(v.open)) {
      env.w('                ')
      if (R.t(R.call(v.errors, 'any', []))) {
        env.w('                    <div class="alert bad" style="margin-bottom:12px">')
        env.w(F.e(await R.call(v.errors, 'first', [])))
        env.w('</div>\n                ')
      }
      env.w('                ')
      if (R.t(v.form) && !!R.t(R.at(v.form, 'consent'))) {
        env.w('<p class="lead" id="consent-lead">')
        env.w(F.e(R.at(v.form, 'consent')))
        env.w('</p>')
      }
      env.w(
        '                <label class="agree">\n                    <input type="checkbox" name="agree" value="1" id="agree" '
      )
      if (R.t(F.old('agree'))) {
        env.w('checked')
      }
      env.w('>\n                    <span>')
      env.w(F.e(R.at(v.form, 'agree') ?? v.consent))
      env.w(
        '</span>\n                </label>\n                <div class="pad-sig">\n                    <canvas id="sig" aria-label="لوحة التوقيع"></canvas>\n                    <div class="sig-hint" id="sig-hint">وقّع هنا بالإصبع أو الماوس · Sign here</div>\n                </div>\n                <input type="hidden" name="signature" id="signature">\n                <div class="row">\n                    <span class="xs muted" id="sig-state">التوقيع مطلوب لإرسال المستند</span>\n                    <button type="button" class="btn ghost" id="clear">مسح التوقيع</button>\n                </div>\n                <noscript><div class="alert bad" style="margin-top:12px">التوقيع يحتاج تفعيل JavaScript في المتصفح.</div></noscript>\n                <div class="alert bad" id="send-error" role="alert" style="margin-top:12px; display:none"></div>\n                <div style="margin-top:16px">\n                    <button type="submit" class="btn wide" id="submit" disabled>إرسال التوقيع</button>\n                    <div class="xs muted" id="missing" style="margin-top:6px; text-align:center"></div>\n                </div>\n            '
      )
    }
    env.w('            ')
    if (R.t(v.form) && !!R.t(R.at(v.form, 'footer'))) {
      env.w('<p class="xs muted" style="margin:12px 0 0" id="form-footer">')
      env.w(F.e(R.at(v.form, 'footer')))
      env.w('</p>')
    }
    env.w('        </div>\n    </form>\n    ')
  }
  env.w('</div>\n<footer class="xs faint">')
  if (v.shown !== '') {
    env.w('© ')
    env.w(F.e(v.shown))
  }
  env.w(' ')
  if (v.shown !== '' && R.t(R.at(v.provider, 'website'))) {
    env.w('· ')
  }
  env.w(' ')
  if (R.t(R.at(v.provider, 'website'))) {
    env.w('<span class="ltr">')
    env.w(F.e(R.at(v.provider, 'website')))
    env.w('</span>')
  }
  env.w('</footer>\n\n')
  if (R.t(v.open) && !R.t(v.preview)) {
    env.w(
      "<script>\n(function () {\n    var form = document.getElementById('sign-form');\n    var canvas = document.getElementById('sig');\n    var hint = document.getElementById('sig-hint');\n    var out = document.getElementById('signature');\n    var agree = document.getElementById('agree');\n    var submit = document.getElementById('submit');\n    var missing = document.getElementById('missing');\n    var state = document.getElementById('sig-state');\n    var error = document.getElementById('send-error');\n    var drawn = false, drawing = false, sending = false, ctx;\n\n    function setup(keep) {\n        var prev = keep && drawn ? canvas.toDataURL('image/png') : null;\n        var r = canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;\n        canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);\n        ctx = canvas.getContext('2d');\n        ctx.scale(dpr, dpr); ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0f0f0f';\n        if (prev) { var im = new Image(); im.onload = function () { ctx.drawImage(im, 0, 0, r.width, r.height); }; im.src = prev; }\n    }\n    function pt(e) { var b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }\n\n    canvas.addEventListener('pointerdown', function (e) {\n        drawing = true; canvas.setPointerCapture(e.pointerId);\n        var p = pt(e); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0] + .1, p[1] + .1); ctx.stroke();\n    });\n    canvas.addEventListener('pointermove', function (e) {\n        if (!drawing) return;\n        var p = pt(e); ctx.lineTo(p[0], p[1]); ctx.stroke();\n        if (!drawn) { drawn = true; hint.style.display = 'none'; check(); }\n    });\n    function end() { drawing = false; }\n    canvas.addEventListener('pointerup', end);\n    canvas.addEventListener('pointercancel', end);\n\n    document.getElementById('clear').addEventListener('click', function () {\n        ctx.clearRect(0, 0, canvas.width, canvas.height); drawn = false; hint.style.display = ''; check();\n    });\n\n    var required = Array.prototype.slice.call(form.querySelectorAll('input.t[required]'));\n    function check() {\n        var empty = required.filter(function (i) { return !i.value.trim(); })\n            .map(function (i) { return i.closest('label').firstChild.textContent.trim(); });\n        var msg = empty.length ? 'أكمل: ' + empty.join('، ') : !agree.checked ? 'وافق على الشروط' : !drawn ? 'أضف توقيعك' : '';\n        missing.textContent = msg;\n        state.textContent = drawn ? 'تم إضافة التوقيع' : 'التوقيع مطلوب لإرسال المستند';\n        submit.disabled = sending || !!msg;\n    }\n    required.forEach(function (i) { i.addEventListener('input', check); });\n    agree.addEventListener('change', check);\n\n    // يُرسَل طلبًا لا انتقالًا: فشلُ الشبكة يُبقي الرسمَ والبيانَ ويقول ذلك، والنجاحُ يُقال بعد الحفظ وحده\n    function fail(message) {\n        sending = false;\n        error.textContent = message;\n        error.style.display = '';\n        submit.textContent = 'إرسال التوقيع';\n        check();\n    }\n    form.addEventListener('submit', function (e) {\n        e.preventDefault();\n        if (sending || submit.disabled) return;\n        sending = true;\n        out.value = canvas.toDataURL('image/png');\n        error.style.display = 'none';\n        submit.disabled = true; submit.textContent = 'جارٍ الإرسال…';\n\n        fetch(form.action, {\n            method: 'POST',\n            body: new FormData(form),\n            credentials: 'same-origin',\n            headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' }\n        }).then(function (res) {\n            return res.json().catch(function () { return {}; }).then(function (data) {\n                if (res.ok && data.ok) { window.location.replace(data.redirect); return; }\n                if (res.status === 409 && data.redirect) {\n                    fail(data.message || 'هذا المستند موقّع بالفعل.');\n                    setTimeout(function () { window.location.replace(data.redirect); }, 1500);\n                    return;\n                }\n                if (res.status === 419) { fail('انتهت جلسة الصفحة — حدّث الصفحة ثم وقّع مرة أخرى.'); return; }\n                if (res.status === 429) { fail('محاولات كثيرة — انتظر دقيقة ثم اضغط «إرسال التوقيع» مرة أخرى.'); return; }\n                fail(data.message || 'تعذّر حفظ التوقيع — اضغط «إرسال التوقيع» مرة أخرى.');\n            });\n        }).catch(function () {\n            fail('تعذّر الاتصال بالخادم — تحقّق من الإنترنت ثم اضغط «إرسال التوقيع» مرة أخرى. توقيعك ما زال في الصفحة ولم يُحفظ بعد.');\n        });\n    });\n\n    setup(false);\n    window.addEventListener('resize', function () { setup(true); });\n    check();\n})();\n</script>\n"
    )
  }
  env.w('</body>\n</html>\n')
}
