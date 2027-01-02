/** أتمتةُ أحداث واتساب — ما يصنعه التاجر: إنشاءٌ وتعديلٌ ونشرٌ وإيقافٌ وحذفٌ وسجلّ. كلُّ استعلامٍ مقيّدٌ بالمتجر */
import { randomBytes } from 'node:crypto'
import type { Ctx as Command } from '../console/ctx.js'
import { now, parse, stamp } from '../console/clock.js'
import { transaction } from '../settings/rows.js'
import { rows, type Row } from '../website/base.js'
import { CLOSED, type Condition, EVENTS, FULFILLMENT, GROUPS, type Lang, LIMITS, RECIPES, VARIABLES } from './catalog.js'
import { BASELINE, baselineArgs, isStatus } from './detect.js'
import { type Engine, type Line, type Notice } from './engine.js'
import { alwaysMarketing, readFlow, templateState } from './run.js'
import { fingerprint, META_LANGUAGE, problem, template, wordsOf } from './text.js'
import { type Account, accounts, fresh, keyOf, stateOf, whyOf } from './templates.js'
import { type Custom, LIMIT, marketingAlways, OPS, reachesCustomer, type Rule, SOURCES, TRIGGERS, variablesOf } from './sources.js'
import { start } from './watch.js'

/** ما رُدّ من مدخلات التاجر: الحقلُ وجملتُه (تُترجم عند الباب) */
export class Refused extends Error {
  constructor(readonly field: string, message: string, readonly replace: Record<string, string | number> = {}) { super(message) }
}
const LANGS: Lang[] = ['ar', 'en'], NOT_ASKED = 'قيمة غير مقبولة.'
const obj = (v: unknown): Record<string, unknown> => (v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {})
const text = (v: unknown, max: number): string => (typeof v === 'string' ? [...v.trim()].slice(0, max).join('') : '')
const given = (v: unknown): boolean => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length)
function whole(v: unknown, min: number, max: number, field: string, label: string): number {
  const n = typeof v === 'string' && /^\d{1,9}$/.test(v.trim()) ? Number(v) : v
  if (typeof n !== 'number' || !Number.isInteger(n) || n < min || n > max) throw new Refused(field, ':label بين :min و:max.', { label, min, max })
  return n
}
function money(v: unknown, field: string): number {
  const n = typeof v === 'string' && /^\d{1,7}(\.\d{1,3})?$/.test(v.trim()) ? Number(v) : v
  if (typeof n !== 'number' || !Number.isFinite(n) || n < 0 || n > LIMITS.total) throw new Refused(field, 'اكتب مبلغًا صحيحًا.')
  return n
}
/** الشروطُ التي يعرفها الحدث وحدها، وما عداها يسقط */
async function conditionsOf(bid: number, event: string, raw: unknown): Promise<Row> {
  const c = obj(raw), out: Row = {}, has = (k: Condition) => EVENTS[event].conditions.includes(k) && given(c[k])
  if (has('statuses')) { if (!Array.isArray(c.statuses) || !c.statuses.every(isStatus)) throw new Refused('conditions.statuses', NOT_ASKED); out.statuses = [...new Set(c.statuses)] }
  if (has('branches')) {
    const ids = Array.isArray(c.branches) ? [...new Set(c.branches.map(Number))].filter((n) => Number.isSafeInteger(n) && n > 0).slice(0, 200) : []
    const mine = (await rows('select id from branches where business_id = $1 and id = any($2::bigint[]) and deleted_at is null order by id', [bid, ids])).map((r) => Number(r.id))
    if (!mine.length || mine.length !== ids.length) throw new Refused('conditions.branches', 'اختر فرعًا من فروعك.')
    out.branches = mine
  }
  if (has('fulfillment')) { if (!(FULFILLMENT as readonly unknown[]).includes(c.fulfillment)) throw new Refused('conditions.fulfillment', NOT_ASKED); out.fulfillment = c.fulfillment }
  if (has('payment')) { if (!['paid', 'unpaid'].includes(c.payment as string)) throw new Refused('conditions.payment', NOT_ASKED); out.payment = c.payment }
  if (has('language')) { if (!LANGS.includes(c.language as Lang)) throw new Refused('conditions.language', NOT_ASKED); out.language = c.language }
  if (has('min_total')) out.min_total = money(c.min_total, 'conditions.min_total')
  if (has('max_total')) out.max_total = money(c.max_total, 'conditions.max_total')
  if (out.min_total !== undefined && out.max_total !== undefined && out.min_total > out.max_total) throw new Refused('conditions.max_total', 'الحد الأعلى أقل من الأدنى.')
  if (has('threshold')) out.threshold = whole(c.threshold, 1, 1000000, 'conditions.threshold', 'عدد النقاط')
  return out
}
const pick = <T extends string>(v: unknown, of: object, field: string, says: string): T => { if (typeof v !== 'string' || !Object.hasOwn(of, v)) throw new Refused(field, says); return v as T }
/** «اختر بنفسك»: كلُّ مفتاحٍ من قائمة sources.ts، وكلُّ قيمةٍ على نوع حقلها. وما لا يخصّ الاختيارَ يسقط */
async function customOf(e: Engine, bid: number, raw: unknown): Promise<Custom> {
  const c = obj(raw), source = pick<string>(c.source, SOURCES, 'conditions.source', 'اختر القسم.'), s = SOURCES[source], trigger = pick<Custom['trigger']>(c.trigger, TRIGGERS, 'conditions.trigger', 'اختر ما الذي يحدث.')
  const out: Custom = { source, trigger, rules: [], to: c.to === 'person' && s.person ? 'person' : 'numbers', numbers: [] }
  if (trigger === 'changed' || trigger === 'date') {
    out.field = pick(c.field, s.fields, 'conditions.field', trigger === 'date' ? 'اختر التاريخ.' : 'اختر الحقل الذي تتغيّر قيمته.')
    if (trigger === 'date' && !['date', 'datetime'].includes(s.fields[out.field].kind)) throw new Refused('conditions.field', 'اختر التاريخ.')
  }
  const rules = Array.isArray(c.rules) ? c.rules : []
  if (rules.length > LIMIT.rules) throw new Refused('conditions.rules', ':label بين :min و:max.', { label: 'عدد الشروط', min: 0, max: LIMIT.rules })
  for (const one of rules) {
    const r = obj(one), field = pick<string>(r.field, s.fields, 'conditions.rules', 'أكمل الشرط أو احذفه.'), kind = s.fields[field].kind, op = r.op as string, bad = () => new Refused('conditions.rules', 'أكمل الشرط أو احذفه.')
    if (!OPS[kind].includes(op)) throw bad()
    const rule: Rule = { field, op }
    if (['is', 'not', 'has'].includes(op)) { rule.value = text(r.value, 120); if (!rule.value) throw bad() }
    if (['gte', 'lte', 'eq'].includes(op)) { const n = typeof r.value === 'string' && /^-?\d{1,9}(\.\d{1,3})?$/.test(r.value.trim()) ? Number(r.value) : r.value; if (typeof n !== 'number' || !Number.isFinite(n) || Math.abs(n) > 999999999) throw new Refused('conditions.rules', 'اكتب رقمًا صحيحًا في الشرط.'); rule.value = n }
    if (['in', 'out'].includes(op)) {
      const list = Array.isArray(r.value) ? [...new Set(r.value)].slice(0, 200) : []; if (!list.length) throw bad()
      if (kind === 'choice') { if (!list.every((v) => typeof v === 'string' && Object.hasOwn(s.fields[field].choices!, v))) throw bad(); rule.value = list as string[] } else {
        const ids = list.map(Number).filter((n) => Number.isSafeInteger(n) && n > 0), own = (await rows('select id from branches where business_id = $1 and id = any($2::bigint[]) and deleted_at is null order by id', [bid, ids])).map((b) => Number(b.id))
        if (own.length !== list.length) throw new Refused('conditions.rules', 'اختر فرعًا من فروعك.'); rule.value = own
      }
    }
    out.rules.push(rule)
  }
  if (out.to === 'numbers') {
    const list = (Array.isArray(c.numbers) ? c.numbers : []).filter((v) => typeof v === 'string' && v.trim() !== ''), good = list.map((v) => e.phone(v))
    if (good.some((v) => !v)) throw new Refused('conditions.numbers', 'رقم غير صحيح — اكتبه مع رمز الدولة.')
    if (good.length > LIMIT.numbers) throw new Refused('conditions.numbers', ':label بين :min و:max.', { label: 'عدد الأرقام', min: 1, max: LIMIT.numbers })
    out.numbers = [...new Set(good as string[])]
  }
  return out
}
function timingOf(event: string, raw: unknown, conditions?: Row): Row { // الأيّامُ قبل الساعة: بها يُعرف أتسويقٌ هي
  const t = obj(raw)
  if (event === 'custom') {
    if (conditions!.trigger !== 'date') return { delay_minutes: given(t.delay_minutes) ? whole(t.delay_minutes, 0, LIMITS.delay, 'timing.delay_minutes', 'دقائق التأخير') : 0 }
    const n = typeof t.days === 'string' && /^-?\d{1,3}$/.test(t.days.trim()) ? Number(t.days) : (t.days ?? 0)
    if (typeof n !== 'number' || !Number.isInteger(n) || Math.abs(n) > LIMIT.days) throw new Refused('timing.days', ':label بين :min و:max.', { label: 'عدد الأيام', min: 0, max: LIMIT.days })
    const loud = marketingAlways(conditions as Custom, n)
    return { hour: given(t.hour) ? whole(t.hour, loud ? 8 : 0, loud ? 21 : 23, 'timing.hour', 'ساعة الإرسال') : 10, days: n }
  }
  const e = EVENTS[event]
  if (e.clock === 'after') return { delay_minutes: given(t.delay_minutes) ? whole(t.delay_minutes, 0, LIMITS.delay, 'timing.delay_minutes', 'دقائق التأخير') : 0 }
  if (e.clock === 'before') return { before_minutes: given(t.before_minutes) ? whole(t.before_minutes, LIMITS.before.min, LIMITS.before.max, 'timing.before_minutes', 'دقائق التذكير') : 120 }
  // التسويقُ لا يخرج ليلًا، فلا تُختار له ساعةٌ لا يخرج فيها
  const hour = given(t.hour) ? whole(t.hour, e.marketing ? 8 : 0, e.marketing ? 21 : 23, 'timing.hour', 'ساعة الإرسال') : 10
  return { hour, ...(e.days ? { days: given(t.days) ? whole(t.days, e.days.min, e.days.max, 'timing.days', 'عدد الأيام') : e.days.default } : {}) }
}
async function clean(e: Engine, bid: number, body: Record<string, unknown>): Promise<Row> {
  const name = text(body.name, LIMITS.name), event = body.event as string
  if (!name) throw new Refused('name', 'اكتب اسم الأتمتة.')
  if (typeof event !== 'string' || (event !== 'custom' && !Object.hasOwn(EVENTS, event))) throw new Refused('event', 'اختر الحدث.')
  if (given(body.line) && !['api', 'business_app'].includes(body.line as string)) throw new Refused('line', NOT_ASKED)
  const conditions = event === 'custom' ? await customOf(e, bid, body.conditions) : await conditionsOf(bid, event, body.conditions)
  // إلى مورّدٍ أو موظّفٍ أو رقمٍ يخصّ صاحب المتجر: إشعارُ عملٍ لا تسويق
  const may = event !== 'custom' || reachesCustomer(conditions as Custom)
  const timing = timingOf(event, body.timing, conditions as Row)
  const v = {
    name, event, purpose: may && (alwaysMarketing(event, conditions, timing.days) || body.purpose === 'marketing') ? 'marketing' : 'service', line: given(body.line) ? body.line : null,
    conditions: conditions as Row, timing,
    body_ar: typeof body.body_ar === 'string' ? body.body_ar.trim() : '', body_en: typeof body.body_en === 'string' ? body.body_en.trim() : '',
  }
  for (const lang of LANGS) { const why = problem(v[`body_${lang}`], wordsOf(event, conditions)); if (why) throw new Refused(`body_${lang}`, why.text, why.replace) }
  return v
}
/** ما يمنع النشر — وما يمنع الحفظَ ردّه ‎clean‎ */
function publishable(v: Row, consent: boolean): void {
  if (!v.body_ar && !v.body_en) throw new Refused('body_ar', 'اكتب نص الرسالة بلغة واحدة على الأقل.')
  if (v.event === 'board_status' && !v.conditions.statuses) throw new Refused('conditions.statuses', 'اختر حالة واحدة على الأقل.')
  if (v.event === 'points_reached' && !v.conditions.threshold) throw new Refused('conditions.threshold', 'اكتب عدد النقاط الذي تُرسل عنده.')
  if (v.event === 'custom' && v.conditions.trigger === 'becomes' && !v.conditions.rules.length) throw new Refused('conditions.rules', 'أضف شرطًا واحدًا على الأقل.')
  if (v.event === 'custom' && v.conditions.to === 'numbers' && !v.conditions.numbers.length) throw new Refused('conditions.numbers', 'اكتب رقمًا واحدًا على الأقل تصله الرسالة.')
  if (v.purpose === 'marketing' && !consent) throw new Refused('consent', 'أكّد أن عملاءك وافقوا على تلقي رسائلك التسويقية.')
}
export const flowOf = async (bid: number, id: string | number): Promise<Row | null> => { const [f] = /^\d{1,15}$/.test(String(id)) ? await rows('select * from whatsapp_flows where business_id = $1 and id = $2', [bid, id]) : []; return f ? readFlow(f) : null }

