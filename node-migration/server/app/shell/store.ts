/**
 * C10 — ‎Illuminate\Session\Store‎ فوق جدول `sessions` كما يكتبه Laravel (serialization=json): الحمولةُ بايتًا ببايت، والحفظُ بالدمج تحت قفل
 * الصفّ كما في MergingDatabaseSessionHandler (رقعة T4C). جلسةٌ يفتحها أحدُ النظامين يكملها الآخر.
 */
import { timingSafeEqual } from 'node:crypto'
import * as Arr from '../core/validation/arr.js'
import {
  fromJs,
  isArr,
  jsonDecode,
  jsonEncode,
  PhpArray,
  toJs,
  type PhpValue,
} from '../core/validation/php.js'
import { randomToken } from '../settings/activity.js'
import { transaction } from '../settings/rows.js'
import { db, K } from '../t4/env.js'

const unix = () => Math.floor(Date.now() / 1000)
const validId = (id: unknown): id is string => typeof id === 'string' && /^[A-Za-z0-9]{40}$/.test(id)
const decode = (json: string): PhpArray | null => {
  try {
    const v = jsonDecode(json)
    return isArr(v) ? v : null
  } catch {
    return null
  }
}
const b64 = (s: string) => Buffer.from(s, 'utf8').toString('base64')
const strings = (v: unknown): string[] => (isArr(v) ? v.values().map(String) : [])
const minus = (a: string[], b: string[]) => a.filter((x) => !b.includes(x))
const same = (a: PhpValue | undefined, b: PhpValue | undefined) => jsonEncode(a) === jsonEncode(b)

/** MergingDatabaseSessionHandler::merge — دمجٌ ثلاثيّ: ما قرأه الطلب، وما صار عنده، وما في الصفّ الآن */
export function mergePayload(baseJson: string, mineJson: string, theirsJson: string): string {
  const base = decode(baseJson)
  const mine = decode(mineJson)
  const theirs = decode(theirsJson)
  if (!base || !mine || !theirs) return mineJson
  const out = theirs.clone()
  const kept: string[] = []
  for (const [k, v] of mine.entries())
    if (k !== '_flash' && (!base.has(k) || !same(base.get(k), v))) out.set(k, v)
  for (const [k, v] of base.entries()) {
    if (k === '_flash' || mine.has(k) || !theirs.has(k)) continue
    if (same(theirs.get(k), v)) out.delete(k)
    else kept.push(String(k))
  }
  const list = (s: PhpArray, name: string) => {
    const f = s.get('_flash')
    return strings(isArr(f) ? f.get(name) : null)
  }
  const flash = (name: string) => {
    const [b, m, t] = [list(base, name), list(mine, name), list(theirs, name)]
    return [...minus(t, minus(b, m)), ...minus(m, b)]
  }
  const unique = (a: string[]) => PhpArray.list(new Set(a))
  out.set(
    '_flash',
    PhpArray.of([
      ['old', unique([...flash('old'), ...kept])],
      ['new', unique(flash('new'))],
    ])
  )
  return jsonEncode(out)
}

export type Writer = { userId: number | null; ip: string | null; agent: string | undefined }
export class SessionStore {
  private attributes = new PhpArray()
  /** ما قُرئ لكلّ معرّف: نصُّه، أو false لصفٍّ منتهٍ */
  private readonly base = new Map<string, string | false>()
  private readonly found = new Map<string, boolean>()
  private constructor(public id: string) {}

  /** StartSession ثمّ RejectUnknownSessionId: معرّفٌ لا صفَّ له لا يُتبنّى (تثبيتُ الجلسة) */
  static async open(cookieId: string | null): Promise<SessionStore> {
    const s = new SessionStore(validId(cookieId) ? cookieId : randomToken(40))
    await s.read()
    if (s.get('_token') === null) s.regenerateToken()
    if (s.id === cookieId && s.found.get(cookieId) === false) s.id = randomToken(40)
    return s
  }
  private async read(): Promise<void> {
    const { rows } = await db.query('select payload, last_activity from sessions where id = $1', [
      this.id,
    ])
    const row = rows[0]
    this.found.set(this.id, Boolean(row))
    if (!row) return
    if (Number(row.last_activity) < unix() - K.SESSION_LIFETIME_MIN * 60)
      return void this.base.set(this.id, false)
    const json = Buffer.from(row.payload, 'base64').toString('utf8')
    this.base.set(this.id, json)
    this.attributes = decode(json) ?? new PhpArray()
  }

