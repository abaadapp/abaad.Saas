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
  v.debit = (R.at(v.doc, 'kind') ?? 'credit') === 'debit'
  env.w('\n')
  env.startSection('type', R.t(v.debit) ? 'إشعار مدين' : 'إشعار دائن')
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
    R.l(
      R.m(
        ['label', R.t(v.debit) ? 'رقم الإشعار المدين' : 'رقم الإشعار'],
        ['value', R.at(v.doc, 'number')]
      )
    ),
    R.at(v.doc, 'meta') ?? R.l()
  )
  env.w('\n')
  env.startSection('figure')
  env.w('    \n    ')
  env.w(
    R.s(
      await env.render(
        'documents.v1.partials.figure',
        R.m(
          ['label', R.t(v.debit) ? 'إجمالي الإشعار المدين' : 'إجمالي الإشعار'],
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
  if (!!R.t(R.at(v.doc, 'items'))) {
    env.w('    ')
    env.w(
      R.s(
        await env.render(
          'documents.v1.partials.items',
          R.m(
            ['items', R.at(v.doc, 'items')],
            ['showPrices', true],
            ['itemsLabel', 'البيان'],
            ['qtyLabel', 'الكمية'],
            ['unitLabel', 'قبل الضريبة'],
            ['totalLabel', 'الفرق']
          ),
          { ...v }
        )
      )
    )
  }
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
                R.t(v.debit)
                  ? F.__(
                      'يُزاد هذا المبلغُ على ما على الجهة من الفاتورة المذكورة أعلاه، وتبقى الفاتورةُ كما صدرت.'
                    )
                  : F.__('يُنقص هذا المبلغُ ما على الجهة من الفاتورة المذكورة أعلاه.'),
              ]
            ),
            R.t(v.show('show_notes'))
              ? R.m(
                  ['cap', R.t(v.debit) ? 'سبب الإشعار المدين' : 'سبب الإشعار'],
                  ['text', R.at(v.doc, 'notes')]
                )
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
