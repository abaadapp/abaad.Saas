/**
 * أتمتةُ أحداث واتساب — «اختر بنفسك»: ماذا وقع في القسم الذي اختاره التاجر؟ قراءةٌ وحدها كسائر detect.ts، بعد أن كُتب السجلُّ وثبت.
 *
 * ‎created‎ سجلٌّ وُلد بعد النشر. ‎becomes‎ سجلٌّ صارت شروطُه كلُّها صحيحةً ولم تكن. ‎changed‎ حقلٌ تبدّلت قيمتُه. ‎date‎ تاريخٌ في السجلّ بعد أيّامٍ أو قبلها.
 * و«كانت» تُعرف بعلامةٍ لكلّ سجلّ (‎whatsapp_flow_marks‎، نوعُها ‎c<الأتمتة>‎)، تبدأ من حال النظام ساعةَ النشر بصمت.
 */
import type { Ctx } from '../console/ctx.js'
import { addDays, type DateTime, day, stamp } from '../console/clock.js'
import { type Found, LOOKBACK_MINUTES } from './detect.js'
import { condition, type Custom, LIMIT, personId, type Source, SOURCES } from './sources.js'

type Row = Record<string, any>
type Q = { q: (sql: string, args?: unknown[]) => Promise<Row[]> }
const IMPORTED = 3
const each = (c: Custom) => (c.to === 'numbers' ? c.numbers.length : 1)
const kindOf = (id: unknown) => `c${id}`

/** القيمُ كلُّها والاسمُ والهاتف. الفرعُ باسمه لا برقمه */
function columns(s: Source): string {
  const own = Object.entries(s.fields).map(([k, v]) => `${v.kind === 'branch' ? `(select b.name from branches b where b.id = ${v.sql} and b.business_id = r.business_id)` : v.kind === 'bool' ? `(${v.sql})` : `(${v.sql})::text`} as "v_${k}"`)
  const p = s.person
  return [`r.id, r.created_at as born, ${s.title} as title`, ...own, p ? `${p.name} as p_name, ${p.phone} as p_phone` : 'null as p_name, null as p_phone', p?.customer ? `${p.name === 'r.name' ? 'r.id' : 'c.id'} as p_id, ${p.name === 'r.name' ? 'r.language' : 'c.language'} as p_language` : 'null as p_id, null as p_language'].join(', ')
}
const base = (s: Source) => `from ${s.from}`
/** سجلّاتُ المتجر. وما يُراسَل صاحبُه ولا صاحبَ له (بيعٌ لعابر) ليس منها */
const mine = (s: Source, c: Custom) => `r.business_id = $1${s.where ? ` and ${s.where}` : ''}${c.to === 'person' ? ` and ${personId(s)} is not null` : ''}`
const found = (c: Custom, r: Row, key: string, at: string): Found => ({
  key: `${c.source}:${r.id}:${key}`, at, customer_id: r.p_id === null ? null : Number(r.p_id), name: r.p_name, phone: r.p_phone, language: r.p_language, label: r.title === null ? null : String(r.title), ref: 'custom', id: Number(r.id),
  values: Object.fromEntries(Object.keys(SOURCES[c.source].fields).map((k) => [k, r[`v_${k}`]])), test: {},
})
/** حالُ السجلّ في كلمة: «1» والشروطُ صحيحة، أو بصمةُ قيمة الحقل المراقَب */
const stateOf = (s: Source, c: Custom, args: unknown[]) => (c.trigger === 'becomes' ? `case when ${condition(s, c.rules, args)} then '1' else '0' end` : `md5(coalesce((${s.fields[c.field!].sql})::text, ''))`)

