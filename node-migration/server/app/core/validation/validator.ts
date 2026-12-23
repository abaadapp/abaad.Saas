/**
 * C1 — ‎Illuminate\Validation\Validator‎ (‏Laravel 13.20) دالّةً بدالّة: توسيع «*»، ترتيب المفاتيح، القواعد الضمنيّة، nullable/sometimes/bail،
 * الرسائل بأسبقيّتها، والبيانات المصادَق عليها. الدوالّ والأسماء كأسماء الأصل ليُقابَل السطر بالسطر.
 * ما يُطلق استثناءً لا يلتقطه Laravel (500) يُطلق هنا PhpError. القواعد التي لا يستعملها النظام ولا نُقلت تُطلق خطأً صريحًا عند ندائها.
 */
import * as Arr from './arr.js'
import { MISSING } from './arr.js'
import type { DbClient } from './database.js'
import { getCount, getMultiCount } from './database.js'
import { UploadedFile } from './files.js'
import { pregMatch } from './pcre.js'
import {
  PhpArray,
  PhpError,
  PhpFloat,
  dec,
  decCmp,
  filterInt,
  fromJs,
  gettype,
  identical,
  isArr,
  isInt,
  isNumeric,
  isNumericStr,
  isScalar,
  jsonValidate,
  looseEq,
  lower,
  mbStrlen,
  reEsc,
  smartCompare,
  snake,
  str,
  strGetcsv,
  strIs,
  strReplace,
  strlen,
  studly,
  toJs,
  trim,
  truthy,
  ucfirst,
  upper,
  validUtf8,
  type PhpValue,
} from './php.js'
import {
  Conditional,
  DbRule,
  RuleObject,
  type ClosureRule,
  type RuleItem,
  type RuleSpec,
  type Rules,
  type Where,
} from './rule.js'
import { isEmail, isUrl } from './strings.js'
import {
  carbonParse,
  createFromFormat,
  formatTime,
  parsedDateIsReal,
  strtotime,
  systemNow,
  type Now,
} from './timelib.js'
import { moreErrors, validationLine, trans } from './translator.js'

export type Messages = Record<string, any> | Map<string, any>
export type Options = {
  locale: string
  /** قاعدة البيانات لـexists/unique */
  db?: DbClient
  now?: Now
  /** لقاعدة current_password: أيطابق النصُّ كلمةَ المستخدم الحاليّ؟ (ضيفٌ ⇒ false) */
  currentPassword?: (plain: string) => boolean | Promise<boolean>
}
type Item = string | DbRule | RuleObject | ClosureRuleObject
type Params = Array<string | null>
type Parsed = [string | RuleObject, Params]

const DOT = `__dot__${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`
const AST = DOT.replace('dot', 'asterisk')
const set = (s: string) => new Set(s.split(' '))
const FILE_RULES = [
  'Between',
  'Dimensions',
  'Encoding',
  'Extensions',
  'File',
  'Image',
  'Max',
  'Mimes',
  'Mimetypes',
  'Min',
  'Size',
]
const IMPLICIT =
  'Accepted AcceptedIf Declined DeclinedIf Filled Missing MissingIf MissingUnless MissingWith MissingWithAll Present PresentIf PresentUnless PresentWith PresentWithAll Required RequiredIf RequiredIfAccepted RequiredIfDeclined RequiredUnless RequiredWith RequiredWithAll RequiredWithout RequiredWithoutAll'.split(
    ' '
  )
const IMPLICIT_SET = new Set(IMPLICIT)
const DEPENDENT = set(
  'After AfterOrEqual Before BeforeOrEqual Confirmed Different ExcludeIf ExcludeUnless ExcludeWith ExcludeWithout Gt Gte Lt Lte AcceptedIf DeclinedIf RequiredIf RequiredIfAccepted RequiredIfDeclined RequiredUnless RequiredWith RequiredWithAll RequiredWithout RequiredWithoutAll PresentIf PresentUnless PresentWith PresentWithAll Prohibited ProhibitedIf ProhibitedIfAccepted ProhibitedIfDeclined ProhibitedUnless Prohibits MissingIf MissingUnless MissingWith MissingWithAll Same Unique'
)
const EXCLUDE = set('Exclude ExcludeIf ExcludeUnless ExcludeWith ExcludeWithout')
const SIZE = set('Size Between Min Max Gt Lt Gte Lte')
const NUMERIC = ['Numeric', 'Integer', 'Decimal']
const FILE_OR_IMPLICIT = [...FILE_RULES, ...IMPLICIT]

/** استثناءٌ يلتقطه Laravel داخل القاعدة (Support\Exceptions\MathException) */
class RangeFail extends Error {}

/** إغلاقٌ كُتب قاعدةً (ClosureValidationRule) */
class ClosureRuleObject extends RuleObject {
  readonly php = 'Illuminate\\Validation\\ClosureValidationRule'
  constructor(readonly fn: ClosureRule) {
    super()
  }
  validate(a: string, v: PhpValue, fail: (m: string) => void, x: Validator) {
    return this.fn(a, isArr(v) || v instanceof PhpFloat ? toJs(v) : v, fail, x)
  }
}

/* ───── ValidationRuleParser ───── */
const parsed = new Map<string, Parsed>()
export function parseRule(rule: Item): Parsed {
  if (rule instanceof RuleObject) return [rule, []]
  const s = typeof rule === 'string' ? rule : rule.toString()
  let p = parsed.get(s)
  if (!p) {
    const c = s.indexOf(':')
    let name = s
    let params: Params = []
    if (c >= 0) {
      name = s.slice(0, c)
      const rest = s.slice(c + 1)
      params = /^(regex|not_regex|notregex)$/i.test(name) ? [rest] : strGetcsv(rest)
    }
    name = studly(trim(name))
    p = [name === 'Int' ? 'Integer' : name === 'Bool' ? 'Boolean' : name, params]
    if (parsed.size > 20000) parsed.clear()
    parsed.set(s, p)
  }
  return p
}
const entries = (r: Rules): Array<[string, RuleSpec]> =>
  Array.isArray(r) ? r : r instanceof Map ? [...r] : Object.entries(r)

/** رسائل الأخطاء مرتّبةً (MessageBag): لا تتكرّر الرسالة نفسها للحقل */
export class MessageBag {
  readonly m = new Map<string, string[]>()
  add(key: string, message: string) {
    const l = this.m.get(key)
    if (!l) this.m.set(key, [message])
    else if (!l.includes(message)) l.push(message)
  }
  has(key: string) {
    const l = this.m.get(key)
    return !!l && l.length > 0 && l[0] !== ''
  }
  all(): string[] {
    return [...this.m.values()].flat()
  }
  isEmpty() {
    return this.m.size === 0
  }
  toJs(): Record<string, string[]> {
    return Object.fromEntries(this.m)
  }
}
/** ValidationException: ما يردّه Laravel من ‎$request->validate()‎ عند الفشل */
export class ValidationException extends Error {
  status = 422
  errorBag = 'default'
  redirectTo: string | null = null
  constructor(
    readonly bag: MessageBag,
    readonly locale: string
  ) {
    super(ValidationException.summarize(bag, locale))
    this.name = 'ValidationException'
  }
  get errors(): Record<string, string[]> {
    return this.bag.toJs()
  }
  static summarize(bag: MessageBag, locale: string): string {
    const all = bag.all()
    if (!all.length) return trans(locale, 'The given data was invalid.')
    return all.length > 1 ? `${all[0]} ${moreErrors(locale, all.length - 1)}` : all[0]
  }
  /** ValidationException::withMessages([...]) */
  static withMessages(
    messages: Record<string, string | string[]>,
    locale: string
  ): ValidationException {
    const bag = new MessageBag()
    for (const [k, v] of Object.entries(messages))
      for (const m of Array.isArray(v) ? v : [v]) bag.add(k, m)
    return new ValidationException(bag, locale)
  }
}

