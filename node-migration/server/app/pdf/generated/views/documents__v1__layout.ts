// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Paper } from '../classes/Paper.js'
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {
  let _t1: any
  env.w('\n')
  v.t = v.tokens
  v.rtl = Paper.rtl()
  ;((_t1 = Paper.pair(F.trim(F.strip_tags(env.yieldContent('type'))))),
    (v.titleFirst = R.at(_t1, 0)),
    (v.titleSecond = R.at(_t1, 1)),
    _t1)
  env.w(R.s(await env.render('documents.v1.partials.tokens', null, { ...v })))
  env.w('\n\n<div class="paper">\n\n<div class="brandrule"></div>\n\n')
  env.w(R.s(await env.render('documents.v1.partials.cover', null, { ...v })))
  env.w(
    '\n<table class="head">\n    <tr>\n        \n        <td style="width:27%">\n            \n            <table class="fields">\n                <tr><td class="doctitle">'
  )
  env.w(F.e(v.titleFirst))
  env.w('</td></tr>\n                <tr><td class="doctitle2 f-title">')
  env.w(F.e(v.titleSecond !== '' ? v.titleSecond : ' '))
  env.w('</td></tr>\n            </table>\n\n            ')
  env.w(R.s(env.yieldContent('parties')))
  env.w(
    '        </td>\n        <td class="gap" style="width:3%"></td>\n\n        \n        <td style="width:40%">\n            '
  )
  env.w(
    R.s(
      await env.render('documents.v1.partials.meta', R.m(['cells', v.metaCells ?? R.l()]), { ...v })
    )
  )
  env.w(
    '        </td>\n        <td class="gap" style="width:3%"></td>\n\n        \n        <td style="width:27%">\n            '
  )
  env.w(R.s(await env.render('documents.v1.partials.identity', null, { ...v })))
  env.w('        </td>\n    </tr>\n</table>\n\n\n')
  env.w(R.s(env.yieldContent('figure')))
  env.w('\n')
  env.w(R.s(env.yieldContent('body')))
  env.w('\n\n<div class="pagespacer"></div><!--abaad:close-->\n<div class="closezone">\n\n')
  env.w(R.s(env.yieldPushContent('closezone')))
  env.w('\n')
  if (!!R.t(F.trim(env.yieldContent('foot')))) {
    env.w('    <div class="foot">')
    env.w(R.s(env.yieldContent('foot')))
    env.w('</div>\n')
  }
  env.w('\n')
  env.w(R.s(await env.render('documents.v1.partials.docfoot', null, { ...v })))
  env.w('\n</div>\n\n</div>\n')
}