  /** قيمةُ JS؛ والمفتاحُ منقوطٌ كما في Laravel */
  get<T = any>(key: string, fallback: any = null): T {
    return toJs(Arr.get(this.attributes, key, fallback) as PhpValue)
  }
  has(key: string): boolean {
    return this.get(key) !== null
  }
  put(key: string, value: unknown): void {
    Arr.set(this.attributes, key, fromJs(value))
  }
  forget(...keys: string[]): void {
    for (const k of keys) Arr.forget(this.attributes, k)
  }
  pull<T = any>(key: string, fallback: any = null): T {
    const v = this.get(key, fallback)
    this.forget(key)
    return v
  }
  flash(key: string, value: unknown): void {
    this.put(key, value)
    this.put('_flash.new', [...this.flashed('new'), key])
    this.put('_flash.old', minus(this.flashed('old'), [key]))
  }
  private flashed(name: 'old' | 'new'): string[] {
    return strings(Arr.get(this.attributes, `_flash.${name}`) as PhpValue)
  }
  flush(): void {
    this.attributes = new PhpArray()
  }
  get token(): string {
    return this.get('_token')
  }
  regenerateToken(): void {
    this.put('_token', randomToken(40))
  }
  /** معرّفٌ جديد؛ و`destroy` يحذف صفَّ القديم الآن */
  async migrate(destroy = false): Promise<void> {
    if (destroy) {
      await db.query('delete from sessions where id = $1', [this.id])
      this.found.set(this.id, true)
      this.base.delete(this.id)
    }
    this.id = randomToken(40)
  }
  async regenerate(destroy = false): Promise<void> {
    await this.migrate(destroy)
    this.regenerateToken()
  }
  async invalidate(): Promise<void> {
    this.flush()
    await this.migrate(true)
  }
  /** الحمولةُ كما هي الآن (كائنُ JS) */
  data(): Record<string, any> {
    const v = toJs(this.attributes)
    return Array.isArray(v) ? {} : v
  }
  tokenMatches(token: unknown): boolean {
    const want = this.get('_token')
    if (typeof want !== 'string' || typeof token !== 'string') return false
    const [a, b] = [Buffer.from(want), Buffer.from(token)]
    return a.length === b.length && timingSafeEqual(a, b)
  }

  async save(w: Writer): Promise<void> {
    this.forget(...this.flashed('old'))
    this.put('_flash.old', this.flashed('new'))
    this.put('_flash.new', [])
    const { id } = this
    const mine = jsonEncode(this.attributes)
    // الترويسةُ بايتاتٌ عند Node؛ وLaravel يقرؤها UTF-8
    const said = Buffer.from(w.agent ?? '', 'latin1').toString('utf8').replaceAll('\ufffd', '?')
    const agent = [...said].slice(0, 500).join('')
    const about = [unix(), w.userId, w.ip, agent]
    await transaction(async (tx) => {
      const { rows } = await tx.query('select payload from sessions where id = $1 for update', [id])
      if (rows[0]) {
        const base = this.base.get(id) ?? false
        const theirs = Buffer.from(rows[0].payload, 'base64').toString('utf8')
        const json = base === false ? mine : mergePayload(base, mine, theirs)
        await tx.query(
          'update sessions set payload = $2, last_activity = $3, user_id = $4, ip_address = $5, user_agent = $6 where id = $1',
          [id, b64(json), ...about]
        )
        return
      }
      // كانت موجودةً ثمّ حُذفت (خروجٌ من طلبٍ آخر): لا تُحيا
      if (this.found.get(id)) return
      await tx.query(
        'insert into sessions (id, payload, last_activity, user_id, ip_address, user_agent) values ($1, $2, $3, $4, $5, $6) on conflict (id) do nothing',
        [id, b64(mine), ...about]
      )
    })
  }
}