export class Validator {
  messages: MessageBag | null = null
  /** القاعدة الفاشلة ⇒ معاملاتها، لكلّ حقل */
  failedRules = new Map<string, Map<string, Params>>()
  data: PhpArray
  rules = new Map<string, Item[]>()
  readonly locale: string
  readonly customMessages: Map<string, any>
  readonly customAttributes: Map<string, any>
  private implicitAttributes = new Map<string, string[]>()
  private primary = new Map<string, string>()
  private excludeAttributes: string[] = []
  private distinctValues = new Map<string, Map<string, PhpValue>>()
  private numericRules = NUMERIC
  private afterHooks: Array<(v: Validator) => void | Promise<void>> = []
  private stopOnFirst = false

  constructor(
    data: PhpArray | Record<string, any>,
    rules: Rules,
    messages: Messages = {},
    attributes: Messages = {},
    readonly opt: Options
  ) {
    this.locale = opt.locale
    this.customMessages = messages instanceof Map ? messages : new Map(Object.entries(messages))
    this.customAttributes =
      attributes instanceof Map ? attributes : new Map(Object.entries(attributes))
    this.data = this.parseData(isArr(data) ? data : (fromJs(data) as PhpArray))
    this.addRules(entries(rules).map(([k, r]) => [k.replaceAll('\\.', DOT), r]))
  }

  private parseData(data: PhpArray): PhpArray {
    const out = new PhpArray()
    for (const [k, v] of data.entries())
      out.set(
        typeof k === 'string' && /[.*]/.test(k) ? k.replaceAll('.', DOT).replaceAll('*', AST) : k,
        isArr(v) ? this.parseData(v) : v
      )
    return out
  }
  private restoreData(data: PhpArray): PhpArray {
    const out = new PhpArray()
    for (const [k, v] of data.entries())
      out.set(this.restore(String(k)), isArr(v) ? this.restoreData(v) : v)
    return out
  }
  private restore(s: string) {
    return s.includes('__') ? s.replaceAll(DOT, '.').replaceAll(AST, '*') : s
  }

  after(callback: (v: Validator) => void | Promise<void>): this {
    this.afterHooks.push(callback)
    return this
  }
  stopOnFirstFailure(on = true): this {
    this.stopOnFirst = on
    return this
  }

  /* ───── توسيع القواعد ───── */
  private addRules(rules: Array<[string, RuleSpec]>) {
    const parser = new RuleParser(this.data)
    const out = parser.explode(rules.map(([k, r]) => [k, this.filterConditional(r)]))
    for (const [k, r] of out) this.rules.set(k, [...(this.rules.get(k) ?? []), ...r])
    for (const [k, list] of parser.implicit) {
      this.implicitAttributes.set(k, list)
      for (const a of list) if (!this.primary.has(a)) this.primary.set(a, k)
    }
  }
  /** ValidationRuleParser::filterConditionalRules — Rule::when بمدخلٍ كاملٍ يُقرأ ‎data.key‎ */
  private filterConditional(spec: RuleSpec): RuleSpec {
    const pick = (c: Conditional): RuleItem[] => {
      const yes = typeof c.condition === 'function' ? c.condition(toJs(this.data)) : c.condition
      const r = yes ? c.rules : c.otherwise
      return typeof r === 'string' ? r.split('|') : Array.isArray(r) ? r : [r]
    }
    if (spec instanceof Conditional) return pick(spec).filter(Boolean)
    if (!Array.isArray(spec)) return spec
    return spec.flatMap((r) => (r instanceof Conditional ? pick(r) : [r]))
  }

  /* ───── التشغيل ───── */
  async passes(): Promise<boolean> {
    this.messages = new MessageBag()
    this.distinctValues = new Map()
    this.failedRules = new Map()
    for (const [attribute, rules] of [...this.rules]) {
      if (this.shouldBeExcluded(attribute)) {
        this.removeAttribute(attribute)
        continue
      }
      if (this.stopOnFirst && !this.messages.isEmpty()) break
      for (const rule of rules) {
        const p = this.validateAttribute(attribute, rule)
        if (p) await p
        if (this.shouldBeExcluded(attribute)) break
        if (this.shouldStopValidating(attribute)) break
      }
    }
    for (const attribute of [...this.rules.keys()])
      if (this.shouldBeExcluded(attribute)) this.removeAttribute(attribute)
    for (const cb of this.afterHooks) await cb(this)
    return this.messages.isEmpty()
  }
  async fails() {
    return !(await this.passes())
  }
  /** يردّ البيانات المصادَق عليها أو يُطلق ValidationException */
  async validate(): Promise<Record<string, any>> {
    const v = await this.validatePhp()
    return v.size ? toJs(v) : {}
  }
  async validatePhp(): Promise<PhpArray> {
    if (await this.fails()) throw new ValidationException(this.messages!, this.locale)
    return this.validated()
  }
  validated(): PhpArray {
    const out = new PhpArray()
    const keys = [...this.rules.keys()]
    for (const [key, rules] of this.rules) {
      const value = Arr.dataGet(this.data, key.split('.'))
      if (
        value !== null &&
        (rules.includes('array') || rules.includes('list')) &&
        keys.some((k) => k.startsWith(`${key}.`))
      )
        continue
      if (value !== MISSING) Arr.set(out, key, isArr(value) ? value.clone() : value)
    }
    return this.restoreData(out)
  }
  get errors(): Record<string, string[]> {
    return this.messages!.toJs()
  }

  private shouldBeExcluded(a: string) {
    return (
      this.excludeAttributes.length > 0 &&
      this.excludeAttributes.some((x) => a === x || a.startsWith(`${x}.`))
    )
  }
  private removeAttribute(a: string) {
    Arr.forget(this.data, a)
    this.rules.delete(a)
  }

  private validateAttribute(attribute: string, item: Item): void | Promise<void> {
    let [rule, params] = parseRule(item)
    if (rule === '') return
    if (typeof rule === 'string' && DEPENDENT.has(rule)) {
      params = params.map((p) => (p ?? '').replaceAll('\\.', DOT))
      const keys = this.explicitKeys(attribute)
      if (keys.length)
        params = params.map((p) => {
          let i = 0
          return p!.replace(/\*/g, () => {
            if (i >= keys.length)
              throw new PhpError('ValueError', 'The arguments array must contain enough items')
            return keys[i++]
          })
        })
    }
    const value = this.getValue(attribute)
    if (
      value instanceof UploadedFile &&
      !value.isValid() &&
      this.hasRule(attribute, FILE_OR_IMPLICIT)
    )
      return this.addFailure(attribute, 'uploaded', [])
    const validatable = this.isValidatable(rule, attribute, value)
    if (typeof rule !== 'string')
      return validatable ? this.validateUsingCustomRule(attribute, value, rule) : undefined
    this.numericRules = NUMERIC
    if (!validatable) {
      // Laravel لا ينادي القاعدة هنا؛ وما لم يُنقل يُقال ولو غاب الحقل كي لا يختبئ
      if (NOT_PORTED.has(rule)) unknown(rule)
      return
    }
    const fn = RULES[rule] ?? unknown(rule)
    const done = (ok: boolean) => {
      if (!ok) this.addFailure(attribute, rule as string, params)
    }
    const r = fn(this, attribute, value, params, item)
    return typeof r === 'boolean' ? done(r) : r.then(done)
  }
  /** الأجزاء التي حلّت محلّ «*» في الحقل */
  private explicitKeys(attribute: string): string[] {
    const m = new RegExp(
      '^' + this.getPrimary(attribute).split('*').map(reEsc).join('([^.]+)')
    ).exec(attribute)
    return m ? m.slice(1) : []
  }
  private getPrimary(attribute: string) {
    return this.primary.get(attribute) ?? attribute
  }

