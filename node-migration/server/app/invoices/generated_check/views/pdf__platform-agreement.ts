// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { PlatformDocument } from '../classes/PlatformDocument.js'
import { PlatformDocuments } from '../classes/PlatformDocuments.js'
import { R, F, Str } from '../../render/runtime.js'

export default async function (env: any, v: any): Promise<void> {
  let _t1: any, _t2: any, _t3: any
  v.signed = R.same(R.prop(v.doc, 'status'), PlatformDocument.SIGNED)
  v.client = R.prop(v.doc, 'client') ?? R.l()
  v.shown = PlatformDocuments.providerName(v.provider)
  v.unnamed = ''
  v.business = R.m(
    ['name', v.shown],
    ['phone', R.at(v.provider, 'phone')],
    ['email', R.at(v.provider, 'email')],
    ['address', R.at(v.provider, 'website')]
  )
  v.en = R.prop(v.doc, 'language') === 'en'
  v.n = 0
  env.w('\n')
  env.startSection(
    'title',
    R.t(v.en)
      ? R.t((_t1 = R.prop(v.doc, 'title_en')))
        ? _t1
        : R.prop(v.doc, 'title')
      : R.prop(v.doc, 'title')
  )
  env.w('\n')
  env.startSection('meta')
  env.w('    <div>')
  env.w(F.e(F.__('رقم المستند')))
  env.w(': <strong dir="ltr">')
  env.w(F.e(R.prop(v.doc, 'number')))
  env.w('</strong></div>\n    <div><span class="k">')
  env.w(F.e(F.__('تاريخ الإصدار')))
  env.w(':</span> <span dir="ltr">')
  env.w(F.e(PlatformDocuments.issuedOn(v.doc)))
  env.w('</span></div>\n    ')
  if (R.t(R.prop(v.doc, 'parent_document_id')) && R.t(await R.prop(v.doc, 'parent'))) {
    env.w('        <div><span class="k">')
    env.w(F.e(F.__('رقم الاتفاقية الأصلية')))
    env.w(':</span> <span dir="ltr">')
    env.w(F.e(R.prop(await R.prop(v.doc, 'parent'), 'number')))
    env.w('</span></div>\n    ')
  }
  env.w('    <div style="margin-top:4pt">\n        <span class="pill ')
  env.w(F.e(R.t(v.signed) ? 'income' : 'expense'))
  env.w(' b">')
  env.w(
    F.e(
      F.__(R.at(PlatformDocument.LABELS, R.call(v.doc, 'state', [])) ?? R.call(v.doc, 'state', []))
    )
  )
  env.w('</span>\n    </div>\n')
  env.stopSection()
  env.w('\n')
  env.startSection('body')
  env.w('    ')
  v.__currentLoopData = R.prop(v.doc, 'composed') ?? R.l()
  env.addLoop(v.__currentLoopData)
  L1: for (const [, v1] of R.each(v.__currentLoopData)) {
    v.s = v1
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('        ')
    if ((R.at(v.s, 'key') ?? '') === 'acknowledgement') {
      continue L1
    }
    env.w('        <h2>')
    env.w(F.e(F.str_pad(R.s((v.n = R.num(v.n) + 1)), 2, '0', 0)))
    env.w(' — ')
    env.w(F.e(R.at(v.s, 'title')))
    env.w('</h2>\n        ')
    if (R.at(v.s, 'type') === 'kv') {
      env.w('            <table class="grid">\n                ')
      v.__currentLoopData = R.at(v.s, 'rows')
      env.addLoop(v.__currentLoopData)
      L2: for (const [, v2] of R.each(v.__currentLoopData)) {
        v.k = R.at(v2, 0)
        v.v = R.at(v2, 1)
        env.incrementLoopIndices()
        v.loop = env.getLastLoop()
        env.w('                    <tr><td style="width:32%" class="muted small">')
        env.w(F.e(v.k))
        env.w('</td><td>')
        env.w(F.e(v.v))
        env.w('</td></tr>\n                ')
      }
      env.popLoop()
      v.loop = env.getLastLoop()
      env.w('            </table>\n        ')
    } else if (R.at(v.s, 'type') === 'table') {
      env.w('            <table class="grid">\n                <thead><tr>')
      v.__currentLoopData = R.at(v.s, 'head')
      env.addLoop(v.__currentLoopData)
      L3: for (const [k3, v3] of R.each(v.__currentLoopData)) {
        v.i = k3
        v.h = v3
        env.incrementLoopIndices()
        v.loop = env.getLastLoop()
        env.w('<th ')
        if (R.cmp(v.i, 0) > 0) {
          env.w(' class="amt" ')
        }
        env.w('>')
        env.w(F.e(v.h))
        env.w('</th>')
      }
      env.popLoop()
      v.loop = env.getLastLoop()
      env.w('</tr></thead>\n                <tbody>\n                    ')
      v.__currentLoopData = R.at(v.s, 'rows')
      env.addLoop(v.__currentLoopData)
      L4: for (const [, v4] of R.each(v.__currentLoopData)) {
        v.row = v4
        env.incrementLoopIndices()
        v.loop = env.getLastLoop()
        env.w('                        <tr>')
        v.__currentLoopData = v.row
        env.addLoop(v.__currentLoopData)
        L5: for (const [k5, v5] of R.each(v.__currentLoopData)) {
          v.i = k5
          v.cell = v5
          env.incrementLoopIndices()
          v.loop = env.getLastLoop()
          env.w('<td ')
          if (R.cmp(v.i, 0) > 0) {
            env.w(' class="amt" ')
          }
          env.w('>')
          env.w(F.e(v.cell))
          env.w('</td>')
        }
        env.popLoop()
        v.loop = env.getLastLoop()
        env.w('</tr>\n                    ')
      }
      env.popLoop()
      v.loop = env.getLastLoop()
      env.w('                </tbody>\n                ')
      if (!!R.t(R.at(v.s, 'foot'))) {
        env.w('                    <tfoot>\n                        ')
        v.__currentLoopData = R.at(v.s, 'foot')
        env.addLoop(v.__currentLoopData)
        L6: for (const [, v6] of R.each(v.__currentLoopData)) {
          v.k = R.at(v6, 0)
          v.v = R.at(v6, 1)
          env.incrementLoopIndices()
          v.loop = env.getLastLoop()
          env.w('                            <tr><td colspan="')
          env.w(F.e(F.max(1, F.count(R.at(v.s, 'head')) - 1)))
          env.w('"><strong>')
          env.w(F.e(v.k))
          env.w('</strong></td><td class="amt"><strong>')
          env.w(F.e(v.v))
          env.w('</strong></td></tr>\n                        ')
        }
        env.popLoop()
        v.loop = env.getLastLoop()
        env.w('                    </tfoot>\n                ')
      }
      env.w('            </table>\n        ')
    } else if (R.at(v.s, 'type') === 'terms') {
      env.w('            <table class="grid">\n                ')
      v.__currentLoopData = R.at(v.s, 'items')
      env.addLoop(v.__currentLoopData)
      L7: for (const [k7, v7] of R.each(v.__currentLoopData)) {
        v.i = k7
        v.item = v7
        env.incrementLoopIndices()
        v.loop = env.getLastLoop()
        env.w(
          '                    <tr>\n                        <td style="width:6%; vertical-align:top" class="muted">'
        )
        env.w(F.e(R.add(v.i, 1)))
        env.w('.</td>\n                        <td>')
        if (R.at(v.item, 'h') !== '') {
          env.w('<span class="b">')
          env.w(F.e(R.at(v.item, 'h')))
          env.w('</span> ')
        }
        env.w(F.e(R.at(v.item, 'b')))
        env.w('</td>\n                    </tr>\n                ')
      }
      env.popLoop()
      v.loop = env.getLastLoop()
      env.w('            </table>\n        ')
    }
    env.w('    ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  env.w('\n    <h2>')
  env.w(F.e(F.str_pad(R.s((v.n = R.num(v.n) + 1)), 2, '0', 0)))
  env.w(' — ')
  env.w(F.e(F.__('التوقيع')))
  env.w('</h2>\n    ')
  if (R.t(v.signed)) {
    env.w(
      '        <table class="grid">\n            <tr>\n                <td style="width:50%; vertical-align:top; border-bottom:none">\n                    <div class="muted small">'
    )
    env.w(F.e(R.prop(v.doc, 'consent_text')))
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
    env.w('</div>\n                    <div class="small muted">')
    env.w(F.e(F.__('الصفة')))
    env.w(': ')
    env.w(F.e(R.prop(v.doc, 'signer_role')))
    env.w(
      '</div>\n                </td>\n                <td style="vertical-align:top; border-bottom:none">\n                    <div class="small"><span class="muted">'
    )
    env.w(F.e(F.__('وقت التوقيع')))
    env.w(':</span> <span dir="ltr">')
    env.w(F.e(PlatformDocuments.date(R.prop(v.doc, 'signed_at'))))
    env.w('</span></div>\n                    <div class="small"><span class="muted">')
    env.w(F.e(F.__('عنوان الجهاز')))
    env.w(':</span> <span dir="ltr">')
    env.w(F.e(R.t((_t2 = R.prop(v.doc, 'signer_ip'))) ? _t2 : '—'))
    env.w('</span></div>\n                    <div class="small"><span class="muted">')
    env.w(F.e(F.__('المتصفح')))
    env.w(':</span> <span dir="ltr">')
    env.w(F.e(R.t((_t3 = Str.limit(R.s(R.prop(v.doc, 'signer_agent')), 90))) ? _t3 : '—'))
    env.w('</span></div>\n                    <div class="small"><span class="muted">')
    env.w(F.e(F.__('إصدار نص الإقرار')))
    env.w(':</span> <span dir="ltr">')
    env.w(F.e(R.prop(v.doc, 'consent_version')))
    env.w('</span></div>\n                </td>\n            </tr>\n        </table>\n        ')
    if (R.t(R.prop(v.doc, 'terms_versions'))) {
      env.w('            <div class="note tiny">\n                ')
      env.w(F.e(F.__('إصدارات الشروط')))
      env.w(':\n                ')
      v.__currentLoopData = R.prop(v.doc, 'terms_versions')
      env.addLoop(v.__currentLoopData)
      L8: for (const [k8, v8] of R.each(v.__currentLoopData)) {
        v.code = k8
        v.v = v8
        env.incrementLoopIndices()
        v.loop = env.getLastLoop()
        env.w('<span dir="ltr">')
        env.w(F.e(v.code))
        env.w(' v')
        env.w(F.e(R.at(v.v, 'version')))
        env.w(' (')
        env.w(F.e(F.substr(R.at(v.v, 'hash'), 0, 10)))
        env.w(')</span>')
        if (!R.t(R.prop(v.loop, 'last'))) {
          env.w('، ')
        }
        env.w(' ')
      }
      env.popLoop()
      v.loop = env.getLastLoop()
      env.w('            </div>\n        ')
    }
    env.w('        <div class="note tiny">\n            ')
    env.w(F.e(F.__('بصمة المستند (SHA-256)')))
    env.w(': <span dir="ltr">')
    env.w(F.e(R.prop(v.doc, 'content_hash')))
    env.w('</span>\n        </div>\n    ')
  } else {
    env.w('        <div class="note muted">')
    env.w(F.e(F.__('لم يُوقَّع هذا المستند بعد.')))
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
  env.w(F.e(F.__('توقيعٌ إلكترونيٌّ تلتقطه أبعاد، وليس شهادةً صادرةً عن مزوّد خدمات ثقةٍ مرخَّص.')))
  env.w('\n')
  env.stopSection()
  env.w('\n')
  env.w(R.s(await env.render('pdf.layout', null, { ...v })))
}
