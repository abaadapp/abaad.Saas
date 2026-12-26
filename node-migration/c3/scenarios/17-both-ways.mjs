// كلُّ مهمّةٍ من الإحدى عشرة في الاتّجاهين: يدرجها طرفٌ ويأخذها الآخر، والحالُ النهائيّ كما لو كان Laravel وحده. لخطّة الرجوع (docs/SCHEDULER-CUTOVER-PLAN.md). شيفرةُ C15 وC16: تُقارَن حيث توجد
import { createCipheriv, createHmac } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
const C16 = existsSync(new URL('../../server/app/t11/gen/commands.ts', import.meta.url)), NOW = '2026-03-01 10:00:00', GONE = 999
const KEY = Buffer.from(/^APP_KEY=base64:(.*)$/m.exec(readFileSync(new URL('../../laravel-ref/.env', import.meta.url), 'utf8'))[1], 'base64')
const ENC = (() => { const iv = Buffer.alloc(16, 7), c = createCipheriv('aes-256-cbc', KEY, iv), value = Buffer.concat([c.update('synthetic'), c.final()]).toString('base64'), i = iv.toString('base64'); return Buffer.from(JSON.stringify({ iv: i, value, mac: createHmac('sha256', KEY).update(i + value).digest('hex'), tag: '' })).toString('base64') })()
let calls = []; const stub = createServer((q, r) => { let body = ''; q.on('data', (d) => (body += d)); q.on('end', () => { calls.push([q.method, q.url, q.headers.authorization ?? '', body]); r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify({ messages: [{ id: 'wamid.SYNTH' }] })) }) })
await new Promise((r) => stub.listen(0, '127.0.0.1', r)); stub.unref()
const JOBS = { AnswerInstagramEvent: [[GONE], 'default'], IssueWhatsAppOrderPayment: [[GONE], 'whatsapp'], RequestWhatsAppCoexistenceSync: [[GONE], 'whatsapp'], SendPlatformInvoiceWhatsApp: [[GONE]], SendSignupQuoteWhatsApp: [[GONE, 'en']], SendWebsiteLeadWhatsAppAlert: [[GONE, GONE]], SendWhatsAppMessage: [[GONE], 'whatsapp'] }
const L = { artisan: ['queue:work', 'database', '--once', '--queue=whatsapp,default', '--tries=3'] }, N = { work: L.artisan, now: NOW }
const mask = [{ table: 'cache_locks', column: 'owner', regex: '.*', replace: '«owner»' }, { table: 'failed_jobs', column: 'exception', regex: '[\\s\\S]*', replace: '«exception»' }, { table: 'jobs', column: 'payload', regex: '"command":"eyJ[^"]*"', replace: '"command":"«encrypted»"' }]
const HOW = { 'laravel-to-node': (p) => [{ push: p, by: 'laravel' }, N], 'node-to-laravel': (p) => [{ push: p }, L] }
const s = (name, push, setup = async () => {}, extra = {}) => [
  { name: `both-ways/${name}/row`, now: NOW, env: { QUEUE_CONNECTION: 'database' }, setup, run: [{ push }], mask, expect: (d) => (d.jobs?.inserted.length === 1 ? null : 'one row') },
  ...Object.entries(HOW).map(([way, run]) => ({ name: `both-ways/${name}/${way}`, now: NOW, env: { QUEUE_CONNECTION: 'database', META_GRAPH_URL: `http://127.0.0.1:${stub.address().port}` }, setup: async (h) => { calls = []; await setup(h) }, run: run(push), mask, maskOut: () => '', probe: () => calls, ...extra }))]
const message = async (h) => {
  await h.q("update businesses set whatsapp_enabled = true, is_demo = false, whatsapp_mode = 'abaad_shared' where id = 2"); await h.q("delete from settings where business_id is null and key like 'whatsapp%'"); await h.setting(null, 'whatsapp_enabled', '1'); await h.setting(null, 'whatsapp_shared_enabled', '1'); await h.q('delete from whatsapp_connections')
  const c = await h.ins('whatsapp_connections', { id: 700, owner_type: 'platform', purpose: 'notifications', status: 'active', phone_number_id: 'SYNTH-1', access_token: ENC, waba_id: '9000' }); await h.ins('whatsapp_messages', { id: 700, business_id: 2, whatsapp_connection_id: c.id, sender_phone_number_id: 'SYNTH-1', source_mode: 'abaad_shared', event_type: 'invoice_send', direction: 'outbound', recipient_phone: '96890000000', template_name: 'synthetic', language_code: 'ar', dedupe_key: 'both', status: 'queued' }) }
const LEAD = { name: 'سعيد', business_name: 'متجر', phone: '96890000000', email: 's@poc.test', activity: 'ورد', message: 'مرحبا', locale: 'العربية', received_at: '2026-03-01 09:00', source: 'الموقع', lead_url: 'http://127.0.0.1/x' }
export default C16 ? [
  ...Object.entries(JOBS).flatMap(([c, [args, queue]]) => s(c, [{ kind: 'job', class: c, args, ...(queue ? { queue } : {}) }], undefined, { writes: false })),
  ...s('BuildBusinessArchive', [{ kind: 'archive', id: GONE }], undefined, { writes: false }),
  ...s('SendWhatsAppMessage-that-sends', [{ kind: 'job', class: 'SendWhatsAppMessage', args: [700], queue: 'whatsapp' }], message),
  ...s('NewOrderMail', [{ kind: 'order-mail', id: 700, to: 'a@poc.test' }], (h) => h.ins('orders', { id: 700, business_id: 1, number: 'Q-1', status: 'مكتمل', payment_status: 'مدفوع', total: '10.000' }), { writes: false, mails: 1 }),
  ...s('WebsiteLeadMail', [{ kind: 'lead-mail', id: 3, to: 'x@poc.test', inquiry: LEAD }], undefined, { writes: false, mails: 1 }),
  { ...s('PurgeBusiness', [{ kind: 'purge', id: GONE }])[2], writes: false }, // المحوُ عند عامل Laravel وحده
] : []
