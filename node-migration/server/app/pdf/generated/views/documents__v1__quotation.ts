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
  v.issuerCap = 'المُصدِر'
  env.w('\n')
  env.startSection('type', 'عرض سعر')
  env.startSection('number', R.at(v.doc, 'number'))
  env.w('\n')
  env.startSection('parties')
  env.w('    ')
  env.w(
    R.s(
      await env.render('documents.v1.partials.parties', R.m(['parties', R.at(v.doc, 'parties')]), {
        ...v,
      })
    )
  )
  env.stopSection()
  env.w('\n')
  v.metaCells = F.array_merge(
    R.l(R.m(['label', 'رقم العرض'], ['value', R.at(v.doc, 'number')])),
    R.at(v.doc, 'meta') ?? R.l()
  )
  env.w('\n')
  env.startSection('figure')
  env.w('    ')
  env.w(
    R.s(
      await env.render(
        'documents.v1.partials.figure',
        R.m(
          ['label', 'إجمالي العرض'],
          [
            'value',
            R.at(
              R.call(F.collect(R.at(v.doc, 'totals')), 'firstWhere', ['grand', true]),
              'value'
            ) ?? '',
          ],
          ['status', R.at(v.doc, 'status') ?? '']
        ),
        { ...v }
      )
    )
  )
  env.stopSection()
  env.w('\n')
  env.startSection('body')
  env.w('    ')
  env.w(
    R.s(
      await env.render(
        'documents.v1.partials.items',
        R.m(['items', R.at(v.doc, 'items')], ['showPrices', true], ['itemsLabel', 'البيان']),
        { ...v }
      )
    )
  )
  env.w('\n    ')
  env.w(
    R.s(
      await env.render('documents.v1.partials.totals', R.m(['totals', R.at(v.doc, 'totals')]), {
        ...v,
      })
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
            R.m(['cap', 'الشروط والأحكام'], ['text', R.at(v.doc, 'terms') ?? '']),
            R.t(v.show('show_notes'))
              ? R.m(['cap', 'ملاحظات'], ['text', R.at(v.doc, 'notes')])
              : R.l()
          ),
        ]),
        { ...v }
      )
    )
  )
  env.w('\n    ')
  if (R.t(v.show('show_signature'))) {
    env.w(
      '        <table class="sign sm">\n            <tr>\n                <td class="space" colspan="3"></td>\n            </tr>\n            <tr>\n                <td class="box">'
    )
    env.w(F.e(F.__('عن المُصدِر')))
    env.w('</td>\n                <td class="gap"></td>\n                <td class="box">')
    env.w(F.e(F.__('موافقة العميل — الاسم والتوقيع والتاريخ')))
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
