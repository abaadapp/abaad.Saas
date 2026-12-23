/** C8 — app/Support/PrintJobs.php من جهة لوحة التجهيز: ورقةُ المهمّة وحالُها، وإعادتُها إلى الطابور، وتأكيدُ خروجها، وإنهاءُ ما فاتت مهلتُه */
import { C } from '../constants.js'
import { db } from '../../t4/env.js'
import { logActivity, NOW } from '../../settings/activity.js'
import type { Ctx } from '../../settings/http.js'
import { all, column, rowCount, scalar } from '../../settings/rows.js'

type Row = Record<string, any>
const SUBJECT = 'customer_invoice_preparation'
async function audit(c: Ctx, job: Row, what: string): Promise<void> {
  const number = await scalar(
    `select i.number from customer_invoice_preparations p join customer_invoices i on i.id = p.customer_invoice_id and i.business_id = p.business_id
      where p.business_id = $1 and p.id = $2`,
    [job.business_id, job.subject_id]
  )
  await logActivity(
    db,
    c,
    'status',
    `ورقة الصندوق${number ? ` للفاتورة ${number}` : ''}: ${what}`,
    { subjectId: Number(job.subject_id), subjectType: job.subject_type }
  )
}
/** PrintJobs::expireClaims: ما لم يُستلم في يومٍ، وما استُلم ولم يُؤكَّد في مهلته */
export async function expireClaims(c: Ctx): Promise<void> {
  const late = `status = 'claimed' and claim_expires_at < ${NOW}`
  const stale = `status = 'pending' and updated_at < ${NOW} - interval '${C.JOB.HOURS} hours'`
  const due = (where: string) =>
    all(`select * from print_jobs where business_id = $1 and ${where} order by id`, [c.bid])
  const [claimed, pending] = [await due(late), await due(stale)]
  const fail = async (job: Row, where: string, set: string, error: string, what: string) => {
    const done = await rowCount(
      `update print_jobs set status = 'failed', failed_at = ${NOW}, last_error = $2, updated_at = ${NOW}${set} where id = $1 and ${where}`,
      [job.id, error]
    )
    if (done === 1) await audit(c, job, what)
  }
  const never = c.t(
    'لم يستلمها صندوق خلال :hours ساعة — لم يُطبع منها شيء. تحقّق من صندوق الفرع وطابعته ثم أعد الإرسال.',
    { hours: C.JOB.HOURS }
  )
  for (const job of pending)
    await fail(job, stale, '', never, 'لم يستلمها صندوق في مهلتها — لم يُطبع منها شيء')
  const silent = c.t(
    'لم يؤكّد الصندوق خروج الورقة في مهلتها — تحقّق من الطابعة ثم أعد الإرسال.'
  )
  for (const job of claimed)
    await fail(
      job,
      late,
      ', claim_expires_at = null',
      silent,
      'لم يؤكّد الصندوق خروجها في مهلتها — لا تُعاد وحدها'
    )
}
export const jobsOf = (c: Ctx, ids: number[]): Promise<Row[]> =>
  all(
    `select * from print_jobs where business_id = $1 and subject_type = $2 and subject_id = any($3::bigint[]) order by id`,
    [c.bid, SUBJECT, ids]
  )
export async function jobFor(c: Ctx, prep: number): Promise<Row | null> {
  await expireClaims(c)
  const jobs = await jobsOf(c, [prep])
  return jobs.at(-1) ?? null
}
/** الصندوقُ الذي تعود إليه: صاحبُها إن بقي معيَّنًا في فرعها، وإلّا أوّلُ معيَّن */
async function target(job: Row): Promise<number | null> {
  if (!job.branch_id) return null
  const able = await column(
    `select d.id from pos_devices d where d.business_id = $1 and d.status = 'نشط' and d.branch_id = $2 and exists (
        select 1 from pos_peripherals p where p.pos_device_id = d.id and p.active = true and p.type = 'طابعة' and p.auto_print_customer_invoices = true)
      order by d.id`,
    [job.business_id, job.branch_id]
  )
  const ids = able.map(Number)
  const own = job.pos_device_id === null ? null : Number(job.pos_device_id)
  return own !== null && ids.includes(own) ? own : (ids[0] ?? null)
}
export async function requeue(c: Ctx, job: Row): Promise<boolean> {
  const to = await target(job)
  const done = await rowCount(
    `update print_jobs set status = 'pending', pos_device_id = $2, attempts = 0, claimed_by_device_id = null, claimed_at = null,
        claim_expires_at = null, requested_at = null, failed_at = null, cancelled_at = null, last_error = null, requeued_by = $3, updated_at = ${NOW}
      where id = $1 and status = any($4)`,
    [job.id, to, c.user.id, C.JOB.REQUEUEABLE]
  )
  if (done !== 1) return false
  const name = to && (await scalar('select name from pos_devices where id = $1', [to]))
  await audit(
    c,
    job,
    name
      ? `أُعيدت إلى طابور صندوق «${name}»`
      : 'أُعيدت إلى الطابور — تنتظر صندوقًا يُعيَّن في فرعها'
  )
  return true
}
export async function confirmPrinted(c: Ctx, job: Row): Promise<boolean> {
  const done = await rowCount(
    `update print_jobs set status = 'printed', printed_at = ${NOW}, confirmed_at = ${NOW}, confirmed_by = $2,
        claim_expires_at = null, last_error = null, updated_at = ${NOW} where id = $1 and status = any($3)`,
    [job.id, c.user.id, C.JOB.CONFIRMABLE]
  )
  if (done === 1) await audit(c, job, 'أُكّد من لوحة التجهيز خروج الورقة — لا تُطبع على الصندوق')
  return done === 1
}
const LABELS: Record<string, string> = {
  pending: 'بانتظار الطباعة على الصندوق',
  claimed: 'يطبعها الصندوق الآن',
  requested: 'فُتح حوار الطباعة على الصندوق — لم يُؤكَّد خروج الورقة',
  failed: 'لم تُطبع — أعد الإرسال إلى الصندوق أو اطبعها يدويًا',
  cancelled: 'أُلغيت حين أُغلق التجهيز بعد السداد — أعد الإرسال أو اطبعها يدويًا',
}
export function jobCard(c: Ctx, job: Row | null) {
  if (!job) return null
  const label =
    job.status === 'printed'
      ? job.confirmed_at === null
        ? 'طُبعت على طابعة الصندوق'
        : 'أُكّد خروج الورقة'
      : LABELS[job.status]
  return {
    status: job.status,
    label: label ? c.t(label) : null,
    error: ['pending', 'failed', 'cancelled'].includes(job.status) ? job.last_error : null,
    confirmable: (C.JOB.CONFIRMABLE as string[]).includes(job.status),
    requeueable: (C.JOB.REQUEUEABLE as string[]).includes(job.status),
  }
}