// ── القوالبُ عند Meta ──
/** يرسل للمراجعة ما لم يُرسل بنصّه هذا إلى حساب هذا الرقم. ومن بدّل نصَّه يُرسل له قالبٌ جديد: المعتمدُ لا يُعدَّل من تحته */
async function submit(e: Engine, business: any, bid: number, v: Row, line: Line, before: Row): Promise<Row> {
  const out: Row = {}
  for (const lang of LANGS) {
    const body = v[`body_${lang}`]; if (!body) continue
    const kept = templateState({ ...v, templates: before }, lang, line)
    if (kept && !['REJECTED', 'DELETED', 'DISABLED'].includes(kept.status)) { out[lang] = kept; continue }
    const name = `abaad_flow_${bid}_${randomBytes(5).toString('hex')}`, r = await e.submit(line, template(name, body, lang, v.purpose, e.storeName(business, lang), wordsOf(v.event, v.conditions)))
    if (!r.ok) throw new Refused(`body_${lang}`, 'رفض واتساب القالب: :why', { why: r.message ?? r.code ?? '' })
    out[lang] = { name, meta_id: r.id, waba: line.waba, hash: fingerprint(body, v.purpose), status: (r.status ?? 'PENDING').slice(0, 24), category: (r.category ?? (v.purpose === 'marketing' ? 'MARKETING' : 'UTILITY')).slice(0, 20), reason: null, at: stamp() }
  }
  return out
}
/** حالُ قالبٍ كما قالتها Meta — إشعارًا أو قراءة */
function told(t: Row, says: Row): Row {
  const status = stateOf(says.status) ?? t.status, { reason, note } = whyOf(says)
  return { ...t, status, category: says.category ? says.category.toUpperCase().slice(0, 20) : t.category, reason: reason ?? (status === 'REJECTED' ? (t.reason ?? null) : null), note: note ?? (status === t.status ? (t.note ?? null) : null), at: stamp() }
}
const metaLang = (l: string) => LANGS.find((k) => META_LANGUAGE[k] === l.replace('-', '_'))
/** صفُّ الأتمتة مقفلٌ بين قراءة قوالبها وكتابتها: إشعاران للّغتين يصلان معًا ولا يمحو أحدُهما الآخر */
async function amend(id: number, change: (t: Row) => Row): Promise<void> {
  await transaction(async (tx) => {
    const [f] = await rows('select templates from whatsapp_flows where id = $1 for update', [id], tx); if (!f) return
    const was = readFlow({ templates: f.templates }).templates, next = change(was)
    if (JSON.stringify(was) !== JSON.stringify(next)) await tx.query('update whatsapp_flows set templates = $2 where id = $1', [id, JSON.stringify(next)])
  })
}
/** إشعارُ ‎message_template_status_update‎. ‎bid‎ حين يأتي من تطبيق تاجرٍ بعينه: لا يمسّ غيرَه */
export async function templateNotice(waba: string, value: Row, bid: number | null): Promise<void> {
  const name = String(value.message_template_name ?? ''), lang = metaLang(String(value.message_template_language ?? ''))
  if (!waba || !lang || !name.startsWith('abaad_flow_')) return
  // ‎template_category_update‎ يأتي بالفئة وحدها
  const category = value.message_template_category ?? value.new_category
  for (const f of await rows(`select id from whatsapp_flows where templates->$1->>'name' = $2 and templates->$1->>'waba' = $3 and ($4::bigint is null or business_id = $4)`, [lang, name, waba, bid]))
    await amend(Number(f.id), (t) => (t[lang]?.name === name ? { ...t, [lang]: told(t[lang], { ...value, status: value.event, category }) } : t))
}
/** ما جاءت به قراءةُ حسابٍ واحد لأتمتة متجرٍ واحد. ‎since‎ ثواني بدء القراءة: أتمتةٌ نُشرت بعدها لا يُقال إنّ قوالبها حُذفت */
export async function templatesRead(bid: number, waba: string, list: Row[], since: number): Promise<void> {
  const seen = new Map(list.map((t) => [`${t.name}|${t.language}`, t]))
  for (const { id, published_at: at } of await rows("select id, published_at from whatsapp_flows where business_id = $1 and (templates->'ar'->>'waba' = $2 or templates->'en'->>'waba' = $2)", [bid, waba])) await amend(Number(id), (was) => {
    const next = { ...was }, later = at !== null && parse(at).toSeconds() > since
    for (const l of LANGS) if (was[l]?.waba === waba) { const t = seen.get(`${was[l].name}|${META_LANGUAGE[l]}`); if (t || !later) next[l] = told(was[l], t ? { status: t.status, category: t.category, reason: t.rejected_reason } : { status: 'DELETED' }) }
    // قراءةٌ لم تجد جديدًا لا تكتب: الوقتُ وحده ليس تغيّرًا
    return LANGS.some((l) => ['status', 'category', 'reason'].some((k) => was[l]?.[k] !== next[l]?.[k])) ? next : was
  })
}
/** يقرأ حالَ القوالب من Meta لمتجرٍ واحد. الإشعارُ يكفي عادةً؛ وهذه لمن فاته */
export async function refresh(e: Engine, bid: number): Promise<{ ok: boolean }> {
  const flows = (await rows('select id, templates from whatsapp_flows where business_id = $1', [bid])).map(readFlow); let ok = true
  for (const line of await e.lines(bid)) if (flows.some((f) => LANGS.some((l) => f.templates[l]?.waba === line.waba)) && !(await e.read(bid, line))) ok = false
  return { ok }
}
/** كلَّ ساعة: المتاجرُ التي لها قالبٌ تحت المراجعة */
export async function refreshWaiting(x: Command, e: Engine): Promise<number> {
  let n = 0
  // وفي السادسة صباحًا المعتمدةُ أيضًا: قد تعيد Meta تصنيفَها أو توقفها
  const all = now().hour === 6 ? "status = 'published'" : `templates::text ~ '"status":"(PENDING|IN_APPEAL|PAUSED)"'`
  await x.q("delete from whatsapp_flow_marks where kind in ('order', 'prep') and value = any($1) and updated_at < $2", [CLOSED, stamp(now().minus({ days: 30 }))])
  for (const { business_id: bid } of await x.q(`select distinct business_id from whatsapp_flows where ${all} order by 1`)) { if (!(await e.allows(bid))) continue; try { await refresh(e, bid); n++ } catch (err) { x.report(err, { business: bid }) } }
  return n
}

