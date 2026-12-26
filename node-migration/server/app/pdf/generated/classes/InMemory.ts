// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F, Collator } from '../../runtime/index.js'

export class InMemory {
  static fqcn = 'App\\Support\\Lists\\InMemory'

  static async search($rows: any, $term: any, $haystack: any): Promise<any> {
    let $needle: any
    if ($term != null) $term = R.s($term)
    $needle = F.mb_strtolower(F.trim(R.s($term)))
    if ($needle === '') {
      return $rows
    }
    return F.array_values(
      await F.array_filter($rows, async ($r: any) =>
        F.str_contains(F.mb_strtolower(await R.fn($haystack)($r)), $needle)
      )
    )
  }

  static sort($rows: any, $request: any, $keys: any): any {
    let $key: any, $value: any, $dir: any, $collator: any
    $rows = R.cp($rows)
    $key = R.s(R.call($request, 'query', ['sort', '']))
    if (!(R.at($keys, $key) != null)) {
      return $rows
    }
    $value = R.at($keys, $key)
    $dir = R.call($request, 'query', ['dir']) === 'asc' ? 1 : -1
    $collator = R.t(F.class_exists('Collator')) ? new Collator('ar') : null
    F.usort($rows, ($a: any, $b: any): any => {
      let $va: any, $vb: any, $cmp: any
      $va = $value($a)
      $vb = $value($b)
      $cmp =
        F.is_numeric($va) && F.is_numeric($vb)
          ? R.cmp($va, $vb)
          : R.t($collator)
            ? R.call($collator, 'compare', [R.s($va), R.s($vb)])
            : F.strcmp(R.s($va), R.s($vb))
      return R.num($cmp) * R.num($dir)
    })
    return $rows
  }
}
R.register(InMemory)
