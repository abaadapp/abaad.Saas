/**
 * C5 — SuperAdmin\CrmController (العملاءُ المحتملون ومهامُّهم) وCrmSignupDocumentController@send.
 * الحارسُ والردُّ من C12 ‏(platform): ‎sales‎ لمبيعات المنصّة ومديرِها، والربطُ بمتجرٍ (convert) لمدير المنصّة وحده.
 */
import type { HttpContext } from '@adonisjs/core/http'
import * as Rules from '../core/validation/generated/super_admin_crm_controller.js'
import { normalizeNumbers } from '../core/validation/normalise.js'
import { PhpArray, toJs } from '../core/validation/php.js'
import { carbonParse } from '../core/validation/timelib.js'
import { whatsappPhone } from '../core/validation/custom_rules.js'
import { back, platform, type Handler, type Reply } from '../platform_accounts/http.js'
import { castDate, DateTime, invalid, json, NotFound, now, num, routeUrl, stamp, str, trim, truthy, type P, type Row } from '../platform_accounts/support/ctx.js'
import * as Signup from '../platform_accounts/support/signup.js'
import { minute, pageOf } from '../platform_accounts/support/views.js'
import { throttled } from '../pos/http.js'
import { intParam } from '../pos/support/int_param.js'
import { resolveLaravelAuth } from '../t4/session.js'
import { csrfOk } from '../t4/session_write.js'
import { strOf } from '../t12/businesses.js'
import type { Ent } from '../t12/query.js'
import { paginateBag, queryBag } from '../t12/shared.js'
import * as Inquiries from './inquiries.js'
import * as Leads from './leads.js'
import { ACTIVE, CRM, label } from './leads.js'

const PER_PAGE = 20, R = 'super-admin.crm.leads.'
const LEADS = `select l.*, a.name as assignee_name, s.name as assigner_name, p.name as plan_name, b.name as business_name_linked, (l.status = '${ACTIVE}' and l.next_follow_up_at < now() at time zone 'Asia/Muscat') is true as follow_up_overdue
  from crm_leads l left join users a on a.id = l.assigned_to and a.deleted_at is null left join users s on s.id = l.assigned_by and s.deleted_at is null left join plans p on p.id = l.interested_plan_id left join businesses b on b.id = l.converted_business_id`
const find = (x: P, ctx: HttpContext): Promise<Row> => x.findOrFail('crm_leads', intParam(ctx.params.id))
const options = (x: P, kind: Parameters<typeof label>[1], values: string[]) => values.map((v) => ({ value: v, label: label(x, kind, v) }))
const staff = async (x: P) => (await x.q("select id, name from users where role in ('super_admin', 'platform_sales') and deleted_at is null order by name")).map((u) => ({ value: String(u.id), label: u.name }))
const businessUrl = (x: P, id: any): string | null => (x.user!.role === 'super_admin' ? routeUrl('super-admin.businesses.show', { id }) : null)
const done = (msg: string, type = 'success'): Reply => back(msg, type)

