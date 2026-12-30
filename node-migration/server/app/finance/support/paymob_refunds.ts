/**
 * سجلُّ استرجاعات Paymob: ما قالت البوّابةُ إنّها ردّته، عمليّةً عمليّة، منسوبًا إلى دفعته الأصل.
 * حالُ الردّ عند Paymob هنا وحدها. ما فعله المتجرُ بطلبه أو فاتورته يُقرأ من الدفتر (paymob_position.ts) ولا يُكتب من هنا شيءٌ فيه:
 * لا مبيعات ولا ضريبة ولا مخزون ولا قيد.
 *
 * السجلُّ مشتقٌّ ممّا يحفظه الإشعارُ الموقَّع أصلًا (gateway_returns للموقع، وmeta للرابط)، فالمكرّرُ والمتأخّرُ والمقلوبُ ترتيبُه كلُّها
 * تنتهي إلى الصفوف نفسِها. ويزيد عليه شيئًا واحدًا لا يُحفظ هناك: أيُّ عمليّةٍ رُدّت، إن سمّاها الإشعار.
 */
import { env, num, type Row } from '../../console/ctx.js'
import { parse, stamp } from '../../console/clock.js'
import { round3 } from '../../t3/money.js'

/**
 * مفاتيحُ المراحل: مطفأةٌ ما لم تُكتب. القيمةُ `all` لكلّ المتاجر، أو أرقامُ متاجرَ للتجربة «12,45».
 * و«1» رقمُ متجرٍ لا «نعم»: لا يُفتح للجميع إلّا بالكلمة.
 */
export const LOG = 'PAYMOB_REFUND_LOG'
/** الاسترجاعُ سطرًا في التسوية، والصافي صفرًا أو سالبًا، ومقارنةُ كشف Paymob */
export const SETTLE = 'PAYMOB_REFUND_SETTLE'
/** صافي التسوية يُطابَق بسطر كشف البنك */
export const BANK_MATCH = 'PAYMOB_BANK_MATCH'
/** ردُّ جزءٍ من تحصيل رابط الدفع */
export const PARTIAL = 'PAYMOB_PARTIAL_COLLECT'
/** المعالجةُ المحاسبيّة: يُثبت الاسترجاعُ حين يُعرف، ثمّ يُقرَّر دينًا أو تخفيضَ بيعٍ أو تعويضًا؛ ومعه المردوداتُ في التقارير ورصيدُ Paymob السالب في الميزانية */
export const ENTRY = 'PAYMOB_REFUND_ENTRY'
/** ضريبةُ رسوم Paymob في «ضريبة المدخلات»: بفاتورتها الضريبيّة وتاريخها وتأكيدِ التاجر المسجَّل أنّ له خصمَها */
export const FEE_TAX = 'PAYMOB_FEE_TAX'
export function enabled(key: string, bid: number): boolean {
  // كلُّ مرحلةٍ تقف على السجلّ: لا تُفتح بلا فتحه
  if (key !== LOG && !enabled(LOG, bid)) return false
  // والردُّ الجزئيّ وضريبةُ الرسوم يقفان على سطر الاسترجاع في التسوية
  if ((key === PARTIAL || key === FEE_TAX || key === ENTRY) && !enabled(SETTLE, bid)) return false
  const said = (env(key) ?? '').toLowerCase().split(',').map((v) => v.trim())
  return said.includes('all') || said.includes(String(bid))
}
export const anywhere = (key: string): boolean => (env(key) ?? '').trim() !== ''

export type Of = 'intent' | 'link'
/** refund عمليّةُ ردٍّ بمبلغها · void أُلغيت كلُّها · marked وُسمت الدفعةُ «مستردّة» بلا مبلغ · other ردُّ محاولةٍ أخرى على المرجع نفسه لا هذه الدفعة · unsure رابطٌ دُفع مرّتين ولا يُعرف أيُّهما رُدّ */
export type Kind = 'refund' | 'void' | 'marked' | 'other' | 'unsure'
export type Refund = { id: string; kind: Kind; amount: number | null; at: string | null }
type Query = { q: (sql: string, values?: any[]) => Promise<Row[]> }

const json = (v: unknown): Row => ((typeof v === 'string' ? JSON.parse(v) : v) as Row | null | undefined) ?? {}
const list = (v: unknown): string[] => Object.values(json(v ?? null)).map(String)
const THREE = ['OMR', 'KWD', 'BHD', 'JOD', 'TND', 'LYD', 'IQD']
const major = (minor: unknown, currency: string) => round3(Math.trunc(num(minor)) / (THREE.includes(String(currency).toUpperCase()) ? 1000 : 100))
const table = (of: Of) => (of === 'intent' ? 'store_payment_intents' : 'customer_payment_links')
export const column = (of: Of) => (of === 'intent' ? 'store_payment_intent_id' : 'customer_payment_link_id')

