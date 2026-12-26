// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class Nav {
  static fqcn = "App\\Support\\Website\\Nav"
  static get PAGE(): any { return R.once(this, 'PAGE', () => "page") }
  static get EXTERNAL(): any { return R.once(this, 'EXTERNAL', () => "external") }
}
R.register(Nav)