const row = (x: P, l: Row): Row => ({
  id: l.id, name: Leads.displayName(l), businessName: l.business_name, phone: truthy(l.phone_raw) ? l.phone_raw : l.phone, stage: l.stage, stageLabel: label(x, 'stageLabel', l.stage), stageTone: CRM.stageTone[l.stage] ?? 'gray',
  status: l.status, statusLabel: label(x, 'statusLabel', l.status), source: l.source, sourceLabel: label(x, 'sourceLabel', l.source), assignee: l.assignee_name ?? null, plan: l.plan_name ?? null,
  lastContactAt: minute(l.last_contact_at), nextFollowUpAt: minute(l.next_follow_up_at), followUpOverdue: l.follow_up_overdue, preview: l.notes_summary, url: routeUrl(R + 'show', { id: l.id }),
})
const detail = (x: P, l: Row): Row => ({
  ...row(x, l), phoneRaw: l.phone_raw, phoneNormalized: l.phone, wilayat: l.wilayat, branchesCount: l.branches_count, currentSystem: l.current_system, planId: l.interested_plan_id ? String(l.interested_plan_id) : null,
  expectedValue: l.expected_value !== null ? num(l.expected_value) : null, assigneeId: l.assigned_to ? String(l.assigned_to) : null, assignedBy: l.assigner_name ?? null, assignedAt: minute(l.assigned_at), firstContactAt: minute(l.first_contact_at),
  nextFollowUpRaw: minute(l.next_follow_up_at)?.replace(' ', 'T') ?? null, tags: json(l.tags) ?? [], lostReason: l.lost_reason, lostReasonLabel: truthy(l.lost_reason) ? label(x, 'lostReasonLabel', l.lost_reason) : null, lostNote: l.lost_note,
  convertedAt: minute(l.converted_at), business: l.business_name_linked !== null ? { id: l.converted_business_id, name: l.business_name_linked, url: businessUrl(x, l.converted_business_id) } : null,
})
const taskRow = (x: P, t: Row): Row => ({
  id: t.id, title: t.title, status: t.status, statusLabel: label(x, 'taskStatusLabel', t.status), priority: t.priority, priorityLabel: label(x, 'taskPriorityLabel', t.priority), assignee: t.assignee_name ?? null, dueAt: minute(t.due_at), overdue: t.overdue, notes: t.notes,
})

/** وسيطُ NormalizeNumbers على الاستعلام: الأرقامُ العربيّة تصير لاتينيّةً في المرشّحات وروابطِ الصفحات */
const ascii = (bag: Ent[]): Ent[] => bag.map(([k, v]): Ent => {
  if (typeof v !== 'string') return [k, v && ascii(v)]
  const one = new PhpArray()
  one.set(k, v)
  return [k, normalizeNumbers(one).get(k) as string]
})
/** Eloquent يكتب الساعةَ كما كُتبت بمنطقتها هي: ‎10:00Z‎ تُحفظ ‎10:00‎ لا ‎14:00‎ */
const ZONE = /[ \t]*\(?(z|utc|gmt|[a-z]+(\/[a-z_]+)+|(gmt|utc)?[+-]\d{1,2}(:?\d{2})?)\)?[ \t]*$/i
function wallClock(v: any): string | null {
  if (typeof v !== 'string' || !ZONE.test(v)) return castDate(v)
  const at = { sse: Math.floor(now().toSeconds()), us: 0 }, same = carbonParse(v, at, 'UTC')?.sse === carbonParse(v, at)?.sse, bare = same ? carbonParse(v.replace(ZONE, ''), at) : null
  return bare ? stamp(DateTime.fromSeconds(bare.sse, { zone: 'Asia/Muscat' })) : castDate(v)
}

const index: Handler = async (x, _r, ctx) => {
  const bag = ascii(queryBag(ctx)!), me = x.user!.id, at = stamp(), of = (k: string) => strOf(bag, k) ?? 'all'
  const f = { q: trim(strOf(bag, 'q') ?? ''), stage: of('stage'), status: of('status'), assignment: of('assignment'), source: of('source') }
  const where: string[] = [], params: any[] = [], p = (v: any) => '$' + params.push(v)
  if (f.q !== '') {
    const t = p('%' + f.q + '%'), digits = whatsappPhone(f.q)
    where.push('(' + ['name', 'business_name', 'phone_raw', 'phone'].map((c) => `l.${c} ilike ${t}`).join(' or ') + (digits !== null ? ` or l.phone = ${p(digits)}` : '') + ')')
  }
  for (const [k, list] of [['stage', CRM.stages], ['status', CRM.statuses], ['source', CRM.sources]] as const) if (list.includes(f[k])) where.push(`l.${k} = ${p(f[k])}`)
  if (f.assignment === 'mine') where.push(`l.assigned_to = ${p(me)}`)
  if (f.assignment === 'unassigned') where.push('l.assigned_to is null')
  if (f.assignment === 'overdue') where.push(`l.status = '${ACTIVE}' and l.next_follow_up_at < ${p(at)}`)
  const cond = where.length ? ' where ' + where.join(' and ') : '', total = Number(await x.value(`select count(*) from crm_leads l${cond}`, params)), page = pageOf(bag)
  const leads = await x.q(`${LEADS}${cond} order by case when l.next_follow_up_at is null then 1 else 0 end, l.next_follow_up_at asc, l.last_contact_at desc, l.id desc limit ${PER_PAGE} offset ${(page - 1) * PER_PAGE}`, params)
  const unread = await Inquiries.unreadMap(x, leads.map((l) => l.id), me)
  const counts = (await x.one(`select count(*)::int as "all", count(*) filter (where status = '${ACTIVE}')::int as active, count(*) filter (where status = '${ACTIVE}' and assigned_to = $1)::int as mine, count(*) filter (where status = '${ACTIVE}' and assigned_to is null)::int as unassigned, count(*) filter (where status = '${ACTIVE}' and next_follow_up_at < $2)::int as overdue from crm_leads`, [me, at]))!
  return {
    page: 'Platform/Crm/Leads/Index', currency: false,
    props: {
      leads: leads.map((l) => ({ ...row(x, l), hasUnreadWebsiteInquiry: unread.get(l.id) ?? false })), pagination: paginateBag(total, PER_PAGE, page, leads.length, ctx.request.completeUrl(false), bag), filters: f, counts,
      stages: options(x, 'stageLabel', CRM.stages), sources: options(x, 'sourceLabel', CRM.sources), statuses: options(x, 'statusLabel', CRM.statuses), staff: await staff(x),
    },
  }
}

