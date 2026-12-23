/** C1 — ‎Illuminate\Validation\Rules\Password‎ (بلا uncompromised: يسأل خدمةً خارجيّة ولا يستعملها النظام) */
import { has } from './arr.js'
import { pregMatch } from './pcre.js'
import { isArr, trim, type PhpValue } from './php.js'
import { RuleObject, type Fail, type RuleItem } from './rule.js'
import { Validator } from './validator.js'

export class Password extends RuleObject {
  readonly php = 'Illuminate\\Validation\\Rules\\Password'
  override readonly implicit = true
  override keepsPlaceholder = true
  private readonly size: number
  private readonly needs = new Set<'mixedCase' | 'letters' | 'numbers' | 'symbols'>()
  private largest: number | null = null
  private custom: RuleItem[] = []
  constructor(size: number) {
    super()
    this.size = Math.max(size, 1)
  }
  static min(size: number) {
    return new Password(size)
  }
  max(size: number) {
    this.largest = size
    return this
  }
  mixedCase() {
    this.needs.add('mixedCase')
    return this
  }
  letters() {
    this.needs.add('letters')
    return this
  }
  numbers() {
    this.needs.add('numbers')
    return this
  }
  symbols() {
    this.needs.add('symbols')
    return this
  }
  rules(rules: RuleItem[]) {
    this.custom = rules
    return this
  }
  async validate(attribute: string, value: PhpValue, fail: Fail, validator: Validator) {
    // القاعدة ضمنيّة: تُنادى على الغائب والفارغ أيضًا، فتتجاوز الغائب، والفارغ حين nullable
    if (!has(validator.data, attribute)) return
    const blank =
      value === null ||
      (typeof value === 'string' && trim(value) === '') ||
      (isArr(value) && !value.size)
    if (blank && validator.hasRule(attribute, ['Nullable'])) return
    const list: RuleItem[] = ['string', `min:${this.size}`]
    if (this.largest) list.push(`max:${this.largest}`)
    list.push(...this.custom)
    const { data, customMessages, customAttributes, opt } = validator
    const inner = new Validator(data, [[attribute, list]], customMessages, customAttributes, opt)
    inner.after((v) => {
      if (typeof value !== 'string') return
      const require = (
        need: 'mixedCase' | 'letters' | 'numbers' | 'symbols',
        rule: string,
        pattern: string
      ) => {
        if (this.needs.has(need) && !pregMatch(pattern, value))
          v.addFailure(attribute, `password.${rule}`)
      }
      require('mixedCase', 'mixed', '/(\\p{Ll}+.*\\p{Lu})|(\\p{Lu}+.*\\p{Ll})/u')
      require('letters', 'letters', '/\\pL/u')
      require('symbols', 'symbols', '/\\p{Z}|\\p{S}|\\p{P}/u')
      require('numbers', 'numbers', '/\\pN/u')
    })
    if (await inner.fails()) for (const message of inner.messages!.all()) fail(message)
  }
}
