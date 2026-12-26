/** C14 — استعلامُ الرابط أزواجًا مرتّبة، كما يبنيه المرقِّم في روابط الصفحات */
import { isArr, str } from '../../core/validation/php.js'
import type { LaravelRequest } from '../../core/validation/index.js'

export const queryPairs = (request: LaravelRequest): [string, string | null][] =>
  [...request.all.entries()].flatMap(([k, v]) =>
    isArr(v)
      ? [...v.entries()].map(([i, x]) => [`${k}[${i}]`, x === null ? null : str(x)] as [string, string | null])
      : [[String(k), v === null ? null : str(v)] as [string, string | null]]
  )