/** ما يقوله صفُّ الدفعة عن استرجاعاتها */
export function told(of: Of, p: Row): Refund[] {
  const own = p.provider_transaction_id === null ? null : String(p.provider_transaction_id), whole = round3(num(p.amount)), out: Refund[] = []
  // وسمٌ على عمليّةٍ ليست الدفعةَ المسجَّلة: محاولةٌ أخرى
  const mark = (id: string, kind: string): Refund => id !== own ? { id, kind: 'other', amount: null, at: null } : kind === 'voided' ? { id, kind: 'void', amount: whole, at: null } : { id, kind: 'marked', amount: null, at: null }
  if (of === 'intent') {
    for (const [id, e] of Object.entries(json(p.gateway_returns)) as [string, Row][]) {
      if (e?.kind === 'child' || e?.kind === 'earlier') out.push({ id, kind: e.kind === 'child' ? 'refund' : 'other', amount: num(e.cents) > 0 ? major(e.cents, p.currency) : null, at: e.at || null })
      else if (e?.kind === 'refunded' || e?.kind === 'voided') out.push(mark(id, e.kind))
    }
    return out
  }
  const meta = json(p.meta)
  for (const [id, cents] of Object.entries(json(meta.provider_refunds ?? null))) out.push({ id, kind: 'refund', amount: major(cents, p.currency), at: null })
  if (meta.provider_refund && own !== null) out.push(mark(own, meta.provider_refund))
  for (const [id, kind] of Object.entries(json(meta.refunded_before_payment ?? null))) if (id !== own) out.push(mark(id, String(kind)))
  return out
}
/** أوُضعت أعمدةُ المرحلة الثانية (up2.sql)؟ يُسأل للقراءة لا للسلوك: من أطفأ المفتاحَ بعد أن سوّى به يبقى حسابُه صحيحًا */
let second = false
export async function widened(x: Query): Promise<boolean> {
  second ||= (await x.q("select 1 from information_schema.columns where table_schema = current_schema() and table_name = 'paymob_settlement_items' and column_name = 'paymob_refund_id'")).length > 0
  return second
}
/** أوُضعت أعمدةُ المعالجة المحاسبيّة (up3.sql)؟ للقراءة كذلك */
let third = false
export async function thirdShape(x: Query): Promise<boolean> {
  third ||= (await x.q("select 1 from information_schema.columns where table_schema = current_schema() and table_name = 'paymob_settlements' and column_name = 'fee_tax_deductible'")).length > 0
  return third
}
/** ما يُخصم من التسوية: عمليّاتُ الردّ، أو الإلغاءُ كلُّه حين لا عمليّةَ ردّ. SQL على `r` */
const widenedAndTaken = async (x: Query, id: number) => (await widened(x)) && (await x.q('select 1 from paymob_settlement_items where paymob_refund_id = $1', [id])).length > 0
export const COUNTED = `(r.kind = 'refund' or (r.kind = 'void' and not exists (select 1 from paymob_refunds o where o.kind = 'refund' and (o.store_payment_intent_id = r.store_payment_intent_id or o.customer_payment_link_id = r.customer_payment_link_id))))`
/**
 * ما بقي ليُخصم من استرجاعات دفعةِ `r`: المردودُ، ناقصًا ما خُصم في سطر استرجاعٍ منها، وناقصًا ما خُصم ضمن صافي الدفعة نفسِها
 * (دفعةٌ سُوّيت بما بقي منها قبل أن يصل إشعارُ ردّها). الفهرسُ الفريد يمنع السطرَ مرّتين، وهذا يمنع المبلغَ مرّتين. SQL على `r`، والتسويةُ الملغاةُ لا تُحسب
 */
const SAME = (o: string) => `(${o}.store_payment_intent_id = r.store_payment_intent_id or ${o}.customer_payment_link_id = r.customer_payment_link_id)`
export const LEFT = `(
  coalesce((select sum(o.amount) from paymob_refunds o where o.kind = 'refund' and ${SAME('o')}), (select max(o.amount) from paymob_refunds o where o.kind = 'void' and ${SAME('o')}), 0)
  + coalesce((select sum(i.amount) from paymob_settlement_items i join paymob_refunds o on o.id = i.paymob_refund_id join paymob_settlements t on t.id = i.paymob_settlement_id where t.status <> 'cancelled' and ${SAME('o')}), 0)
  - coalesce((select sum(greatest(p.amount - i.amount, 0)) from paymob_settlement_items i join (select id as intent, null::bigint as link, amount from store_payment_intents union all select null, id, amount from customer_payment_links) p on p.intent = i.store_payment_intent_id or p.link = i.customer_payment_link_id
      where i.store_payment_intent_id = r.store_payment_intent_id or i.customer_payment_link_id = r.customer_payment_link_id), 0))`
/** أيُعرض `r` ليُخصم؟ ما خُصم ضمن صافي الدفعة يُحسب من أقدم استرجاعاتها، فلا يُعرض إلّا ما بقي بعدها. SQL على `r` */
export const OFFERED = `(${LEFT} >= coalesce((select sum(o.amount) from paymob_refunds o where o.kind = r.kind and o.id >= r.id and ${SAME('o')}
  and not exists (select 1 from paymob_settlement_items i join paymob_settlements t on t.id = i.paymob_settlement_id where i.paymob_refund_id = o.id and t.status <> 'cancelled')), 0) - 0.0005)`
