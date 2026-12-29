// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'

export default async function (env: any, v: any): Promise<void> {
  env.w('\n')
  v.cells = F.array_values(v.cells ?? R.l())
  v.split = F.count(v.cells) > 4
  v.half = R.int(F.ceil(R.div(F.count(v.cells), 2)))
  env.w('\n')
  if (R.t(v.split)) {
    env.w('    \n    <table class="metasplit">\n        <tr>\n            <td>')
    env.w(
      R.s(
        await env.render(
          'documents.v1.partials.fields',
          R.m(['fields', F.array_slice(v.cells, 0, v.half)]),
          { ...v }
        )
      )
    )
    env.w('</td>\n            <td class="gap"></td>\n            <td>')
    env.w(
      R.s(
        await env.render(
          'documents.v1.partials.fields',
          R.m(['fields', F.array_slice(v.cells, v.half)]),
          { ...v }
        )
      )
    )
    env.w('</td>\n        </tr>\n    </table>\n')
  } else {
    env.w('    ')
    env.w(R.s(await env.render('documents.v1.partials.fields', R.m(['fields', v.cells]), { ...v })))
  }
}
