// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime.js'

export default async function (env: any, v: any): Promise<void> {
  env.w('<div class="trio">\n    <div><span class="muted sm">')
  env.w(F.e(v.t('pointsBalance')))
  env.w('</span><strong class="num" data-testid="portal-balance">')
  env.w(F.e(F.number_format(R.at(v.points, 'balance'))))
  env.w('</strong></div>\n    <div><span class="muted sm">')
  env.w(F.e(v.t('pointsEarned')))
  env.w('</span><strong class="num">')
  env.w(F.e(F.number_format(R.at(v.points, 'earned'))))
  env.w('</strong></div>\n    <div><span class="muted sm">')
  env.w(F.e(v.t('pointsUsed')))
  env.w('</span><strong class="num">')
  env.w(F.e(F.number_format(R.at(v.points, 'used'))))
  env.w('</strong></div>\n</div>\n<div class="rules" data-testid="portal-rules">\n    <strong>')
  env.w(F.e(v.t('pointsHow')))
  env.w('</strong>\n    <ul>')
  v.__currentLoopData = v.rules
  env.addLoop(v.__currentLoopData)
  L1: for (const [, v1] of R.each(v.__currentLoopData)) {
    v.line = v1
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('<li>')
    env.w(F.e(v.line))
    env.w('</li>')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  env.w('</ul>\n</div>\n<h3>')
  env.w(F.e(v.t('pointsHistory')))
  env.w('</h3>\n')
  if (R.same(R.at(v.points, 'rows'), R.l())) {
    env.w('    <p class="muted" style="margin:0">')
    env.w(F.e(v.t('pointsNone')))
    env.w('</p>\n')
  }
  env.w('<ul class="list" id="pts">')
  v.__currentLoopData = R.at(v.points, 'rows')
  env.addLoop(v.__currentLoopData)
  L2: for (const [, v2] of R.each(v.__currentLoopData)) {
    v.p = v2
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w(R.s(await env.render('portal.ribbon._point', null, { ...v })))
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  env.w('</ul>\n<button class="btn sm" type="button" id="pts-more" ')
  if (!R.t(R.at(v.points, 'more'))) {
    env.w(' hidden ')
  }
  env.w('>')
  env.w(F.e(v.t('more')))
  env.w('</button>\n')
}
