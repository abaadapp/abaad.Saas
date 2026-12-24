// C15 مع C16 — ملفُّ الفاتورة في رسالة «وصلت دفعتك»: المهمّةُ نفسُها بعامل Laravel وبعامل Node، والملفُّ كما رُفع إلى بديل Meta المحلّيّ (لا شيءَ يخرج من الجهاز).
//   python3 c16/hooks.py ثمّ bash c16/up.sh start، ثمّ:   node c15/whatsapp.mjs <مجلّد> && python c15/whatsapp.py <مجلّد>
// يُقارَن: الرسالةُ وقالبُها ومعرّفُ الملفّ واسمُه وصفُّها في القاعدة، وأنّ الملفَّ ليس وهميًّا ولم يبقَ على القرص؛ وwhatsapp.py يقارن مبالغَه بملفّ Laravel ونصَّه بورقة التصدير. وبمتصفّحٍ معطّل: لا رسالةَ تخرج بلا ورقتها.
import { spawnSync } from 'node:child_process'
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { actor, calls, id, L, N, POC, q, state, stub, world } from '../c16/world.mjs'
const OUT = process.argv[2] ?? 'results/c15/whatsapp'; mkdirSync(OUT, { recursive: true })
const box = () => { try { return readdirSync(`${POC}/laravel-ref/storage/app/private/whatsapp-outbox`).length } catch { return 0 } }
let bad = 0, sent = 0; const list = [], no = (m) => { bad++; console.log('✗ ' + m) }
const work = (base, env = {}) => { const o = base === L ? spawnSync('php', ['laravel-ref/artisan', 'queue:work', '--once', '--queue=whatsapp,default', '--tries=3', '--sleep=0'], { cwd: POC, encoding: 'utf8' }) : spawnSync('node', ['c16/job.mjs'], { cwd: POC, encoding: 'utf8', env: { ...process.env, ...env } }); return (o.stdout + o.stderr).slice(-600) }
async function go(base, inv, lang, env) {
  await state.restoreBaseline(); await stub([]); const m = id.m_queued
  await q("insert into whatsapp_template_mappings (scope_type, business_id, event_type, template_name, language_code, enabled, meta_status, approved_languages, body_by_language, created_at, updated_at) values ('business', 1, 'invoice_paid', 't_paid', 'ar', true, 'APPROVED', '[\"ar\",\"en\"]', '{\"ar\":\"وصلت دفعتك إلى {{1}} عن {{2}} بمبلغ {{3}}\",\"en\":\"Paid {{1}} {{2}} {{3}}\"}', now(), now()) on conflict do nothing")
  await q(`update whatsapp_messages set status = 'queued', provider_message_id = null, sent_at = null, order_id = null, customer_invoice_id = $1, event_type = 'invoice_paid', template_name = 't_paid', language_code = $2, metadata = '{"amount":4.5}' where id = $3`, [inv, lang, m])
  await q(`insert into jobs (queue, attempts, reserved_at, available_at, created_at, payload) values ('whatsapp', 0, null, 0, 0, $1)`, [id.jobs.SendWhatsAppMessage.replace('i:424242', `i:${m}`)])
  const before = box(), said = work(base, env), c = await calls(), file = c.find((x) => /\/media$/.test(x.url))?.body.find((p) => p.file !== null), msg = c.find((x) => /\/messages$/.test(x.url))
  const row = (await q('select status, error_code, body_snapshot, quota_consumed, provider_message_id is not null sent from whatsapp_messages where id = $1', [m]))[0]
  return { said, left: box() - before, pdf: file ? Buffer.from(file.body, 'base64') : null, name: file?.file ?? null, type: file?.type ?? null, msg: msg?.body ?? null, row, jobs: (await q('select attempts, reserved_at is null free from jobs order by id')) }
}
await world(['admin_a'], async () => {
  const invs = (await q("select i.id from customer_invoices i where business_id = 1 and status = 'صادرة' order by (select count(*) from customer_invoice_items x where x.customer_invoice_id = i.id) desc, id limit 3")).map((r) => Number(r.id)).concat(id.inv1)
  for (const inv of new Set(invs)) for (const lang of ['ar', 'en']) {
    const l = await go(L, inv, lang), n = await go(N, inv, lang), tag = `${inv}-${lang}`, key = (x) => JSON.stringify([x.left, x.name, x.type, x.msg, x.row, x.jobs])
    if (key(l) !== key(n)) no(`${tag}: L ${key(l)}\n   N ${key(n)} ${n.said}`)
    if (!l.pdf || !n.pdf) { no(`${tag}: لا ملفّ (${l.pdf?.length}، ${n.pdf?.length}) ${l.said} ${n.said}`); continue }
    if (n.pdf.length < 5000 || n.pdf.subarray(0, 5).toString() !== '%PDF-') no(`${tag}: ملفٌّ وهميّ ${n.pdf.length}`)
    writeFileSync(`${OUT}/${tag}.L.pdf`, l.pdf); writeFileSync(`${OUT}/${tag}.N.pdf`, n.pdf)
    await q("update users set locale = 'en' where email = 'admin_a@poc.test'") // لغةُ عامل الطابور APP_LOCALE لا لغةُ المتجر، في النظامين (LARAVEL-DIFFERENCES › C15-5)
    const e = await fetch(`${N}/admin/customer-invoices/${inv}/pdf`, { headers: { Cookie: (await actor('admin_a')).ck() } }); if (e.status !== 200) no(`${tag}: ورقةُ التصدير ${e.status}`); writeFileSync(`${OUT}/${tag}.E.pdf`, Buffer.from(await e.arrayBuffer())); list.push(tag); sent++
  }
  const x = await go(N, id.inv1, 'ar', { ABAAD_PDF_CHROMIUM: '/bin/false' })
  if (x.msg || x.pdf) no(`متصفّحٌ معطّل: خرجت رسالةٌ بلا ورقتها ${JSON.stringify(x.msg)}`); else if (!x.jobs.length || x.row.sent) no(`متصفّحٌ معطّل: المهمّةُ ضاعت ${JSON.stringify([x.row, x.jobs])}`); else console.log(`✓ متصفّحٌ معطّل: لا رسالةَ ولا رفع، والمهمّةُ باقيةٌ لتُعاد (${JSON.stringify(x.jobs)})`)
  writeFileSync(`${OUT}/list.json`, JSON.stringify(list))
  console.log(`C15-WHATSAPP ${bad || !sent ? 'FAIL' : 'PASS'} ${sent} رسالةً بملفّها في كلّ نظام`)
})
process.exit(bad || !sent ? 1 : 0)
