// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {
  v.show = ($k: any, $default: any = false): any => {
    $k = R.s($k)
    $default = R.t($default)
    return R.t(R.at(v.tpl, $k) ?? $default)
  }
  v.scale = v.scale ?? 1
  v.vatNumber = R.t(v.show('show_vat_no')) ? (v.vatNumber ?? '') : ''
  v.headerNote = F.trim(R.s(R.at(v.tpl, 'header') ?? ''))
  if (!R.t(v.show('show_logo')) && R.t(v.business ?? null)) {
    v.business = R.call(
      await R.call(F.collect(R.l('name', 'type', 'city', 'phone', 'email')), 'mapWithKeys', [
        async ($k: any) => {
          $k = R.s($k)
          return R.m([$k, (await R.propd(v.business, $k)) ?? ''])
        },
      ]),
      'all',
      []
    )
  }
  env.w('\n')
  env.startSection('title', R.at(v.doc, 'title'))
  env.w('\n')
  env.startSection('meta')
  env.w('    <div>')
  env.w(F.e(F.__('الرقم')))
  env.w(': <strong dir="ltr">')
  env.w(F.e(R.at(v.doc, 'number')))
  env.w('</strong></div>\n    ')
  if (R.t(v.show('show_datetime')) && R.t(R.at(v.doc, 'date'))) {
    env.w('    <div><span class="k">')
    env.w(F.e(F.__('التاريخ')))
    env.w(':</span> <span dir="ltr">')
    env.w(F.e(R.at(v.doc, 'date')))
    env.w('</span></div>\n    ')
  }
  env.w('    ')
  if (R.t(v.show('show_branch')) && R.t(R.at(v.doc, 'branch'))) {
    env.w('    <div>')
    env.w(F.e(R.at(v.doc, 'branch')))
    env.w('</div>\n    ')
  }
  env.w('    ')
  if (R.t(v.show('show_employee')) && R.t(R.at(v.doc, 'employee'))) {
    env.w('    <div>')
    env.w(F.e(F.__('الموظف')))
    env.w(': ')
    env.w(F.e(R.at(v.doc, 'employee')))
    env.w('</div>\n    ')
  }
  env.w('    \n    ')
  v.__currentLoopData = R.at(v.doc, 'meta') ?? R.l()
  env.addLoop(v.__currentLoopData)
  L1: for (const [, v1] of R.each(v.__currentLoopData)) {
    v.row = v1
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('    <div><span class="k">')
    env.w(F.e(R.at(v.row, 'label')))
    env.w(':</span> ')
    env.w(F.e(R.at(v.row, 'value')))
    env.w('</div>\n    ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  env.stopSection()
  env.w('\n')
  env.startSection('body')
  env.w('    ')
  if (R.t(v.showParties) && F.count(R.at(v.doc, 'parties')) > 0) {
    env.w(
      '        <table class="grid" style="margin-bottom:12pt">\n            <tr>\n                '
    )
    v.__currentLoopData = R.at(v.doc, 'parties')
    env.addLoop(v.__currentLoopData)
    L2: for (const [, v2] of R.each(v.__currentLoopData)) {
      v.party = v2
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      env.w('                    <td style="width:')
      env.w(F.e(R.int(R.div(100, F.count(R.at(v.doc, 'parties'))))))
      env.w(
        '%; border-bottom:none; vertical-align:top">\n                        <div class="faint small">'
      )
      env.w(F.e(R.at(v.party, 'cap')))
      env.w('</div>\n                        ')
      v.__currentLoopData = R.at(v.party, 'lines')
      env.addLoop(v.__currentLoopData)
      L3: for (const [, v3] of R.each(v.__currentLoopData)) {
        v.l = v3
        env.incrementLoopIndices()
        v.loop = env.getLastLoop()
        env.w('                            <div>')
        env.w(F.e(v.l))
        env.w('</div>\n                        ')
      }
      env.popLoop()
      v.loop = env.getLastLoop()
      env.w('                    </td>\n                ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    env.w('            </tr>\n        </table>\n    ')
  }
  env.w(
    '\n    <table class="grid">\n        <thead>\n            <tr>\n                <th style="width:6%" class="num">#</th>\n                <th>'
  )
  env.w(F.e(F.__('الصنف')))
  env.w('</th>\n                <th style="width:14%" class="num">')
  env.w(F.e(F.__('الكمية')))
  env.w('</th>\n                ')
  if (R.t(v.showPrices)) {
    env.w('                    <th style="width:18%" class="amt">')
    env.w(F.e(F.__('السعر')))
    env.w('</th>\n                    <th style="width:20%" class="amt">')
    env.w(F.e(F.__('الإجمالي')))
    env.w('</th>\n                ')
  }
  env.w('            </tr>\n        </thead>\n        <tbody>\n            ')
  v.__currentLoopData = R.at(v.doc, 'items')
  env.addLoop(v.__currentLoopData)
  L4: for (const [k4, v4] of R.each(v.__currentLoopData)) {
    v.i = k4
    v.item = v4
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('                <tr>\n                    <td class="num faint">')
    env.w(F.e(R.add(v.i, 1)))
    env.w('</td>\n                    <td>')
    env.w(F.e(R.at(v.item, 'name')))
    env.w('</td>\n                    <td class="num">')
    env.w(F.e(R.at(v.item, 'qty')))
    env.w('</td>\n                    ')
    if (R.t(v.showPrices)) {
      env.w('                        <td class="amt">')
      env.w(F.e(R.at(v.item, 'unit') ?? '—'))
      env.w('</td>\n                        <td class="amt">')
      env.w(F.e(R.at(v.item, 'total') ?? '—'))
      env.w('</td>\n                    ')
    }
    env.w('                </tr>\n            ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  env.w('        </tbody>\n    </table>\n\n    ')
  if (R.t(v.show('show_items_count'))) {
    env.w('        <div class="muted small" style="margin-bottom:8pt">\n            ')
    env.w(F.e(F.__('عدد الأصناف')))
    env.w(': <span dir="ltr">')
    env.w(F.e(F.count(R.at(v.doc, 'items'))))
    env.w('</span>\n        </div>\n    ')
  }
  env.w('\n    ')
  if (R.t(v.showPrices) && F.count(R.at(v.doc, 'totals')) > 0) {
    env.w(
      '        <table style="width:100%"><tr>\n            <td style="width:56%; border:none"></td>\n            <td style="width:44%; border:none">\n                <table class="grid" style="margin:0">\n                    '
    )
    v.__currentLoopData = R.at(v.doc, 'totals')
    env.addLoop(v.__currentLoopData)
    L5: for (const [, v5] of R.each(v.__currentLoopData)) {
      v.row = v5
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      env.w('                        ')
      if (R.t(R.at(v.row, 'grand') ?? false)) {
        env.w('                            <tfoot><tr><td>')
        env.w(F.e(R.at(v.row, 'label')))
        env.w('</td><td class="amt">')
        env.w(F.e(R.at(v.row, 'value')))
        env.w('</td></tr></tfoot>\n                        ')
      } else {
        env.w('                            <tr><td>')
        env.w(F.e(R.at(v.row, 'label')))
        env.w('</td><td class="amt">')
        env.w(F.e(R.at(v.row, 'value')))
        env.w('</td></tr>\n                        ')
      }
      env.w('                    ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    env.w('                </table>\n            </td>\n        </tr></table>\n    ')
  }
  env.w('\n    ')
  if (R.t(v.show('show_notes')) && F.trim(R.at(v.doc, 'notes')) !== '') {
    env.w('        <div class="note small">\n            <span class="faint">')
    env.w(F.e(F.__('ملاحظات')))
    env.w(':</span> ')
    env.w(F.e(R.at(v.doc, 'notes')))
    env.w('\n        </div>\n    ')
  }
  env.w('\n    \n    ')
  env.w(
    R.s(
      await env.render(
        'pdf.partials.qr',
        R.m(['eInvoice', ''], ['paperUrl', v.paperUrl ?? ''], ['googleReview', ''], ['size', 1]),
        { ...v }
      )
    )
  )
  env.w('\n    ')
  if (R.t(v.show('show_signature'))) {
    env.w(
      '        \n        <table class="sign small">\n            <tr>\n                <td><div class="rule faint">'
    )
    env.w(F.e(F.__('توقيع المسلِّم')))
    env.w('</div></td>\n                <td><div class="rule faint">')
    env.w(F.e(F.__('توقيع المستلِم')))
    env.w('</div></td>\n            </tr>\n        </table>\n    ')
  }
  env.stopSection()
  env.w('\n')
  if (F.trim(R.s(R.at(v.tpl, 'footer') ?? '')) !== '') {
    env.w('    ')
    env.startSection('foot')
    env.w('        ')
    v.__currentLoopData = F.preg_split('/\\r\\n|\\r|\\n/', R.at(v.tpl, 'footer'))
    env.addLoop(v.__currentLoopData)
    L6: for (const [, v6] of R.each(v.__currentLoopData)) {
      v.l = v6
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      env.w('            <div>')
      env.w(F.e(v.l))
      env.w('</div>\n        ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    env.w('    ')
    env.stopSection()
  }
  env.w('\n')
  env.w(R.s(await env.render('pdf.layout', null, { ...v })))
}
