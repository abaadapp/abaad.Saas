// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { PlatformDocument } from '../classes/PlatformDocument.js'
import { PlatformDocuments } from '../classes/PlatformDocuments.js'
import { DocumentForms } from '../classes/DocumentForms.js'
import { R, F, Str } from '../../render/runtime.js'

export default async function (env: any, v: any): Promise<void> {
  let _t1: any, _t2: any, _t3: any, _t4: any
  v.signed = R.same(R.prop(v.doc, 'status'), PlatformDocument.SIGNED)
  v.client = R.prop(v.doc, 'client') ?? R.l()
  v.plan = await R.prop(v.doc, 'plan')
  v.shown = PlatformDocuments.providerName(v.provider)
  v.unnamed = ''
  v.business = R.m(
    ['name', v.shown],
    ['phone', R.at(v.provider, 'phone')],
    ['email', R.at(v.provider, 'email')],
    ['address', R.at(v.provider, 'website')]
  )
  v.section = 1
  v.form = R.t((_t1 = R.prop(v.doc, 'form'))) ? _t1 : null
  v.asksClient = DocumentForms.asksClient(v.form)
  v.amountHere = R.prop(v.doc, 'amount') != null && !R.t(DocumentForms.showsAmount(v.form))
  env.w('\n')
  env.startSection('title', R.prop(v.doc, 'title'))
  env.w('\n')
  env.startSection('meta')
  env.w('    <div>')
  env.w(F.e(F.__('رقم المستند')))
  env.w(': <strong dir="ltr">')
  env.w(F.e(R.prop(v.doc, 'number')))
  env.w('</strong>')
  if (R.t(v.preview ?? false)) {
    env.w(' <span class="k">(')
    env.w(F.e(F.__('معاينة')))
    env.w(')</span>')
  }
  env.w('</div>\n    <div><span class="k">')
  env.w(F.e(F.__('تاريخ الإصدار')))
  env.w(':</span> <span dir="ltr">')
  env.w(F.e(PlatformDocuments.issuedOn(v.doc)))
  env.w('</span></div>\n    <div style="margin-top:4pt">\n        ')
  if (R.t(v.preview ?? false)) {
    env.w('            <span class="pill expense b">')
    env.w(F.e(F.__('معاينة — ليست مستندًا صادرًا')))
    env.w('</span>\n        ')
  } else {
    env.w('            <span class="pill ')
    env.w(F.e(R.t(v.signed) ? 'income' : 'expense'))
    env.w(' b">')
    env.w(
      F.e(
        F.__(
          R.at(PlatformDocument.LABELS, R.call(v.doc, 'state', [])) ?? R.call(v.doc, 'state', [])
        )
      )
    )
    env.w('</span>\n        ')
  }
  env.w('    </div>\n')
  env.stopSection()
  env.w('\n')
  env.startSection('body')
  env.w(
    '    <table class="grid" style="margin-bottom:10pt">\n        <tr>\n            <td style="width:50%; border-bottom:none; vertical-align:top">\n                <div class="faint small">'
  )
  env.w(F.e(F.__('الطرف الأول · مزوّد الخدمة')))
  env.w('</div>\n                \n                ')
  if (F.trim(R.s(R.at(v.provider, 'name'))) !== '') {
    env.w('<div class="b">')
    env.w(F.e(R.at(v.provider, 'name')))
    env.w('</div>')
  }
  env.w('                ')
  if (R.t(R.at(v.provider, 'trade_name'))) {
    env.w('<div class="muted small">')
    env.w(F.e(F.__('الاسم التجاري للمنصة')))
    env.w(': ')
    env.w(F.e(R.at(v.provider, 'trade_name')))
    env.w('</div>')
  }
  env.w('                ')
  if (R.t(R.at(v.provider, 'cr'))) {
    env.w('<div class="muted small">')
    env.w(F.e(F.__('السجل التجاري رقم')))
    env.w(' <span dir="ltr">')
    env.w(F.e(R.at(v.provider, 'cr')))
    env.w('</span></div>')
  }
  env.w('                ')
  if (R.t(R.at(v.provider, 'address'))) {
    env.w('<div class="muted small">')
    env.w(F.e(R.at(v.provider, 'address')))
    env.w('</div>')
  }
  env.w(
    '            </td>\n            <td style="border-bottom:none; vertical-align:top">\n                <div class="faint small">'
  )
  env.w(F.e(F.__('الطرف الثاني · العميل')))
  env.w('</div>\n                <div class="b">')
  env.w(F.e(R.at(v.client, 'name') ?? '—'))
  env.w('</div>\n                <div class="muted small">')
  env.w(F.e(R.at(v.client, 'biz') ?? ''))
  env.w('</div>\n            </td>\n        </tr>\n    </table>\n\n    ')
  if (R.t(v.form) && (!!R.t(R.at(v.form, 'intro')) || !!R.t(R.at(v.form, 'highlights')))) {
    env.w('        ')
    if (!!R.t(R.at(v.form, 'intro'))) {
      env.w('<div style="margin-bottom:6pt">')
      env.w(F.e(R.at(v.form, 'intro')))
      env.w('</div>')
    }
    env.w('        ')
    if (!!R.t(R.at(v.form, 'highlights'))) {
      env.w('            <table class="grid" style="margin-bottom:8pt">\n                ')
      v.__currentLoopData = R.at(v.form, 'highlights')
      env.addLoop(v.__currentLoopData)
      L1: for (const [, v1] of R.each(v.__currentLoopData)) {
        v.h = v1
        env.incrementLoopIndices()
        v.loop = env.getLastLoop()
        env.w('                    <tr><td style="width:22%" class="muted small">')
        env.w(F.e(R.at(v.h, 'label')))
        env.w('</td><td>')
        env.w(F.e(R.at(v.h, 'text')))
        env.w('</td></tr>\n                ')
      }
      env.popLoop()
      v.loop = env.getLastLoop()
      env.w('            </table>\n        ')
    }
    env.w('    ')
  }
  env.w('\n    ')
  if (!R.t(v.asksClient)) {
    env.w('    <h2>')
    env.w(F.e(F.str_pad(R.s((v.section = R.num(v.section) + 1) - 1), 2, '0', 0)))
    env.w(' — ')
    env.w(F.e(F.__('بيانات العميل')))
    env.w('</h2>\n    <table class="grid">\n        ')
    v.__currentLoopData = F.array_chunk(v.fields, 2)
    env.addLoop(v.__currentLoopData)
    L2: for (const [, v2] of R.each(v.__currentLoopData)) {
      v.pair = v2
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      env.w('            <tr>\n                ')
      v.__currentLoopData = v.pair
      env.addLoop(v.__currentLoopData)
      L3: for (const [, v3] of R.each(v.__currentLoopData)) {
        v.f = v3
        env.incrementLoopIndices()
        v.loop = env.getLastLoop()
        env.w('                    <td style="width:20%" class="muted small">')
        env.w(F.e(F.__(R.at(v.f, 'ar'))))
        env.w('</td>\n                    <td style="width:30%" ')
        if ((R.at(v.f, 'dir') ?? '') === 'ltr') {
          env.w(' dir="ltr" ')
        }
        env.w('>')
        env.w(F.e(R.at(v.client, R.at(v.f, 'k')) ?? '—'))
        env.w('</td>\n                ')
      }
      env.popLoop()
      v.loop = env.getLastLoop()
      env.w('            </tr>\n        ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    env.w('    </table>\n    ')
  }
  env.w('\n    ')
  if (R.t(v.plan) || R.t(v.amountHere)) {
    env.w('        <h2>')
    env.w(F.e(F.str_pad(R.s((v.section = R.num(v.section) + 1) - 1), 2, '0', 0)))
    env.w(' — ')
    env.w(F.e(R.t(v.plan) ? F.__('الباقة ومدة الاشتراك') : F.__('الخدمة والمبلغ')))
    env.w(
      '</h2>\n        <table class="grid">\n            <thead>\n                <tr>\n                    <th>'
    )
    env.w(F.e(F.__('البيان')))
    env.w('</th>\n                    <th class="amt" style="width:30%">')
    env.w(F.e(F.__('المبلغ')))
    env.w(
      '</th>\n                </tr>\n            </thead>\n            <tbody>\n                '
    )
    if (R.t(v.plan)) {
      env.w(
        '                    <tr>\n                        <td>\n                            <div class="b">'
      )
      env.w(F.e(F.__('الباقة')))
      env.w(': ')
      env.w(F.e(R.at(v.plan, 'name')))
      env.w(' · ')
      env.w(F.e(R.at(v.plan, 'cycle_label')))
      env.w('</div>\n                            <div class="muted small">')
      env.w(F.e(R.at(v.plan, 'limits')))
      env.w('</div>\n                            ')
      if (R.t(R.prop(v.doc, 'term_starts_on'))) {
        env.w('                                <div class="small">')
        env.w(F.e(F.__('مدة الاشتراك')))
        env.w(': ')
        env.w(F.e(R.at(v.plan, 'duration') ?? R.at(v.plan, 'cycle_label')))
        env.w(' ·\n                                    ')
        env.w(F.e(F.__('من')))
        env.w(' <span dir="ltr">')
        env.w(F.e(PlatformDocuments.day(R.prop(v.doc, 'term_starts_on'))))
        env.w('</span>\n                                    ')
        env.w(F.e(F.__('إلى')))
        env.w(' <span dir="ltr">')
        env.w(F.e(PlatformDocuments.day(R.prop(v.doc, 'term_ends_on'))))
        env.w('</span></div>\n                            ')
      }
      env.w(
        '                        </td>\n                        <td class="amt"><span dir="ltr">'
      )
      env.w(F.e(R.at(v.plan, 'price')))
      env.w('</span> ')
      env.w(F.e(F.__('ر.ع')))
      env.w(' / ')
      env.w(F.e(R.at(v.plan, 'unit')))
      env.w('</td>\n                    </tr>\n                ')
    }
    env.w('                ')
    if (R.t(v.amountHere)) {
      env.w('                    <tr>\n                        <td class="b">')
      env.w(F.e(R.prop(v.doc, 'amount_label')))
      env.w('</td>\n                        <td class="amt"><span dir="ltr">')
      env.w(F.e(F.number_format(R.num(R.prop(v.doc, 'amount')), 3)))
      env.w('</span> ')
      env.w(F.e(F.__('ر.ع')))
      env.w('</td>\n                    </tr>\n                ')
    }
    env.w('            </tbody>\n        </table>\n    ')
  }
  env.w('\n    ')
  if (R.t(v.form)) {
    env.w('        ')
    env.w(
      R.s(await env.render('pdf.partials.document-form', R.m(['sectionNo', v.section]), { ...v }))
    )
    env.w('        ')
    v.section = R.add(v.section, F.count(R.at(v.form, 'sections')))
    env.w('    ')
  } else {
    env.w('    <h2>')
    env.w(F.e(F.str_pad(R.s((v.section = R.num(v.section) + 1) - 1), 2, '0', 0)))
    env.w(' — ')
    env.w(F.e(F.__('الشروط والأحكام')))
    env.w('</h2>\n    <table class="grid">\n        ')
    v.__currentLoopData = R.prop(v.doc, 'terms')
    env.addLoop(v.__currentLoopData)
    L4: for (const [k4, v4] of R.each(v.__currentLoopData)) {
      v.i = k4
      v.term = v4
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      env.w(
        '            <tr>\n                <td style="width:6%; vertical-align:top" class="muted">'
      )
      env.w(F.e(R.add(v.i, 1)))
      env.w('.</td>\n                <td>')
      if (R.t(R.at(v.term, 'h') ?? '')) {
        env.w('<span class="b">')
        env.w(F.e(R.at(v.term, 'h')))
        env.w('</span> ')
      }
      env.w(F.e(R.at(v.term, 'b')))
      env.w('</td>\n            </tr>\n        ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    env.w('    </table>\n    ')
  }
  env.w('\n    <h2>')
  env.w(F.e(F.str_pad(R.s((v.section = R.num(v.section) + 1) - 1), 2, '0', 0)))
  env.w(' — ')
  env.w(F.e(F.__('التوقيع')))
  env.w('</h2>\n    ')
  if (R.t(v.signed)) {
    env.w(
      '        <table class="grid">\n            <tr>\n                <td style="width:50%; vertical-align:top; border-bottom:none">\n                    <div class="muted small">'
    )
    env.w(
      F.e(
        R.t((_t2 = R.prop(v.doc, 'consent_text')))
          ? _t2
          : F.__('أقر بأن البيانات أعلاه صحيحة، وأوافق على الشروط والأحكام الواردة في هذا المستند.')
      )
    )
    env.w('</div>\n                    ')
    if (R.t(v.signature)) {
      env.w('                        <img src="')
      env.w(F.e(v.signature))
      env.w(
        '" style="max-height:60pt; max-width:200pt; margin-top:6pt" alt="">\n                    '
      )
    }
    env.w('                    <div class="b" style="margin-top:4pt">')
    env.w(F.e(R.at(v.client, 'name') ?? ''))
    env.w(
      '</div>\n                </td>\n                <td style="vertical-align:top; border-bottom:none">\n                    <div class="small"><span class="muted">'
    )
    env.w(F.e(F.__('وقت التوقيع')))
    env.w(':</span> <span dir="ltr">')
    env.w(F.e(PlatformDocuments.date(R.prop(v.doc, 'signed_at'))))
    env.w('</span></div>\n                    <div class="small"><span class="muted">')
    env.w(F.e(F.__('وقت الموافقة على الشروط')))
    env.w(':</span> <span dir="ltr">')
    env.w(F.e(PlatformDocuments.date(R.prop(v.doc, 'agreed_at'))))
    env.w('</span></div>\n                    <div class="small"><span class="muted">')
    env.w(F.e(F.__('عنوان الجهاز')))
    env.w(':</span> <span dir="ltr">')
    env.w(F.e(R.t((_t3 = R.prop(v.doc, 'signer_ip'))) ? _t3 : '—'))
    env.w('</span></div>\n                    <div class="small"><span class="muted">')
    env.w(F.e(F.__('المتصفح')))
    env.w(':</span> <span dir="ltr">')
    env.w(F.e(R.t((_t4 = Str.limit(R.s(R.prop(v.doc, 'signer_agent')), 90))) ? _t4 : '—'))
    env.w(
      '</span></div>\n                </td>\n            </tr>\n        </table>\n        <div class="note tiny">\n            '
    )
    env.w(F.e(F.__('بصمة المستند (SHA-256)')))
    env.w(': <span dir="ltr">')
    env.w(F.e(R.prop(v.doc, 'content_hash')))
    env.w('</span>\n        </div>\n    ')
  } else {
    env.w('        <div class="note muted">')
    env.w(F.e(F.__('لم يُوقَّع هذا المستند بعد.')))
    env.w('</div>\n    ')
  }
  env.w('    ')
  if (R.t(v.form) && !!R.t(R.at(v.form, 'footer'))) {
    env.w('        <div class="muted small" style="margin-top:6pt">')
    env.w(F.e(R.at(v.form, 'footer')))
    env.w('</div>\n    ')
  }
  env.stopSection()
  env.w('\n')
  env.startSection('foot')
  env.w('    ')
  if (v.shown !== '') {
    env.w('        ')
    env.w(F.e(F.__('صادر عن :name — يُوقَّع إلكترونيًا عبر رابطٍ خاصّ بالعميل.', R.m(['name', v.shown]))))
    env.w('\n    ')
  } else {
    env.w('        ')
    env.w(F.e(F.__('يُوقَّع إلكترونيًا عبر رابطٍ خاصّ بالعميل.')))
    env.w('\n    ')
  }
  env.w('    ')
  if (R.t(R.prop(v.doc, 'renews_document_id')) && R.t(await R.prop(v.doc, 'renews'))) {
    env.w('        · ')
    env.w(F.e(F.__('تجديد للعقد :n', R.m(['n', R.prop(await R.prop(v.doc, 'renews'), 'number')]))))
    env.w('\n    ')
  }
  env.stopSection()
  env.w('\n')
  env.w(R.s(await env.render('pdf.layout', null, { ...v })))
}
