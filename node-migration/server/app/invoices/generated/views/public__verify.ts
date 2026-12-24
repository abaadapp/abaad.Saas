// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Paper } from '../classes/Paper.js'
import { R, F } from '../../render/runtime.js'

export default async function (env: any, v: any): Promise<void> {
  let _t1: any
  env.w('\n')
  v.rtl = Paper.rtl()
  env.w('<!DOCTYPE html>\n<html lang="')
  env.w(F.e(R.t(v.rtl) ? 'ar' : 'en'))
  env.w('" dir="')
  env.w(F.e(R.t(v.rtl) ? 'rtl' : 'ltr'))
  env.w(
    '">\n<head>\n    <meta charset="utf-8">\n    <meta name="viewport" content="width=device-width, initial-scale=1">\n    <meta name="robots" content="noindex, nofollow">\n    <title>'
  )
  env.w(F.e(R.at(v.doc, 'type')))
  env.w(' ')
  env.w(F.e(R.at(v.doc, 'number')))
  env.w(' — ')
  env.w(F.e(R.at(v.brand, 'name')))
  env.w(
    '</title>\n    <style>\n        :root {\n            --ink: #0f172a; --muted: #6b7280; --faint: #9ca3af;\n            --rule: #e8e8e8; --wash: #fafafa; --brand: '
  )
  env.w(F.e(v.primary))
  env.w(
    ';\n        }\n        * { box-sizing: border-box; }\n        body {\n            margin: 0; padding: 16px 12px 40px;\n            background: #f5f5f4; color: var(--ink);\n            font: 15px/1.6 \'IBM Plex Sans Arabic\', -apple-system, \'Segoe UI\', system-ui, Arial, sans-serif;\n        }\n        .sheet {\n            max-width: 520px; margin: 0 auto; background: #fff;\n            border: 1px solid var(--rule); border-radius: 16px; overflow: hidden;\n        }\n        .band { height: 6px; background: var(--brand); }\n        .pad { padding: 18px; }\n        .head { border-bottom: 1px solid var(--rule); text-align: center; }\n        .logo { max-height: 52px; margin-bottom: 8px; }\n        .shop { font-size: 19px; font-weight: 700; margin: 0 0 2px; }\n        .muted { color: var(--muted); }\n        .faint { color: var(--faint); }\n        .sm { font-size: 13px; }\n        .xs { font-size: 12px; }\n        .ltr { direction: ltr; unicode-bidi: isolate; }\n\n        .eyebrow {\n            font-size: 11px; letter-spacing: .08em; color: var(--faint);\n            margin-bottom: 10px;\n        }\n        .row { display: flex; justify-content: space-between; gap: 12px; padding: 7px 0; }\n        .row + .row { border-top: 1px solid #f5f5f4; }\n\n        .grand {\n            display: flex; justify-content: space-between; align-items: baseline;\n            margin-top: 14px; padding: 12px 14px;\n            background: var(--wash); border-radius: 10px;\n        }\n        .grand .v { font-size: 21px; font-weight: 700; direction: ltr; }\n\n        /* حالُ المستند: لونٌ يقول ما يقوله النصّ، فلا يُقرأ بالتخمين */\n        .pill {\n            display: inline-block; padding: 3px 10px; border-radius: 999px;\n            font-size: 12px; font-weight: 600;\n        }\n        .pill.ok    { background: #ecfdf5; color: #047857; }\n        .pill.due   { background: #fffbeb; color: #b45309; }\n        .pill.late  { background: #fef2f2; color: #b91c1c; }\n        .pill.void  { background: #f5f5f4; color: #6b7280; }\n\n        /* ————— ختمُ أبعاد ————— */\n        .stamp {\n            display: flex; align-items: center; gap: 12px;\n            padding: 14px 18px; border-top: 1px solid var(--rule); background: var(--wash);\n        }\n        .seal {\n            flex: 0 0 auto; width: 54px; height: 54px; border-radius: 50%;\n            border: 2px solid var(--ink); display: flex; align-items: center; justify-content: center;\n            /* ميلٌ خفيف: الختم يُضرب باليد لا يُطبع مستويًا */\n            transform: rotate(-8deg);\n        }\n        .seal svg { width: 26px; height: 26px; fill: var(--ink); }\n        .stamp .t { font-weight: 700; }\n\n        footer { max-width: 520px; margin: 14px auto 0; text-align: center; }\n    </style>\n</head>\n<body>\n<main class="sheet">\n    <div class="band"></div>\n\n    <div class="pad head">\n        '
  )
  if (R.t(R.at(v.brand, 'logo'))) {
    env.w('            <img class="logo" src="')
    env.w(F.e(R.at(v.brand, 'logo')))
    env.w('" alt="">\n        ')
  }
  env.w('        <h1 class="shop">')
  env.w(F.e(R.at(v.brand, 'name')))
  env.w('</h1>\n        ')
  if (R.at(v.brand, 'sub') !== '') {
    env.w('            <div class="muted sm">')
    env.w(F.e(R.at(v.brand, 'sub')))
    env.w('</div>\n        ')
  }
  env.w('    </div>\n\n    <div class="pad">\n        <div class="eyebrow">')
  env.w(F.e(F.__('التحقق من المستند')))
  env.w('</div>\n\n        <div class="row">\n            <span class="muted sm">')
  env.w(F.e(F.__('نوع المستند')))
  env.w('</span>\n            <strong>')
  env.w(F.e(R.at(v.doc, 'type')))
  env.w('</strong>\n        </div>\n        <div class="row">\n            <span class="muted sm">')
  env.w(F.e(F.__('رقم المستند')))
  env.w('</span>\n            <strong class="ltr">')
  env.w(F.e(R.at(v.doc, 'number')))
  env.w('</strong>\n        </div>\n        <div class="row">\n            <span class="muted sm">')
  env.w(F.e(F.__('التاريخ')))
  env.w('</span>\n            <span class="ltr">')
  env.w(F.e(R.t((_t1 = R.at(v.doc, 'date'))) ? _t1 : '—'))
  env.w('</span>\n        </div>\n        ')
  if (F.filled(R.at(v.doc, 'due'))) {
    env.w('            <div class="row">\n                <span class="muted sm">')
    env.w(F.e(F.__('تاريخ الاستحقاق')))
    env.w('</span>\n                <span class="ltr">')
    env.w(F.e(R.at(v.doc, 'due')))
    env.w('</span>\n            </div>\n        ')
  }
  env.w('        <div class="row">\n            <span class="muted sm">')
  env.w(F.e(F.__('الحالة')))
  env.w('</span>\n            <span class="pill ')
  env.w(F.e(R.at(v.doc, 'state')))
  env.w('">')
  env.w(F.e(R.at(v.doc, 'status')))
  env.w(
    '</span>\n        </div>\n\n        <div class="grand">\n            <span class="muted sm">'
  )
  env.w(F.e(F.__('الإجمالي')))
  env.w('</span>\n            <span class="v">')
  env.w(F.e(R.at(v.doc, 'total')))
  env.w(
    '</span>\n        </div>\n    </div>\n\n    \n    <div class="stamp">\n        <div class="seal" aria-hidden="true">\n            <svg viewBox="0 0 24 24"><path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4L9 16.2z"/></svg>\n        </div>\n        <div>\n            <div class="t sm">'
  )
  env.w(F.e(F.__('موثّقة من أبعاد')))
  env.w('</div>\n            <div class="faint xs">\n                ')
  env.w(F.e(F.__('هذه نسخةٌ من سجلّ المتجر، عُرضت في')))
  env.w('\n                <span class="ltr">')
  env.w(F.e(v.stampedAt))
  env.w(
    '</span>\n            </div>\n        </div>\n    </div>\n</main>\n\n<footer class="faint xs">'
  )
  env.w(F.e(F.__('أبعاد — نظام إدارة المتاجر')))
  env.w('</footer>\n</body>\n</html>\n')
}
