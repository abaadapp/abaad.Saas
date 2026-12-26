// C13 — إشعارا «سُلّمت» و«قُرئت» لرسالةٍ واحدة في اللحظة نفسها: WebhookController::applyStatus يقرأ الصفَّ بلا قفلٍ ثمّ يحفظ، فقد يُكتب الأقدمُ فوق الأحدث. أهو في Laravel نفسه؟
//   بعد بذور T11 وخادمَين ببيئة t11/env.sh:  node t11/race.mjs [مرّات]      يعدّ في كلّ نظامٍ كم انتهت «delivered» وقد قُرئت
import { L, N, db, q } from '../auto/lib.mjs'
import { createHmac } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
const env = readFileSync(resolve(import.meta.dirname, '../laravel-ref/.env'), 'utf8'), secret = process.env.META_WHATSAPP_APP_SECRET || /^META_(?:WHATSAPP_)?APP_SECRET=(.*)$/m.exec(env)?.[1].replace(/^"|"$/g, ''), TIMES = Number(process.argv[2] ?? 60)
const [m] = await q("select m.id, m.provider_message_id w, c.phone_number_id p from whatsapp_messages m join whatsapp_connections c on c.id = m.whatsapp_connection_id where m.provider_message_id is not null and c.phone_number_id is not null order by m.id limit 1")
if (!m || !secret) { console.log('لا رسالةَ في البذور أو لا سرّ: bash t11/run.sh يبذرها'); process.exit(2) }
const body = (s, t) => JSON.stringify({ object: 'whatsapp_business_account', entry: [{ id: 'x', changes: [{ field: 'messages', value: { messaging_product: 'whatsapp', metadata: { phone_number_id: m.p }, statuses: [{ id: m.w, status: s, timestamp: t }] } }] }] })
const post = (b, x) => fetch(b + '/webhooks/whatsapp', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': 'sha256=' + createHmac('sha256', secret).update(x).digest('hex') }, body: x })
const keep = (await q('select * from whatsapp_messages where id = $1', [m.id]))[0]
for (const [name, base] of [['Laravel', L], ['Node', N]]) { const out = {}; for (let i = 0; i < TIMES; i++) { await q("update whatsapp_messages set status = 'queued', delivered_at = null, read_at = null where id = $1", [m.id]); const rs = await Promise.all([body('delivered', '1700000100'), body('read', '1700000200'), body('delivered', '1700000100'), body('read', '1700000200')].map((x) => post(base, x))); if (rs.some((r) => r.status !== 200)) { out[rs.map((r) => r.status).join()] = 1; break } const [r] = await q('select status from whatsapp_messages where id = $1', [m.id]); out[r.status] = (out[r.status] ?? 0) + 1 } console.log(name, JSON.stringify(out)) }
await q('update whatsapp_messages set status = $2, delivered_at = $3, read_at = $4 where id = $1', [m.id, keep.status, keep.delivered_at, keep.read_at]); await db.end()