const show: Handler = async (x, _r, ctx, session) => {
  const id = intParam(ctx.params.id), lead = await x.one(`${LEADS} where l.id = $1`, [id])
  if (!lead) throw new NotFound('crm_leads', id)
  const admin = x.user!.role === 'super_admin', merchant = await Leads.existingMerchant(x, lead)
  await Inquiries.markRead(x, lead.id, x.user!.id)
  const notes = await x.q('select * from crm_notes where lead_id = $1 order by id desc limit 100', [id])
  const tasks = await x.q(`select t.*, u.name as assignee_name, (t.status = 'open' and t.due_at < now() at time zone 'Asia/Muscat') as overdue from crm_tasks t left join users u on u.id = t.assigned_to and u.deleted_at is null where t.lead_id = $1 order by case when t.status = 'open' then 0 else 1 end, t.due_at limit 100`, [id])
  const events = await x.q('select * from crm_stage_events where lead_id = $1 order by id desc limit 100', [id])
  const requests = []
  for (const r of await x.q('select * from signup_requests where crm_lead_id = $1 order by id desc limit 20', [id])) {
    const v = await Signup.requestView(x, r)
    requests.push({ ...v, documents: v.documents.map((d: Row) => ({ ...d, pdf: routeUrl(R + 'signup-documents.pdf', { id, doc: d.id }), send: routeUrl(R + 'signup-documents.send', { id, doc: d.id }), archive: null, edit: admin ? routeUrl('super-admin.signup-requests.edit', { id: r.id }) : null })) })
  }
  return {
    page: 'Platform/Crm/Leads/Show',
    props: {
      lead: detail(x, lead), existingMerchant: merchant ? { name: merchant.name, businessId: merchant.business_id, businessName: merchant.business_name ?? null, url: businessUrl(x, merchant.business_id) } : null,
      websiteInquiries: await Inquiries.forLead(x, lead.id), notes: notes.map((n) => ({ id: n.id, author: n.user_name, body: n.body, at: minute(n.created_at) })), tasks: tasks.map((t) => taskRow(x, t)),
      timeline: events.map((e) => ({ id: e.id, from: truthy(e.from_stage) ? label(x, 'stageLabel', e.from_stage) : null, to: label(x, 'stageLabel', e.to_stage), by: e.user_name, reason: e.reason, at: minute(e.created_at) })),
      stages: options(x, 'stageLabel', CRM.boardStages), lostReasons: options(x, 'lostReasonLabel', CRM.lostReasons), sources: options(x, 'sourceLabel', CRM.sources), staff: await staff(x),
      plans: (await x.q('select id, name from plans order by name')).map((p) => ({ value: String(p.id), label: p.name })), taskPriorities: options(x, 'taskPriorityLabel', CRM.taskPriorities),
      // الحقيقيّةُ وحدها وغيرُ المرتبطة بعميلٍ آخر
      businesses: admin ? (await x.q('select id, name from businesses where is_demo = false and id not in (select converted_business_id from crm_leads where converted_business_id is not null and id <> $1) order by name limit 500', [id])).map((b) => ({ value: String(b.id), label: b.name })) : [],
      canConvert: admin, signupRequests: requests, manualShare: session.manualShare ?? null,
    },
  }
}

