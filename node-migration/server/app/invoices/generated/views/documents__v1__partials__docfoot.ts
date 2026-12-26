// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Paper } from '../classes/Paper.js'
import { R, F } from '../../render/runtime.js'

export default async function (env: any, v: any): Promise<void> {
  env.w('\n')
  v.brand = await Paper.brand(v.business ?? null, v.vatNumber ?? '')
  v.name = F.trim(R.s(R.at(v.brand, 'name')))
  env.w('\n\n')
  if (v.name !== '') {
    env.w('    <div class="docfoot">\n        <table class="docfoot">\n            <tr><td>')
    env.w(F.e(v.name))
    env.w('</td></tr>\n        </table>\n    </div>\n')
  }
}