  private isValidatable(rule: string | RuleObject, attribute: string, value: PhpValue): boolean {
    if (typeof rule === 'string' && EXCLUDE.has(rule)) return true
    const implicit = typeof rule === 'string' ? IMPLICIT_SET.has(rule) : rule.implicit
    // presentOrRuleIsImplicit
    if (
      !implicit &&
      ((typeof value === 'string' && trim(value) === '') || !Arr.has(this.data, attribute))
    )
      return false
    // passesOptionalCheck
    if (this.hasRule(attribute, ['Sometimes'])) {
      const d = gatherData(attribute, this.data)
      if (!d.has(attribute) && !this.data.has(attribute)) return false
    }
    // isNotNullIfMarkedAsNullable
    if (
      !implicit &&
      this.hasRule(attribute, ['Nullable']) &&
      Arr.get(this.data, attribute, 0) === null
    )
      return false
    // hasNotFailedPreviousRuleIfPresenceRule
    return rule === 'Unique' || rule === 'Exists' ? !this.messages!.has(attribute) : true
  }
  private async validateUsingCustomRule(attribute: string, value: PhpValue, rule: RuleObject) {
    const original = this.restore(attribute)
    const v = isArr(value) ? this.restoreData(value) : value
    const out: Array<[string, string]> = []
    await rule.validate(
      rule.keepsPlaceholder ? attribute : original,
      v,
      (m) => {
        out.push([original, m])
      },
      this
    )
    if (!out.length) return
    if (!this.failedRules.has(original)) this.failedRules.set(original, new Map())
    this.failedRules.get(original)!.set(rule.php, [])
    const custom = this.getFromLocalArray(original, rule.php, this.customMessages)
    const list: Array<[string, string]> =
      custom !== null
        ? typeof custom === 'string'
          ? custom
            ? [[original, custom]]
            : [[original, rule.php]]
          : Object.entries(custom).map(([k, m]) => [/^\d+$/.test(k) ? original : k, m as string])
        : out
    for (const [k, m] of list) this.messages!.add(k, this.makeReplacements(m, k, rule.php, []))
  }
  private shouldStopValidating(attribute: string): boolean {
    const clean = this.restore(attribute)
    if (this.hasRule(attribute, ['Bail'])) return this.messages!.has(clean)
    const failed = this.failedRules.get(clean)
    if (!failed) return false
    if (failed.has('uploaded')) return true
    return this.hasRule(attribute, IMPLICIT) && [...failed.keys()].some((r) => IMPLICIT_SET.has(r))
  }
  /** ‎$validator->addFailure()‎ — متاحٌ لخطّافات after */
  addFailure(attribute: string, rule: string, params: Params = []): void {
    const clean = this.restore(attribute)
    if (EXCLUDE.has(rule)) {
      if (!this.excludeAttributes.includes(clean)) this.excludeAttributes.push(clean)
      return
    }
    if (DEPENDENT.has(rule)) params = params.map((p) => (p ?? '').replaceAll(DOT, '.'))
    this.messages!.add(
      clean,
      this.makeReplacements(this.getMessage(attribute, rule), clean, rule, params)
    )
    if (!this.failedRules.has(clean)) this.failedRules.set(clean, new Map())
    this.failedRules.get(clean)!.set(rule, params)
  }

  hasRule(attribute: string, names: string[]): boolean {
    return this.getRule(attribute, names) !== null
  }
  getRule(attribute: string, names: string[]): Parsed | null {
    for (const r of this.rules.get(attribute) ?? []) {
      const p = parseRule(r)
      if (typeof p[0] === 'string' && names.includes(p[0])) return p
    }
    return null
  }
  getValue(attribute: string | null): PhpValue {
    return Arr.get(this.data, attribute ?? '') as PhpValue
  }

  /* ───── الرسائل (FormatsMessages) ───── */
  private getMessage(attributeRaw: string, rule: string): any {
    const attribute = this.restore(attributeRaw)
    const low = snake(rule)
    // getInlineMessage
    let inline = this.getFromLocalArray(attribute, low, this.customMessages)
    if (inline !== null && typeof inline === 'object' && SIZE.has(rule))
      inline = inline[this.getAttributeType(attribute)] ?? null
    if (inline !== null) return inline
    const key = `custom.${attribute}.${low}`
    const keys = SIZE.has(rule) ? [`${key}.${this.getAttributeType(attribute)}`, key] : [key]
    for (const k of keys) {
      const line = validationLine(this.locale, k)
      if (line !== `validation.${k}`) return line
      const all = validationLine(this.locale, 'custom')
      if (typeof all === 'object')
        for (const [p, m] of flat(all))
          if (k.slice(7) === p || (p.includes('*') && strIs(p, k.slice(7)))) return m
    }
    if (SIZE.has(rule))
      return validationLine(this.locale, `${low}.${this.getAttributeType(attributeRaw)}`)
    return validationLine(this.locale, low)
  }
  private getFromLocalArray(attribute: string, low: string, source: Map<string, any>): any {
    if (!source.size) return null
    const keys = [`${attribute}.${low}`, low, attribute]
    if (this.getAttributeType(attribute) !== 'file') {
      const s = `${attribute}.${snake(low.split('\\').pop()!)}`
      if (!keys.includes(s)) keys.push(s)
    }
    for (const key of keys) {
      for (const [sk, message] of source) {
        if (sk.includes('*')) {
          if (
            validUtf8(key) &&
            new RegExp('^' + sk.split('*').map(reEsc).join('([^.]*)') + '$', 'u').test(key)
          )
            return typeof message === 'object' && message ? (message[low] ?? null) : message
          continue
        }
        if (sk === key)
          return sk === attribute && typeof message === 'object' && message
            ? (message[low] ?? null)
            : message
      }
    }
    return null
  }
  getAttributeType(attribute: string): 'numeric' | 'array' | 'file' | 'string' {
    if (this.hasRule(attribute, this.numericRules)) return 'numeric'
    if (this.hasRule(attribute, ['Array', 'List'])) return 'array'
    return this.getValue(attribute) instanceof UploadedFile ? 'file' : 'string'
  }
  makeReplacements(message: any, attribute: string, rule: string, params: Params): string {
    if (typeof message !== 'string')
      throw new PhpError('TypeError', `validation message for ${attribute}.${rule} is not a string`)
    const name = this.getDisplayableAttribute(attribute)
    message = strReplace(
      [
        [':attribute', name],
        [':ATTRIBUTE', upper(name)],
        [':Attribute', ucfirst(name)],
      ],
      message
    )
    if (message.includes(':input')) {
      const v = this.getValue(attribute)
      if (v === null || isScalar(v))
        message = message.replaceAll(':input', this.getDisplayableValue(attribute, v))
    }
    message = this.replaceIndex(message, attribute, 'index', (n) => String(n))
    message = this.replaceIndex(message, attribute, 'position', (n) => String(n + 1))
    message = this.replaceIndex(message, attribute, 'ordinal-position', (n) => ordinal(n + 1))
    const f = REPLACERS[rule]
    return f ? f(this, message, attribute, params) : message
  }
  private replaceIndex(
    message: string,
    attribute: string,
    ph: string,
    f: (n: number) => string
  ): string {
    const low = message.toLowerCase()
    if (!low.includes(`:${ph}`) && !low.includes(`-${ph}`)) return message
    const WORDS = [
      '',
      'first',
      'second',
      'third',
      'fourth',
      'fifth',
      'sixth',
      'seventh',
      'eighth',
      'ninth',
      'tenth',
    ]
    let i = 1
    for (const seg of attribute.split('.')) {
      if (!isNumericStr(seg)) continue
      const v = f(Math.trunc(Number(seg)))
      if (i === 1) message = message.replace(new RegExp(`:${ph}`, 'gi'), () => v)
      message = message.replace(new RegExp(`:${WORDS[i] ?? 'other'}-${ph}`, 'gi'), () => v)
      i++
    }
    return message
  }
  getDisplayableAttribute(attribute: string): string {
    const primary = this.getPrimary(attribute)
    for (const name of attribute !== primary ? [attribute, primary] : [attribute]) {
      const inline = localAttribute(name, this.customAttributes)
      if (inline && inline !== '0') return inline
      const lines = validationLine(this.locale, 'attributes')
      if (typeof lines === 'object') {
        const t = localAttribute(name, flat(lines))
        if (t && t !== '0') return t
      }
    }
    if (this.implicitAttributes.has(primary)) return attribute
    return snake(attribute).replaceAll('_', ' ')
  }
  getDisplayableValue(attribute: string, value: PhpValue | undefined): string {
    if (isArr(value)) return 'array'
    const s = value instanceof UploadedFile ? value.phpString() : str(value)
    const line = validationLine(this.locale, `values.${attribute}.${s}`)
    if (line !== `validation.values.${attribute}.${s}`) {
      if (typeof line !== 'string')
        throw new PhpError('ErrorException', 'Array to string conversion')
      return line
    }
    if (typeof value === 'boolean') return value ? 'true' : 'false'
    if (value === null || value === undefined) return 'empty'
    return s
  }