// ── الحفظُ والنشر ──
/** ‎publish‎: يُسأل الرقمُ وقفلُ الفوترة أوّلًا، ثمّ تُرسل القوالب، ثمّ يُكتب. ما رُدّ لا يترك أتمتةً نصفَ منشورة */
export async function save(e: Engine, bid: number, user: number, body: Record<string, unknown>, id: string | null): Promise<{ flow: Row; published: boolean }> {
  const was = id === null ? null : await flowOf(bid, id)
  if (id !== null && !was) throw new Refused('id', 'gone')
  const v = await clean(e, bid, body), publish = body.publish === true
  if (publish) publishable(v, body.consent === true)
  let templates: Row = was?.templates ?? {}
  if (publish) templates = await ready(e, bid, v, templates)
  const at = stamp(), columns = [v.name, v.event, v.purpose, v.line, JSON.stringify(v.conditions), JSON.stringify(v.timing), v.body_ar || null, v.body_en || null, JSON.stringify(templates), publish ? 'published' : 'draft', publish && v.purpose === 'marketing' ? at : null, publish ? at : null, at]
  const flow = await transaction(async (tx) => {
    await tx.query("select pg_advisory_xact_lock(hashtextextended('whatsapp-flows:' || $1::text, 0))", [bid])
    if (!was) { const [{ n }] = await rows('select count(*)::int as n from whatsapp_flows where business_id = $1', [bid], tx); if (n >= LIMITS.flows) throw new Refused('name', 'وصلت إلى :max أتمتة — احذف واحدة قبل أن تضيف غيرها.', { max: LIMITS.flows }) }
    if (publish && v.event === 'board_status') await baseline(tx, bid, was ? Number(was.id) : 0)
    const [f] = was
      ? await rows('update whatsapp_flows set name = $3, event = $4, purpose = $5, line = $6, conditions = $7, timing = $8, body_ar = $9, body_en = $10, templates = $11, status = $12, consent_at = $13, published_at = $14, updated_at = $15, stop_reason = null where business_id = $1 and id = $2 returning *', [bid, was.id, ...columns], tx)
      : await rows('insert into whatsapp_flows (business_id, created_by, name, event, purpose, line, conditions, timing, body_ar, body_en, templates, status, consent_at, published_at, updated_at, created_at) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $15) returning *', [bid, user, ...columns], tx)
    if (!f) throw new Refused('id', 'gone')
    if (was) await release(tx, bid, Number(was.id))
    if (publish && v.event === 'custom') await begin(tx, f)
    return f
  })
  return { flow: readFlow(flow), published: publish }
}
/** ما كان ينتظر كُتب لأتمتةٍ بنصّها وحدثها القديمين: لا يخرج بعد تبديلها ولا بعد إيقافها */
const release = (tx: any, bid: number, id: number): Promise<unknown> => tx.query("update whatsapp_flow_runs set status = 'skipped', reason = 'flow_stopped', updated_at = $3 where business_id = $1 and flow_id = $2 and status = 'waiting'", [bid, id, stamp()])
async function ready(e: Engine, bid: number, v: Row, before: Row): Promise<Row> {
  const business = await e.business(bid), { line, why, free } = await e.sender(business, v.line)
  if (!line || (why && !free)) throw new Refused('publish', why && e.says(why) ? e.says(why)! : !line ? 'اربط رقم متجرك في واتساب أولًا — الأتمتة تخرج من رقمك وحده.' : 'لا يرسل رقم متجرك الآن — راجع حال الربط في إعدادات واتساب.')
  if (free && v.purpose === 'marketing') throw new Refused('publish', 'العروض تحتاج بطاقة في حسابك عند Meta من أول رسالة — أضفها من إعدادات واتساب ثم انشر.')
  if (!line.waba) throw new Refused('publish', 'لا يرسل رقم متجرك الآن — راجع حال الربط في إعدادات واتساب.')
  return submit(e, business, bid, v, line, before)
}
/** أوّلُ أتمتةِ لوحةٍ تُنشر تبدأ من حال اللوحة الآن. ومعها أخرى منشورةٌ فالعلاماتُ حيّة ولا تُمسّ: مسُّها يبتلع حركةَ هذه الدقيقة */
async function baseline(tx: any, bid: number, except: number): Promise<void> {
  if ((await rows("select 1 from whatsapp_flows where business_id = $1 and status = 'published' and event = 'board_status' and id <> $2 limit 1", [bid, except], tx)).length) return
  for (const sql of BASELINE) await tx.query(sql, baselineArgs(sql, bid, now()))
}
/** «اختر بنفسك» يبدأ من حال النظام ساعةَ نشره */
const begin = (tx: any, f: Row): Promise<void> => start({ q: (sql, args) => rows(sql, args as any[], tx) }, f, readFlow(f).conditions as Custom, now())
export async function setStatus(e: Engine, bid: number, id: string, status: unknown): Promise<Row> {
  const f = await flowOf(bid, id); if (!f) throw new Refused('id', 'gone')
  if (status === 'paused') {
    if (f.status === 'published') await transaction(async (tx) => { await tx.query("update whatsapp_flows set status = 'paused', updated_at = $3 where business_id = $1 and id = $2", [bid, f.id, stamp()]); await release(tx, bid, Number(f.id)) })
    return { ...f, status: f.status === 'draft' ? 'draft' : 'paused' }
  }
  if (status !== 'published') throw new Refused('status', NOT_ASKED)
  if (f.status === 'published') return f
  publishable(f, f.consent_at !== null)
  const v = { ...f, body_ar: f.body_ar ?? '', body_en: f.body_en ?? '' }
  for (const lang of LANGS) { const why = problem((v as Row)[`body_${lang}`], wordsOf(f.event, f.conditions)); if (why) throw new Refused(`body_${lang}`, why.text, why.replace) }
  const templates = await ready(e, bid, v, f.templates), at = stamp()
  await transaction(async (tx) => {
    if (f.event === 'board_status') await baseline(tx, bid, Number(f.id))
    await release(tx, bid, Number(f.id))
    // من جديد: ما حدث وهي موقوفةٌ لا يُراسَل عنه
    await tx.query("update whatsapp_flows set status = 'published', templates = $3, published_at = $4, stop_reason = null, updated_at = $4 where business_id = $1 and id = $2", [bid, f.id, JSON.stringify(templates), at])
    if (f.event === 'custom') await begin(tx, f)
  })
  return (await flowOf(bid, id))!
}
/** يُحذف التعريفُ ويبقى السجلّ، وما كان ينتظر دورَه لا يخرج */
export async function remove(bid: number, id: string): Promise<Row | null> {
  const f = await flowOf(bid, id); if (!f) return null
  await transaction(async (tx) => {
    await release(tx, bid, Number(f.id))
    await tx.query('delete from whatsapp_flow_marks where business_id = $1 and kind = $2', [bid, `c${f.id}`])
    await tx.query('delete from whatsapp_flows where business_id = $1 and id = $2', [bid, f.id])
  })
  return f
}

