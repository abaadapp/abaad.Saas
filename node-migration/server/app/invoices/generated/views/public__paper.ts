// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'

export default async function (env: any, v: any): Promise<void> {
  let _t1: any
  env.w(
    '\n<!DOCTYPE html>\n<html lang="ar" dir="rtl">\n<head>\n    <meta charset="utf-8">\n    <meta name="viewport" content="width=device-width, initial-scale=1">\n    <meta name="robots" content="noindex, nofollow">\n    <title>'
  )
  env.w(F.e(F.__('فاتورة')))
  env.w(' ')
  env.w(F.e(R.prop(v.order, 'number')))
  env.w(' — ')
  env.w(F.e(R.at(v.brand, 'name')))
  env.w(
    '</title>\n    <style>\n        :root {\n            --ink: #111; --muted: #6b7280; --faint: #9ca3af;\n            --rule: #e8e8e8; --wash: #fafafa; --card: #fff;\n        }\n        * { box-sizing: border-box; }\n        body {\n            margin: 0; padding: 16px 12px 40px;\n            background: #f5f5f4; color: var(--ink);\n            font: 15px/1.6 -apple-system, "Segoe UI", system-ui, "Helvetica Neue", Arial, sans-serif;\n        }\n        .sheet {\n            max-width: 520px; margin: 0 auto; background: var(--card);\n            border: 1px solid var(--rule); border-radius: 16px; overflow: hidden;\n        }\n        .pad { padding: 18px 18px; }\n        .head { border-bottom: 1px solid var(--rule); text-align: center; }\n        .logo { max-height: 56px; margin-bottom: 8px; }\n        .shop { font-size: 20px; font-weight: 700; margin: 0 0 2px; }\n        .muted { color: var(--muted); }\n        .faint { color: var(--faint); }\n        .sm { font-size: 13px; }\n        .xs { font-size: 12px; }\n        .row { display: flex; justify-content: space-between; gap: 12px; padding: 5px 0; }\n        .row + .row { border-top: 1px solid #f5f5f4; }\n        .ltr { direction: ltr; unicode-bidi: isolate; }\n\n        table { width: 100%; border-collapse: collapse; }\n        th {\n            text-align: right; font-size: 12px; font-weight: 600; color: var(--muted);\n            padding: 8px 0; border-bottom: 1px solid var(--rule);\n        }\n        td { padding: 9px 0; border-bottom: 1px solid #f5f5f4; vertical-align: top; }\n        .amt { text-align: left; direction: ltr; white-space: nowrap; }\n        .qty { text-align: center; direction: ltr; width: 48px; }\n\n        .totals { background: var(--wash); border-top: 1px solid var(--rule); }\n        .grand { font-size: 19px; font-weight: 700; padding-top: 10px; margin-top: 4px; border-top: 2px solid var(--ink); }\n\n        /* ————— ختم أبعاد ————— */\n        .stamp {\n            display: flex; align-items: center; gap: 12px;\n            padding: 14px 18px; border-top: 1px solid var(--rule); background: var(--wash);\n        }\n        .seal {\n            flex: 0 0 auto; width: 54px; height: 54px; border-radius: 50%;\n            border: 2px solid var(--ink); display: flex; align-items: center; justify-content: center;\n            /* ميلٌ خفيف: الختم يُضرب باليد لا يُطبع مستويًا */\n            transform: rotate(-8deg);\n        }\n        .seal svg { width: 26px; height: 26px; fill: var(--ink); }\n        .stamp .t { font-weight: 700; }\n\n        footer { max-width: 520px; margin: 14px auto 0; text-align: center; }\n    </style>\n</head>\n<body>\n<main class="sheet">\n    <div class="pad head">\n        '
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
  env.w('        ')
  v.__currentLoopData = R.at(v.brand, 'lines')
  env.addLoop(v.__currentLoopData)
  L1: for (const [, v1] of R.each(v.__currentLoopData)) {
    v.l = v1
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('            <div class="muted xs ltr">')
    env.w(F.e(v.l))
    env.w('</div>\n        ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  env.w('    </div>\n\n    <div class="pad">\n        <div class="row"><span class="muted sm">')
  env.w(F.e(F.__('رقم الفاتورة')))
  env.w('</span><strong class="ltr">')
  env.w(F.e(R.at(v.paper, 'number')))
  env.w('</strong></div>\n        <div class="row"><span class="muted sm">')
  env.w(F.e(F.__('التاريخ')))
  env.w('</span><span class="ltr">')
  env.w(F.e(R.t((_t1 = R.at(v.paper, 'date'))) ? _t1 : '—'))
  env.w('</span></div>\n        ')
  if (R.t(R.prop(v.order, 'customer_name'))) {
    env.w('            <div class="row"><span class="muted sm">')
    env.w(F.e(F.__('العميل')))
    env.w('</span><span>')
    env.w(F.e(R.prop(v.order, 'customer_name')))
    env.w('</span></div>\n        ')
  }
  env.w('        \n        ')
  v.__currentLoopData = R.at(v.paper, 'meta')
  env.addLoop(v.__currentLoopData)
  L2: for (const [, v2] of R.each(v.__currentLoopData)) {
    v.m = v2
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('            <div class="row"><span class="muted sm">')
    env.w(F.e(F.__(R.at(v.m, 'label'))))
    env.w('</span><span>')
    env.w(F.e(R.at(v.m, 'value')))
    env.w('</span></div>\n        ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  env.w(
    '    </div>\n\n    <div class="pad" style="padding-top:0">\n        <table>\n            <thead>\n                <tr>\n                    <th>'
  )
  env.w(F.e(F.__('الصنف')))
  env.w('</th>\n                    <th class="qty">')
  env.w(F.e(F.__('الكمية')))
  env.w('</th>\n                    <th class="amt">')
  env.w(F.e(F.__('الإجمالي')))
  env.w('</th>\n                </tr>\n            </thead>\n            <tbody>\n                ')
  v.__currentLoopData = R.at(v.paper, 'items')
  env.addLoop(v.__currentLoopData)
  L3: for (const [, v3] of R.each(v.__currentLoopData)) {
    v.it = v3
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('                    <tr>\n                        <td>\n                            ')
    env.w(F.e(R.at(v.it, 'name')))
    env.w('\n                            <div class="faint xs ltr">')
    env.w(F.e(R.at(v.it, 'unit')))
    env.w('</div>\n                        </td>\n                        <td class="qty">')
    env.w(F.e(R.at(v.it, 'qty')))
    env.w('</td>\n                        <td class="amt"><span class="ltr">')
    env.w(F.e(R.at(v.it, 'total')))
    env.w('</span></td>\n                    </tr>\n                ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  env.w(
    '            </tbody>\n        </table>\n    </div>\n\n    \n    <div class="pad totals">\n        '
  )
  v.__currentLoopData = R.at(v.paper, 'totals')
  env.addLoop(v.__currentLoopData)
  L4: for (const [, v4] of R.each(v.__currentLoopData)) {
    v.t = v4
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('            <div class="row ')
    if (!!R.t(R.at(v.t, 'grand'))) {
      env.w(' grand ')
    }
    env.w('">\n                <span class="')
    if (!R.t(R.at(v.t, 'grand'))) {
      env.w(' muted sm ')
    }
    env.w('">\n                    ')
    env.w(F.e(F.__(R.at(v.t, 'label'))))
    if (!!R.t(R.at(v.t, 'hint'))) {
      env.w(' <span class="faint xs ltr">')
      env.w(F.e(R.at(v.t, 'hint')))
      env.w('</span>')
    }
    env.w('                </span>\n                <span class="ltr">')
    env.w(F.e(R.at(v.t, 'value')))
    env.w('</span>\n            </div>\n        ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  env.w(
    '    </div>\n\n    \n    <div class="stamp">\n        <div class="seal" aria-hidden="true">\n            <svg viewBox="11.3 67.79 232 219.76" role="img">\n                <path d="M152.16,67.8h-53.97c-3.17,0-6.06,1.8-7.47,4.64L12.16,231.65c-1.49,3.01-1.02,6.62,1.19,9.15l37.9,43.56c2.33,2.68,6.11,3.58,9.41,2.25,15.99-6.43,66.03-22.25,128.68.44,3.25,1.18,6.88.2,9.13-2.42l39.1-45.67c2.18-2.55,2.62-6.16,1.12-9.15l-79.08-157.42c-1.41-2.81-4.29-4.59-7.44-4.59ZM49.91,242.96L121.96,93.4c1.11-2.31,4.4-2.32,5.53-.02l73.39,149.77c1.26,2.58-1.37,5.32-4,4.18-64.55-28.09-122.64-8.85-143.01-.2-2.61,1.11-5.2-1.61-3.97-4.17Z"/>\n            </svg>\n        </div>\n        <div>\n            <div class="t">'
  )
  env.w(F.e(F.__('موثّقة عبر أبعاد')))
  env.w('</div>\n            <div class="muted xs">')
  env.w(F.e(F.__('قُرئت من دفتر المتجر')))
  env.w(' <span class="ltr">')
  env.w(F.e(v.stampedAt))
  env.w('</span></div>\n        </div>\n    </div>\n</main>\n\n<footer class="faint xs">')
  env.w(F.e(F.__('نسخةٌ حيّة من فاتورتك — احتفظ بالرابط')))
  env.w('</footer>\n</body>\n</html>\n')
}
