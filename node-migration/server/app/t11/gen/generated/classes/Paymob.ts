// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class Paymob {
  static fqcn = "App\\Support\\Store\\Paymob"
  static get BASE(): any { return R.once(this, 'BASE', () => "https://oman.paymob.com") }
}
R.register(Paymob)