// ── ما تعرضه الشاشة ──
export const REASONS: Record<string, string> = {
  no_recipient: 'لا رقم صالح للعميل', no_connection: 'لا رقم مربوط لمتجرك', own_number_off: 'متجرك لا يرسل من رقمه الآن', flow_stopped: 'أُوقفت الأتمتة قبل الإرسال', too_late: 'فات وقت الرسالة', customer_gone: 'حُذف العميل',
  cancelled: 'أُلغي قبل الإرسال', moved_on: 'تغيّرت الحالة أو الموعد قبل الإرسال', already_paid: 'سُدّدت الفاتورة', link_closed: 'انتهى رابط الدفع أو دُفع', bought_again: 'اشترى العميل من جديد', already_notified: 'وصله الإشعار الجاهز عن الشيء نفسه',
  opted_out: 'أوقف العميل رسائلك التسويقية', consent_missing: 'صنّف واتساب القالب تسويقًا ولم تؤكّد موافقة عملائك', missing_value: 'قيمة ناقصة في الرسالة', template_missing: 'لا قالب لهذه اللغة على هذا الرقم — أعد النشر', template_pending: 'القالب لم يعتمده واتساب بعد', template_rejected: 'رفض واتساب القالب',
  needs_card: 'لا بطاقة في حسابك عند Meta — يصل مجانًا من راسلك خلال 24 ساعة وحده',
  quality_low: 'جودة رقمك منخفضة عند واتساب، فتوقف التسويق حفاظًا عليه',
  interrupted: 'انقطع الإرسال ولم يُعد كي لا يتكرر', network_error: 'انقطع الاتصال بواتساب — لم يُعد كي لا يتكرر', '131026': 'الرقم ليس على واتساب أو لا يستقبل', '131050': 'أوقف العميل رسائلك التسويقية', '131049': 'لم يسلّمها واتساب حفاظًا على تجربة العميل',
}
/** سببُ الرفض والإيقاف عند Meta بكلام التاجر؛ وما لا نعرفه يُعرض كما جاء */
const WHY: Record<string, string> = {
  ABUSIVE_CONTENT: 'في النص ما يخالف سياسات واتساب', INCORRECT_CATEGORY: 'النص لا يطابق نوع الرسالة المختار', TAG_CONTENT_MISMATCH: 'النص لا يطابق نوع الرسالة أو لغتها', INVALID_FORMAT: 'صيغة النص أو المتغيّرات غير مقبولة', PROMOTIONAL: 'في النص ما يخالف سياسات واتساب', SCAM: 'في النص ما يخالف سياسات واتساب',
}
type Say = (s: string, r?: Record<string, unknown>) => string
const because = (reason: unknown, t: Say): string | null => (reason ? (WHY[String(reason)] ? t(WHY[String(reason)]) : String(reason)) : null)
/** متغيّراتُ قوالب النظام بترتيبها: ‎{{1}}‎ ثمّ ‎{{2}}‎… كما يملؤها النظام عند الإرسال (`WhatsAppTemplates`) */
const FILLED: Record<string, string[]> = { invoice_paid: ['اسم المتجر', 'رقم الفاتورة', 'المبلغ'], invoice_due_soon: ['اسم المتجر', 'رقم الفاتورة'], invoice_overdue: ['اسم المتجر', 'رقم الفاتورة'], invoice_send: ['اسم المتجر', 'رقم الفاتورة', 'رابط الفاتورة'], wa_order_payment_link: ['اسم العميل', 'رقم الفاتورة', 'المبلغ', 'رابط الدفع'], wa_order_paid: ['اسم العميل', 'رقم الفاتورة', 'المبلغ', 'الموعد'] }
const base = (l: string): string => l.toLowerCase().split(/[-_]/)[0]
function noticeOf(n: Notice, a: Account, linked: boolean, t: Say): Row {
  const named = (l: string) => (base(l) === 'en' ? n.english : n.name), said = (l: string) => a.said[keyOf(named(l), l)]
  const langs = new Set([...Object.keys(a.said).filter((k) => { const [name, l] = k.split('|'); return name === named(l) }).map((k) => k.split('|')[1]), ...Object.keys(n.live).map((l) => l.replace('-', '_'))])
  for (const l of Object.keys(n.ready)) if (![...langs].some((x) => base(x) === l)) langs.add(l)
  if (!langs.size) langs.add(n.language)
  const languages = [...langs].sort().map((lang) => {
    const s = said(lang), refused = n.refused[base(lang)] ?? null, missing = !s && (a.read_at !== null || n.status === 'MISSING')
    const kept = !linked ? null : lang === n.language && n.status !== 'MISSING' ? n.status : n.approved.includes(lang) ? 'APPROVED' : null
    const status = !linked ? null : (s?.status ?? ((missing || !kept) && refused ? 'REFUSED' : missing ? 'MISSING' : kept))
    return { lang, body: n.live[lang] ?? n.live[lang.replace('_', '-')] ?? n.ready[base(lang)] ?? null, name: named(lang), status, category: s?.category ?? null, reason: status === 'REFUSED' ? refused : because(s?.reason, t), note: s?.note ?? null }
  })
  const used = new Set(languages.flatMap((l) => [...String(l.body ?? '').matchAll(/\{\{\s*(\d+)\s*\}\}/g)].map((m) => Number(m[1])))), words = FILLED[n.event] ?? ['اسم المتجر', 'رقم الطلب']
  return { key: n.event, label: n.label, kind: n.kind, on: n.on, languages, variables: [...used].sort((x, y) => x - y).map((i) => ({ n: i, label: words[i - 1] ?? null })) }
}
/** قوالبُ إشعارات النظام الجاهزة وحالُها لغةً لغة، ومتى قُرئت من Meta ومتى جاء منها إشعار */
async function noticesView(e: Engine, bid: number, lines: Line[], t: Say): Promise<Row> {
  const n = await e.notices(bid), mine = await accounts(n.from === 'shared' ? null : bid), of = (waba: string): Account => mine[waba] ?? fresh(), kept = n.events.map((x) => x.read_at).filter((x): x is string => x !== null).sort().pop() ?? null
  const sync = (waba: string, number: string | null) => { const a = of(waba); return { number, read_at: a.read_at ?? (waba === n.waba ? kept : null), failed_at: a.failed_at, heard_at: a.heard_at } }
  return {
    from: n.from, sends: n.sends, events: n.events.map((x) => noticeOf(x, of(n.waba), n.from !== 'none', t)),
    syncs: n.from === 'shared' ? [sync(n.waba, null)] : lines.filter((l) => l.waba !== '').map((l) => sync(l.waba, l.number)),
  }
}
const why = (e: Engine | null, code: string | null, t: (s: string, r?: Record<string, unknown>) => string): string | null =>
  !code ? null : REASONS[code] ? t(REASONS[code]) : (e?.says(code) ?? t('رمز واتساب: :code', { code }))
