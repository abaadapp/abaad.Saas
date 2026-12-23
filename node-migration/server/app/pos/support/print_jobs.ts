/** C5 — PrintJobs من جهة الصندوق: الحجزُ والردُّ والتأكيد. الحجزُ جملةُ UPDATE شرطيّة لا قفل، فلا يفوز بالورقة إلّا صندوقٌ واحد */
import { stamp } from '../../console/clock.js'
import type { Ctx } from '../http.js'
import { C } from '../constants.js'
import type { Device } from './terminal.js'
import type { Row, Work } from './work.js'

const J = C.PRINT_JOB
const P = C.PRINT
const NOW = `date_trunc('second', now() at time zone 'Asia/Muscat')`
export const preparationsOn = async (x: Work, bid: number): Promise<boolean> => Boolean((await x.one('select customer_invoice_preparation_enabled as on from businesses where id = $1', [bid]))?.on)

const PRINTER = `p.active = true and p.type = '${C.PRINTER}' and p.auto_print_customer_invoices = true`
/** صناديقُ الفرع التي عُيّنت لأوراق الفواتير، بترتيب معرّفاتها */
const designated = async (x: Work, bid: number, branchId: number): Promise<{ id: number; name: string }[]> =>
  (await x.q(
    `select d.id, d.name from pos_devices d where d.business_id = $1 and d.status = $2 and d.branch_id = $3
        and exists (select 1 from pos_peripherals p where p.pos_device_id = d.id and ${PRINTER}) order by d.id`,
    [bid, C.DEVICE_ACTIVE, branchId]
  )) as any
export const serves = async (x: Work, d: Device): Promise<boolean> =>
  d.status === C.DEVICE_ACTIVE && (await preparationsOn(x, d.business_id)) && (await x.one(`select 1 from pos_peripherals p where p.pos_device_id = $1 and ${PRINTER} limit 1`, [d.id])) !== null
async function target(x: Work, job: Row): Promise<number | null> {
  const eligible = job.branch_id ? await designated(x, job.business_id, job.branch_id) : []
  return (eligible.find((d) => d.id === job.pos_device_id) ?? eligible[0])?.id ?? null
}
export async function numberOf(x: Work, job: Row): Promise<string | null> {
  const r = await x.one(
    `select i.number from customer_invoice_preparations p left join customer_invoices i on i.id = p.customer_invoice_id and i.business_id = $1 where p.business_id = $1 and p.id = $2`,
    [job.business_id, job.subject_id]
  )
  return r?.number ?? null
}
async function audit(x: Work, job: Row, what: string) {
  const number = await numberOf(x, job)
  await x.log('status', 'ورقة الصندوق' + (number && number !== '0' ? ' للفاتورة ' + number : '') + ': ' + what, { subjectId: Number(job.subject_id), subjectType: String(job.subject_type) })
}