  /* ───── أدوات القواعد (ValidatesAttributes) ───── */
  /** getSize: العدد نفسه نصًّا، أو عدد العناصر، أو كيلوبايتات الملفّ، أو طول النصّ بالحروف */
  getSize(attribute: string, value: PhpValue): string {
    if (isNumeric(value) && this.hasRule(attribute, this.numericRules)) {
      const s = trim(str(value))
      if (isNumericStr(s) && /e/i.test(s)) {
        const e = Number.parseInt(s.slice(s.indexOf(s.includes('e') ? 'e' : 'E') + 1), 10) || 0
        if (e > 1000 || e < -1000)
          throw new RangeFail('Scientific notation exponent outside of allowed range.')
      }
      return s
    }
    if (isArr(value)) return String(value.size)
    if (value instanceof UploadedFile) return str(value.size() / 1024)
    return String(mbStrlen(str(value)))
  }
  shouldBeNumeric(attribute: string, rule: string) {
    if (isNumeric(this.getValue(attribute))) this.numericRules = [...this.numericRules, rule]
  }
  get isNumericField() {
    return (a: string) => this.hasRule(a, this.numericRules)
  }
  distinct(attribute: string): Map<string, PhpValue> {
    const name = this.getPrimary(attribute)
    let d = this.distinctValues.get(name)
    if (!d) {
      d = new Map()
      const re = new RegExp('^' + name.split('*').map(reEsc).join('[^.]+') + '$', 'u')
      for (const [k, v] of Arr.dot(extractData(leadingPath(name), this.data)))
        if (validUtf8(k) && re.test(k)) d.set(k, v)
      this.distinctValues.set(name, d)
    }
    return d
  }
  now() {
    return this.opt.now ?? systemNow()
  }
  isImplicitAttribute(a: string) {
    return this.primary.has(a)
  }
}
/** ‎RuleObject.keepsPlaceholder‎: قواعد الإطار نفسها (Password) تأخذ اسم الحقل قبل ردّ النقاط */
declare module './rule.js' {
  interface RuleObject {
    keepsPlaceholder?: boolean
  }
}

/* ───── ValidationData ───── */
const leadingPath = (a: string): string | null => a.split('*')[0].replace(/\.+$/, '') || null
function extractData(path: string | null, master: PhpArray): PhpArray {
  if (path === null) return master.clone()
  const out = new PhpArray()
  const v = Arr.get(master, path, MISSING)
  if (v !== MISSING) Arr.set(out, path, isArr(v) ? v.clone() : v)
  return out
}
/** initializeAndGatherData: المفاتيح المسطّحة، وفيها «الغائب» من كلّ عنصرٍ لقاعدةٍ فيها * */
function gatherData(attribute: string, master: PhpArray): Map<string, PhpValue> {
  let data: PhpValue = extractData(leadingPath(attribute), master)
  if (attribute.includes('*') && !attribute.endsWith('*'))
    data = Arr.dataSet(data, attribute.split('.'), null)
  const out = Arr.dot(data as PhpArray)
  const re = new RegExp('^' + attribute.split('*').map(reEsc).join('[^.]+'))
  const keys = new Set<string>()
  for (const k of out.keys()) {
    const m = re.exec(k)
    if (m) keys.add(m[0])
  }
  for (const k of keys) out.set(k, Arr.get(master, k) as PhpValue)
  return out
}

/* ───── ValidationRuleParser::explode ───── */
type Raw = RuleSpec | Item[]
class RuleParser {
  readonly implicit = new Map<string, string[]>()
  constructor(private readonly data: PhpArray) {}
  explode(rules: Array<[string, Raw]>): Map<string, Item[]> {
    const out = new Map<string, Raw>(rules)
    for (const [key, rule] of rules) {
      if (key.includes('*')) {
        this.wildcard(out, key, rule)
        out.delete(key)
      } else out.set(key, this.explicit(rule))
    }
    return out as Map<string, Item[]>
  }
  private explicit(rule: Raw): Item[] {
    if (typeof rule === 'string') return rule.split('|')
    return (Array.isArray(rule) ? rule : [rule]).map((r) => this.prepare(r))
  }
  private prepare(r: RuleItem | Item): Item {
    if (typeof r === 'function') return new ClosureRuleObject(r)
    if (r === null || r === undefined)
      throw new PhpError(
        'ErrorException',
        'str_contains(): Passing null to parameter #1 ($haystack) of type string is deprecated'
      )
    if (r instanceof Conditional) throw new Error('Rule.when داخل قواعد متداخلة غير منقولة')
    return r instanceof DbRule && !r.using.length ? r.toString() : r
  }
  private wildcard(out: Map<string, Raw>, attribute: string, rule: Raw) {
    const re = new RegExp('^' + attribute.split('*').map(reEsc).join('[^.]*') + '$')
    let list = this.implicit.get(attribute)
    for (const key of gatherData(attribute, this.data).keys()) {
      if (!key.startsWith(attribute) && !re.test(key)) continue
      if (!list) this.implicit.set(attribute, (list = []))
      list.push(key)
      const prev = out.get(key)
      out.set(key, [...(prev === undefined ? [] : this.explicit(prev)), ...this.explicit(rule)])
    }
  }
}