/** خطُّ البداية: ما هو صحيحٌ الآن معروف، فلا يُراسَل عنه. وفي جدولٍ كبيرٍ يُعلَّم أحدثُه، وما تحته قديمٌ يُعلَّم بصمتٍ يومَ يُمسّ */
export async function start(x: Q, f: Row, c: Custom, now: DateTime): Promise<void> {
  if (c.trigger !== 'becomes' && c.trigger !== 'changed') return
  const s = SOURCES[c.source], args: unknown[] = [f.business_id, kindOf(f.id), stamp(now), LIMIT.baseline], state = stateOf(s, c, args)
  await x.q('delete from whatsapp_flow_marks where business_id = $1 and kind = $2', [f.business_id, kindOf(f.id)])
  const [{ low }] = await x.q(`select coalesce((select r.id ${base(s)} where ${mine(s, c)} order by r.id desc offset $2 limit 1), 0) as low`, [f.business_id, LIMIT.baseline])
  await x.q(`insert into whatsapp_flow_marks (business_id, kind, subject_id, value, updated_at) select $1, $2, id, state, $3 from (select r.id, ${state} as state ${base(s)} where ${mine(s, c)} order by r.id desc limit $4) t ${c.trigger === 'becomes' ? "where state = '1'" : ''}`, args)
  await x.q("insert into whatsapp_flow_marks (business_id, kind, subject_id, value, updated_at) values ($1, $2, 0, $3, $4)", [f.business_id, kindOf(f.id), String(low), stamp(now)])
}
/** ما وقع منذ آخر دقيقة. و‎burst‎: أكثرُ ممّا يفعله يومُ عمل. يُسأل داخل معاملةٍ تكتب ما وُجد */
export async function watched(x: Ctx, f: Row, c: Custom, now: DateTime, from: string): Promise<{ found: Found[]; burst: boolean }> {
  const s = SOURCES[c.source], bid = f.business_id, low = stamp(now.minus({ minutes: LOOKBACK_MINUTES }))
  // السقفُ على الرسائل لا السجلّات: سجلٌّ إلى خمسة أرقامٍ خمسُ رسائل
  const cut = (all: Found[]) => ({ found: all, burst: all.length * each(c) > LIMIT.burst })
  if (c.trigger === 'created') {
    const args: unknown[] = [bid, from], table = s.from.split(' ', 1)[0], born = s.born?.at ?? 'r.created_at', alone = s.imported ? `and (select count(*) from ${table} o where o.business_id = $1 and o.created_at = r.created_at) <= ${IMPORTED}` : ''
    // ما كُتب قديمًا قد يصدر اليوم: لا يُقطع بمعرّفه
    args.push(s.born ? 0 : Number((await x.one(`select id from ${table} where created_at < $1 order by id desc offset 50 limit 1`, [from]))?.id ?? 0), f.id, c.to === 'numbers' ? `>${c.numbers[0]}` : '')
    // وما كُتب له سطرٌ من قبل ليس جديدًا: الساعةُ كلُّها تُقرأ كلَّ دقيقة، والسقفُ على ما جدّ
    const fresh = `not exists (select 1 from whatsapp_flow_runs w where w.flow_id = $4 and w.source_key = '${c.source}:' || r.id || ':new' || $5::text)`
    return cut((await x.q(`select ${columns(s)}, ${born} as since ${base(s)} where ${mine(s, c)} and ${s.born?.where ?? 'true'} and ${born} >= $2 and r.id > $3 and ${fresh} ${alone} and ${condition(s, c.rules, args)} order by r.id limit ${LIMIT.burst + 1}`, args)).map((r) => found(c, r, 'new', r.since)))
  }
  const last = await x.one('select value, updated_at from whatsapp_flow_marks where business_id = $1 and kind = $2 and subject_id = 0', [bid, kindOf(f.id)])
  // غبنا أكثرَ ممّا نرى إلى الوراء (مفتاحٌ أُغلق، أو خادمٌ توقّف): لا يُعرف متى تبدّل ما تبدّل. يُبدأ من الحال الآن بصمت
  if (!last || last.updated_at < low) { await start(x, f, c, now); return { found: [], burst: false } }
  const args: unknown[] = [bid, kindOf(f.id)], state = stateOf(s, c, args), pass = c.trigger === 'changed' ? condition(s, c.rules, args) : 'true'
  const touched = s.big ? `and r.updated_at >= $${args.push(low)}` : ''
  const moved = await x.q(`select * from (select ${columns(s)}, ${state} as state, ${pass} as pass, m.value as was ${base(s)} left join whatsapp_flow_marks m on m.business_id = $1 and m.kind = $2 and m.subject_id = r.id where ${mine(s, c)} ${touched}) t
    where state is distinct from ${c.trigger === 'becomes' ? "coalesce(was, '0')" : 'was'} order by id limit 2000`, args)
  const at = stamp(now)
  if (moved.length) await x.q(`insert into whatsapp_flow_marks (business_id, kind, subject_id, value, updated_at) select $1, $2, id, state, $5 from unnest($3::bigint[], $4::text[]) as t (id, state)
    on conflict (business_id, kind, subject_id) do update set value = excluded.value, updated_at = excluded.updated_at`, [bid, kindOf(f.id), moved.map((r) => r.id), moved.map((r) => r.state), at])
  await x.q('update whatsapp_flow_marks set updated_at = $3 where business_id = $1 and kind = $2 and subject_id = 0', [bid, kindOf(f.id), at])
  const floor = Number(last.value)
  return cut(moved.filter((r) => (c.trigger === 'becomes' ? r.state === '1' && (r.was !== null || Number(r.id) > floor) : r.was !== null && r.pass)).map((r) => found(c, r, `${c.trigger}:${at}`, at)))
}
/** تاريخٌ بعد ‎days‎ يومًا (وبالسالب: مضى عليه) */
export async function dated(x: Ctx, f: Row, c: Custom, now: DateTime, at: string): Promise<{ found: Found[]; burst: boolean }> {
  const s = SOURCES[c.source], the = day(addDays(now, Number(f.timing.days ?? 0))), args: unknown[] = [f.business_id, the]
  const all = (await x.q(`select ${columns(s)} ${base(s)} where ${mine(s, c)} and (${s.fields[c.field!].sql})::date = $2::date and ${condition(s, c.rules, args)} order by r.id limit ${LIMIT.daily + 1}`, args)).map((r) => found(c, r, `${c.field}:${the}:${f.timing.days ?? 0}`, at))
  return { found: all, burst: all.length * each(c) > LIMIT.daily }
}
/** أما زال كما كان ساعةَ كُتب؟ — حُذف السجلّ، أو لم تعد شروطُه صحيحة، قبل أن يحلّ وقتُ رسالته */
export async function holds(x: Ctx, r: Row, c: Custom): Promise<boolean> {
  const s = SOURCES[c.source], args: unknown[] = [r.business_id, r.facts.id]
  return (await x.one(`select 1 ${base(s)} where ${mine(s, c)} and r.id = $2 and ${condition(s, c.rules, args)}`, args)) !== null
}
