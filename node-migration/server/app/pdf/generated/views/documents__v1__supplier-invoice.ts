// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {
  let _t1: any
  v.show = ($k: any, $default: any = true): any => {
    $k = R.s($k)
    $default = R.t($default)
    return R.t(R.at(v.tpl, $k) ?? $default)
  }
  v.headerNote = F.trim(R.s(R.at(v.tpl, 'header') ?? ''))
  v.vatNumber = R.t(v.show('show_vat_no')) ? (v.vatNumber ?? '') : ''
  v.issuerCap = 'المشتري'
  env.w('\n')
  env.startSection('type', 'فاتورة المورّد')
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
    R.l(R.m(['label', 'رقم فاتورة المورّد'], ['value', R.at(v.doc, 'number')])),
    R.t(v.show('show_datetime'))
      ? (R.at(v.doc, 'meta') ?? R.l())
      : F.array_values(
          F.array_filter(
            R.at(v.doc, 'meta') ?? R.l(),
            ($c: any): any =>
              !F.in_array(R.at($c, 'label') ?? '', R.l('تاريخ الإصدار', 'تاريخ الاستحقاق'), true)
          )
        )
  )
  env.w('\n')
  env.startSection('figure')
  env.w('    \n    ')
  v.due = R.call(F.collect(R.at(v.doc, 'totals')), 'firstWhere', ['due', true])
  env.w('    ')
  v.grand = R.call(F.collect(R.at(v.doc, 'totals')), 'firstWhere', ['grand', true])
  env.w('    ')
  env.w(
    R.s(
      await env.render(
        'documents.v1.partials.figure',
        R.m(
          ['label', R.t(v.due) ? 'الرصيد المستحق' : (R.at(v.grand, 'label') ?? 'الإجمالي')],
          ['value', R.at(R.t((_t1 = v.due)) ? _t1 : v.grand, 'value') ?? ''],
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
            R.m(
              ['cap', 'عن هذه الورقة'],
              [
                'text',
                F.__(
                  'سجلُّ المتجر لهذه الفاتورة، لا أصلَها عند المورّد — وبضاعتُها في أمر الشراء وسندات الاستلام.'
                ),
              ]
            ),
            R.t(v.show('show_notes'))
              ? R.m(['cap', 'ملاحظات'], ['text', R.at(v.doc, 'notes')])
              : R.l()
          ),
        ]),
        { ...v }
      )
    )
  )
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
