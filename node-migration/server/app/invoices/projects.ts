/** C6 — المشاريع: ‎App\Support\Projects‎ و‎Admin\ProjectController‎ كاملَين */
import { attachInvoice as attachRules, validated } from '../core/validation/generated/admin_project_controller.js'
import { Abort, routeUrl } from '../settings/http.js'
import { CANCELLED, DRAFT, effectiveTotal, invoices, ISSUED, outstanding, paidTotal, paymentState } from './figures.js'
import { action, any, binds, blank, dateOf, done, filled, goTo, guarded, key, maybe, Missing, nextNumber, num, only, Refused, round3, roundTo, text, words, type Api, type Books, type Row } from './kit.js'
import { REJECTED, stateOf } from './quotations.js'

const ACTIVE = 'قيد التنفيذ'
const STATUSES = [ACTIVE, 'معلّق', 'مكتمل', 'ملغى']
const KINDS = ['توريد', 'تركيب', 'صيانة', 'عقد سنوي', 'خدمات']
const NOTE_CANCELLED = 'ملغى'
const CASTS = { starts_at: 'date', ends_at: 'date', budget: 'dec3' } as const

async function find({ x, bid, c }: Api): Promise<Row> {
  const row = await x.one('select * from projects where business_id = $1 and id = $2', [bid, key(c.http.params.id)])
  if (!row) throw new Missing('Project')
  return row
}
export const customers = (x: Books, bid: number, columns = 'id, name'): Promise<Row[]> =>
  x.q(`select ${columns} from customers where business_id = $1 and deleted_at is null order by name asc`, [bid])

async function summary(x: Books, project: Row): Promise<Row> {
  const one = async (sql: string, values: unknown[]) => Object.values((await x.one(sql, values))!)[0]
  const issued = await invoices(x, 'i.project_id = $1 and i.status = $2', [project.id, ISSUED])
  const total = (of: (i: Row) => number) => round3(issued.reduce((sum, i) => sum + of(i), 0))
  const invoiced = total(effectiveTotal)
  const budget = maybe(project.budget)
  return {
    quoted: round3(num(await one('select sum(total) from quotations where project_id = $1 and status <> $2', [project.id, REJECTED]))),
    invoiced,
    collected: total(paidTotal),
    outstanding: total(outstanding),
    drafts: Number(await one('select count(*) from customer_invoices where project_id = $1 and status = $2', [project.id, DRAFT])),
    deliveries: Number(await one('select count(*) from delivery_notes where project_id = $1 and status <> $2', [project.id, NOTE_CANCELLED])),
    budget,
    budget_used: budget !== null && budget > 0 ? roundTo((invoiced / budget) * 100, 1) : null,
  }
}
/** `customer_label` اسمُ العميل إن لم يُحذف */
const row = (p: Row): Row => ({
  id: p.id, number: p.number, name: p.name, kind: p.kind, status: p.status,
  customer: p.customer_label === null ? null : { id: p.customer_id, name: p.customer_label },
  customer_id: p.customer_id, location: p.location, starts_at: p.starts_at, ends_at: p.ends_at, budget: maybe(p.budget), notes: p.notes,
})
const WITH_CUSTOMER = 'select p.*, c.name as customer_label from projects p left join customers c on c.id = p.customer_id and c.deleted_at is null'

export const index = action(async (a) => {
  const { x, bid, request } = a
  const status = text(request, 'status')
  const [p, values] = binds()
  let where = `p.business_id = ${p(bid)}`
  if (STATUSES.includes(status)) where += ` and p.status = ${p(status)}`
  for (const word of words(request)) where += ` and (${any(['p.name', 'p.number'], word, p)})`
  const projects = await x.q(`${WITH_CUSTOMER} where ${where} order by p.id desc limit 500`, values)
  const rows: Row[] = []
  for (const project of projects) rows.push({ ...row(project), summary: await summary(x, project) })
  const counts = await x.q('select status, count(*) as n from projects where business_id = $1 group by status', [bid])
  return {
    page: 'Admin/Projects/Index',
    props: {
      projects: rows, filters: only(request, 'status', 'q'), statuses: STATUSES, kinds: KINDS, customers: await customers(x, bid),
      counts: counts.length ? Object.fromEntries(counts.map((r) => [r.status, r.n])) : [],
    },
  }
})

