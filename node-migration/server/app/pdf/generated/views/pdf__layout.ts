// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Paper } from '../classes/Paper.js'
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {
  env.w('\n')
  v.brand = await Paper.brand(v.business ?? null, v.vatNumber ?? '', v.unnamed ?? null)
  v.headEnd = R.t(Paper.rtl()) ? 'left' : 'right'
  env.w(R.s(await env.render('pdf.partials.style', null, { ...v })))
  env.w('\n<table class="p-head">\n    <tr>\n        <td style="width:58%">\n            ')
  if (R.t(R.at(v.brand, 'logo'))) {
    env.w('                <img src="')
    env.w(F.e(R.at(v.brand, 'logo')))
    env.w('" style="max-height:42pt; margin-bottom:3pt;" alt="">\n            ')
  }
  env.w('            ')
  if (R.at(v.brand, 'name') !== '') {
    env.w('                <div class="p-brand">')
    env.w(F.e(R.at(v.brand, 'name')))
    env.w('</div>\n            ')
  }
  env.w('            ')
  if (R.at(v.brand, 'sub') !== '') {
    env.w('                <div class="muted small">')
    env.w(F.e(R.at(v.brand, 'sub')))
    env.w('</div>\n            ')
  }
  env.w('            \n            ')
  if (F.trim(R.s(v.headerNote ?? '')) !== '') {
    env.w('                <div class="muted small">')
    env.w(F.e(v.headerNote))
    env.w('</div>\n            ')
  }
  env.w('            ')
  v.__currentLoopData = R.at(v.brand, 'lines')
  env.addLoop(v.__currentLoopData)
  L1: for (const [, v1] of R.each(v.__currentLoopData)) {
    v.line = v1
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('                <div class="muted small">')
    env.w(F.e(v.line))
    env.w('</div>\n            ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  env.w('        </td>\n        <td style="text-align:')
  env.w(F.e(v.headEnd))
  env.w('">\n            <div class="p-title">')
  env.w(R.s(env.yieldContent('title')))
  env.w('</div>\n            <div class="p-meta">')
  env.w(R.s(env.yieldContent('meta')))
  env.w('</div>\n        </td>\n    </tr>\n</table>\n\n')
  env.w(R.s(env.yieldContent('body')))
  env.w('\n')
  if (!!R.t(F.trim(env.yieldContent('foot')))) {
    env.w('    <div class="p-foot muted small">')
    env.w(R.s(env.yieldContent('foot')))
    env.w('</div>\n')
  }
}
