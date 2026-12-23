/** C1 — ‎Illuminate\Validation\Rules\Password‎ (بلا uncompromised: يسأل خدمةً خارجيّة ولا يستعملها النظام) */
import * as Arr from './arr.js'
import { pregMatch } from './pcre.js'
import { isArr, trim, type PhpValue } from './php.js'
import { RuleObject, type Fail, type RuleItem } from './rule.js'
import { Validator } from './validator.js'

export class Password extends RuleObject {
  readonly php = 'Illuminate\\Validation\\Rules\\Password'
  override keepsPlaceholder = true
  private o = {
    max: null as number | null,
    mixedCase: false,
    letters: false,
    numbers: false,
    symbols: false,
    required: false,
    sometimes: false,
    custom: [] as RuleItem[],
  }
  constructor(private readonly size: number) {
    super()
    this.size = Math.max(size, 1)
  }
  static min(n: number) {
    return new Password(n)
  }
  max(n: number) {
    this.o.max = n
    return this
  }
  mixedCase() {
    this.o.mixedCase = true
    return this
  }
  letters() {
    this.o.letters = true
    return this
  }
  numbers() {
    this.o.numbers = true
    return this
  }
  symbols() {
    this.o.symbols = true
    return this
  }
  rules(r: RuleItem[]) {
    this.o.custom = r
    return this
  }
  async validate(attribute: string, value: PhpValue, fail: Fail, v: Validator) {
    const o = this.o
    if (!o.required && !o.sometimes && !Arr.has(v.data, attribute)) return
    const blank =
      value === null ||
      (typeof value === 'string' && trim(value) === '') ||
      (isArr(value) && !value.size)
    if (blank && !o.required && v.hasRule(attribute, ['Nullable'])) return
    const list: RuleItem[] = [
      ...(o.required ? ['required'] : []),
      ...(o.sometimes ? ['sometimes'] : []),
      'string',
      `min:${this.size}`,
      ...(o.max ? [`max:${o.max}`] : []),
      ...o.custom,
    ]
    const inner = new Validator(
      v.data,
      [[attribute, list]],
      v.customMessages,
      v.customAttributes,
      v.opt
    ).after((x) => {
      if (typeof value !== 'string') return
      if (o.mixedCase && !pregMatch('/(\\p{Ll}+.*\\p{Lu})|(\\p{Lu}+.*\\p{Ll})/u', value))
        x.addFailure(attribute, 'password.mixed')
      if (o.letters && !pregMatch('/\\pL/u', value)) x.addFailure(attribute, 'password.letters')
      if (o.symbols && !pregMatch('/\\p{Z}|\\p{S}|\\p{P}/u', value))
        x.addFailure(attribute, 'password.symbols')
      if (o.numbers && !pregMatch('/\\pN/u', value)) x.addFailure(attribute, 'password.numbers')
    })
    if (await inner.fails()) for (const m of inner.messages!.all()) fail(m)
  }
}