const store: Handler = async (x, r) => {
  const d = await r.validateSet(Rules.store())
  if (whatsappPhone(d.phone) === null) throw invalid(x, { phone: x.__('رقمٌ لا يصلح — اكتبه بصيغة 9XXXXXXX أو 968XXXXXXXX.') })
  const extra = Object.fromEntries(['business_name', 'wilayat', 'branches_count', 'current_system'].filter((k) => (d[k] ?? null) !== null).map((k) => [k, d[k]]))
  const { lead, created } = await Leads.findOrCreateByPhone(x, d.phone, d.source, d.name ?? null, extra)
  return { to: routeUrl(R + 'show', { id: lead.id }), toast: created ? { msg: x.__('أُضيف العميل المحتمل'), type: 'success' } : { msg: x.__('هذا الرقم مسجَّلٌ من قبل — هذا ملفّه.'), type: 'warning' } }
}
const update: Handler = async (x, r, ctx) => {
  const lead = await find(x, ctx), d: Row = { ...(await r.validateSet(Rules.update())) }
  if ('next_follow_up_at' in d) d.next_follow_up_at = wallClock(d.next_follow_up_at)
  await x.save('crm_leads', lead, d, { branches_count: 'int', expected_value: 'dec3', next_follow_up_at: 'datetime', tags: 'json' })
  await x.log('updated', 'عدّل بيانات العميل المحتمل ' + Leads.displayName(lead))
  return done(x.__('حُفظت البيانات'))
}
const stage: Handler = async (x, r, ctx) => {
  const lead = await find(x, ctx), d = await r.validateSet(Rules.stage())
  await Leads.moveStage(x, lead, d.stage, x.user!)
  return done(x.__('نُقل إلى :stage', { stage: label(x, 'stageLabel', d.stage) }))
}
const lose: Handler = async (x, r, ctx) => {
  const lead = await find(x, ctx), d = await r.validateSet(Rules.lose())
  await Leads.lose(x, lead, d.lost_reason, d.lost_note ?? null, x.user!)
  return done(x.__('سُجّلت الخسارة وسببُها'), 'warning')
}
const reopen: Handler = async (x, _r, ctx) => {
  await Leads.reopen(x, await find(x, ctx), x.user!)
  return done(x.__('أُعيد فتح العميل المحتمل'))
}
/** User::find — المحذوفُ لا يُوجد، وإن قبله exists */
const person = async (x: P, id: any): Promise<Row | null> => (truthy(id) ? x.one('select * from users where id = $1 and deleted_at is null', [id]) : null)
const assign: Handler = async (x, r, ctx) => {
  const lead = await find(x, ctx), d = await r.validateSet(Rules.assign())
  if (!('assigned_to' in d)) throw new Error('Undefined array key "assigned_to"') // Laravel يسقط 500 إن غاب الحقل
  const to = await person(x, d.assigned_to)
  if (to && !Leads.usesCrm(to)) throw invalid(x, { assigned_to: x.__('لا يُسنَد العميل المحتمل إلا إلى موظّف منصّة.') })
  await Leads.assign(x, lead, to, x.user!)
  return done(x.__('حُفظ الإسناد'))
}
const note: Handler = async (x, r, ctx) => {
  const lead = await find(x, ctx), d = await r.validateSet(Rules.note())
  await Leads.note(x, lead, x.user!, d.body)
  return done(x.__('أُضيفت الملاحظة'))
}
const convert: Handler = async (x, r, ctx) => {
  const lead = await find(x, ctx), d = await r.validateSet(Rules.convert()), business = await x.findOrFail('businesses', d.business_id)
  try { await Leads.convert(x, lead, business, x.user!) } catch (e) { if (e instanceof Leads.InvalidArgument) throw invalid(x, { business_id: e.message }); throw e }
  return done(x.__('رُبط بالمتجر :name', { name: business.name }))
}
const storeTask: Handler = async (x, r, ctx) => {
  const lead = await find(x, ctx), d = await r.validateSet(Rules.storeTask())
  if (truthy(d.assigned_to) && !Leads.usesCrm(await person(x, d.assigned_to))) throw invalid(x, { assigned_to: x.__('لا تُسنَد المهمة إلا إلى موظّف منصّة.') })
  await x.create('crm_tasks', { lead_id: lead.id, title: d.title, due_at: wallClock(d.due_at), assigned_to: d.assigned_to ?? null, created_by: x.user!.id, priority: d.priority, notes: d.notes ?? null, status: 'open' })
  await x.log('created', 'أضاف مهمّة على العميل المحتمل ' + Leads.displayName(lead))
  return done(x.__('أُضيفت المهمة'))
}
const updateTask: Handler = async (x, r, ctx) => {
  const task = await x.findOrFail('crm_tasks', intParam(Object.values(ctx.params)[0])), d = await r.validateSet(Rules.updateTask()), closed = d.status === 'done'
  await x.save('crm_tasks', task, { status: d.status, completed_at: closed ? stamp() : null, completed_by: closed ? x.user!.id : null }, { completed_at: 'datetime' })
  await x.log('status', 'غيّر حال مهمّة CRM إلى ' + label(x, 'taskStatusLabel', d.status))
  return done(x.__('حُفظت المهمة'))
}
const SENT = ['queued', 'sent', 'delivered', 'read']
const send: Handler = async (x, r, ctx) => {
  const lead = await find(x, ctx), id = intParam(ctx.params.doc), doc = await x.one('select * from signup_request_documents where id = $1 and signup_request_id in (select id from signup_requests where crm_lead_id = $2)', [id, lead.id])
  if (!doc) throw new NotFound('signup_request_documents')
  const text = (k: string, dflt: string) => { const v = toJs(r.input(k, dflt)); if (v !== null && typeof v === 'object') throw new Error('Array to string conversion'); return str(v) }
  const out = await Signup.send(x, doc, x.user!, text('language', 'ar'), text('kind', 'link')), ok = SENT.includes(out.state)
  const msg = truthy(out.message) ? out.message! : ok ? x.__('وُضعت الرسالة في طابور الإرسال — تُحدَّث حالتُها حين يردّ واتساب.') : x.__('تعذّر الإرسال.')
  return { back: true, toast: { msg, type: ok ? 'success' : 'error' }, flash: { manualShare: out.manual_url } }
}

