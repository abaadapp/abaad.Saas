// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { PlatformBilling } from '../classes/PlatformBilling.js'
import { Catalog } from '../classes/Catalog.js'
import { R, F } from '../../render/runtime.js'

export default async function (env: any, v: any): Promise<void> {
  let _t1: any, _t2: any, _t3: any
  v.money = ($v: any): any => F.number_format(R.num($v), 3) + ' ' + R.s(F.__('ر.ع'))
  v.q = R.at(v.snap, 'quote')
  v.c = R.at(v.snap, 'customer')
  v.p = R.at(v.snap, 'provider')
  v.paid = R.prop(await R.prop(v.doc, 'request'), 'payment_status') === 'paid'
  v.free = R.num(R.at(v.q, 'total')) <= 0
  v.rb = R.at(v.q, 'renewal_breakdown') ?? null
  v.business = R.m(
    [
      'name',
      R.t((_t1 = R.at(v.p, 'trade_name')))
        ? _t1
        : R.t((_t2 = R.at(v.p, 'legal_name')))
          ? _t2
          : R.at(R.at(v.snap, 'platform'), 'app_name'),
    ],
    ['phone', R.at(v.p, 'phone')],
    ['email', R.at(v.p, 'email')],
    ['address', R.at(v.p, 'address')],
    ['logo', await PlatformBilling.logoData(R.at(R.at(v.snap, 'platform'), 'logo') ?? null)]
  )
  env.w('\n')
  env.startSection('title', F.__('عرض اشتراك مبدئي'))
  env.w('\n')
  env.startSection('meta')
  env.w('    <div>')
  env.w(F.e(F.__('رقم المستند')))
  env.w(': <strong dir="ltr">')
  env.w(F.e(R.prop(v.doc, 'number')))
  env.w('</strong>')
  if (R.cmp(R.at(v.snap, 'revision'), 1) > 0) {
    env.w(' <span class="muted small">— ')
    env.w(F.e(F.__('المراجعة')))
    env.w(' ')
    env.w(F.e(R.at(v.snap, 'revision')))
    env.w('</span>')
  }
  env.w('</div>\n    <div><span class="k">')
  env.w(F.e(F.__('تاريخ الإصدار')))
  env.w(':</span> <span dir="ltr">')
  env.w(F.e(R.at(v.snap, 'issued_at')))
  env.w('</span></div>\n    <div><span class="k">')
  env.w(F.e(F.__('صالح حتى')))
  env.w(':</span> <span dir="ltr">')
  env.w(F.e(R.at(v.snap, 'valid_until')))
  env.w('</span></div>\n    <div style="margin-top:4pt"><span class="pill ')
  env.w(F.e(R.t(v.paid) ? 'income' : 'expense'))
  env.w(' b">')
  env.w(F.e(R.t(v.paid) ? F.__('مدفوع') : R.t(v.free) ? F.__('بلا مقابل') : F.__('بانتظار السداد')))
  env.w('</span></div>\n')
  env.stopSection()
  env.w('\n')
  env.startSection('body')
  env.w(
    '    <table class="grid" style="margin-bottom:12pt">\n        <tr>\n            <td style="width:50%; border-bottom:none; vertical-align:top">\n                <div class="faint small">'
  )
  env.w(F.e(F.__('المُصدِر')))
  env.w('</div>\n                <div class="b">')
  env.w(
    F.e(R.t((_t3 = R.at(v.p, 'legal_name'))) ? _t3 : R.at(R.at(v.snap, 'platform'), 'app_name'))
  )
  env.w('</div>\n                ')
  if (R.t(R.at(v.p, 'trade_name'))) {
    env.w('<div class="muted small">')
    env.w(F.e(F.__('الاسم التجاري')))
    env.w(': ')
    env.w(F.e(R.at(v.p, 'trade_name')))
    env.w('</div>')
  }
  env.w('                ')
  if (R.t(R.at(v.p, 'cr'))) {
    env.w('<div class="muted small">')
    env.w(F.e(F.__('السجل التجاري')))
    env.w(': <span dir="ltr">')
    env.w(F.e(R.at(v.p, 'cr')))
    env.w('</span></div>')
  }
  env.w('                ')
  if (R.t(R.at(v.p, 'address'))) {
    env.w('<div class="muted small">')
    env.w(F.e(R.at(v.p, 'address')))
    env.w('</div>')
  }
  env.w(
    '            </td>\n            <td style="border-bottom:none; vertical-align:top">\n                <div class="faint small">'
  )
  env.w(F.e(F.__('العميل')))
  env.w('</div>\n                <div class="b">')
  env.w(F.e(R.at(v.c, 'company')))
  env.w('</div>\n                ')
  if (R.t(R.at(v.c, 'owner'))) {
    env.w('<div class="muted small">')
    env.w(F.e(R.at(v.c, 'owner')))
    env.w('</div>')
  }
  env.w('                ')
  if (R.t(R.at(v.c, 'phone'))) {
    env.w('<div class="muted small">')
    env.w(F.e(F.__('هاتف')))
    env.w(': <span dir="ltr">')
    env.w(F.e(R.at(v.c, 'phone')))
    env.w('</span></div>')
  }
  env.w('                ')
  if (R.t(R.at(v.c, 'email'))) {
    env.w('<div class="muted small" dir="ltr">')
    env.w(F.e(R.at(v.c, 'email')))
    env.w('</div>')
  }
  env.w(
    '            </td>\n        </tr>\n    </table>\n\n    <table class="grid" style="margin-bottom:10pt">\n        <tr>\n            <td><span class="faint small">'
  )
  env.w(F.e(F.__('الباقة')))
  env.w('</span> <strong>')
  env.w(F.e(R.at(R.at(v.q, 'plan'), 'name') ?? '—'))
  env.w('</strong>')
  if (R.t(R.at(v.snap, 'custom'))) {
    env.w(' <span class="muted small">(')
    env.w(F.e(F.__('اشتراك مخصّص')))
    env.w(')</span>')
  }
  env.w('</td>\n            <td><span class="faint small">')
  env.w(F.e(F.__('دورة الاشتراك')))
  env.w('</span> <strong>')
  env.w(F.e(F.__(Catalog.cycleLabel(R.at(v.q, 'cycle')))))
  env.w(
    '</strong></td>\n        </tr>\n    </table>\n\n    <table class="grid">\n        <thead>\n            <tr>\n                <th>'
  )
  env.w(F.e(F.__('البند')))
  env.w('</th>\n                <th class="amt" style="width:10%">')
  env.w(F.e(F.__('الكمية')))
  env.w('</th>\n                <th class="amt" style="width:20%">')
  env.w(F.e(F.__('سعر الوحدة')))
  env.w('</th>\n                <th class="amt" style="width:22%">')
  env.w(F.e(F.__('الإجمالي')))
  env.w('</th>\n            </tr>\n        </thead>\n        <tbody>\n            ')
  v.__currentLoopData = R.at(v.q, 'lines')
  env.addLoop(v.__currentLoopData)
  L1: for (const [, v1] of R.each(v.__currentLoopData)) {
    v.line = v1
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('                <tr>\n                    <td>')
    env.w(F.e(R.at(v.line, 'name')))
    env.w('</td>\n                    <td class="amt">')
    env.w(F.e(R.at(v.line, 'quantity')))
    env.w('</td>\n                    <td class="amt">')
    env.w(F.e(await v.money(R.at(v.line, 'unit'))))
    env.w('</td>\n                    <td class="amt">')
    env.w(F.e(await v.money(R.at(v.line, 'total'))))
    env.w('</td>\n                </tr>\n            ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  env.w('        </tbody>\n        <tfoot>\n            ')
  if (
    R.cmp(R.at(R.at(v.q, 'discount'), 'amount'), 0) > 0 ||
    R.t(R.at(R.at(v.q, 'tax'), 'applicable'))
  ) {
    env.w('                <tr><td colspan="3">')
    env.w(F.e(F.__('المجموع')))
    env.w('</td><td class="amt">')
    env.w(F.e(await v.money(R.at(v.q, 'subtotal'))))
    env.w('</td></tr>\n            ')
  }
  env.w('            ')
  if (R.t(R.at(R.at(v.q, 'tax'), 'applicable'))) {
    env.w('                <tr><td colspan="3">')
    env.w(F.e(F.__('الضريبة')))
    env.w(' (')
    env.w(F.e(R.at(R.at(v.q, 'tax'), 'rate')))
    env.w('%)</td><td class="amt">')
    env.w(F.e(await v.money(R.at(R.at(v.q, 'tax'), 'amount'))))
    env.w('</td></tr>\n            ')
  }
  env.w('            <tr><td colspan="3"><strong>')
  env.w(F.e(F.__('الإجمالي المستحق')))
  env.w('</strong></td><td class="amt"><strong>')
  env.w(F.e(await v.money(R.at(v.q, 'total'))))
  env.w('</strong></td></tr>\n        </tfoot>\n    </table>\n\n    ')
  if (R.t(v.rb)) {
    env.w('        \n        <div class="faint small" style="margin-top:10pt">')
    env.w(F.e(F.__('التجديد القادم')))
    env.w(' (')
    env.w(F.e(F.__(Catalog.cycleLabel(R.at(v.rb, 'cycle')))))
    env.w(')</div>\n        <table class="grid">\n            <tr><td>')
    env.w(F.e(F.__('تجديد الباقة')))
    env.w('</td><td class="amt" style="width:28%">')
    env.w(F.e(await v.money(R.at(v.rb, 'plan'))))
    env.w('</td></tr>\n            ')
    v.__currentLoopData = R.at(v.rb, 'addons')
    env.addLoop(v.__currentLoopData)
    L2: for (const [, v2] of R.each(v.__currentLoopData)) {
      v.a = v2
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      env.w('                <tr><td>')
      env.w(F.e(F.__('تجديد')))
      env.w(' ')
      env.w(F.e(R.at(v.a, 'name')))
      if (R.cmp(R.at(v.a, 'quantity'), 1) > 0) {
        env.w(' <span dir="ltr">× ')
        env.w(F.e(R.at(v.a, 'quantity')))
        env.w('</span>')
      }
      env.w('</td><td class="amt">')
      env.w(F.e(await v.money(R.at(v.a, 'amount'))))
      env.w('</td></tr>\n            ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    env.w('            <tr><td><strong>')
    env.w(F.e(F.__('مبلغ التجديد')))
    env.w('</strong></td><td class="amt"><strong>')
    env.w(F.e(await v.money(R.at(v.rb, 'total'))))
    env.w('</strong></td></tr>\n        </table>\n        <div class="muted small">\n            ')
    if (R.cmp(R.at(v.rb, 'one_time'), 0) > 0) {
      env.w(
        F.e(
          F.__(
            'رسوم التأسيس :a تُدفع مرّةً واحدةً ولا تتجدّد.',
            R.m(['a', await v.money(R.at(v.rb, 'one_time'))])
          )
        )
      )
      env.w(' ')
    }
    env.w('            ')
    if (R.cmp(R.at(v.rb, 'first_cycle_discount'), 0) > 0) {
      env.w(
        F.e(
          F.__(
            'خصم هذا العرض :a للدورة الأولى وحدَها.',
            R.m(['a', await v.money(R.at(v.rb, 'first_cycle_discount'))])
          )
        )
      )
    }
    env.w('        </div>\n    ')
  }
  env.w('\n    ')
  v.__currentLoopData = R.at(v.q, 'usage') ?? R.l()
  env.addLoop(v.__currentLoopData)
  L3: for (const [, v3] of R.each(v.__currentLoopData)) {
    v.u = v3
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('        <div class="muted small" style="margin-top:4pt">')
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
    env.w('</div>\n    ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  env.w('\n    ')
  if (R.t(F.count(R.at(v.q, 'limits')))) {
    env.w('        <div class="faint small" style="margin-top:10pt">')
    env.w(F.e(F.__('الحدود')))
    env.w('</div>\n        <table class="grid">\n            <tr>\n                ')
    v.__currentLoopData = R.at(v.q, 'limits')
    env.addLoop(v.__currentLoopData)
    L4: for (const [, v4] of R.each(v.__currentLoopData)) {
      v.l = v4
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      env.w('                    <td>')
      env.w(F.e(R.at(v.l, 'label')))
      env.w(': <strong>')
      env.w(F.e(R.t(R.at(v.l, 'unlimited')) ? F.__('غير محدود') : R.at(v.l, 'value')))
      env.w('</strong></td>\n                ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    env.w('            </tr>\n        </table>\n    ')
  }
  env.w('\n    ')
  if (R.t(F.count(R.at(v.q, 'features')))) {
    env.w('        <div class="faint small" style="margin-top:10pt">')
    env.w(F.e(F.__('المزايا والخدمات المشمولة')))
    env.w('</div>\n        <div>\n            ')
    v.__currentLoopData = R.at(v.q, 'features')
    env.addLoop(v.__currentLoopData)
    L5: for (const [, v5] of R.each(v.__currentLoopData)) {
      v.f = v5
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      env.w('                <span class="pill b" style="margin:1pt">')
      env.w(F.e(R.at(v.f, 'label')))
      env.w('</span>\n            ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    env.w('        </div>\n    ')
  }
  env.w('\n    ')
  if (!!R.t(R.at(v.snap, 'notes'))) {
    env.w('        <div class="faint small" style="margin-top:10pt">')
    env.w(F.e(F.__('ملاحظات الاتفاق')))
    env.w('</div>\n        <div style="white-space:pre-line">')
    env.w(F.e(R.at(v.snap, 'notes')))
    env.w('</div>\n    ')
  }
  env.w('\n    ')
  if (!!R.t(R.at(R.at(v.snap, 'platform'), 'payment_methods'))) {
    env.w('        <div class="faint small" style="margin-top:10pt">')
    env.w(F.e(F.__('طرق الدفع المعتمدة')))
    env.w('</div>\n        <div style="white-space:pre-line">')
    env.w(F.e(R.at(R.at(v.snap, 'platform'), 'payment_methods')))
    env.w('</div>\n    ')
  }
  env.w('\n    ')
  if (!!R.t(R.at(R.at(v.snap, 'platform'), 'bank'))) {
    env.w('        ')
    v.bk = R.at(R.at(v.snap, 'platform'), 'bank')
    env.w('        <div class="faint small" style="margin-top:10pt">')
    env.w(F.e(F.__('بيانات الحساب البنكي')))
    env.w('</div>\n        <div>\n            ')
    if (!!R.t(R.at(v.bk, 'bank'))) {
      env.w(F.e(R.at(v.bk, 'bank')))
    }
    env.w('            ')
    if (!!R.t(R.at(v.bk, 'name'))) {
      env.w(' — ')
      env.w(F.e(R.at(v.bk, 'name')))
    }
    env.w('            ')
    if (!!R.t(R.at(v.bk, 'number'))) {
      env.w(' — ')
      env.w(F.e(F.__('رقم الحساب')))
      env.w(': <span dir="ltr">')
      env.w(F.e(R.at(v.bk, 'number')))
      env.w('</span>')
    }
    env.w('            ')
    if (!!R.t(R.at(v.bk, 'iban'))) {
      env.w(' — IBAN: <span dir="ltr">')
      env.w(F.e(R.at(v.bk, 'iban')))
      env.w('</span>')
    }
    env.w('        </div>\n    ')
  }
  env.w('\n    ')
  if (!!R.t(R.at(R.at(v.snap, 'platform'), 'footer'))) {
    env.w('        <div class="muted small" style="margin-top:8pt; white-space:pre-line">')
    env.w(F.e(R.at(R.at(v.snap, 'platform'), 'footer')))
    env.w('</div>\n    ')
  }
  env.stopSection()
  env.w('\n')
  env.startSection('foot')
  env.w('    ')
  env.w(
    F.e(
      F.__(
        'هذا عرض اشتراكٍ مبدئيّ صادرٌ عن أبعاد، وليس فاتورةً ضريبية. تصدر الفاتورة الرسمية عند اعتماد الاشتراك.'
      )
    )
  )
  env.w('\n')
  env.stopSection()
  env.w('\n')
  env.w(R.s(await env.render('pdf.layout', null, { ...v })))
}
