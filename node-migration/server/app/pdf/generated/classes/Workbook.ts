// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Demo } from './Demo.js'
import { R, F } from '../../runtime/index.js'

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

  static async money($label: any): Promise<any> {
    $label = R.s($label)
    return R.s(F.__($label)) + ' (' + R.s(R.at(await Demo.baseCurrency(), 'code')) + ')'
  }
}
R.register(Workbook)
