/** C9 — App\Support\RibbonPortal\SiteTexts: نصوصُ البوّابة تُنادى ‎$t('key')‎ ونصوصُ المتجر تُقرأ ‎$t['key']‎ من المتغيّر نفسه */
import { Texts } from '../generated/classes/Texts.js'
import { at, m } from '../runtime/core.js'
export class SiteTexts {
  static fqcn = 'App\\Support\\RibbonPortal\\SiteTexts'
  constructor(store: any, lang: any) {
    const say: any = (key: any, given: any = m()) => Texts.say(lang, key, given)
    say.offsetGet = (key: any) => at(store, key)
    say.store = () => store
    return say
  }
}
