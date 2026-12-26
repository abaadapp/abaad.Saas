// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {
  v.show = ($k: any, $default: any = true): any => {
    $k = R.s($k)
    $default = R.t($default)
    return R.t(R.at(v.tpl, $k) ?? $default)
  }
  v.headerNote = F.trim(R.s(R.at(v.tpl, 'header') ?? ''))
  v.vatNumber = R.t(v.show('show_vat_no')) ? (v.vatNumber ?? '') : ''
  v.issuerCap = 'المشتري'
  env.w('\n')
  env.startSection('type', 'أمر شراء')
  env.startSection('number', R.at(v.doc, 'number'))
  env.w('\n')
  env.startSection('parties')
  env.w('    ')
  if (R.t(v.show('show_supplier'))) {
    env.w('        ')
    env.w(
      R.s(
        await env.render(
          'documents.v1.partials.parties',
          R.m(['parties', R.at(v.doc, 'parties')]),
          { ...v }
        )
      )
    )
    env.w('    ')
  }
  env.stopSection()
  env.w('\n')
  v.metaCells = F.array_merge(
    R.l(R.m(['label', 'رقم الأمر'], ['value', R.at(v.doc, 'number')])),
    R.t(v.show('show_datetime')) && F.filled(R.at(v.doc, 'date'))
      ? R.l(R.m(['label', 'تاريخ الأمر'], ['value', R.at(v.doc, 'date')]))
      : R.l(),
    R.at(v.doc, 'meta') ?? R.l(),
    R.t(v.show('show_branch', false)) && F.filled(R.at(v.doc, 'branch'))
      ? R.l(R.m(['label', 'يُشحن إلى'], ['value', R.at(v.doc, 'branch')]))
      : R.l()
  )
  env.w('\n')
  env.startSection('figure')
  env.w('    \n    ')
  if (R.t(v.showPrices)) {
    env.w('        ')
    env.w(
      R.s(
        await env.render(
          'documents.v1.partials.figure',
          R.m(
            ['label', 'إجمالي الأمر'],
            [
              'value',
              R.at(
                R.call(F.collect(R.at(v.doc, 'totals')), 'firstWhere', ['grand', true]),
                'value'
              ) ?? '',
            ],
            ['status', '']
          ),
          { ...v }
        )
      )
    )
    env.w('    ')
  }
  env.stopSection()
  env.w('\n')
  env.startSection('body')
  env.w('    ')
  env.w(
    R.s(
      await env.render(
        'documents.v1.partials.items',
        R.m(
          ['items', R.at(v.doc, 'items')],
          ['showPrices', v.showPrices],
          ['itemsLabel', 'الصنف المطلوب'],
          ['qtyLabel', 'المطلوبة']
        ),
        { ...v }
      )
    )
  )
  env.w('\n    \n    ')
  env.w(
    R.s(
      await env.render(
        'documents.v1.partials.totals',
        R.m(['totals', R.t(v.showPrices) ? R.at(v.doc, 'totals') : R.l()]),
        { ...v }
      )
    )
  )
  env.w('\n    ')
  env.w(
    R.s(
      await env.render(
        'documents.v1.partials.close',
        R.m([
          'panels',
          R.l(
            R.t(v.show('show_notes'))
              ? R.m(['cap', 'ملاحظات وشروط'], ['text', R.at(v.doc, 'notes')])
              : R.l()
          ),
        ]),
        { ...v }
      )
    )
  )
  env.w('\n    ')
  if (R.t(v.show('show_signature', false))) {
    env.w(
      '        <table class="sign sm">\n            <tr>\n                <td class="space" colspan="3"></td>\n            </tr>\n            <tr>\n                <td class="box">'
    )
    env.w(F.e(F.__('اعتماد الطلب')))
    env.w('</td>\n                <td class="gap"></td>\n                <td class="box">')
    env.w(F.e(F.__('إقرار المورّد')))
    env.w('</td>\n            </tr>\n        </table>\n    ')
  }
  env.stopSection()
  env.w('\n')
  if (F.trim(R.s(R.at(v.tpl, 'footer') ?? '')) !== '') {
    env.w('    ')
    env.startSection('foot')
    env.w('        ')
    v.__currentLoopData = F.preg_split('/\\r\\n|\\r|\\n/', R.at(v.tpl, 'footer'))
    env.addLoop(v.__currentLoopData)
    L1: for (const [, v1] of R.each(v.__currentLoopData)) {
      v.l = v1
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
  env.w(R.s(await env.render('documents.v1.layout', null, { ...v })))
}
