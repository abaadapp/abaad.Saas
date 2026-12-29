// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R, RuntimeException } from '../../render/runtime.js'

export class CollectionLooksRepeated extends RuntimeException {
  static fqcn = 'App\\Exceptions\\CollectionLooksRepeated'
  earlier: any

  constructor($earlier: any) {
    super()
    this.earlier = $earlier
    super.__construct(CollectionLooksRepeated.say($earlier))
  }

  static say($earlier: any): any {
    void $earlier
    throw new Error('payments.ts')
  }
}
R.register(CollectionLooksRepeated)
