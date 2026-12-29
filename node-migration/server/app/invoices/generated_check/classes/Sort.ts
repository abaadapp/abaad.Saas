// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class Sort {
  static fqcn = 'App\\Support\\Sort'

  static async apply($query: any, $request: any, $allowed: any, $default: any): Promise<any> {
    let $key: any, $dir: any, $column: any
    $key = R.s(R.call($request, 'query', ['sort', '']))
    if ($key === '' || !(R.at($allowed, $key) != null)) {
      await R.fn($default)($query)
      return null
    }
    $dir = R.call($request, 'query', ['dir']) === 'asc' ? 'asc' : 'desc'
    L1: for (const [, v1] of R.each(R.arr(R.at($allowed, $key)))) {
      $column = v1
      R.call($query, 'orderBy', [$column, $dir])
    }
  }
}
R.register(Sort)
