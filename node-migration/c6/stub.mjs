// C6 — Paymob وهميّ على 127.0.0.1 وحده، للنظامين معًا: يجيب بحسب `stub.mode` ويحفظ ما طُلب ليُقارَن. لا اتّصالَ يخرج إلى البوّابة الحقيقيّة:
// Laravel المرجعيّ (نسخةُ الاختبار) يُبدَّل فيها ثابتُ العنوان، وNode يقرأ ABAAD_PAYMOB_BASE.
import { createServer } from 'node:http'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { POC } from './lib.mjs'
export const PORT = Number(process.env.ABAAD_NODE_PORT ?? 3333) + 1000, BASE = `http://127.0.0.1:${PORT}`
export const stub = { mode: 'ok', seen: [] }
let server = null, n = 0
/** نصُّ طلب multipart ← [[اسم، قيمة]…] */
const parts = (raw) => [...raw.matchAll(/name="([^"]+)"[^\r\n]*\r\n(?:[^\r\n]+\r\n)*\r\n([\s\S]*?)\r\n--/g)].map((m) => [m[1], m[2].replace(/^pay-[a-z0-9]{32}$/, '«مرجع»')])
const ANSWERS = {
  ok: () => [201, { id: 500 + ++n, order: 900 + n, shorten_url: 'https://pay.test/x', expires_at: '2026-12-31T10:00:00', state: 'created' }],
  bare: () => [200, { id: 7, shorten_url: 'https://pay.test/y' }], nourl: () => [200, { id: 7, shorten_url: 'x' }], noid: () => [200, { shorten_url: 'https://pay.test/x' }], text: () => [200, 'ليس JSON'], down: () => [503, 'x'], missing: () => [404, {}],
  detail: () => [400, { detail: '<b>مبلغٌ</b> مرفوض' }], fields: () => [422, { amount: ['قليلٌ جدًّا'] }], silent: () => [400, {}], denied: () => [403, {}],
}
// جوابُ الإلغاء (C7): «نعم» صريحةٌ وحدها إلغاء؛ وما عدا هذه الأحوال فمن ANSWERS
const CANCELS = { ok: () => [200, { success: true }], no: () => [200, { success: false }], word: () => [200, { success: 'true' }], one: () => [200, { success: 1 }], list: () => [200, { success: ['true'] }], empty: () => [200, {}], nil: () => [200, []] }
const file = resolve(POC, 'laravel-ref/app/Support/Store/Paymob.php'), REAL = /public const BASE = '([^']*)'/.exec(readFileSync(resolve(POC, '../app/Support/Store/Paymob.php'), 'utf8'))[0]
export async function start() {
  const source = readFileSync(file, 'utf8')
  const patched = source.replace(/public const BASE = '[^']*'/, `public const BASE = '${BASE}'`)
  if (!patched.includes(BASE)) throw new Error('لم يُعثر على ثابت عنوان Paymob في النسخة المرجعيّة')
  if (patched !== source) writeFileSync(file, patched)
  if (process.env.C6_OFFLINE) return // لا مجيب: كيف يقول النظامان إنّ Paymob لا تُبلغ (وNode حين لا عنوانَ مضبوط)
  server = createServer((req, res) => {
    const chunks = []
    req.on('data', (c) => chunks.push(c)).on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8'), json = /json/.test(req.headers['content-type'] ?? '')
      stub.seen.push({ path: req.url, auth: req.headers.authorization ?? null, body: json ? JSON.parse(raw) : parts(raw) })
      const send = ([status, body]) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(typeof body === 'string' ? body : JSON.stringify(body)) }
      // Graph (واتساب): الطرفان يقرآن META_GRAPH_URL من c6/servers.sh
      if (req.url.startsWith('/graph/')) return send(stub.mode === 'nograph' ? [400, { error: { message: 'recipient not allowed', type: 'OAuthException', code: 131030 } }] : [200, { messaging_product: 'whatsapp', contacts: [{ input: 'x', wa_id: 'x' }], messages: [{ id: `wamid.STUB.${++n}` }] }])
      if (req.url === '/api/auth/tokens') return send(stub.mode === 'badkey' ? [401, {}] : stub.mode === 'authdown' ? [500, {}] : stub.mode === 'notoken' ? [200, {}] : [201, { token: 'tok' }])
      if (stub.mode === 'cut') return req.socket.destroy()
      send(((req.url.endsWith('/payment-links/cancel') && CANCELS[stub.mode]) || ANSWERS[stub.mode] || ANSWERS.ok)())
    })
  })
  await new Promise((ok, no) => server.on('error', no).listen(PORT, '127.0.0.1', ok))
}
export const reset = (mode = 'ok') => { stub.mode = mode; stub.seen = []; n = 0 }
/** والعنوانُ يعود كما في المصدر: بديلُ C9 يعترض المضيفَ الحقيقيّ */
export const stop = () => new Promise((ok) => {
  writeFileSync(file, readFileSync(file, 'utf8').replace(/public const BASE = '[^']*'/, REAL))
  server?.closeAllConnections(); server ? server.close(ok) : ok() })
