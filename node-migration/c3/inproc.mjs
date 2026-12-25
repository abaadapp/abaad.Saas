// C3 — للطفرات وحدها: أمرُ Node داخل عمليّة المشغّل (بلا إقلاع Adonis) كي تُختبر مئاتُ الطفرات في دقائق. إثباتُ المطابقة نفسُه يعمل بعمليّةٍ لكلّ أمر عبر ace (run-scenarios بلا C3_INPROC).
import { appendFileSync } from 'node:fs'
import { resolve } from 'node:path'
// القاعدةُ تُقرأ عند الاستيراد (t4/env.ts)، وحارسُ الفتحة قد مرّ: تُضبط على نسخة هذا العامل ثمّ تُعاد
const clock = Date.now
export const BASE = { ...process.env }; process.env.ABAAD_POC_DB = process.env.C3_DB
const dir = resolve(import.meta.dirname, '../server/app', process.env.C3_CONSOLE)
const load = (f) => import(resolve(dir, f + '.js')); const { HANDLERS: MAILS } = await load('mail_jobs')
const [{ COMMANDS }, { withCtx, db }, { freeze }, P, { setTransport }, { setHttp }, { setResolver }, { processNext }, { HANDLERS }, Q, { dnsStub, httpStub }, { call }] = await Promise.all(['registry', 'ctx', 'clock', 'support/policies', 'mail', 'http', 'commands/domains_check', 'queue_worker', 'job_handlers', 'laravel_queue', 'test_stubs', 'test_call'].map(load))
const POLICIES = structuredClone(P.POLICIES)
function parse(def, argv) {
  const flags = {}, rest = []
  for (const a of argv) { const m = /^--([\w-]+)(?:=([\s\S]*))?$/.exec(a); if (m) { const o = (def.options ?? []).find((x) => x.name === m[1]); if (!o) throw new Error('unknown option ' + a); flags[m[1]] = o.value ? (m[2] ?? '') : true } else rest.push(a) }
  return { flag: (n) => flags[n] === true, value: (n) => (flags[n] === undefined ? null : String(flags[n])), arg: (n) => rest[(def.args ?? []).findIndex((x) => x.name === n)] ?? null }
}
/** بيئةُ السيناريو تُضبط على العمليّة من أساسٍ نظيف */
export function enter(env) {
  for (const k of Object.keys(process.env)) if (!(k in env)) delete process.env[k]
  Object.assign(process.env, env)
  freeze(env.C3_NOW); for (const k of Object.keys(P.POLICIES)) P.POLICIES[k] = { ...POLICIES[k] }; if (env.C3_POLICIES) P.fakePolicies(env.C3_POLICIES.split(','))
  setTransport(async (m) => { appendFileSync(env.C3_MAIL, JSON.stringify(m) + '\n'); if (env.C3_MAIL_FAIL && m.to.includes(env.C3_MAIL_FAIL)) throw new Error('smtp down') })
  if (env.C3_DNS) setResolver(dnsStub(JSON.parse(env.C3_DNS)))
  if (env.C3_HTTP) setHttp(httpStub(JSON.parse(env.C3_HTTP), (l) => appendFileSync(env.C3_HTTP_LOG, l)))
}
const opt = (list, n) => { const a = list.find((v) => v.startsWith(`--${n}=`)); return a === undefined ? undefined : Number(a.split('=')[1]) }
export async function run(args) {
  if (['backup:run', 'subscriptions:notify'].includes(args.list?.[0])) { const at = Date.parse(process.env.C3_NOW.replace(' ', 'T') + '+04:00'); Date.now = () => at } // كما في test_entry.ts
  let out = '', code = 0, err = ''; const say = (s) => { out += s }; const mute = process.stderr.write; process.stderr.write = (s) => { err += s; return true }
  try {
    if (args.push) for (const s of args.push) { const j = s.kind === 'archive' ? Q.buildBusinessArchive(s.id, s.o) : s.kind === 'purge' ? Q.purgeBusiness(s.id, s.o) : s.kind === 'order-mail' ? Q.newOrderMail(s.to, s.id, s.o) : Q.websiteLeadMail(s.to, s.id, s.inquiry, s.o); await Q.push(db, j) }
    else if (args.call) code = await withCtx((x) => call(x, args.call), say)
    else if (args.work) { const t = process.env.C3_THROW ? { [process.env.C3_THROW]: { handle: async () => { throw new Error('boom') } } } : {}; await withCtx((x) => processNext(x, { ...HANDLERS, ...MAILS, ...t }, { queues: ['whatsapp', 'default'], tries: opt(args.work, 'tries') ?? 3, backoff: opt(args.work, 'backoff') }).then(() => 0), say) }
    else { const def = COMMANDS.find((c) => c.name === args.list[0]); code = await withCtx((x) => def.run(x, parse(def, args.list.slice(1))), say) }
  } catch (e) { code = 1; err += e.stack } finally { process.stderr.write = mute; Date.now = clock }
  return { code, out, err }
}
export const close = () => db.end()