/** حجزٌ انقضت مهلتُه، وورقةٌ لم يستلمها أحد: كلاهما «فشل» */
export async function expireClaims(x: Work, c: Ctx, bid: number): Promise<void> {
  const claimedGone = `status = '${J.CLAIMED}' and claim_expires_at < ${NOW}`
  const pendingGone = `status = '${J.PENDING}' and updated_at < ${NOW} - interval '${P.PENDING_HOURS} hours'`
  const expired = await x.q(`select * from print_jobs where business_id = $1 and ${claimedGone} order by id`, [bid])
  for (const job of await x.q(`select * from print_jobs where business_id = $1 and ${pendingGone} order by id`, [bid])) {
    const { count } = await x.exec(`update print_jobs set status = $2, failed_at = ${NOW}, last_error = $3, updated_at = ${NOW} where id = $1 and ${pendingGone}`, [
      job.id, J.FAILED, c.t('لم يستلمها صندوق خلال :hours ساعة — لم يُطبع منها شيء. تحقّق من صندوق الفرع وطابعته ثم أعد الإرسال.', { hours: P.PENDING_HOURS }),
    ])
    if (count === 1) await audit(x, job, 'لم يستلمها صندوق في مهلتها — لم يُطبع منها شيء')
  }
  for (const job of expired) {
    const { count } = await x.exec(`update print_jobs set status = $2, failed_at = ${NOW}, last_error = $3, claim_expires_at = null, updated_at = ${NOW} where id = $1 and ${claimedGone}`, [
      job.id, J.FAILED, c.t('لم يؤكّد الصندوق خروج الورقة في مهلتها — تحقّق من الطابعة ثم أعد الإرسال.'),
    ])
    if (count === 1) await audit(x, job, 'لم يؤكّد الصندوق خروجها في مهلتها — لا تُعاد وحدها')
  }
}
/** ورقُ هذا الصندوق، وما وُجّه إلى صندوقٍ لم يعد يستلم في فرعه */
async function candidates(x: Work, d: Device, columns: string, tail = ''): Promise<Row[]> {
  const here = (await designated(x, d.business_id, d.branch_id!)).map((r) => r.id)
  return x.q(
    `select ${columns} from print_jobs where business_id = $1 and status = $2 and branch_id = $3 and (pos_device_id is null or pos_device_id = $4 or pos_device_id <> all($5))${tail}`,
    [d.business_id, J.PENDING, d.branch_id, d.id, here]
  )
}
export const waitingFor = async (x: Work, d: Device): Promise<number> => Number((await candidates(x, d, 'count(*) as n'))[0].n)
export const awaiting = (x: Work, d: Device): Promise<Row[]> =>
  x.q('select * from print_jobs where business_id = $1 and status = $2 and claimed_by_device_id = $3 order by id limit 10', [d.business_id, J.REQUESTED, d.id])

export async function claim(x: Work, c: Ctx, d: Device): Promise<Row | null> {
  await expireClaims(x, c, d.business_id)
  if (!(await serves(x, d))) return null
  for (const row of await candidates(x, d, 'id, pos_device_id', ' order by id limit 10')) {
    const from = row.pos_device_id
    const { count } = await x.exec(
      `update print_jobs set status = $2, pos_device_id = $3, claimed_by_device_id = $3, claimed_at = ${NOW}, claim_expires_at = ${NOW} + interval '${P.CLAIM_SECONDS} seconds', attempts = attempts + 1, updated_at = ${NOW}
        where id = $1 and status = $4 and pos_device_id is not distinct from $5::bigint`,
      [row.id, J.CLAIMED, d.id, J.PENDING, from]
    )
    if (count !== 1) continue
    const job = (await x.one('select * from print_jobs where id = $1', [row.id]))!
    await audit(x, job, from !== null && from !== d.id ? `صندوقُها لم يعد يستلمها — حجزها صندوق «${d.name}» في فرعها ليطبعها` : `حجزها صندوق «${d.name}» ليطبعها`)
    return job
  }
  return null
}
/** ما جرى للورقة المحجوزة — ولا يكتب على حجز غيره */
export const acknowledge = (x: Work, c: Ctx, jobId: number, d: Device, ok: boolean, said: string | null, error: string | null, mayHavePrinted: boolean): Promise<boolean> =>
  x.tx(async () => {
    const job = await x.one('select * from print_jobs where id = $1 for update', [jobId])
    if (!job || job.status !== J.CLAIMED || job.claimed_by_device_id !== d.id) return false
    const via = (P.VIAS as string[]).includes(String(said)) ? said : null
    const cleared = { via, last_error: null, claim_expires_at: null }
    if (ok && via === P.CONFIRMED_VIA) {
      await x.update('print_jobs', job, { status: J.PRINTED, printed_at: stamp(), ...cleared })
      await audit(x, job, `طبعها صندوق «${d.name}» على طابعته`)
      return true
    }
    if (ok) {
      await x.update('print_jobs', job, { status: J.REQUESTED, requested_at: stamp(), ...cleared })
      await audit(x, job, `فُتح حوار طباعتها على صندوق «${d.name}» — بانتظار تأكيد خروج الورقة`)
      return true
    }
    const retry = !mayHavePrinted && job.attempts < P.MAX_ATTEMPTS
    const status = !retry ? J.FAILED : !(await preparationsOn(x, job.business_id)) ? J.CANCELLED : J.PENDING
    await x.update('print_jobs', job, {
      status,
      failed_at: status === J.FAILED ? stamp() : null,
      cancelled_at: status === J.CANCELLED ? stamp() : null,
      via,
      last_error: [...(error !== null && error !== '' && error !== '0' ? error : c.t('لم تُطبع الورقة'))].slice(0, 255).join(''),
      claimed_by_device_id: status === J.PENDING ? null : job.claimed_by_device_id,
      claim_expires_at: null,
    })
    await audit(x, job,
      status === J.PENDING ? `لم تخرج على صندوق «${d.name}» ولم يُرسل منها شيء — عادت إلى طابوره`
      : status === J.CANCELLED ? `لم تخرج على صندوق «${d.name}» — وأُغلق التجهيز بعد السداد فلم تعد إلى الطابور`
      : mayHavePrinted ? `لم يكتمل إرسالها على صندوق «${d.name}» وقد يكون خرج بعضها — لا تُعاد وحدها`
      : `لم تخرج على صندوق «${d.name}» بعد ${job.attempts} محاولات — لا تُعاد وحدها`)
    return true
  })