/** ما رُدّ من الدفعة: مجموعُ عمليّات الردّ، أو كلُّها إن أُلغيت، أو null حين لا يُعرف: قالت Paymob «مستردّة» ولم تقل كم، أو لا يُعرف أيُّ دفعةٍ رُدّت */
export function returned(rows: { kind: string; amount: unknown }[]): number | null {
  if (rows.some((r) => r.kind === 'unsure')) return null
  const back = round3(rows.filter((r) => r.kind === 'refund').reduce((t, r) => t + num(r.amount), 0))
  if (back > 0) return back
  const all = rows.find((r) => r.kind === 'void')
  if (all) return round3(num(all.amount))
  return rows.some((r) => r.kind === 'marked') ? null : 0
}

const time = (v: string | null): string | null => {
  try { return v ? stamp(parse(v)) : null } catch { return null }
}
/** من أيّ دفعةٍ رُدّ؟ حين يسمّيها الإشعارُ (parent_transaction) — يُنادى بعد أن ثبت توقيعُه */
export type Notice = { id: string; parent: string | null; at: string | null }

/** يكتب للدفعة ما قالته عن استرجاعاتها. يُعاد بلا أثر. ويعيد كم صفًّا أُضيف أو صُحّح */
export async function register(x: Query, of: Of, id: number, source: 'notice' | 'backfill', notice?: Notice): Promise<number> {
  const [p] = await x.q(`select * from ${table(of)} where id = $1`, [id])
  if (!p) return 0
  const own = p.provider_transaction_id === null ? null : String(p.provider_transaction_id), extra = of === 'link' ? list(json(p.meta).extra_transactions) : []
  let wrote = 0
  for (const r of told(of, p)) {
    const seen = notice?.id === r.id ? notice : undefined
    const [had] = await x.q(`select id, provider_transaction_id as parent, source, ${column(of)} as mine from paymob_refunds where business_id = $1 and provider_refund_id = $2`, [p.business_id, r.id])
    if (had && Number(had.mine) !== Number(id)) {
      // كُتب بيده على دفعةٍ أخرى: الإشعارُ الموقَّعُ أصدق. وما خُصم في تسويةٍ لا يُنقل من تحتها
      const moved = had.source === 'manual' && !(await widenedAndTaken(x, had.id))
      if (!moved) throw new Error(`paymob: refund ${r.id} is already recorded on another payment`)
      const other = column(of === 'intent' ? 'link' : 'intent')
      await x.q(`update paymob_refunds set ${other} = null, ${column(of)} = $2, provider_transaction_id = null where id = $1`, [had.id, id])
      had.parent = null
    }
    const parent = seen?.parent ?? (had?.parent as string | null | undefined) ?? null
    let kind = r.kind, from = parent ?? (r.kind === 'other' ? null : own)
    // رابطٌ دُفع مرّتين: ردُّ الدفعة الثانية ليس ردًّا لما سُجّل، وما لا يُعرف أصلُه يُقال «غيرُ مؤكّد» ولا يُخمَّن
    if (kind === 'refund' && extra.length) {
      if (parent === null) { kind = 'unsure'; from = null } else if (extra.includes(parent)) kind = 'other'
    }
    const rows = await x.q(
      `insert into paymob_refunds as t (business_id, ${column(of)}, provider_refund_id, provider_transaction_id, kind, amount, currency, refunded_at, source, created_at, updated_at)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $10)
       on conflict (business_id, provider_refund_id) do update set provider_transaction_id = excluded.provider_transaction_id, kind = excluded.kind,
         amount = coalesce(excluded.amount, t.amount), refunded_at = coalesce(t.refunded_at, excluded.refunded_at), updated_at = excluded.updated_at
       where t.${column(of)} = $2 and (t.provider_transaction_id, t.kind, t.amount, t.refunded_at) is distinct from
         (excluded.provider_transaction_id, excluded.kind, coalesce(excluded.amount, t.amount), coalesce(t.refunded_at, excluded.refunded_at))
       returning id`,
      [p.business_id, id, r.id, from, kind, r.amount, p.currency, time(seen?.at ?? r.at), source, stamp()]
    )
    wrote += rows.length
  }
  return wrote
}
/** دفعاتٌ قالت Paymob إنّ منها ردًّا: ما يُبنى منه السجلّ */
export const SPOKEN = {
  intent: `p.gateway_returns is not null and p.gateway_returns::jsonb - 'payment' not in ('{}'::jsonb, '[]'::jsonb)`,
  link: `p.meta is not null and (p.meta::jsonb ? 'provider_refund' or p.meta::jsonb ? 'provider_refunds' or p.meta::jsonb ? 'refunded_before_payment')`,
}
/** ما وصل ولم يُكتب في السجلّ: يُقال على الشاشة ولا يُخفى */
export async function behind(x: Query, bid: number): Promise<number> {
  const rows = await x.q(
    ['intent', 'link'].map((of) => `select p.id from ${table(of as Of)} p where p.business_id = $1 and ${SPOKEN[of as Of]} and not exists (select 1 from paymob_refunds r where r.${column(of as Of)} = p.id)`).join(' union all '),
    [bid]
  )
  return rows.length
}