export default class CrmController {
  index(ctx: HttpContext) { return platform(ctx, index, 'sales') }
  show(ctx: HttpContext) { return platform(ctx, show, 'sales') }
  store(ctx: HttpContext) { return platform(ctx, store, 'sales') }
  update(ctx: HttpContext) { return platform(ctx, update, 'sales') }
  stage(ctx: HttpContext) { return platform(ctx, stage, 'sales') }
  lose(ctx: HttpContext) { return platform(ctx, lose, 'sales') }
  reopen(ctx: HttpContext) { return platform(ctx, reopen, 'sales') }
  assign(ctx: HttpContext) { return platform(ctx, assign, 'sales') }
  note(ctx: HttpContext) { return platform(ctx, note, 'sales') }
  convert(ctx: HttpContext) { return platform(ctx, convert) }
  storeTask(ctx: HttpContext) { return platform(ctx, storeTask, 'sales') }
  updateTask(ctx: HttpContext) { return platform(ctx, updateTask, 'sales') }
  /** ‎throttle:10,1‎ بعد الرمز والدخول وقبل الدور، كما ترتّبها Laravel */
  async send(ctx: HttpContext) {
    ctx.response.header('cache-control', 'no-cache, private')
    const { user, session } = await resolveLaravelAuth(ctx.request.header('cookie'))
    if (user && csrfOk(ctx, session) && (await throttled(ctx, Number(user.id), [10, '']))) return
    return platform(ctx, send, 'sales')
  }
}
