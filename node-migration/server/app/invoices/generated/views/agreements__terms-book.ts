// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'

export default async function (env: any, v: any): Promise<void> {
  let _t1: any, _t2: any
  env.w('\n')
  v.clauses = ($list: any): any =>
    R.call(
      R.call(F.collect($list ?? R.l()), 'filter', [
        ($i: any): any =>
          F.is_array($i) && F.trim(R.s(R.at($i, 'h') ?? '') + R.s(R.at($i, 'b') ?? '')) !== '',
      ]),
      'values',
      []
    )
  env.w(
    '<!DOCTYPE html>\n<html lang="ar" dir="rtl">\n<head>\n    <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow">\n    <title>'
  )
  env.w(F.e(F.__('شروط وأحكام منصّة أبعاد — نسخة للمراجعة القانونية')))
  env.w(
    '</title>\n    <style>\n        * { font-family: ibmplexsansarabic, \'Segoe UI\', Arial, sans-serif; }\n        body { direction: rtl; text-align: right; color: #111; font-size: 10.5pt; line-height: 1.55; }\n        h1 { font-size: 22pt; margin: 0 0 6pt; }\n        h2 { font-size: 15pt; margin: 0 0 4pt; }\n        h3 { font-size: 11pt; margin: 12pt 0 4pt; }\n        .muted { color: #555; }\n        .notice { border: 1pt solid #b45309; background: #fffbeb; padding: 8pt 10pt; margin-top: 14pt; }\n        .tag { font-size: 9pt; color: #333; }\n        .clause { margin: 0 0 6pt; }\n        .clause .n { font-weight: bold; }\n        .en { direction: ltr; text-align: left; }\n        .group { page-break-before: always; }\n        table.toc { width: 100%; border-collapse: collapse; margin-top: 8pt; }\n        table.toc td { border-bottom: 0.5pt solid #ccc; padding: 4pt 3pt; font-size: 10pt; }\n        table.toc td.code { font-family: monospace; font-size: 8pt; white-space: nowrap; }\n    </style>\n</head>\n<body>\n    <div class="cover">\n        <h1>'
  )
  env.w(F.e(F.__('شروط وأحكام منصّة أبعاد — نسخة للمراجعة القانونية')))
  env.w(
    '</h1>\n        <h1 class="en" dir="ltr" lang="en" style="font-size:16pt">Abaad Platform Terms — legal review copy</h1>\n        <p class="muted">'
  )
  env.w(F.e(F.__('التاريخ')))
  env.w(' / Date: <span dir="ltr">')
  env.w(F.e(v.date))
  env.w('</span></p>\n        <div class="notice">\n            <div>')
  env.w(
    F.e(
      F.__(
        'تنبيه: هذه النصوص مسوّداتٌ لم تُعتمد قانونيًّا بعد، إلّا المجموعة المعلَّمة «معتمدة» صراحةً. لا تُعدّ ملزمةً ولا نهائية.'
      )
    )
  )
  env.w(
    '</div>\n            <div class="en" dir="ltr" lang="en">Notice: these texts are DRAFTS and have not yet been legally approved, except any group explicitly marked "Approved". They are neither binding nor final.</div>\n        </div>\n        <h3>'
  )
  env.w(F.e(F.__('المحتويات')))
  env.w(' / Contents</h3>\n        <table class="toc">\n            ')
  v.__currentLoopData = v.rows
  env.addLoop(v.__currentLoopData)
  L1: for (const [k1, v1] of R.each(v.__currentLoopData)) {
    v.i = k1
    v.t = v1
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('                <tr>\n                    <td style="width:6%">')
    env.w(F.e(R.add(v.i, 1)))
    env.w('</td>\n                    <td>')
    env.w(F.e(R.prop(v.t, 'title')))
    env.w('</td>\n                    <td dir="ltr" style="text-align:left">')
    env.w(F.e(R.t((_t1 = R.prop(v.t, 'title_en'))) ? _t1 : '—'))
    env.w(
      '</td>\n                    <td dir="ltr" class="code" style="width:27%; text-align:left">'
    )
    env.w(F.e(R.prop(v.t, 'service_code')))
    env.w('</td>\n                </tr>\n            ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  env.w('        </table>\n    </div>\n\n    ')
  v.__currentLoopData = v.rows
  env.addLoop(v.__currentLoopData)
  L2: for (const [k2, v2] of R.each(v.__currentLoopData)) {
    v.i = k2
    v.t = v2
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('        ')
    v.approved = R.call(v.t, 'legallyApproved', [])
    env.w('        <div class="group">\n            <h2>')
    env.w(F.e(R.add(v.i, 1)))
    env.w('. ')
    env.w(F.e(R.prop(v.t, 'title')))
    env.w('</h2>\n            <div class="tag">\n                ')
    env.w(F.e(F.__('الرمز')))
    env.w(': <span dir="ltr">')
    env.w(F.e(R.prop(v.t, 'service_code')))
    env.w('</span>\n                · ')
    env.w(F.e(F.__('الإصدار')))
    env.w(': <span dir="ltr">v')
    env.w(F.e(R.prop(v.t, 'version')))
    env.w('</span>\n                · ')
    env.w(F.e(F.__('الحالة القانونية')))
    env.w(': <b>')
    env.w(F.e(R.t(v.approved) ? F.__('معتمدة') : F.__('مسوّدة')))
    env.w('</b>\n                / <span dir="ltr">')
    env.w(F.e(R.t(v.approved) ? 'Approved' : 'Draft'))
    env.w('</span>\n            </div>\n            ')
    v.__currentLoopData = v.clauses(R.prop(v.t, 'terms'))
    env.addLoop(v.__currentLoopData)
    L3: for (const [k3, v3] of R.each(v.__currentLoopData)) {
      v.k = k3
      v.c = v3
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      env.w('                <div class="clause"><span class="n">')
      env.w(F.e(R.add(v.k, 1)))
      env.w('.</span> ')
      if ((R.at(v.c, 'h') ?? '') !== '') {
        env.w('<b>')
        env.w(F.e(R.at(v.c, 'h')))
        env.w('</b> — ')
      }
      env.w(F.e(R.at(v.c, 'b') ?? ''))
      env.w('</div>\n            ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    env.w('\n            <div class="en" dir="ltr" lang="en">\n                <h3>')
    env.w(F.e(R.t((_t2 = R.prop(v.t, 'title_en'))) ? _t2 : R.prop(v.t, 'title')))
    env.w(' <span class="muted" style="font-weight:normal">(English · ')
    env.w(F.e(R.t(v.approved) ? 'Approved' : 'Draft'))
    env.w(' · v')
    env.w(F.e(R.prop(v.t, 'version')))
    env.w(')</span></h3>\n                ')
    v.__empty_1 = true
    v.__currentLoopData = v.clauses(R.prop(v.t, 'terms_en'))
    env.addLoop(v.__currentLoopData)
    L4: for (const [k4, v4] of R.each(v.__currentLoopData)) {
      v.k = k4
      v.c = v4
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      v.__empty_1 = false
      env.w('                    <div class="clause"><span class="n">')
      env.w(F.e(R.add(v.k, 1)))
      env.w('.</span> ')
      if ((R.at(v.c, 'h') ?? '') !== '') {
        env.w('<b>')
        env.w(F.e(R.at(v.c, 'h')))
        env.w('</b> — ')
      }
      env.w(F.e(R.at(v.c, 'b') ?? ''))
      env.w('</div>\n                ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    if (R.t(v.__empty_1)) {
      env.w('                    <div class="clause muted">')
      env.w(F.e(F.__('لا نصّ إنجليزيًّا بعد')))
      env.w(' / No English text yet</div>\n                ')
    }
    env.w('            </div>\n        </div>\n    ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  env.w('</body>\n</html>\n')
}