/** «لم تخرج» — تعود إلى طابورها */
export async function notPrinted(x: Work, c: Ctx, job: Row, d: Device): Promise<boolean> {
  const { count } = await x.exec(
    `update print_jobs set status = $2, pos_device_id = $3, claimed_by_device_id = null, claimed_at = null, requested_at = null, last_error = $4, updated_at = ${NOW} where id = $1 and status = $5 and claimed_by_device_id = $6`,
    [job.id, J.PENDING, await target(x, job), c.t('قال الصندوق إن الورقة لم تخرج.'), J.REQUESTED, d.id]
  )
  if (count === 1) await audit(x, job, `قال الكاشير على صندوق «${d.name}» إنّها لم تخرج — عادت إلى الطابور`)
  return count === 1
}
/** «خرجت» */
export async function confirmPrinted(x: Work, job: Row, userId: number, d: Device): Promise<boolean> {
  const { count } = await x.exec(
    `update print_jobs set status = $2, printed_at = ${NOW}, confirmed_at = ${NOW}, confirmed_by = $3, claim_expires_at = null, last_error = null, updated_at = ${NOW} where id = $1 and status = $4 and claimed_by_device_id = $5`,
    [job.id, J.PRINTED, userId, J.REQUESTED, d.id]
  )
  if (count === 1) await audit(x, job, `أكّد الكاشير على صندوق «${d.name}» خروج الورقة`)
  return count === 1
}
/** ما وُجّه إلى صندوقٍ لم يعد يستلم: إلى أخيه في الفرع، أو إلى الانتظار */
export async function release(x: Work, d: Pick<Device, 'id' | 'business_id' | 'name'>): Promise<void> {
  for (const job of await x.q('select * from print_jobs where business_id = $1 and status = $2 and pos_device_id = $3 order by id', [d.business_id, J.PENDING, d.id])) {
    const to = await target(x, job)
    if (to === d.id) continue
    const { count } = await x.exec(`update print_jobs set pos_device_id = $2, updated_at = ${NOW} where id = $1 and status = $3 and pos_device_id = $4`, [job.id, to, J.PENDING, d.id])
    if (count !== 1) continue
    const name = to ? (await x.one('select name from pos_devices where id = $1', [to]))?.name : null
    await audit(x, job, name && name !== '0' ? `لم يعد صندوق «${d.name}» يستلمها — وُجّهت إلى «${name}» في فرعها` : `لم يعد صندوق «${d.name}» يستلمها — تنتظر صندوقًا يُعيَّن في فرعها`)
  }
}
