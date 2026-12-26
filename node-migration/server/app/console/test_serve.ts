/** C3 — المُدخلان كما هما، بساعةٍ تبدأ حيث يريد الاختبار (c3/serve.mjs): schedule|worker|background  ["yyyy-MM-dd HH:mm:ss"] */
import { startAt } from './clock.js'
import { db } from './ctx.js'
if (process.argv[3]) startAt(process.argv[3])
// C3_HANG=<مهمّة>: معالجٌ لا يفرغ ولا يسمع القطع، ثمّ يحاول بعد مهلته أن يكتب وأن يرسل (c3/background.mjs)
if (process.env.C3_HANG) (await (await import('./state.js')).handlers())[process.env.C3_HANG] = { handle: async (x) => {
  await x.q('begin'); await x.q("insert into settings (business_id, key, value) values (null, 'c3-hang', 'in the open transaction')")
  await new Promise((r) => setTimeout(r, 3000)); const tried: string[] = []
  for (const [what, go] of [['its connection', () => x.q("insert into settings (business_id, key, value) values (null, 'c3-hang', 'late')")], ['a new connection', () => db.query("insert into settings (business_id, key, value) values (null, 'c3-hang', 'late')")], ['a request', () => fetch(process.env.C3_LATE!)], ['a socket', async () => { const { connect } = await import('node:net'); await new Promise<void>((ok, no) => connect(Number(new URL(process.env.C3_LATE!).port), '127.0.0.1', ok).on('error', no)) }]] as const) tried.push(`${what}: ${await (go as any)().then(() => 'WENT OUT', () => 'refused')}`)
  process.stdout.write(JSON.stringify({ event: 'late', tried }) + '\n'); await new Promise(() => {}) } }
try { if (process.argv[2] === 'worker') await (await import('./serve_worker.js')).serve({ sleep: 200 }); else if (process.argv[2] === 'background') await (await import('./serve_background.js')).serve({ sleep: 200, settle: Number(process.env.C3_SETTLE ?? 30000) }); else await (await import('./serve_schedule.js')).serve() } catch (e: any) { process.stderr.write(e.message + '\n'); process.exitCode = 1 }
await db.end()
