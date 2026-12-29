// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'

export default async function (env: any, v: any): Promise<void> {
  env.w('\n')
  v.n = 0
  v.__currentLoopData = v.sections
  env.addLoop(v.__currentLoopData)
  L1: for (const [, v1] of R.each(v.__currentLoopData)) {
    v.s = v1
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('    ')
    if (
      (R.at(v.s, 'type') ?? '') === 'text' &&
      (R.at(v.s, 'key') ?? '') === 'acknowledgement' &&
      R.t(v.hideAck ?? false)
    ) {
      continue L1
    }
    env.w('    <div class="pad rule" data-section="')
    env.w(F.e(R.at(v.s, 'key')))
    env.w('">\n        <h2><span class="n">')
    env.w(F.e(F.str_pad(R.s((v.n = R.num(v.n) + 1)), 2, '0', 0)))
    env.w(' —</span> ')
    env.w(F.e(R.at(v.s, 'title')))
    env.w('</h2>\n        ')
    if (R.at(v.s, 'type') === 'kv') {
      env.w('            <table class="kv">\n                ')
      v.__currentLoopData = R.at(v.s, 'rows')
      env.addLoop(v.__currentLoopData)
      L2: for (const [, v2] of R.each(v.__currentLoopData)) {
        v.k = R.at(v2, 0)
        v.v = R.at(v2, 1)
        env.incrementLoopIndices()
        v.loop = env.getLastLoop()
        env.w('                    \n                    <tr><td class="muted">')
        env.w(F.e(v.k))
        env.w('</td><td><bdi>')
        env.w(F.e(v.v))
        env.w('</bdi></td></tr>\n                ')
      }
      env.popLoop()
      v.loop = env.getLastLoop()
      env.w('            </table>\n        ')
    } else if (R.at(v.s, 'type') === 'table') {
      env.w(
        '            <div class="grid-wrap">\n                <table class="grid">\n                    <thead><tr>'
      )
      v.__currentLoopData = R.at(v.s, 'head')
      env.addLoop(v.__currentLoopData)
      L3: for (const [, v3] of R.each(v.__currentLoopData)) {
        v.h = v3
        env.incrementLoopIndices()
        v.loop = env.getLastLoop()
        env.w('<th>')
        env.w(F.e(v.h))
        env.w('</th>')
      }
      env.popLoop()
      v.loop = env.getLastLoop()
      env.w('</tr></thead>\n                    <tbody>\n                        ')
      v.__currentLoopData = R.at(v.s, 'rows')
      env.addLoop(v.__currentLoopData)
      L4: for (const [, v4] of R.each(v.__currentLoopData)) {
        v.row = v4
        env.incrementLoopIndices()
        v.loop = env.getLastLoop()
        env.w('                            <tr>')
        v.__currentLoopData = v.row
        env.addLoop(v.__currentLoopData)
        L5: for (const [, v5] of R.each(v.__currentLoopData)) {
          v.cell = v5
          env.incrementLoopIndices()
          v.loop = env.getLastLoop()
          env.w('<td>')
          env.w(F.e(v.cell))
          env.w('</td>')
        }
        env.popLoop()
        v.loop = env.getLastLoop()
        env.w('</tr>\n                        ')
      }
      env.popLoop()
      v.loop = env.getLastLoop()
      env.w('                    </tbody>\n                    ')
      if (!!R.t(R.at(v.s, 'foot'))) {
        env.w('                        <tfoot>\n                            ')
        v.__currentLoopData = R.at(v.s, 'foot')
        env.addLoop(v.__currentLoopData)
        L6: for (const [, v6] of R.each(v.__currentLoopData)) {
          v.k = R.at(v6, 0)
          v.v = R.at(v6, 1)
          env.incrementLoopIndices()
          v.loop = env.getLastLoop()
          env.w('                                \n                                <tr><td><b>')
          env.w(F.e(v.k))
          env.w('</b></td><td colspan="')
          env.w(F.e(F.max(1, F.count(R.at(v.s, 'head')) - 1)))
          env.w('"><b>')
          env.w(F.e(v.v))
          env.w('</b></td></tr>\n                            ')
        }
        env.popLoop()
        v.loop = env.getLastLoop()
        env.w('                        </tfoot>\n                    ')
      }
      env.w('                </table>\n            </div>\n        ')
    } else if (R.at(v.s, 'type') === 'terms') {
      env.w('            <ol class="terms">\n                ')
      v.__currentLoopData = R.at(v.s, 'items')
      env.addLoop(v.__currentLoopData)
      L7: for (const [, v7] of R.each(v.__currentLoopData)) {
        v.i = v7
        env.incrementLoopIndices()
        v.loop = env.getLastLoop()
        env.w('                    <li>')
        if (R.at(v.i, 'h') !== '') {
          env.w('<b>')
          env.w(F.e(R.at(v.i, 'h')))
          env.w('</b> ')
        }
        env.w(F.e(R.at(v.i, 'b')))
        env.w('</li>\n                ')
      }
      env.popLoop()
      v.loop = env.getLastLoop()
      env.w('            </ol>\n        ')
    } else if (R.at(v.s, 'type') === 'text') {
      env.w('            <p class="para">')
      env.w(F.e(R.at(v.s, 'text')))
      env.w('</p>\n        ')
    }
    env.w('    </div>\n')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
}