/* ───── القواعد ───── */
type RuleFn = (
  v: Validator,
  attribute: string,
  value: any,
  params: Params,
  item: Item
) => boolean | Promise<boolean>
const need = (n: number, p: Params, rule: string) => {
  if (p.length < n)
    throw new PhpError(
      'InvalidArgumentException',
      `Validation rule ${rule} requires at least ${n} parameters.`
    )
}
/** قواعد في Laravel لا يستعملها أيّ موضعٍ في النظام ولم تُنقل: تُقال صراحةً */
const NOT_PORTED = set(
  'ActiveUrl Ascii Encoding InArray InArrayKeys Ip Ipv4 Ipv6 MacAddress MissingIf MissingUnless MissingWith MissingWithAll MultipleOf PresentIf PresentUnless PresentWithAll Timezone Ulid AnyOf'
)
const unknown = (rule: string): never => {
  if (NOT_PORTED.has(rule))
    throw new Error(
      `قاعدة ${rule} غير منقولة (لا يستعملها موضعٌ في الجرد) — أضفها في core/validation/validator.ts مع متّجهاتها`
    )
  throw new PhpError(
    'BadMethodCallException',
    `Method Illuminate\\Validation\\Validator::validate${rule} does not exist.`
  )
}
export function required(value: PhpValue | undefined): boolean {
  if (value === null || value === undefined) return false
  if (typeof value === 'string') return trim(value) !== ''
  if (isArr(value)) return value.size > 0
  if (value instanceof UploadedFile) return value.hasPath()
  return true
}
const oneOf = (value: PhpValue, list: PhpValue[]) => list.some((x) => identical(value, x))
const ACCEPT: PhpValue[] = ['yes', 'on', '1', 1, true, 'true']
const DECLINE: PhpValue[] = ['no', 'off', '0', 0, false, 'false']
const accepted = (value: PhpValue) => required(value) && oneOf(value, ACCEPT)
const declined = (value: PhpValue) => required(value) && oneOf(value, DECLINE)
/** ‎in_array($other, $values, is_bool($other) || is_null($other))‎ بعد parseDependentRuleParameters */
function otherMatches(v: Validator, p: Params): boolean {
  const other = v.getValue(p[0])
  let values: PhpValue[] = p.slice(1)
  if (
    (v.rules.get(p[0]!) ?? []).some((r) =>
      r instanceof RuleObject ? false : r.toString() === 'boolean'
    ) ||
    typeof other === 'boolean'
  )
    values = values.map((x) => (x === 'true' ? true : x === 'false' ? false : x))
  if (other === null)
    values = values.map((x) => (typeof x === 'string' && x.toLowerCase() === 'null' ? null : x))
  const strict = typeof other === 'boolean' || other === null
  return values.some((x) => (strict ? identical(other, x) : looseEq(other, x)))
}
const failing = (v: Validator, p: Params) => p.map((k) => !required(v.getValue(k)))
const isFile = (value: PhpValue): value is UploadedFile =>
  value instanceof UploadedFile && value.isValid()
const strOrNum = (value: PhpValue) => typeof value === 'string' || isNumeric(value)
/** مقارنةٌ عشريّة دقيقة؛ ورفضُ Laravel لأسٍّ خارج المدى يصير false */
function sized(
  v: Validator,
  a: string,
  value: PhpValue,
  test: (c: (p: string | null) => number) => boolean
): boolean {
  try {
    const s = dec(v.getSize(a, value))
    return test((p) => decCmp(s, dec(trim(p ?? ''))))
  } catch (e) {
    if (e instanceof RangeFail) return false
    throw e
  }
}
const cmpRule =
  (name: string, ok: (c: number) => boolean): RuleFn =>
  (v, a, value: PhpValue, p) => {
    need(1, p, name.toLowerCase())
    const other = v.getValue(p[0])
    v.shouldBeNumeric(a, name)
    if (other === null && isNumeric(value) && isNumeric(p[0]))
      return sized(v, a, value, (c) => ok(c(p[0])))
    if (isNumeric(p[0])) return false
    if (v.isNumericField(a) && isNumeric(value) && isNumeric(other))
      return ok(decCmp(dec(trim(str(value))), dec(trim(str(other)))))
    if (gettype(value) !== gettype(other)) return false
    try {
      return ok(smartCompare(v.getSize(a, value), v.getSize(a, other)))
    } catch (e) {
      if (e instanceof RangeFail) return false
      throw e
    }
  }
/* التواريخ */
function timestamp(v: Validator, value: PhpValue): number | null {
  if (value === null) return null
  if (isArr(value))
    throw new PhpError(
      'TypeError',
      'Carbon\\Carbon::parse(): Argument #1 ($time) must be of type …'
    )
  if (value instanceof UploadedFile) return carbonParse(value.phpString(), v.now())?.sse ?? null
  const n = typeof value === 'boolean' ? (value ? 1 : 0) : value
  return (
    (typeof n === 'string' ? carbonParse(n, v.now()) : carbonParse(`@${str(n)}`, v.now()))?.sse ??
    null
  )
}
const ord = (a: number | null, b: number | null) =>
  a === null || b === null ? Number(truthy(a)) - Number(truthy(b)) : a - b
const dateRule =
  (name: string, ok: (c: number, eq: boolean) => boolean): RuleFn =>
  (v, a, value: PhpValue, p) => {
    need(1, p, name)
    if (!strOrNum(value)) return false
    const fmt = v.getRule(a, ['DateFormat'])?.[1][0]
    if (fmt) {
      const read = (f: string, x: PhpValue): Now | null => {
        if (x instanceof UploadedFile) x = x.phpString()
        if (isArr(x))
          throw new PhpError(
            'TypeError',
            'DateTime::createFromFormat(): Argument #2 ($datetime) must be of type string'
          )
        return (
          createFromFormat(`!${f}`, str(x), v.now()) ??
          (typeof x === 'string' ? carbonParse(x, v.now()) : carbonParse(`@${str(x)}`, v.now()))
        )
      }
      const first = read(fmt, value)
      const f2 = v.getRule(p[0]!, ['DateFormat'])?.[1][0] || fmt
      let second = read(f2, p[0])
      if (!second) {
        const o = v.getValue(p[0])
        if (o === null) return true
        second = read(f2, o)
      }
      if (!first || !second) return false
      const c = first.sse - second.sse || first.us - second.us
      return ok(c, c === 0)
    }
    let date = timestamp(v, p[0])
    if (date === null) date = timestamp(v, v.getValue(p[0]))
    const mine = timestamp(v, value)
    const c = ord(mine, date)
    return ok(c, mine === date || (c === 0 && mine !== null && date !== null))
  }
/* قاعدة البيانات */
function dbTarget(v: Validator, a: string, p: Params) {
  const table = p[0] ?? ''
  if (table.includes('.')) throw new Error(`اتّصالٌ مسمّى في قاعدة ${table} غير منقول`)
  const named = p[1] ?? 'NULL'
  if (named !== 'NULL') return { table, column: named }
  // guessColumnForQuery: حقلٌ من قائمة ⇒ آخرُ مقاطعه، ما لم يكن رقم الصفّ
  const last = a.split('.').pop()!
  return { table, column: v.isImplicitAttribute(a) && !isNumericStr(last) ? last : a }
}
const extras = (seg: Params): Array<[string, string]> => {
  const m = new Map<string, string>()
  for (let i = 0; i < seg.length; i += 2) m.set(seg[i] ?? '', seg[i + 1] ?? '')
  return [...m]
}
const usingOf = (item: Item): Where[][] => (item instanceof DbRule ? item.using : [])
const client = (v: Validator): DbClient => {
  if (!v.opt.db) throw new Error('exists/unique تحتاج opt.db')
  return v.opt.db
}

