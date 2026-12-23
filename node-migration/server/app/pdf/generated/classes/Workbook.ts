// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Demo } from './Demo.js'
import { R, F, Str } from '../../runtime/index.js'

export class Workbook {
  static fqcn = 'App\\Support\\Exports\\Workbook'
  static get INT(): any {
    return R.once(this, 'INT', () => 'int')
  }
  writer: any
  p$row: any = 1
  types: any = R.l()
  firstDataRow: any = null
  dataRows: any = 0
  p$moneyFormat: any

  static filename($base: any, $parts: any = R.l(), $ext: any = 'xlsx'): any {
    let $clean: any, $name: any
    $base = R.s($base)
    $ext = R.s($ext)
    $clean = ($s: any): any => {
      if ($s != null) $s = R.s($s)
      return F.trim(R.s(F.preg_replace('/[^A-Za-z0-9._-]+/', '-', Str.ascii(R.s($s)))), '-.')
    }
    $name = F.implode(
      '-',
      F.array_filter(
        F.array_map($clean, R.m([R.NEXT, $base], R.spread($parts))),
        ($p: any): any => $p !== ''
      )
    )
    return R.s($name !== '' ? $name : 'export') + '.' + R.s($ext)
  }

  static async money($label: any): Promise<any> {
    $label = R.s($label)
    return R.s(F.__($label)) + ' (' + R.s(R.at(await Demo.baseCurrency(), 'code')) + ')'
  }
}
R.register(Workbook)