export async function view(e: Engine, bid: number, mayManage: boolean, t: (s: string) => string): Promise<Row> {
  const business = await e.business(bid), [lines, sender, link] = [await e.lines(bid), await e.sender(business, null), await e.storeLink(business)]
  const flows = (await rows('select * from whatsapp_flows where business_id = $1 order by id desc', [bid])).map(readFlow)
  const counts = await rows("select flow_id, status, count(*)::int as n from whatsapp_flow_runs where business_id = $1 and flow_id is not null group by 1, 2", [bid])
  const of = (id: unknown, ...s: string[]) => counts.filter((c) => Number(c.flow_id) === Number(id) && s.includes(c.status)).reduce((n, c) => n + c.n, 0)
  const lineOf = (f: Row) => lines.find((l) => l.kind === f.line) ?? (f.line ? null : sender.line)
  return {
    may_manage: mayManage, store: { ar: e.storeName(business, 'ar'), en: e.storeName(business, 'en') }, store_link: link,
    lines: lines.map((l) => ({ kind: l.kind, number: l.number })), sender: { kind: sender.line?.kind ?? null, number: sender.line?.number ?? null, blocked: sender.why && why(e, sender.why, (s) => (s.startsWith('رمز') ? t('لا يرسل رقم متجرك الآن — راجع حال الربط في إعدادات واتساب.') : t(s))) },
    flows: flows.map((f) => ({
      id: Number(f.id), name: f.name, event: f.event, purpose: f.purpose, line: f.line, conditions: f.conditions, timing: f.timing, body_ar: f.body_ar ?? '', body_en: f.body_en ?? '', status: f.status,
      stopped: f.stop_reason === 'many_failures' ? t('توقفت وحدها بعد 10 رسائل فاشلة متتالية — راجع السجل ثم شغّلها.') : f.stop_reason === 'too_many' ? t('توقفت وحدها ولم تُرسل: انطبقت على سجلات كثيرة دفعة واحدة — ضيّق شروطها ثم شغّلها.') : null,
      templates: Object.fromEntries(LANGS.filter((l) => f[`body_${l}`]).map((l) => { const s = templateState(f, l, lineOf(f)); return [l, s ? { status: s.status, category: s.category, reason: because(s.reason, t), note: s.note ?? null } : null] })),
      counts: { sent: of(f.id, 'sent', 'delivered', 'read'), delivered: of(f.id, 'delivered', 'read'), failed: of(f.id, 'failed'), skipped: of(f.id, 'skipped'), waiting: of(f.id, 'waiting', 'sending') },
    })),
    events: Object.entries(EVENTS).map(([key, v]) => ({ key, ...v, marketing: v.marketing === true })), custom: CUSTOM, groups: GROUPS, variables: VARIABLES, recipes: RECIPES, limits: LIMITS, notices: await noticesView(e, bid, lines, t),
    branches: (await rows('select id, name from branches where business_id = $1 and deleted_at is null order by id', [bid])).map((b) => ({ id: Number(b.id), name: b.name })),
  }
}
/** أقسامُ النظام كما تعرضها الشاشة: بلا كلمةٍ من SQL */
const CUSTOM = {
  triggers: TRIGGERS, ops: OPS, limits: LIMIT,
  sources: Object.entries(SOURCES).map(([key, s]) => ({
    key, label: s.label, person: s.person?.label ?? null, customer: s.person?.customer === true, marketing: s.marketing === true, comeback: s.comeback === true, variables: variablesOf(key),
    fields: Object.entries(s.fields).map(([k, v]) => ({ key: k, label: v.label, kind: v.kind, choices: v.choices ?? null })),
  })),
}
const PAGE = 30, SHOWN: Record<string, string[]> = { sent: ['sent', 'delivered', 'read'], failed: ['failed'], skipped: ['skipped'], waiting: ['waiting', 'sending'] }
/** ما وصل صاحبَ المتجر أو فريقَه أو مورّدَه يقرؤه صاحبُ الحساب وحده: لا يصل راتبٌ ولا تكلفةٌ إلى من لا يراهما في قسمهما */
export async function log(e: Engine, bid: number, q: Row, owner: boolean, t: (s: string, r?: Record<string, unknown>) => string): Promise<Row> {
  const flow = /^\d{1,15}$/.test(String(q.flow ?? '')) ? q.flow : null, before = /^\d{1,15}$/.test(String(q.before ?? '')) ? q.before : null, states = Object.hasOwn(SHOWN, String(q.status ?? '')) ? SHOWN[q.status] : null
  const got = await rows(`select r.id, r.customer_id, r.flow_name, r.event, r.label, r.recipient_phone, r.status, r.reason, r.via, r.body, r.due_at, r.sent_at, r.delivered_at, r.read_at, r.created_at, c.name as customer from whatsapp_flow_runs r left join customers c on c.id = r.customer_id and c.business_id = r.business_id
    where r.business_id = $1 and ($2::bigint is null or r.flow_id = $2) and ($3::bigint is null or r.id < $3) and ($4::text[] is null or r.status = any($4)) order by r.id desc limit $5`, [bid, flow, before, states, PAGE + 1])
  return { items: got.slice(0, PAGE).map((r) => ({ ...r, ...(!owner && r.event === 'custom' && r.customer_id === null ? { body: null, label: null } : {}), customer_id: undefined, id: Number(r.id), why: why(e, r.reason, t), reason: undefined })), more: got.length > PAGE }
}
