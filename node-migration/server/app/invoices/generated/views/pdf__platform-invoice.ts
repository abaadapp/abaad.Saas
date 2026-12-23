// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Catalog } from '../classes/Catalog.js'
import { R, F } from '../../render/runtime.js'

export default async function (env: any, v: any): Promise<void> {
  let _t1: any, _t2: any, _t3: any, _t4: any
  v.lines = v.lines ?? R.l()
  v.quote = v.quote ?? null
  v.documentNumber = v.documentNumber ?? null
  v.money = ($v: any): any => F.number_format(R.num($v), 3) + ' ' + R.s(F.__('ر.ع'))
  v.paid = (R.prop(v.invoice, 'status') ?? '') === 'مدفوعة'
  v.business = R.m(
    ['name', R.t((_t1 = R.at(v.platform, 'company'))) ? _t1 : R.at(v.platform, 'app_name')],
    ['phone', R.at(v.platform, 'phone')],
    ['email', R.at(v.platform, 'email')],
    ['address', R.at(v.platform, 'website')]
  )
  env.w('\n')
  env.startSection('title', F.__('فاتورة اشتراك'))
  env.w('\n')
  env.startSection('meta')
  env.w('    <div>')
  env.w(F.e(F.__('رقم الفاتورة')))
  env.w(': <strong dir="ltr">')
  env.w(F.e(R.prop(v.invoice, 'number')))
  env.w('</strong></div>\n    <div><span class="k">')
  env.w(F.e(F.__('التاريخ')))
  env.w(':</span> <span dir="ltr">')
  env.w(
    F.e(
      R.t((_t2 = R.call(F.optional(R.prop(v.invoice, 'issued_at')), 'format', ['Y-m-d'])))
        ? _t2
        : '—'
    )
  )
  env.w('</span></div>\n    \n    <div style="margin-top:4pt">\n        <span class="pill ')
  env.w(F.e(R.t(v.paid) ? 'income' : 'expense'))
  env.w(' b">')
  env.w(F.e(F.__(R.t((_t3 = R.prop(v.invoice, 'status'))) ? _t3 : 'غير مدفوعة')))
  env.w('</span>\n    </div>\n')
  env.stopSection()
  env.w('\n')
  env.startSection('body')
  env.w(
    '    <table class="grid" style="margin-bottom:12pt">\n        <tr>\n            <td style="width:50%; border-bottom:none; vertical-align:top">\n                <div class="faint small">'
  )
  env.w(F.e(F.__('المُصدِر')))
  env.w('</div>\n                <div class="b">')
  env.w(F.e(R.t((_t4 = R.at(v.platform, 'company'))) ? _t4 : R.at(v.platform, 'app_name')))
  env.w('</div>\n                <div class="muted small">')
  env.w(F.e(F.__('منصة أبعاد لإدارة المحلات')))
  env.w(
    '</div>\n            </td>\n            <td style="border-bottom:none; vertical-align:top">\n                <div class="faint small">'
  )
  env.w(F.e(F.__('المشترك')))
  env.w('</div>\n                <div class="b">')
  env.w(F.e(R.prop(await R.prop(v.invoice, 'business'), 'name') ?? '—'))
  env.w('</div>\n                ')
  if (R.t(R.prop(await R.prop(v.invoice, 'business'), 'type'))) {
    env.w('                    <div class="muted small">')
    env.w(F.e(F.__(R.prop(await R.prop(v.invoice, 'business'), 'type'))))
    env.w('</div>\n                ')
  }
  env.w('                ')
  if (R.t(R.prop(await R.prop(v.invoice, 'business'), 'phone'))) {
    env.w('                    <div class="muted small">')
    env.w(F.e(F.__('هاتف')))
    env.w(': <span dir="ltr">')
    env.w(F.e(R.prop(await R.prop(v.invoice, 'business'), 'phone')))
    env.w('</span></div>\n                ')
  }
  env.w(
    '            </td>\n        </tr>\n    </table>\n\n    <table class="grid">\n        <thead>\n            <tr>\n                <th>'
  )
  env.w(F.e(F.__('البيان')))
  env.w('</th>\n                <th class="amt" style="width:28%">')
  env.w(F.e(F.__('المبلغ')))
  env.w('</th>\n            </tr>\n        </thead>\n        <tbody>\n            ')
  if (R.t(v.lines)) {
    env.w('                \n                ')
    v.__currentLoopData = v.lines
    env.addLoop(v.__currentLoopData)
    L1: for (const [, v1] of R.each(v.__currentLoopData)) {
      v.line = v1
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      env.w('                    <tr>\n                        <td>\n                            ')
      env.w(F.e(R.at(v.line, 'name')))
      env.w('\n                            ')
      if (R.cmp(R.at(v.line, 'quantity') ?? 1, 1) > 0) {
        env.w('                                <span class="muted small" dir="ltr">× ')
        env.w(F.e(R.at(v.line, 'quantity')))
        env.w('</span>\n                            ')
      }
      env.w('                            ')
      if (!!R.t(R.at(v.line, 'cycle'))) {
        env.w('                                <span class="muted small">— ')
        env.w(F.e(Catalog.cycleLabel(R.at(v.line, 'cycle'))))
        env.w('</span>\n                            ')
      }
      env.w('                        </td>\n                        <td class="amt">')
      env.w(F.e(await v.money(R.at(v.line, 'total'))))
      env.w('</td>\n                    </tr>\n                ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    env.w('            ')
  } else {
    env.w('                <tr>\n                    <td>')
    env.w(F.e(F.__('اشتراك')))
    if (R.t(R.prop(await R.prop(v.invoice, 'plan'), 'name'))) {
      env.w(' — ')
      env.w(F.e(F.__(R.prop(await R.prop(v.invoice, 'plan'), 'name'))))
    }
    env.w('</td>\n                    <td class="amt">')
    env.w(F.e(await v.money(R.prop(v.invoice, 'amount'))))
    env.w('</td>\n                </tr>\n            ')
  }
  env.w('        </tbody>\n        <tfoot>\n            ')
  if (R.t(v.lines) && R.t(v.quote)) {
    env.w('                <tr>\n                    <td>')
    env.w(F.e(F.__('المجموع قبل الخصم')))
    env.w('</td>\n                    <td class="amt">')
    env.w(F.e(await v.money(R.at(v.quote, 'subtotal'))))
    env.w('</td>\n                </tr>\n                ')
    if (R.cmp(R.at(R.at(v.quote, 'discount'), 'amount') ?? 0, 0) > 0) {
      env.w('                    <tr>\n                        <td>')
      env.w(F.e(F.__('الخصم')))
      env.w('</td>\n                        <td class="amt">− ')
      env.w(F.e(await v.money(R.at(R.at(v.quote, 'discount'), 'amount'))))
      env.w('</td>\n                    </tr>\n                ')
    }
    env.w('                ')
    if (R.t(R.at(R.at(v.quote, 'tax'), 'applicable') ?? false)) {
      env.w('                    <tr>\n                        <td>')
      env.w(F.e(F.__('الضريبة')))
      env.w(' <span dir="ltr">')
      env.w(
        F.e(
          F.rtrim(F.rtrim(F.number_format(R.num(R.at(R.at(v.quote, 'tax'), 'rate')), 2), '0'), '.')
        )
      )
      env.w('%</span></td>\n                        <td class="amt">')
      env.w(F.e(await v.money(R.at(R.at(v.quote, 'tax'), 'amount'))))
      env.w('</td>\n                    </tr>\n                ')
    }
    env.w('            ')
  }
  env.w('            <tr>\n                <td>')
  env.w(F.e(F.__('الإجمالي')))
  env.w('</td>\n                <td class="amt">')
  env.w(F.e(await v.money(R.prop(v.invoice, 'amount'))))
  env.w('</td>\n            </tr>\n        </tfoot>\n    </table>\n\n    ')
  if (R.t(v.lines) && R.t(v.quote)) {
    env.w('        <div class="muted small" style="margin-top:8pt">\n            ')
    env.w(F.e(F.__('صادرةٌ عن الوثيقة المبدئيّة')))
    env.w(' <span dir="ltr">')
    env.w(F.e(v.documentNumber))
    env.w('</span>\n            ')
    if (!!R.t(R.at(v.quote, 'renewal'))) {
      env.w('                — ')
      env.w(F.e(F.__('مبلغ التجديد القادم')))
      env.w(': ')
      env.w(F.e(await v.money(R.at(v.quote, 'renewal'))))
      env.w('\n                (')
      env.w(F.e(Catalog.cycleLabel(R.at(v.quote, 'cycle') ?? null)))
      env.w(')\n            ')
    }
    env.w('        </div>\n        ')
    v.__currentLoopData = R.at(v.quote, 'usage') ?? R.l()
    env.addLoop(v.__currentLoopData)
    L2: for (const [, v2] of R.each(v.__currentLoopData)) {
      v.u = v2
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      env.w('            <div class="muted small">')
      env.w(F.e(F.__('رسوم استخدام')))
      env.w(' «')
      env.w(F.e(R.at(v.u, 'name')))
      env.w('»: ')
      env.w(F.e(await v.money(R.at(v.u, 'rate'))))
      if (R.t(R.at(v.u, 'per'))) {
        env.w(' / ')
        env.w(F.e(R.at(v.u, 'per')))
      }
      env.w(' — ')
      env.w(F.e(F.__('تُحتسب بما يُستعمل فعلًا وليست ضمن هذا الإجمالي')))
      env.w('</div>\n        ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    env.w('    ')
  }
  env.stopSection()
  env.w('\n')
  env.startSection('foot')
  env.w('    ')
  env.w(F.e(F.__('هذه الفاتورة صادرة عن منصة أبعاد مقابل اشتراك البرنامج.')))
  env.w('\n')
  env.stopSection()
  env.w('\n')
  env.w(R.s(await env.render('pdf.layout', null, { ...v })))
}
