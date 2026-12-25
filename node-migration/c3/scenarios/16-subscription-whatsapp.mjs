// إنذارُ الاشتراك بواتساب حين يكون للمنصّة رقمُ إشعارات: Graph بديلٌ على الجهاز، وتُقارَن النداءاتُ نفسُها (المسار والتخويل والمتن) والبريدُ والمخرج. شيفرةُ C16: تُقارَن حيث توجد
import { createCipheriv, createHmac } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
const C16 = existsSync(new URL('../../server/app/t11/gen/generated/classes/SubscriptionWhatsApp.ts', import.meta.url)), SUB = 'subscriptions:notify'
const KEY = Buffer.from(/^APP_KEY=base64:(.*)$/m.exec(readFileSync(new URL('../../laravel-ref/.env', import.meta.url), 'utf8'))[1], 'base64')
const ENC = (() => { const iv = Buffer.alloc(16, 7), c = createCipheriv('aes-256-cbc', KEY, iv), value = Buffer.concat([c.update('synthetic'), c.final()]).toString('base64'), i = iv.toString('base64'); return Buffer.from(JSON.stringify({ iv: i, value, mac: createHmac('sha256', KEY).update(i + value).digest('hex'), tag: '' })).toString('base64') })()
let calls = [], answers = {}
const stub = createServer((q, r) => { let body = ''; q.on('data', (d) => (body += d)); q.on('end', () => {
  calls.push([q.method, q.url, q.headers.authorization ?? '', body]); const say = (s, v) => { r.writeHead(s, { 'content-type': 'application/json' }); r.end(typeof v === 'string' ? v : JSON.stringify(v)) }
  if (q.method === 'GET') return answers.templates === null ? say(500, { error: { message: 'x', code: 1 } }) : say(200, /after=/.test(q.url) ? { data: answers.more } : { data: answers.templates, ...(answers.more ? { paging: { next: 'http://127.0.0.1/n', cursors: { after: 'CUR' } } } : {}) })
  const to = JSON.parse(body).to; return to in (answers.fail ?? {}) ? (answers.fail[to] === 'cut' ? q.socket.destroy() : say(answers.fail[to], { error: { message: 'no', code: 131026 } })) : say(200, { messages: [{ id: 'wamid.' + to }] }) }) })
if (C16) { await new Promise((r) => stub.listen(0, '127.0.0.1', r)); stub.unref() }
const NAMES = ['ends_soon', 'ends_today', 'grace', 'locked'].map((n) => 'abaad_subscription_' + n), rows = (languages, status = 'APPROVED') => NAMES.flatMap((name) => languages.map((language) => ({ id: name, name, language, status, category: 'UTILITY' })))
const ends = (h, id, at, o = {}) => h.q('update businesses set ends_at = $2, email = $3, phone = $4, is_demo = $5 where id = $1', [id, at, o.email === undefined ? `s${id}@poc.test` : o.email, o.phone === undefined ? '9000000' + id : o.phone, o.demo ?? false])
const five = async (h) => { for (const [i, d] of [[1, '2026-03-29'], [2, '2026-03-15'], [3, '2026-03-09'], [4, '2026-03-07'], [5, '2026-03-16']]) await ends(h, i, d) }
const s = (name, a, setup, { line = {}, sent, ...extra } = {}) => ({ name: `${SUB}/whatsapp-${name}`, now: '2026-03-15 07:30:00', run: [[SUB]], writes: false, env: { META_GRAPH_URL: C16 ? `http://127.0.0.1:${stub.address().port}` : '' },
  setup: async (h) => { calls = []; answers = a; await h.q('update businesses set ends_at = null'); await h.q('delete from whatsapp_connections'); await h.ins('whatsapp_connections', { owner_type: 'platform', purpose: 'notifications', status: 'active', phone_number_id: 'SYNTH-1', access_token: ENC, waba_id: '9000', ...line }); await setup(h) },
  probe: () => calls, expect: (d, o) => (sent === undefined || o[0].out.includes(`واتساب: ${sent}.`) ? null : `sent ${sent}: ` + o[0].out), ...extra })
export default C16 ? [
  s('every-stage', { templates: rows(['ar', 'en']) }, five, { sent: 4 }),
  s('once-a-day', { templates: rows(['ar']) }, five, { run: [[SUB], [SUB], { now: '2026-03-16 07:30:00', list: [SUB] }], sent: 4 }),
  s('nobody-today-asks-nobody', { templates: rows(['ar']) }, async () => {}, { sent: 0 }),
  s('templates-not-approved', { templates: rows(['ar'], 'PENDING') }, five, { sent: 0 }),
  s('no-templates-at-all', { templates: [] }, five, { sent: 0 }),
  s('templates-cannot-be-read', { templates: null }, five, { sent: 0 }),
  s('approved-on-the-second-page', { templates: [{ name: 'other', language: 'ar', status: 'APPROVED' }], more: rows(['ar_AE'], 'approved') }, five, {}),
  s('no-waba', { templates: rows(['ar']) }, five, { line: { waba_id: null }, sent: 0 }),
  s('in-the-owners-language', { templates: rows(['ar', 'en']) }, async (h) => { await five(h); await h.setting(null, 'locale', 'en'); await h.setting(2, 'locale', 'ar'); await h.q("update businesses set name_en = 'Shop One' where id = 1") }, { sent: 4 }),
  s('english-not-approved-falls-back', { templates: rows(['ar']) }, async (h) => { await five(h); await h.setting(null, 'locale', 'en') }, { sent: 4 }),
  s('demo-no-phone-no-mail', { templates: rows(['ar']) }, async (h) => { await ends(h, 1, '2026-03-16', { demo: true }); await ends(h, 2, '2026-03-16', { phone: '12' }); await ends(h, 3, '2026-03-16', { email: null }); await ends(h, 5, '2026-03-16', { email: '  ' }) }, { sent: 2 }),
  s('meta-refuses-one-and-cuts-another', { templates: rows(['ar']), fail: { 96890000001: 400, 96890000002: 'cut', 96890000003: 500 } }, async (h) => { for (const i of [1, 2, 3, 5]) await ends(h, i, '2026-03-16') }, { run: [[SUB], [SUB]], sent: 1 }),
  s('mail-fails-whatsapp-goes', { templates: rows(['ar']) }, five, { env: { META_GRAPH_URL: `http://127.0.0.1:${stub.address().port}`, C3_MAIL_FAIL: 's1@' }, sent: 4 }),
  s('arabic', { templates: rows(['ar']) }, five, { locale: 'ar', sent: 4 }),
  s('dry-asks-nobody', { templates: rows(['ar']) }, five, { run: [[SUB, '--dry']] }),
] : []