export const RULES: Record<string, RuleFn> = {
  Accepted: (_, _a, x) => accepted(x),
  Declined: (_, _a, x) => declined(x),
  AcceptedIf: (v, _, x, p) => {
    need(2, p, 'accepted_if')
    return otherMatches(v, p) ? accepted(x) : true
  },
  DeclinedIf: (v, _, x, p) => {
    need(2, p, 'declined_if')
    return otherMatches(v, p) ? declined(x) : true
  },
  Bail: () => true,
  Nullable: () => true,
  Sometimes: () => true,
  Before: dateRule('before', (c) => c < 0),
  BeforeOrEqual: dateRule('before_or_equal', (c) => c <= 0),
  After: dateRule('after', (c) => c > 0),
  AfterOrEqual: dateRule('after_or_equal', (c) => c >= 0),
  DateEquals: dateRule('date_equals', (_, eq) => eq),
  Alpha: (_, _a, x, p) =>
    typeof x === 'string' &&
    pregMatch(p[0] === 'ascii' ? '/\\A[a-zA-Z]+\\z/u' : '/\\A[\\pL\\pM]+\\z/u', x) !== null,
  AlphaDash: (_, _a, x, p) =>
    strOrNum(x) &&
    pregMatch(
      p[0] === 'ascii' ? '/\\A[a-zA-Z0-9_-]+\\z/u' : '/\\A[\\pL\\pM\\pN_-]+\\z/u',
      str(x)
    ) !== null,
  AlphaNum: (_, _a, x, p) =>
    strOrNum(x) &&
    pregMatch(p[0] === 'ascii' ? '/\\A[a-zA-Z0-9]+\\z/u' : '/\\A[\\pL\\pM\\pN]+\\z/u', str(x)) !==
      null,
  Array: (_, _a, x, p) =>
    isArr(x) && (!p.length || x.keys().every((k) => p.some((q) => (q ?? '') === String(k)))),
  List: (_, _a, x) => isArr(x) && x.isList(),
  RequiredArrayKeys: (_, _a, x, p) => isArr(x) && p.every((k) => x.has(k ?? '')),
  Between: (v, a, x, p) => {
    need(2, p, 'between')
    return sized(v, a, x, (c) => c(p[0]) >= 0 && c(p[1]) <= 0)
  },
  Boolean: (_, _a, x, p) =>
    oneOf(x, p[0] === 'strict' ? [true, false] : [true, false, 0, 1, '0', '1']),
  Confirmed: (v, a, x, p) => identical(x, v.getValue(p[0] ?? `${a}_confirmation`)),
  Contains: (_, _a, x, p) => isArr(x) && p.every((q) => x.values().some((y) => looseEq(q, y))),
  DoesntContain: (_, _a, x, p) =>
    isArr(x) && p.every((q) => !x.values().some((y) => looseEq(q, y))),
  CurrentPassword: (v, _, x) => {
    if (!v.opt.currentPassword) throw new Error('current_password تحتاج opt.currentPassword')
    if (x instanceof UploadedFile) x = x.phpString()
    if (isArr(x))
      throw new PhpError('TypeError', 'Hash::check(): Argument #1 ($value) must be of type string')
    return v.opt.currentPassword(str(x))
  },
  Date: (v, _, x) =>
    strOrNum(x) && strtotime(str(x), v.now()) !== false && parsedDateIsReal(str(x)),
  DateFormat: (v, _, x, p) => {
    need(1, p, 'date_format')
    if (!strOrNum(x)) return false
    for (const f of p) {
      try {
        const d = createFromFormat(`!${f}`, str(x), v.now(), 'UTC')
        if (d && looseEq(formatTime(d, f!, d.tz), x)) return true
      } catch (e) {
        if (e instanceof PhpError && e.php === 'ValueError') return false
        throw e
      }
    }
    return false
  },
  Decimal: (_, _a, x, p) => {
    need(1, p, 'decimal')
    if (!isNumeric(x)) return false
    const m = /^[+-]?\d*\.?(\d*)\n?$/.exec(str(x))
    if (!m) return false
    const n = String(m[1].length)
    return p[1] === undefined
      ? looseEq(n, p[0])
      : smartCompare(n, p[0] ?? '') >= 0 && smartCompare(n, p[1] ?? '') <= 0
  },
  Different: (v, _, x, p) => {
    need(1, p, 'different')
    return p.every((k) => !Arr.has(v.data, k!) || !identical(x, v.getValue(k)))
  },
  Digits: (_, _a, x, p) => {
    need(1, p, 'digits')
    return strOrNum(x) && !/[^0-9]/.test(str(x)) && looseEq(strlen(str(x)), p[0])
  },
  DigitsBetween: (_, _a, x, p) => {
    need(2, p, 'digits_between')
    if (!strOrNum(x)) return false
    const n = String(strlen(str(x)))
    return !/[^0-9]/.test(str(x)) && smartCompare(n, p[0]!) >= 0 && smartCompare(n, p[1]!) <= 0
  },
  Dimensions: (_, _a, x, p) => {
    if (!isFile(x)) return false
    if (/<svg[\s>]/.test(x.bytes().toString('latin1', 0, 1024)))
      throw new Error('dimensions لملفّ SVG غير منقولة')
    const d = x.dimensions()
    if (!d) return false
    need(1, p, 'dimensions')
    const [w, h] = d
    const o = new Map(
      p.map((q) => {
        const i = (q ?? '').indexOf('=')
        return [i < 0 ? q! : q!.slice(0, i), i < 0 ? null : q!.slice(i + 1)] as const
      })
    )
    const on = (k: string, bad: (c: number) => boolean, n: number) => {
      const q = o.get(k)
      return q !== undefined && q !== null && bad(smartCompare(q, String(n)))
    }
    if (
      on('width', (c) => c !== 0, w) ||
      on('min_width', (c) => c > 0, w) ||
      on('max_width', (c) => c < 0, w) ||
      on('height', (c) => c !== 0, h) ||
      on('min_height', (c) => c > 0, h) ||
      on('max_height', (c) => c < 0, h)
    )
      return false
    // ‎sscanf('%f/%d')‎ والصفر يُسقَط فيبقى 1
    const ratio = (k: string): number | null => {
      const q = o.get(k)
      if (q === undefined || q === null) return null
      const m = /^\s*([+-]?(?:\d+\.?\d*|\.\d+))(?:\/([+-]?\d+))?/.exec(q)
      return (Number(m?.[1]) || 1) / (Number(m?.[2]) || 1)
    }
    const eps = 1 / (Math.max((w + h) / 2, h) + 1)
    const r = ratio('ratio')
    const lo = ratio('min_ratio')
    const hi = ratio('max_ratio')
    if (h === 0 && (r !== null || lo !== null || hi !== null))
      throw new PhpError('DivisionByZeroError', 'Division by zero')
    return !(
      (r !== null && Math.abs(r - w / h) > eps) ||
      (lo !== null && lo - w / h > eps) ||
      (hi !== null && w / h - hi > eps)
    )
  },
  Distinct: (v, a, x, p) => {
    const others = [...v.distinct(a)].filter(([k]) => k !== a).map(([, y]) => y)
    if (p.some((q) => looseEq(q, 'ignore_case'))) {
      const s = str(x).toLowerCase()
      return !others.some((y) => validUtf8(str(y)) && str(y).replace(/\n$/, '').toLowerCase() === s)
    }
    const strict = p.some((q) => looseEq(q, 'strict'))
    return !others.some((y) => (strict ? identical(x, y) : looseEq(x, y)))
  },
  Email: (_, _a, x, p) => {
    if (p.some((q) => q !== 'rfc' && q !== '' && q !== null))
      throw new Error(`email:${p.join()} غير منقول`)
    return isEmail(x)
  },
  EndsWith: (_, _a, x, p) =>
    strOrNum(x) && p.some((q) => q !== '' && q !== null && str(x).endsWith(q)),
  DoesntEndWith: (_, _a, x, p) =>
    strOrNum(x) && !p.some((q) => q !== '' && q !== null && str(x).endsWith(q)),
  StartsWith: (_, _a, x, p) =>
    strOrNum(x) && p.some((q) => q !== '' && q !== null && str(x).startsWith(q)),
  DoesntStartWith: (_, _a, x, p) =>
    strOrNum(x) && !p.some((q) => q !== '' && q !== null && str(x).startsWith(q)),
  Exists: async (v, a, x: PhpValue, p, item) => {
    need(1, p, 'exists')
    const { table, column } = dbTarget(v, a, p)
    const ex = extras(p.slice(2))
    const us = usingOf(item)
    if (isArr(x)) {
      // array_unique لا تلمس مصفوفةً من عنصرٍ واحد، فلا تحوّله نصًّا
      const uniq = x.size <= 1 ? x.size : new Set(x.values().map((y) => str(y))).size
      if (uniq === 0) return true
      return (await getMultiCount(client(v), table, column, x.values(), ex, us)) >= uniq
    }
    return (await getCount(client(v), table, column, x, null, null, ex, us)) >= 1
  },
  Unique: async (v, a, x: PhpValue, p, item) => {
    need(1, p, 'unique')
    const { table, column } = dbTarget(v, a, p)
    let id: string | null = null
    if (p[2] !== undefined && p[2] !== null) {
      let raw: PhpValue = p[2]
      const m = /\[(.*)\]/.exec(p[2])
      if (m) raw = v.getValue(m[1])
      if (isArr(raw))
        throw new PhpError(
          'TypeError',
          'strtolower(): Argument #1 ($string) must be of type string, array given'
        )
      id =
        raw === null
          ? null
          : str(raw).toLowerCase() === 'null'
            ? null
            : str(raw).replace(/\\(0)?([^])?/g, (_, z, c) => (z ? '\0' : (c ?? '')))
    }
    return (
      (await getCount(
        client(v),
        table,
        column,
        x,
        id,
        p[3] ?? 'id',
        extras(p.slice(4)),
        usingOf(item)
      )) === 0
    )
  },
  Exclude: () => false,
  ExcludeIf: (v, _, _x, p) => {
    need(2, p, 'exclude_if')
    return !Arr.has(v.data, p[0]!) || !otherMatches(v, p)
  },
  ExcludeUnless: (v, _, _x, p) => {
    need(2, p, 'exclude_unless')
    return otherMatches(v, p)
  },
  ExcludeWith: (v, _, _x, p) => {
    need(1, p, 'exclude_with')
    return !Arr.has(v.data, p[0]!)
  },
  ExcludeWithout: (v, _, _x, p) => {
    need(1, p, 'exclude_without')
    return !failing(v, p).some(Boolean)
  },
  Extensions: (_, _a, x, p) =>
    isFile(x) && !blockPhp(x, p) && p.some((q) => looseEq(x.clientExtension().toLowerCase(), q)),
  File: (_, _a, x) => isFile(x),
  Filled: (v, a, x) => !Arr.has(v.data, a) || required(x),
  Gt: cmpRule('Gt', (c) => c > 0),
  Lt: cmpRule('Lt', (c) => c < 0),
  Gte: cmpRule('Gte', (c) => c >= 0),
  Lte: cmpRule('Lte', (c) => c <= 0),
  HexColor: (_, _a, x) =>
    typeof x === 'string' &&
    pregMatch('/^#(?:(?:[0-9a-f]{3}){1,2}|(?:[0-9a-f]{4}){1,2})$/i', x) !== null,
  Image: (_, _a, x, p) =>
    mimes(x, [
      'jpg',
      'jpeg',
      'png',
      'gif',
      'bmp',
      'webp',
      ...(p.includes('allow_svg') ? ['svg'] : []),
    ]),
  In: (v, a, x, p) => inRule(v, a, x, p),
  NotIn: (v, a, x, p) => !inRule(v, a, x, p),
  Integer: (_, _a, x, p) =>
    p[0] === 'strict'
      ? isInt(x)
      : filterInt(x instanceof UploadedFile ? x.phpString() : x) !== false,
  Json: (_, _a, x) =>
    !isArr(x) && x !== null && jsonValidate(x instanceof UploadedFile ? x.phpString() : str(x)),
  Lowercase: (_, _a, x) => typeof x === 'string' && lower(x) === x,
  Uppercase: (_, _a, x) => typeof x === 'string' && upper(x) === x,
  Max: (v, a, x, p) => {
    need(1, p, 'max')
    if (x instanceof UploadedFile && !x.isValid()) return false
    return sized(v, a, x, (c) => c(p[0]) <= 0)
  },
  Min: (v, a, x, p) => {
    need(1, p, 'min')
    return sized(v, a, x, (c) => c(p[0]) >= 0)
  },
  Size: (v, a, x, p) => {
    need(1, p, 'size')
    return sized(v, a, x, (c) => c(p[0]) === 0)
  },
  MaxDigits: (_, _a, x, p) => {
    need(1, p, 'max_digits')
    return strOrNum(x) && !/[^0-9]/.test(str(x)) && smartCompare(String(strlen(str(x))), p[0]!) <= 0
  },
  MinDigits: (_, _a, x, p) => {
    need(1, p, 'min_digits')
    return strOrNum(x) && !/[^0-9]/.test(str(x)) && smartCompare(String(strlen(str(x))), p[0]!) >= 0
  },
  Mimes: (_, _a, x, p) => mimes(x, p),
  Mimetypes: (_, _a, x, p) => {
    if (!isFile(x) || blockPhp(x, p)) return false
    const m = x.mimeType() ?? ''
    return x.hasPath() && (p.includes(m) || p.includes(`${m.split('/')[0]}/*`))
  },
  Missing: (v, a) => !Arr.has(v.data, a),
  Numeric: (_, _a, x, p) => !(p[0] === 'strict' && typeof x === 'string') && isNumeric(x),
  Present: (v, a) => Arr.has(v.data, a),
  PresentWith: (v, a, _, p) => {
    need(1, p, 'present_with')
    return !Arr.hasAny(v.data, p as string[]) || Arr.has(v.data, a)
  },
  Prohibited: (_, _a, x) => !required(x),
  ProhibitedIf: (v, _, x, p) => {
    need(2, p, 'prohibited_if')
    return otherMatches(v, p) ? !required(x) : true
  },
  ProhibitedUnless: (v, _, x, p) => {
    need(2, p, 'prohibited_unless')
    return otherMatches(v, p) ? true : !required(x)
  },
  ProhibitedIfAccepted: (v, _, x, p) => {
    need(1, p, 'prohibited_if_accepted')
    return accepted(v.getValue(p[0])) ? !required(x) : true
  },
  ProhibitedIfDeclined: (v, _, x, p) => {
    need(1, p, 'prohibited_if_declined')
    return declined(v.getValue(p[0])) ? !required(x) : true
  },
  Prohibits: (v, _, x, p) => !required(x) || !p.some((k) => required(v.getValue(k))),
  Regex: (_, _a, x, p) => {
    if (!strOrNum(x)) return false
    need(1, p, 'regex')
    return pregMatch(p[0]!, str(x)) !== null
  },
  NotRegex: (_, _a, x, p) => {
    if (!strOrNum(x)) return false
    need(1, p, 'not_regex')
    return pregMatch(p[0]!, str(x)) === null
  },
  Required: (_, _a, x) => required(x),
  RequiredIf: (v, _, x, p) => {
    need(2, p, 'required_if')
    return !Arr.has(v.data, p[0]!) || !otherMatches(v, p) || required(x)
  },
  RequiredUnless: (v, _, x, p) => {
    need(2, p, 'required_unless')
    return otherMatches(v, p) || required(x)
  },
  RequiredIfAccepted: (v, _, x, p) => {
    need(1, p, 'required_if_accepted')
    return !accepted(v.getValue(p[0])) || required(x)
  },
  RequiredIfDeclined: (v, _, x, p) => {
    need(1, p, 'required_if_declined')
    return !declined(v.getValue(p[0])) || required(x)
  },
  RequiredWith: (v, _, x, p) => failing(v, p).every(Boolean) || required(x),
  RequiredWithAll: (v, _, x, p) => failing(v, p).some(Boolean) || required(x),
  RequiredWithout: (v, _, x, p) => !failing(v, p).some(Boolean) || required(x),
  RequiredWithoutAll: (v, _, x, p) => !failing(v, p).every(Boolean) || required(x),
  Same: (v, _, x, p) => {
    need(1, p, 'same')
    return identical(x, v.getValue(p[0]))
  },
  String: (_, _a, x) => typeof x === 'string',
  Url: (_, _a, x, p) => isUrl(x, p as string[]),
  Uuid: (_, _a, x, p) => {
    if (p.length) throw new Error('uuid بإصدار غير منقولة')
    return (
      typeof x === 'string' &&
      /^[\da-fA-F]{8}-[\da-fA-F]{4}-[\da-fA-F]{4}-[\da-fA-F]{4}-[\da-fA-F]{12}$/.test(x)
    )
  },
}
function inRule(v: Validator, a: string, x: PhpValue, p: Params): boolean {
  if (isArr(x))
    return (
      v.hasRule(a, ['Array']) &&
      x.values().every((y) => !isArr(y)) &&
      x.values().every((y) => p.some((q) => (q ?? '') === str(y)))
    )
  const s = x instanceof UploadedFile ? x.phpString() : str(x)
  return p.some((q) => looseEq(s, q))
}
const PHP_EXT = ['php', 'php3', 'php4', 'php5', 'php7', 'php8', 'phtml', 'phar']
const blockPhp = (f: UploadedFile, p: Params) =>
  !p.some((q) => looseEq('php', q)) && PHP_EXT.includes(trim(f.clientExtension().toLowerCase()))
