export { arr, PArr, s, StdClass } from './core.js'
import { PArr } from './core.js'
export const count_ = (x: any): number | null =>
  x instanceof PArr ? x.size : x && typeof x.count === 'function' ? x.count() : null
