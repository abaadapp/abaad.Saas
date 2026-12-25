import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { now, stamp, unix } from '../clock.js'
import { type Ctx, env, envOn } from '../ctx.js'
import { FAILED, OK, command } from '../define.js'
import { storage } from '../support/files.js'

const KEY = 'pos:printing-watch:confirmed', PENDING_HOURS = 24
const sha1 = (s: string) => createHash('sha1').update(s).digest('hex')
/** FileStore: المسارُ من بصمة المفتاح، والمتنُ عشرةُ أرقامٍ للأجل ثمّ serialize — فيقرأ كلُّ طرفٍ ما تركه الآخر */
const file = () => { const h = sha1(KEY); return resolve(storage(), '../framework/cache/data', h.slice(0, 2), h.slice(2, 4), h) }
function remembered(): string | null {
  if (!existsSync(file())) return null
  const s = readFileSync(file(), 'utf8'), m = /^(\d{10})s:\d+:"([^"]*)";$/.exec(s)
  return m && Number(m[1]) > unix() ? m[2] : null
}
const remember = (v: string) => { mkdirSync(dirname(file()), { recursive: true }); writeFileSync(file(), `9999999999s:${Buffer.byteLength(v)}:"${v}";`) }
type Issue = { code: string; level: string }

/** PrintingAudit::collect لما تحتاجه المراقبةُ وحدَه — في معاملة قراءةٍ فقط. الحكمُ على كلّ صندوقٍ شيفرةُ C4 (settings/till_health.ts) */
async function collect(x: Ctx): Promise<{ found: { bid: number; till: number; codes: Issue[] }[]; queue: Record<string, number> }> {
  const c4 = '../../settings/till_health.js', { assess } = await import(c4)
  return x.tx(async () => {
    await x.q('set transaction read only'); await x.q('set local statement_timeout = 30000')
    const devices = await x.q('select id, business_id, branch_id, name, status, activated_at, last_seen_at from pos_devices order by id')
    const peripherals = await x.q('select id, business_id, pos_device_id, name, type, connection, address, port, active, auto_print, is_receipt_printer from pos_peripherals where pos_device_id is not null order by id')
    const found: { bid: number; till: number; codes: Issue[] }[] = []
    for (const bid of [...new Set(devices.map((d) => d.business_id as number))].sort((a, b) => a - b)) {
      const mine = devices.filter((d) => d.business_id === bid), own = new Set(mine.map((d) => d.id))
      // ملحقُ المتجر على صندوقٍ من صناديقه وحدها
      for (const [till, issues] of assess(mine, peripherals.filter((p) => p.business_id === bid && own.has(p.pos_device_id))) as Map<number, Issue[]>) found.push({ bid, till, codes: [...new Map(issues.map((i) => [i.code, i])).values()] })
    }
    const n = async (sql: string, v: unknown[]) => Number((await x.one(sql, v))!.n)
    return { found, queue: {
      claim_expired: await n("select count(*) as n from print_jobs where status = 'claimed' and claim_expires_at < $1", [stamp()]),
      pending_stale: await n("select count(*) as n from print_jobs where status = 'pending' and updated_at < $1", [stamp(now().minus({ hours: PENDING_HOURS }))]),
    } }
  })
}

/** PrintingWatch — سطرٌ في السجلّ حين يتغيّر ما ثبت. لا يكتب في القاعدة حرفًا: البصمةُ ملفّ */
export default command({
  name: 'pos:printing-watch', description: 'المراقبة اليومية لصحة الصناديق وطابعاتها — مطفأة إلا بموافقة المالك',
  async run(x) {
    if (!envOn('POS_PRINTING_AUDIT_ENABLED')) { x.line(x.__('المراقبة اليومية مطفأة (POS_PRINTING_AUDIT_ENABLED). لم يُقرأ شيء.')); return OK }
    const store = env('POS_PRINTING_WATCH_STORE', 'file') || 'file'
    if (store === 'database') { x.error(x.__('مخزن المراقبة «:store» في القاعدة — اختر مخزنًا غيرها (POS_PRINTING_WATCH_STORE).', { store })); return FAILED }
    if (store !== 'file') { x.report(new Error(`pos:printing-watch: cache store "${store}" is not ported — use file`)); return FAILED }
    const { found, queue } = await collect(x)
    const confirmed = [...found.flatMap((f) => f.codes.filter((i) => i.level === 'confirmed').map((i) => `${f.bid}:${f.till}:${i.code}`)), ...Object.entries(queue).filter(([, k]) => k > 0).map(([kind, k]) => `queue:${kind}:${k}`)].sort((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)))
    const print = createHash('sha256').update(confirmed.join('|')).digest('hex')
    if (remembered() === print) return OK
    remember(print)
    const tills = (level: string) => { const out: Record<string, number> = {}; for (const f of found) for (const i of f.codes) if (i.level === level) out[i.code] = (out[i.code] ?? 0) + 1; return out }
    x.report('pos.printing-health changed', { level: 'warning', confirmed_tills_by_code: tills('confirmed'), suspected_tills_by_code: tills('suspected'), stuck_jobs: queue, businesses_confirmed: new Set(found.filter((f) => f.codes.some((i) => i.level === 'confirmed')).map((f) => f.bid)).size })
    x.line('changed')
    return OK
  },
})