async function save(a: Api, project: Row | null, data: Row): Promise<Row> {
  const { x, bid, log } = a
  const customerId = blank(data.customer_id) ? null : key(data.customer_id)
  if (customerId !== null && !(await x.one('select 1 from customers where business_id = $1 and id = $2 and deleted_at is null', [bid, customerId])))
    throw new Refused(x.__('هذا العميل ليس من عملاء متجرك.'))
  const cut = (v: unknown, n: number) => [...String(v).trim()].slice(0, n).join('')
  const attributes = {
    customer_id: customerId,
    name: String(data.name).trim(),
    kind: filled(data.kind) ? cut(data.kind, 60) : null,
    status: data.status ?? ACTIVE,
    location: data.location ?? null,
    starts_at: filled(data.starts_at) ? dateOf(data.starts_at) : null,
    ends_at: filled(data.ends_at) ? dateOf(data.ends_at) : null,
    budget: filled(data.budget) ? round3(num(data.budget)) : null,
    notes: data.notes ?? null,
  }
  if (project === null) {
    // الرقمُ يُقطع في معاملته وحدَها (DocumentSequence)، والإنشاءُ بعدها
    const number = await x.tx(() => nextNumber(x, bid, 'projects', 'PRJ-', 4))
    const created = await x.insert('projects', { ...attributes, business_id: bid, number, created_by: a.c.user.id })
    await log('created', `أنشأ مشروع ${number} — ${attributes.name}`, created.id, 'project')
    return created
  }
  await x.update('projects', project, attributes, CASTS)
  await log('updated', 'عدّل المشروع ' + project.number, project.id, 'project')
  return project
}
export const store = action((a) =>
  guarded(a.t, 'name', async () => {
    const project = await save(a, null, await a.request.validateSet(validated({ bid: a.bid })))
    return goTo(routeUrl('admin.projects.show', { id: project.id }), a.t('أُنشئ المشروع :n', { n: project.number }))
  })
)
export const update = action((a) =>
  guarded(a.t, 'name', async () => {
    const project = await find(a)
    await save(a, project, await a.request.validateSet(validated({ bid: a.bid })))
    return done(a.t('حُفظ المشروع'))
  })
)
export const destroy = action((a) =>
  guarded(a.t, 'project', async () => {
    const project = await find(a)
    for (const table of ['quotations', 'customer_invoices', 'delivery_notes'])
      if (await a.x.one(`select 1 from ${table} where project_id = $1 limit 1`, [project.id]))
        throw new Refused(a.t('للمشروع أوراقٌ مكتوبة تحته — غيّر حالته إلى «ملغى» بدل حذفه.'))
    await a.log('deleted', 'حذف المشروع ' + project.number, project.id, 'project')
    await a.x.q('delete from projects where id = $1', [project.id])
    return goTo(routeUrl('admin.projects.index'), a.t('حُذف المشروع'))
  })
)

export const show = action(async (a) => {
  const { x, bid, t } = a
  await find(a)
  const project = (await x.one(`${WITH_CUSTOMER} where p.id = $1`, [key(a.c.http.params.id)]))!
  const mine = [bid, project.id]
  const papers = await invoices(x, 'i.business_id = $1 and i.project_id = $2', mine, 'order by i.id desc')
  const quotations = await x.q('select * from quotations where business_id = $1 and project_id = $2 order by id desc', mine)
  const notes = await x.q(
    `select n.*, i.number as invoice, (select count(*) from delivery_note_items d where d.delivery_note_id = n.id) as items_count
       from delivery_notes n left join customer_invoices i on i.id = n.customer_invoice_id where n.business_id = $1 and n.project_id = $2 order by n.id desc`, mine)
  const attachable = project.customer_id
    ? await x.q('select id, number, total from customer_invoices where business_id = $1 and customer_id = $2 and project_id is null and status <> $3 order by id desc limit 100', [bid, project.customer_id, CANCELLED])
    : []
  return {
    page: 'Admin/Projects/Show',
    props: {
      project: row(project), summary: await summary(x, project), statuses: STATUSES, kinds: KINDS, customers: await customers(x, bid),
      quotations: quotations.map((q) => ({ id: q.id, number: q.number, subject: q.subject, issued_at: q.issued_at, state: stateOf(q), total: num(q.total) })),
      invoices: papers.map((i) => ({ id: i.id, number: i.number, status: i.status, state: paymentState(i), issued_at: i.issued_at, total: num(i.total), paid: paidTotal(i), outstanding: outstanding(i) })),
      deliveries: notes.map((n) => ({ id: n.id, number: n.number, status: n.status, delivered_at: n.delivered_at, invoice: n.invoice, items_count: n.items_count, cancelled: n.status === NOTE_CANCELLED })),
      attachable: attachable.map((i) => ({ id: i.id, label: `${i.number ?? `${t('مسودة')} #${i.id}`} — ${i.total}` })),
    },
  }
})

export const attachInvoice = action(async (a) => {
  const { x, bid, request, t } = a
  const project = await find(a)
  const data = await request.validateSet(attachRules())
  const invoice = await x.one('select * from customer_invoices where business_id = $1 and id = $2', [bid, key(data.invoice_id)])
  if (!invoice) throw new Missing('CustomerInvoice')
  return guarded(a.t, 'invoice_id', async () => {
    const detach = request.boolean('detach')
    if (detach && invoice.project_id !== project.id) throw new Abort(404)
    if (!detach && project.customer_id !== null && project.customer_id !== invoice.customer_id) throw new Refused(t('المشروع لعميلٍ آخر غير عميل هذه الفاتورة.'))
    await x.update('customer_invoices', invoice, { project_id: detach ? null : project.id })
    return done(t('حُدّثت فواتير المشروع'))
  })
})
