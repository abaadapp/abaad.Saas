// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, RuntimeException } from '../../runtime/index.js'

export class CollectionLooksRepeated extends RuntimeException {
  static fqcn = "App\\Exceptions\\CollectionLooksRepeated"
  earlier: any

  constructor($earlier: any) {
super()
void $earlier; this.earlier = $earlier; 
R.raise(new Error('CollectionLooksRepeated is not ported here'))
  }
}
R.register(CollectionLooksRepeated)
