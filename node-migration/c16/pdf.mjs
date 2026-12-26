// C16 — ملفُّ الفاتورة في رسالة «وصلت دفعتُك» بمحرّك C15 الحقيقيّ: المهمّةُ نفسُها بعاملَي النظامين، والملفّان كما وصلا بديلَ Meta (127.0.0.1) يُقارَنان بـc16/pdf.py؛ ثمّ ما يقع حين يتعطّل المحرّك.   C16_PYTHON=…/python node c16/pdf.mjs
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readlinkSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { sql } from './scenarios_orders.mjs'
import { papers, run, print, side } from './runner.mjs'
import { id, L, N, OUT, POC, q, world } from './world.mjs'
if (!existsSync(resolve(POC, 'server/app/pdf/draw.ts'))) { console.log('FAIL  [c16] الورقة — محرّكُ C15 (server/app/pdf/draw.ts) ليس في الشجرة: يُدمج migration/c15-pdf أوّلًا'); process.exit(1) }
const DIR = resolve(OUT, 'papers'); rmSync(DIR, { recursive: true, force: true }); mkdirSync(DIR, { recursive: true })
const job = { job: true }
let bad = 0, n = 0
const say = (ok, name, why = '') => { n++; if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name} ${why}`) }
await world([], async () => {
  const queue = (k) => sql(`insert into jobs (queue, attempts, reserved_at, available_at, created_at, payload) values ('whatsapp', 0, null, 0, 0, '${id.jobs.SendWhatsAppMessage.replaceAll("'", "''").replace('i:424242', `i:${id[k]}`)}')`)
  const row = (inv, lang = 'ar') => sql(`update whatsapp_messages set status = 'queued', provider_message_id = null, sent_at = null, order_id = null, language_code = '${lang}', customer_invoice_id = ${id[inv]}, event_type = 'invoice_paid', metadata = '{"amount":4.5}' where id = ${id.m_queued}`)
  const items = (inv, k, x = '') => [`insert into customer_invoice_items (customer_invoice_id, description, quantity, unit_price, discount, tax_rate, tax_amount, line_total, sort_order, created_at, updated_at) select ${id[inv]}, case when g % 2 = 0 then 'باقة ورد جوري رقم ' || g else 'Rose bouquet no ' || g end, g, 2.5, 0.25, 5, 0.125 * g, 2.5 * g - 0.25, g, now(), now() from generate_series(1, ${k}) g`, `update customer_invoices set subtotal = 12.5, discount_total = 1.25, tax_total = 0.563, total = 11.813, notes = 'سلّم قبل المغرب', po_number = 'PO-77' ${x} where id = ${id[inv]}`]
  const cases = [['عربيّة', 'inv1', 'ar', items('inv1', 3)], ['إنجليزيّة', 'inv_en', 'en', items('inv_en', 3)], ['بلا بنود', 'inv1', 'ar', []], ['سبعون بندًا على صفحات', 'inv1', 'ar', items('inv1', 70)], ['بلغة متجرٍ إنجليزيّ', 'inv1', 'en', [...items('inv1', 5), "delete from settings where key = 'locale'", "insert into settings (business_id, key, value) values (null, 'locale', 'en')"]], ['رقمُها عربيّ', 'inv1', 'ar', [...items('inv1', 2), `update customer_invoices set number = 'فاتورة ٩٩/٢' where id = ${id.inv1}`]]]
  for (const [name, inv, lang, before] of cases) {
    const def = { name: `pdf ${name}`, as: null, before, must: 'whatsapp_messages', steps: [row(inv, lang), queue('m_queued'), job] }
    papers.length = 0
    const r = await run(def), [a, b, ...more] = papers // ما كُتب في القاعدة، والاسمُ والنوعُ في الرفع، والقالبُ الذي يحمله
    if (!r.ok) print(r)
    say(r.ok && a && b && !more.length, `${def.name}: المهمّةُ والرفعُ والقالب`, r.ok ? '' : `ملفّات ${papers.length}`)
    if (a) writeFileSync(resolve(DIR, `${name}.laravel.pdf`), a); if (b) writeFileSync(resolve(DIR, `${name}.node.pdf`), b)
  }
  // المحرّكُ لا يعمل: لا يُرفع شيءٌ ولا تُرسل رسالة، وتُعاد المهمّةُ ثمّ يُقيَّد الفشل
  const out = (s) => ({ files: s.calls.filter((c) => c.url.endsWith('/media')).length, sent: s.calls.filter((c) => c.url.endsWith('/messages')).length, jobs: s.rows.jobs?.inserted.length ?? 0, dead: s.rows.failed_jobs?.inserted.length ?? 0 })
  const broken = { name: 'x', as: null, before: items('inv1', 3) }
  process.env.ABAAD_PDF_CHROMIUM = '/bin/false'
  const once = await side(N, { ...broken, steps: [row('inv1'), queue('m_queued'), job] }), three = await side(N, { ...broken, steps: [row('inv1'), queue('m_queued'), job, { job: true, ripe: true }, { job: true, ripe: true }] })
  delete process.env.ABAAD_PDF_CHROMIUM
  say(JSON.stringify(out(once)) === '{"files":0,"sent":0,"jobs":1,"dead":0}', 'متصفّحٌ لا يُقلع: لا ملفَّ ولا رسالة، والمهمّةُ تُعاد', JSON.stringify(out(once)))
  say(JSON.stringify(out(three)) === '{"files":0,"sent":0,"jobs":0,"dead":1}' && three.rows.whatsapp_messages?.updated.some((x) => x.after.status === 'failed'), 'ثلاثُ محاولات: يُقيَّد الفشلُ ولا رسالة', JSON.stringify(out(three)))
  const back = await side(N, { ...broken, steps: [row('inv1'), queue('m_queued'), { job: true, env: { ABAAD_PDF_CHROMIUM: '/bin/false' } }, { job: true, ripe: true }] })
  say(JSON.stringify(out(back)) === '{"files":1,"sent":1,"jobs":0,"dead":0}', 'عاد المحرّكُ في المحاولة الثانية: رسالةٌ واحدة بملفّها', JSON.stringify(out(back)))
})
// من هذه الفتحة وحدها: متصفّحُ جارتها ليس يتيمَنا
const left = String(spawnSync('pgrep', ['-f', `user-data-dir=.*abaad-pdf-`], { encoding: 'utf8' }).stdout.split('\n').filter((p) => { try { return p && readlinkSync(`/proc/${p}/cwd`).startsWith(resolve(import.meta.dirname, '..')) } catch { return false } }).length)
say(left === '0', 'لا متصفّحَ يتيمًا بعد العامل', left)
const py = spawnSync(process.env.C16_PYTHON ?? process.env.C15_PYTHON ?? 'python3', ['c16/pdf.py', DIR], { cwd: POC, encoding: 'utf8' })
console.log(py.stdout + py.stderr.slice(-600)); if (py.status) bad++
console.log(`${bad ? 'FAIL' : 'PASS'}  [c16] ورقةُ «وصلت دفعتُك» بمحرّك C15 — ${n} فحصًا و${(py.stdout.match(/^(PASS|FAIL)/gm) ?? []).length} ورقة، ${bad} مختلف`); process.exit(bad ? 1 : 0)