function mimes(x: PhpValue, p: Params): boolean {
  if (!isFile(x) || blockPhp(x, p)) return false
  const list = p.includes('jpg') || p.includes('jpeg') ? [...p, 'jpg', 'jpeg'] : p
  if (!x.hasPath()) return false
  const g = x.guessExtension()
  return list.some((q) => looseEq(g, q))
}

/* ───── بدائل الرسائل (ReplacesAttributes) ───── */
type Replacer = (v: Validator, message: string, attribute: string, params: Params) => string
const cased = (m: string, name: string, value: string) =>
  strReplace(
    [
      [`:${name}`, value],
      [`:${upper(name)}`, upper(value)],
      [`:${ucfirst(name)}`, ucfirst(value)],
    ],
    m
  )
const listed = (m: string, items: string[], sep: string, name = 'values') =>
  strReplace(
    [
      [`:${name}`, items.join(sep)],
      [`:${upper(name)}`, upper(items.join(sep))],
      [`:${ucfirst(name)}`, items.map(ucfirst).join(sep)],
    ],
    m
  )
const plain =
  (ph: string): Replacer =>
  (_, m, _a, p) =>
    m.replaceAll(ph, () => p[0] ?? '')
const names = (v: Validator, p: Params) => p.map((k) => v.getDisplayableAttribute(k ?? ''))
const acceptedIf: Replacer = (v, m, _, p) => {
  const value = v.getDisplayableValue(p[0]!, v.getValue(p[0]))
  return cased(cased(m, 'other', v.getDisplayableAttribute(p[0]!)), 'value', value)
}
const other: Replacer = (v, m, _, p) => cased(m, 'other', v.getDisplayableAttribute(p[0]!))
const withNames: Replacer = (v, m, _, p) => listed(m, names(v, p), ' / ')
const inValues: Replacer = (v, m, a, p) =>
  listed(
    m,
    p.map((x) => v.getDisplayableValue(a, x)),
    ', '
  )
