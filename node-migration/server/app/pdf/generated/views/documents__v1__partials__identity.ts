// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Paper } from '../classes/Paper.js'
import { Theme } from '../classes/Theme.js'
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {
  let _t1: any
  env.w('\n')
  v.brand = await Paper.brand(v.business ?? null, v.vatNumber ?? '')
  v.vat = F.trim(R.s(v.vatNumber ?? ''))
  v.cr = F.trim(R.s(v.crNumber ?? ''))
  v.proof = R.l(
    R.m(['label', 'الرقم الضريبي'], ['value', v.vat]),
    R.m(['label', 'السجل التجاري'], ['value', v.cr])
  )
  env.w('\n\n')
  if (R.t(R.at(v.tpl, 'show_logo') ?? true) && R.t(R.at(v.brand, 'logo'))) {
    env.w('    <img src="')
    env.w(F.e(R.at(v.brand, 'logo')))
    env.w('"\n         style="max-height:')
    env.w(F.e(F.round(R.at(Theme.GEOMETRY, 'logo_height'), 2)))
    env.w('pt; margin-bottom:8pt;"\n         alt="">\n')
  }
  env.w('\n<table class="fields fieldsend">\n    \n    ')
  if (F.trim(R.s(v.issuerCap ?? '')) !== '') {
    env.w('        ')
    ;((_t1 = Paper.pair(v.issuerCap)),
      (v.issuerFirst = R.at(_t1, 0)),
      (v.issuerSecond = R.at(_t1, 1)),
      _t1)
    env.w('        <tr><td class="lbl">')
    env.w(F.e(v.issuerFirst))
    env.w('</td></tr>\n        ')
    if (v.issuerSecond !== '') {
      env.w('            <tr><td class="lbl2" dir="')
      env.w(F.e(Paper.dirOf(v.issuerSecond, 'ltr')))
      env.w('">')
      env.w(F.e(v.issuerSecond))
      env.w('</td></tr>\n        ')
    }
    env.w('    ')
  }
  env.w('\n    <tr><td class="shop">')
  env.w(F.e(R.at(v.brand, 'name')))
  env.w('</td></tr>\n\n    ')
  if (R.at(v.brand, 'sub') !== '') {
    env.w('        <tr><td class="lbl2">')
    env.w(F.e(R.at(v.brand, 'sub')))
    env.w('</td></tr>\n    ')
  }
  env.w('\n    ')
  if (F.trim(R.s(v.headerNote ?? '')) !== '') {
    env.w('        <tr><td class="lbl2">')
    env.w(F.e(v.headerNote))
    env.w('</td></tr>\n    ')
  }
  env.w('\n    ')
  v.__currentLoopData = R.at(v.brand, 'contact')
  env.addLoop(v.__currentLoopData)
  L1: for (const [, v1] of R.each(v.__currentLoopData)) {
    v.line = v1
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('        <tr><td class="val')
    env.w(F.e(R.t(R.prop(v.loop, 'last')) ? ' f-end' : ''))
    env.w('"\n                dir="')
    env.w(F.e(Paper.dirOf(v.line, 'ltr')))
    env.w('">')
    env.w(F.e(v.line))
    env.w('</td></tr>\n    ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  env.w('</table>\n\n')
  env.w(
    R.s(
      await env.render('documents.v1.partials.fields', R.m(['align', 'end'], ['fields', v.proof]), {
        ...v,
      })
    )
  )
}
