// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Theme } from '../classes/Theme.js'
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {
  env.w('\n')
  v.cover = v.coverImage ?? null
  v.hasCover = F.is_string(v.cover) && v.cover !== ''
  v.chose = !R.same(R.at(v.t, 'primary') ?? '', R.at(Theme.DEFAULTS, 'primary'))
  env.w('\n')
  if (R.t(v.hasCover)) {
    env.w('    <div class="cover" style="background-image: url(\'')
    env.w(F.e(v.cover))
    env.w(
      '\'); background-size: cover; background-position: center;">\n        \n        <div style="height:'
    )
    env.w(F.e(F.round(R.at(Theme.GEOMETRY, 'cover_height'), 2)))
    env.w('pt;"></div>\n    </div>\n')
  }
}
