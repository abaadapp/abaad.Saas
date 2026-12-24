// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { Texts } from './Texts.js'
import { R } from '../../runtime.js'

export class SiteTexts {
  static fqcn = 'App\\Support\\RibbonPortal\\SiteTexts'
  p$store: any
  lang: any

  constructor($store: any, $lang: any) {
    $lang = R.s($lang)
    this.p$store = $store
    this.lang = $lang
  }

  __invoke($key: any, $with: any = R.l()): any {
    $key = R.s($key)
    return Texts.say(this.lang, $key, $with)
  }

  offsetExists($offset: any): any {
    return R.at(this.p$store, $offset) != null
  }

  offsetGet($offset: any): any {
    return R.at(this.p$store, $offset) ?? null
  }
}
R.register(SiteTexts)
