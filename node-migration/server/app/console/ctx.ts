/**
 * C3 — سياق أمرٍ واحد: اتّصالٌ واحد بالقاعدة (كما لأمر artisan)، معاملاتٌ متداخلة بنقاط حفظ (DB::transaction)، مخرجاتٌ نصّيّة كما يكتبها artisan،
 * وختمُ التغيّر (LiveStamp) الذي يكتبه AppServiceProvider عند انتهاء كلّ أمر.
 */
import { randomInt } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import pg from 'pg'
import { db, pocRoot } from '../t4/env.js'
import { tr } from '../t5/lang.js'
import { float14 } from '../t3/money.js'
import { now, stamp, unix } from './clock.js'

/** numeric/date/timestamp نصوصٌ كما هي (لا تمرّ بـDate ولا بـdouble)، وbigint عدد */
const RAW = new Set([1700, 1082, 1114, 1184, 114, 3802])
const types = { getTypeParser: (oid: number, format?: any) => (RAW.has(oid) ? (v: any) => v : oid === 20 ? (v: any) => Number(v) : pg.types.getTypeParser(oid, format)) }

/** قيمةُ ملفّ ‎.env‎ لنسخة Laravel، والمتغيّرُ المضبوط في العمليّة يغلبها — كما يفعل Dotenv */
export function env(key: string, fallback: string | null = null): string | null {
  if (process.env[key] !== undefined) return process.env[key]!
  const file = process.env.ABAAD_LARAVEL_ENV ?? resolve(pocRoot, 'laravel-ref/.env')
  const m = [...readFileSync(file, 'utf8').matchAll(new RegExp(`^${key}=(.*)$`, 'gm'))].at(-1)
  if (!m) return fallback
  const v = m[1].replace(/\s+#.*$/, '').trim().replace(/^"(.*)"$/, '$1')
  return v === 'null' || v === '(null)' ? null : v
}

/** جداولُ يحرّك ما يُكتب فيها ختمَ المنصّة العامّ حين لا متجرَ داخلًا (LiveStamp::GLOBAL_LOUD) — وأمرٌ مجدولٌ لا متجرَ له أبدًا */
export const GLOBAL_LOUD = new Set(['orders', 'order_items', 'order_edits', 'store_payment_intents', 'customer_invoices', 'customer_invoice_items', 'customer_invoice_orders',
  'customer_payments', 'customer_payment_allocations', 'customer_payment_links', 'customer_credit_notes', 'customer_debit_notes', 'customers', 'point_transactions', 'coupon_redemptions',
  'transactions', 'journal_entries', 'journal_lines', 'expenses', 'expense_prepaid_releases', 'payroll_runs', 'payroll_lines', 'payroll_payments', 'branch_stocks', 'inventory_movements',
  'stock_adjustments', 'supplier_invoices', 'purchase_orders', 'boutique_settlements', 'boutique_invoice_lines', 'paymob_settlements'])
const WRITES = /^\s*(?:insert\s+(?:or\s+\w+\s+)?into|update|delete\s+from)\s+[`"[]?(\w+)/i

export type Row = Record<string, any>
export type Cast = 'date' | 'datetime' | 'dec3' | 'bool' | 'json' | 'int'
export type Casts = Record<string, Cast>
/** عددٌ عشريّ كُتب float في PHP: نصُّه (precision=14) هو ما يُقارَن وما يصل القاعدة */
export const flt = (x: number) => float14(x)
export const num = (v: any): number => { if (v === null || v === undefined || v === '') return 0; const n = Number.parseFloat(String(v)); return Number.isNaN(n) ? 0 : n }

export class Ctx {
  private depth = 0
  protected loud = false
  errors: { message: string }[] = []
  constructor(private c: pg.PoolClient, readonly locale: string, readonly write: (s: string) => void) {}

  async q(text: string, values: any[] = []): Promise<Row[]> { return (await this.exec(text, values)).rows }
  async exec(text: string, values: any[] = [], as: unknown = types): Promise<{ rows: Row[]; count: number }> {
    const table = WRITES.exec(text)?.[1]
    const r = await this.c.query({ text, values, types: as } as any)
    if (table && GLOBAL_LOUD.has(table)) this.loud = true // يُسمع الاستعلامُ بعد نجاحه، ولو لم يمسّ صفًّا (QueryExecuted)
    return { rows: r.rows, count: r.rowCount ?? 0 }
  }
  async one(text: string, values: any[] = []): Promise<Row | null> { return (await this.q(text, values))[0] ?? null }

  /** DB::transaction — المتداخلةُ نقطةُ حفظ، والسقوطُ يعيد إلى أوّلها ثمّ يُرمى */
  async tx<T>(fn: () => Promise<T>): Promise<T> {
    const level = this.depth
    await this.c.query(level === 0 ? 'begin' : `savepoint trans${level + 1}`)
    this.depth++
    let out: T
    try { out = await fn() } catch (e) {
      this.depth = level
      await this.c.query(level === 0 ? 'rollback' : `rollback to savepoint trans${level + 1}`)
      throw e
    }
    this.depth = level
    if (level === 0) await this.c.query('commit') // المتداخلةُ في Laravel لا تُحرّر نقطةَ حفظها
    return out
  }

  /** Model::create — بختمَي الوقت */
  async insert(table: string, row: Row, timestamps = true): Promise<Row> {
    const r: Row = timestamps ? { updated_at: stamp(), created_at: stamp(), ...row } : row
    const keys = Object.keys(r)
    return (await this.q(`insert into "${table}" (${keys.map((k) => `"${k}"`).join(', ')}) values (${keys.map((_, i) => `$${i + 1}`).join(', ')}) returning *`, keys.map((k) => bind(r[k]))))[0]
  }
  /** Model::update — لا يكتب إلّا ما تغيّر كما يحكم Eloquent (originalIsEquivalent)، وبلا تغيّرٍ لا كتابة ولا ختم */
  async update(table: string, current: Row, changes: Row, casts: Casts = {}): Promise<boolean> {
    const dirty = Object.keys(changes).filter((k) => !equivalent(changes[k], current[k], casts[k]))
    if (!dirty.length) return false
    const set: Row = Object.fromEntries(dirty.map((k) => [k, changes[k]]))
    set.updated_at = stamp()
    const keys = Object.keys(set)
    const row = (await this.q(`update "${table}" set ${keys.map((k, i) => `"${k}" = $${i + 1}`).join(', ')} where "id" = $${keys.length + 1} returning *`, [...keys.map((k) => bind(set[k])), current.id]))[0]
    if (row) Object.assign(current, row)
    return true
  }

  /** السياقُ نفسُه بلغةٍ أخرى (Mailable::withLocale) */
  inLocale(locale: string): Ctx { return Object.create(this, { locale: { value: locale } }) }
  __(key: string, replace: Record<string, string | number | null> = {}): string { return translate(tr(this.locale, key), replace) }

  line(s: string) { this.write(plain(s) + '\n') }
  info(s: string) { this.line(s) }
  warn(s: string) { this.line(s) }
  error(s: string) { this.line(s) }
  newLine(n = 1) { this.write('\n'.repeat(n)) }
  /** report() / Log::error — إلى stderr سطرَ JSON: السجلُّ عند Laravel ملفٌّ، والتشغيلُ هنا يلتقطه من العمليّة */
  report(e: unknown, context: Row = {}) {
    const message = e instanceof Error ? e.message : String(e)
    this.errors.push({ message })
    process.stderr.write(JSON.stringify({ level: 'error', at: stamp(), message, ...context }) + '\n')
  }

  /** جداولُ كتبتها شيفرةُ غيرنا على وصلتها (`generated.ts`) — تُختم مع ما كتبه الأمرُ مرّةً في آخره */
  heard(tables: Iterable<string>) { for (const t of tables) if (GLOBAL_LOUD.has(t)) this.loud = true }
  /** LiveStamp::flush — ختمُ المنصّة في مخزن الكاش (قاعدة البيانات)، مرّةً عند انتهاء الأمر */
  async flush() {
    if (!this.loud) return
    this.loud = false
    try {
      const value = String(Date.now()) + '000' + randomInt(100, 1000)
      await this.c.query(`insert into cache (key, value, expiration) values ($1, $2, $3) on conflict (key) do update set value = excluded.value, expiration = excluded.expiration`,
        [cachePrefix() + 'live-stamp:0', `s:${value.length}:"${value}";`, unix() + 315360000])
    } catch (e) { this.report(e) }
  }
}

/** (bool) env('K', default) في PHP: كلُّ نصٍّ غيرِ فارغٍ وغيرِ "0" صادق، وfalse وnull وempty كلماتٌ يفهمها env() */
export const envOn = (k: string, fallback = false): boolean => { const v = env(k); return v === null || v === undefined ? fallback : !['', '0', 'false', '(false)', 'null', '(null)', 'empty', '(empty)'].includes(v.toLowerCase()) }

/** config('cache.prefix') = env('CACHE_PREFIX', Str::slug(APP_NAME).'-cache-') */
export const cachePrefix = () => env('CACHE_PREFIX') ?? (env('APP_NAME', 'laravel')!.toLowerCase().replace(/[^\p{L}\p{N}\s_-]+/gu, '').replace(/[\s_-]+/g, '-').replace(/^-+|-+$/g, '') + '-cache-')

const bind = (v: any) => (typeof v === 'number' && !Number.isInteger(v) ? flt(v) : v !== null && typeof v === 'object' && !Array.isArray(v) ? JSON.stringify(v) : v)
const text = (v: any): string => (typeof v === 'number' ? flt(v) : v === true ? '1' : v === false ? '' : String(v))
const numeric = (v: any) => typeof v === 'number' || (typeof v === 'string' && /^[ \t\n\r\v\f]*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?[ \t\n\r\v\f]*$/.test(v))
const dec3 = (v: any) => (v === null ? null : num(v).toFixed(3))
/** HasAttributes::originalIsEquivalent لما نستعمله من تحويلات. `undefined` = عمودٌ لم يُقرأ */
export function equivalent(next: any, orig: any, cast?: Cast): boolean {
  if (orig === undefined) return false
  if (next === orig) return true
  if (next === null) return false
  switch (cast) {
    case 'date': return orig !== null && String(next).slice(0, 10) === String(orig).slice(0, 10)
    case 'datetime': return orig !== null && String(next).slice(0, 19) === String(orig).slice(0, 19)
    case 'dec3': return dec3(next) === dec3(orig)
    case 'bool': return orig !== null && Boolean(next) === Boolean(orig)
    case 'int': return orig !== null && Math.trunc(num(next)) === Math.trunc(num(orig))
    case 'json': return orig !== null && JSON.stringify(next) === JSON.stringify(typeof orig === 'string' ? JSON.parse(orig) : orig)
  }
  return numeric(next) && numeric(orig) && text(next) === text(orig)
}

/** Translator::makeReplacements — strtr: الأطولُ أوّلًا وبلا إعادة مسحٍ لما استُبدل */
export function translate(line: string, replace: Record<string, string | number | null>): string {
  const map = new Map<string, string>()
  const ucfirst = (s: string) => { const [h = '', ...t] = [...s]; return h.toUpperCase() + t.join('') }
  for (const [k, raw] of Object.entries(replace)) {
    const v = raw === null ? '' : String(raw)
    map.set(':' + ucfirst(k), ucfirst(v)); map.set(':' + k.toUpperCase(), v.toUpperCase()); map.set(':' + k, v)
  }
  if (!map.size) return line
  const keys = [...map.keys()].sort((a, b) => b.length - a.length).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  return line.replace(new RegExp(keys.join('|'), 'g'), (m) => map.get(m)!)
}
/** وسومُ Symfony (‎<fg=…>‎، ‎<info>‎) تُنزع حين لا ألوان */
const plain = (s: string) => s.replace(/<\/?(?:(?:fg|bg|options|href)=[^>]*|info|error|comment|question)?>/g, '')

/** يشغّل عمل أمرٍ على اتّصالٍ وحده، ثمّ يُغلق كلّ شيء. يعيد رمز الخروج */
export async function withCtx(fn: (x: Ctx) => Promise<number>, write: (s: string) => void = (s) => void process.stdout.write(s)): Promise<number> {
  const c = await db.connect()
  const x = new Ctx(c, env('APP_LOCALE', 'en')!, write)
  try { return await fn(x) } finally { await x.flush(); c.release() }
}
export { now, db }