const joined: Replacer = (_, m, _a, p) => m.replaceAll(':values', () => p.join(', '))
const minMax: Replacer = (_, m, _a, p) =>
  strReplace(
    [
      [':min', p[0] ?? ''],
      [':max', p[1] ?? ''],
    ],
    m
  )
const date: Replacer = (v, m, a, p) =>
  m.replaceAll(':date', () =>
    strtotime(p[0] ?? '', v.now())
      ? v.getDisplayableValue(a, p[0])
      : v.getDisplayableAttribute(p[0]!)
  )
const gt: Replacer = (v, m, a, p) => {
  const x = v.getValue(p[0])
  return m.replaceAll(':value', () =>
    x === null ? v.getDisplayableAttribute(p[0]!) : v.getSize(a, x)
  )
}
const unless: Replacer = (v, m, _, p) =>
  listed(
    listed(m, [v.getDisplayableAttribute(p[0]!)], '', 'other'),
    p.slice(1).map((x) => v.getDisplayableValue(p[0]!, x)),
    ', '
  )
export const REPLACERS: Record<string, Replacer> = {
  AcceptedIf: acceptedIf,
  DeclinedIf: acceptedIf,
  RequiredIf: acceptedIf,
  ProhibitedIf: acceptedIf,
  Between: minMax,
  DigitsBetween: minMax,
  DateFormat: plain(':format'),
  Decimal: (_, m, _a, p) =>
    m.replaceAll(':decimal', () => (p[1] !== undefined ? `${p[0]}-${p[1]}` : (p[0] ?? ''))),
  Different: other,
  Same: other,
  RequiredIfAccepted: other,
  RequiredIfDeclined: other,
  ProhibitedIfAccepted: other,
  ProhibitedIfDeclined: other,
  Digits: plain(':digits'),
  Min: plain(':min'),
  MinDigits: plain(':min'),
  Max: plain(':max'),
  MaxDigits: plain(':max'),
  Size: plain(':size'),
  Dimensions: (_, m, _a, p) =>
    p.reduce<string>((s, q) => {
      const i = (q ?? '').indexOf('=')
      return i < 0
        ? s.replaceAll(`:${q}`, '')
        : s.replaceAll(`:${q!.slice(0, i)}`, () => q!.slice(i + 1))
    }, m),
  Extensions: joined,
  Mimes: joined,
  Mimetypes: joined,
  In: inValues,
  NotIn: inValues,
  RequiredArrayKeys: inValues,
  EndsWith: inValues,
  DoesntEndWith: inValues,
  StartsWith: inValues,
  DoesntStartWith: inValues,
  DoesntContain: inValues,
  RequiredWith: withNames,
  RequiredWithAll: withNames,
  RequiredWithout: withNames,
  RequiredWithoutAll: withNames,
  PresentWith: withNames,
  Gt: gt,
  Gte: gt,
  Lt: gt,
  Lte: gt,
  RequiredUnless: unless,
  ProhibitedUnless: unless,
  Prohibits: (v, m, _, p) => listed(m, names(v, p), ' / ', 'other'),
  Before: date,
  BeforeOrEqual: date,
  After: date,
  AfterOrEqual: date,
  DateEquals: date,
}
const flatCache = new WeakMap<object, Map<string, any>>()
/** Arr::dot على أسطر اللغة */
function flat(o: Record<string, any>): Map<string, any> {
  let m = flatCache.get(o)
  if (!m) {
    m = new Map()
    const walk = (x: Record<string, any>, p: string) => {
      for (const [k, v] of Object.entries(x))
        if (v !== null && typeof v === 'object' && Object.keys(v).length) walk(v, `${p}${k}.`)
        else m!.set(p + k, v)
    }
    walk(o, '')
    flatCache.set(o, m)
  }
  return m
}
function localAttribute(name: string, source: Map<string, any>): string | null {
  const direct = source.get(name)
  if (direct !== undefined && direct !== null) return direct
  for (const [k, v] of source)
    if (
      k.includes('*') &&
      validUtf8(name) &&
      new RegExp('^' + k.split('*').map(reEsc).join('([^.]*)') + '$', 'u').test(name)
    )
      return v
  return null
}
/** Number::ordinal بلغة Number الافتراضيّة (en) */
const ordinal = (n: number) =>
  `${n.toLocaleString('en')}${({ one: 'st', two: 'nd', few: 'rd', other: 'th' } as Record<string, string>)[new Intl.PluralRules('en', { type: 'ordinal' }).select(n)]}`
