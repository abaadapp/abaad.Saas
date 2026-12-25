// C6 — كلُّ طفرةٍ في القسم (المولَّدُ والمكتوبُ بيد) على خادمٍ حيّ يبدّلها برقمها. لا يُشغَّل مباشرةً: bash c6/mutate_all.sh [section|public|register|lab|whole] [k/n]
//   الشاهدُ لا يشهد إلّا إن مرّ بلا طفرة، والقتلُ لا يُحسب إلّا إن عاد الشاهدُ سليمًا بعد نزعها. والنتيجةُ سطرًا سطرًا في results/all-<suite>-<k>.jsonl، ويُكمل ما توقّف.
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { compareResponses, gaps } from '../auto/lib.mjs'
import { OUT, POC } from './lib.mjs'
import { restart } from './node.mjs'
import { actor, fetchPage, id, N, q, state, world } from './world.mjs'
const [suite = 'section', shard = '0/1'] = process.argv.slice(2), [k, n] = shard.split('/').map(Number), gp = gaps(), CAP = Number(process.env.C6_CAP ?? 1e9), t0 = Date.now(), sec = () => Math.round((Date.now() - t0) / 1000)
const LIST = JSON.parse(readFileSync(resolve(OUT, 'all-mutants.json'), 'utf8')), DONE = resolve(OUT, `all-${suite}-${k}.jsonl`), REACH = resolve(OUT, `all-${suite}-reach.json`)
process.env.NODE_OPTIONS = `--import ${POC}/c6/mut_preload.mjs`
const control = async (m) => (await fetch(`http://127.0.0.1:${process.env.C6_MUT_PORT}/${m}`, { signal: AbortSignal.timeout(4000) })).json()
const arm = async (m) => { for (let i = 0; ; i++) try { return await control(m) } catch (e) { if (i > 2) throw e; await restart() } }
const timed = (work, ms = 30000) => { let t; return Promise.race([work, new Promise((_, no) => (t = setTimeout(() => no(new Error('timeout')), ms)))]).finally(() => clearTimeout(t)) }
// ── الشهود: { name, look() ⇒ null إن طابق، أو أوّلُ فرق } ──
const witnesses = []
/** قراءاتٌ تُقاس بجواب Node السليم نفسِه، وقد طابق Laravel في pages وpapers وregister */
const reads = (name, before, asks) => {
  let base = null
  const take = async () => {
    await state.restoreBaseline()
    if (typeof before === 'function') await before(); else for (const s of before) await q(s)
    const out = []
    for (const [who, path, opts = {}] of asks) {
      if (opts.file) { const r = await fetch(N + path, { redirect: 'manual', headers: who === null ? {} : { Cookie: (await actor(who)).ck() } }); out.push({ file: [r.status, r.headers.get('content-disposition'), r.headers.get('content-type'), r.headers.get('location'), r.headers.getSetCookie().filter((v) => /^download_token=/.test(v)).map((v) => v.replace(/expires=[^;]+/i, '')), opts.rows ? JSON.stringify(await q(opts.rows)).replace(/"pdf_hash":"[0-9a-f]{64}"/g, '"pdf_hash":"«بصمة»"') : '', opts.rows ? (await r.text()).slice(0, 4) : path.includes('xlsx') ? (await r.arrayBuffer()).byteLength : await r.text(), JSON.stringify(await q('select action, description, subject_type from activity_logs order by id desc limit 1'))] }); continue }
      const r = await fetchPage(N, who === null ? null : await actor(who), path, { xhr: true, ...opts })
      for (const t of ['form_token', 'edit_token']) if (r.page?.props && t in r.page.props) r.page.props[t] = typeof r.page.props[t]
      out.push(r)
    }
    return out
  }
  const differ = (a, b) => { for (const [i, x] of a.entries()) { const y = b[i]; if (x.file) { if (JSON.stringify(x.file) !== JSON.stringify(y.file)) return `${asks[i][1]}: file`; continue } const diffs = compareResponses(x, y, gp).diffs.filter((d) => !(x.status >= 500 && y.status >= 500)); if (diffs.length) return `${asks[i][0]} ${asks[i][1]} ${diffs[0].path}` } return null }
  witnesses.push({ name, race: false, look: async () => { const now = await take(); if (!base) { base = now; return null } return differ(base, now) }, renew: () => (base = null) })
}
const chunk = (xs, size) => Array.from({ length: Math.ceil(xs.length / size) }, (_, i) => xs.slice(i * size, i * size + size))
let actors = [], prepare = async () => {}
if (suite === 'section') {
  const { run } = await import('./runner.mjs'), { default: scenarios, actorsOf } = await import('./scenarios.mjs'), { PAGES, DOORS } = await import('./pages.mjs'), { situations } = await import('./papers.mjs')
  const people = ['admin_a', 'c6_view', 'c6_issue', 'c6_none', 'c6_finance', 'cashier_a', 'admin_b', 'support:admin_a', 'sales_a']
  actors = [...new Set([...actorsOf(() => true), ...people, 'c6_history', 'accountant_a', 'c6_approves', 'c6_asks', 'super', 'psales', 'c6_nobiz', 'admin_c'])]
  prepare = async () => {
    for (const d of scenarios(id)) witnesses.push({ name: d.name, race: !!d.race, look: async () => { const r = await run(d, { cached: true }); return r.ok ? null : (r.crash ?? JSON.stringify(r.diffs[0])).slice(0, 200) } })
    for (const locale of ['ar', 'en']) for (const who of people) for (const [i, some] of chunk(PAGES(), 8).entries()) reads(`pages/${locale} ${who} ${i}`, [`update users set locale = '${locale}'`], some.map((p) => [who, p, { xhr: locale === 'en' }]))
    for (const who of [null, 'super', 'psales', 'c6_nobiz', 'c6_none', 'c6_view', 'admin_c', 'cashier_a']) reads(`doors/${who}`, [], [...DOORS.map(([method, path]) => [who, path, { method, body: '{}', headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': '' } }]), ...PAGES().filter((_, i) => i % 4 === 0).map((p) => [who, p])])
    for (const [name, sql, paths, who] of situations()) {
      const rows = async (t) => (await q(`select id from ${t} order by id`)).map((r) => r.id)
      for (const person of who) {
        const asks = []
        reads(`papers/${name} ${person}`, async () => {
          for (const s of sql) await q(s).catch(() => {})
          const some = { payments: await rows('customer_payments'), credits: await rows('customer_credit_notes'), debit: (await rows('customer_debit_notes')).slice(0, 1), credit: (await rows('customer_credit_notes')).slice(0, 1) }
          asks.splice(0, asks.length, ...paths.flatMap((p) => { const m = /\{(\w+)\}/.exec(p); return (m ? some[m[1]].map((x) => p.replace(m[0], x)) : [p]).map((x) => [person, x]) }))
        }, asks)
      }
    }
  }
}
if (suite === 'whole') { // متجرٌ له سطرُ سياسةٍ مطفأة يُخدم بالمولَّد (policied): سيناريوهاتُ الأبواب نفسُها شهودٌ عليه، ولا سياسةَ تُفتح
  const { run } = await import('./runner.mjs'), { default: scenarios, actorsOf } = await import('./scenarios.mjs')
  actors = actorsOf(() => true)
  prepare = async () => { for (const d of scenarios(id).filter((x) => /^(void|issue|credit|fix|name|round)\//.test(x.name))) { const def = { ...d, name: 'مولَّد ' + d.name, before: ["insert into settings (business_id, key, value) values (1, 'accounting_policy.invoice_corrections', '0')", ...[d.before ?? []].flat()] }; witnesses.push({ name: def.name, race: !!d.race, look: async () => { const r = await run(def, { cached: true }); return r.ok ? null : (r.crash ?? JSON.stringify(r.diffs[0])).slice(0, 200) } }) } }
}
if (suite === 'lab') {
  const { run } = await import('./runner.mjs'), { default: scenarios, actorsOf } = await import('./scenarios.mjs')
  actors = actorsOf(() => true, true)
  prepare = async () => { for (const d of scenarios(id, { lab: true })) witnesses.push({ name: d.name, race: !!d.race, look: async () => { const r = await run(d, { cached: true }); return r.ok ? null : (r.crash ?? JSON.stringify(r.diffs[0])).slice(0, 200) } }) }
}
if (suite === 'register') {
  const { seedOrders, FILTERS, PATHS } = await import('./register.mjs'), people = ['manager_a', 'cashier_a', 'inventory_a', 'admin_b', 'c6_view', 'c6_none', 'c6_finance', 'support:admin_a'], X = '/admin/customer-invoices/sales/export-'
  actors = ['admin_a', ...people]
  prepare = async () => {
    await seedOrders(); await state.dropBaseline(); await state.createBaseline()
    for (const [i, some] of chunk(FILTERS.flatMap((f) => PATHS.map((p) => `${p}?${f}`)), 5).entries()) reads(`register/${i}`, [`update users set locale = '${i % 2 ? 'en' : 'ar'}'`], some.map((p) => ['admin_a', p, { xhr: i % 3 === 0 }]))
    for (const who of people) reads(`register/${who}`, [], PATHS.map((p) => [who, p]))
    for (const f of ['', 'source=pos&download_token=abc123', 'download_token=x', 'source=unknown', 'source=invoice&state=live', 'seller=website', 'seller=3&payment_state=مدفوع', 'prep=none&q=C6R', 'state=cancelled&range=month', 'q=لا شيء', 'from=2026-12-01&to=2026-12-20']) reads(`register/csv ${f}`, [], [['admin_a', `${X}csv?expected_business_id=1&${f}`, { file: true }], ['admin_a', `${X}xlsx?expected_business_id=1&${f}`, { file: true }]])
    reads('register/أبوابُ التصدير', [], [...['', 'expected_business_id=2'].map((f) => ['admin_a', `${X}csv?${f}`, { file: true }]), ...people.map((w) => [w, `${X}csv?expected_business_id=${w === 'admin_b' ? 2 : 1}`, { file: true }])])
    reads('register/بلا عمليّات', ['delete from customer_invoice_orders', 'update orders set is_held = true'], [...PATHS.map((p) => ['admin_a', p]), ['admin_a', `${X}csv?expected_business_id=1&source=pos`, { file: true }]])
  }
}
if (suite === 'public') {
  const { run, scenarios } = await import('./public.mjs')
  prepare = async () => {
    const p = spawnSync('php', [resolve(POC, 'c6/seed_public.php')], { encoding: 'utf8', maxBuffer: 1 << 27, env: { ...process.env, NODE_OPTIONS: '' } })
    if (p.status !== 0) throw new Error('c6/seed_public.php: ' + (p.stderr + p.stdout).slice(-900))
    await state.dropBaseline(); await state.createBaseline()
    const ids = JSON.parse(p.stdout.trim().split('\n').at(-1)); ids.customerInvoices = (await q('select id from customer_invoices order by id')).map((r) => Number(r.id))
    // ملفُّ PDF برمزه: حالُه وترويساتُه وما كُتب من صفوف (بايتاتُه عند C15، وطابق Laravel في pdfs.mjs)
    const paid = ids.invoices.at(-1), signed = "update platform_documents set token_hash = encode(sha256('S'::bytea), 'hex') where status = 'signed'", att = "select kind, ref, name, note from platform_attachments order by id"
    for (const [name, sql, path] of [['فاتورةٌ مدفوعةٌ أوّلَ مرّة', [`update invoices set status = 'مدفوعة' where id = ${paid.id}`], `/pi/${paid.token}/pdf`], ['فاتورةٌ أصلُها مفقود', ["insert into platform_attachments (business_id, kind, ref, name, path, mime, size, sha256, created_at) select business_id, 'final_invoice', number, 'x.pdf', 'platform-files/none.pdf', 'application/pdf', 1, 'x', now() from invoices"], `/pi/${ids.invoices[0].token}/pdf`], ['اتفاقيةٌ لم تُوقَّع', [], `/sign/${ids.ar.token}/pdf`], ['موقَّعةٌ ضاع ملفُّها', [signed, 'alter table platform_documents disable trigger user', "update platform_documents set pdf_path = 'documents/none.pdf' where status = 'signed'"], '/sign/S/pdf'], ['موقَّعةٌ تبدّلت بصمةُ ملفّها', [signed, 'alter table platform_documents disable trigger user', "update platform_documents set pdf_hash = 'x' where status = 'signed'"], '/sign/S/pdf']])
      reads(`pdf/${name}`, sql, [[null, path, { file: true, rows: `select (select json_agg(a) from (${att}) a) as att, (select json_agg(d) from (select id, status, pdf_path is null as bare, pdf_hash from platform_documents order by id) d) as docs, (select count(*)::int from activity_logs) as logs` }]])
    for (const d of scenarios(ids)) witnesses.push({ name: d.name, race: false, look: async () => { const r = await run(d); return r.diffs.length ? JSON.stringify(r.diffs[0]).slice(0, 200) : null } })
  }
}
const look = async (w, m) => { await arm(m); try { return await timed(w.look()) } catch (e) { const dead = !(await control(-1).then(() => true, () => false)); if (dead || e.message === 'timeout') await restart(); return e.message === 'timeout' ? 'timeout' : 'سقط: ' + e.message.slice(0, 120) } finally { await arm(-1) } }
await world(actors, async () => {
  await prepare()
  if (!(await restart())) throw new Error('الخادمُ لم يُقلع')
  const hit = new Map(), unfit = []
  for (const [i, w] of witnesses.entries()) {
    if (process.env.C6_ONLY && !new RegExp(process.env.C6_ONLY).test(w.name)) continue
    await arm(-1); const at = Date.now(); let bad = await timed(w.look(), 60000).catch((e) => e.message); w.ms = Date.now() - at
    const seen = await control(-1)
    if (!bad && w.renew) bad = await w.look() // وقراءتان سليمتان متتاليتان تتطابقان
    if (bad) { unfit.push([w.name, bad]); continue }
    w.size = seen.length
    for (const m of seen) (hit.get(m) ?? hit.set(m, []).get(m)).push(i)
  }
  console.log(`# ${suite}: ${witnesses.length} شاهدًا، ${unfit.length} لا يشهد، ${hit.size} شرطًا بُلغ من ${Object.keys(LIST).length} — ${sec()}ث`); for (const u of unfit) console.log('  لا يشهد:', ...u)
  if (k === 0) writeFileSync(REACH, JSON.stringify(Object.fromEntries([...hit].map(([m, xs]) => [m, xs.length]))))
  if (process.env.C6_REACH) return
  const was = new Set(existsSync(DONE) ? readFileSync(DONE, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l).m) : [])
  const ids = process.env.C6_IDS ? new Set(JSON.parse(readFileSync(process.env.C6_IDS, 'utf8'))) : null
  const mine = [...hit.keys()].sort((a, b) => a - b).filter((m) => !ids || ids.has(m)).filter((m) => !process.env.C6_AT || new RegExp(process.env.C6_AT).test(LIST[m])).filter((_, i) => i % n === k).filter((m) => !was.has(m))
  for (const [j, m] of mine.entries()) {
    const xs = hit.get(m).map((i) => witnesses[i]).sort((a, b) => a.race - b.race || a.ms * a.size - b.ms * b.size).slice(0, CAP)
    let by = null, how = null, tried = 0
    for (const w of xs) {
      tried++; how = await look(w, m)
      if (!how) continue
      const well = await look(w, -1) // عاد سليمًا بعد نزعها؟ وإلّا فالساعةُ أو البذرةُ لا الطفرة
      // والسباقُ يفترق بلا طفرة: لا يشهد إلّا إن سقط بها ثلاثًا وسلم بعد كلّ مرّة
      if (!well && w.race) { let sure = true; for (let i = 0; sure && i < 2; i++) sure = !!(await look(w, m)) && !(await look(w, -1)); if (sure) { by = w.name; break } continue }
      if (!well) { by = w.name; break }
      w.renew?.(); if (w.renew) { await look(w, -1); how = await look(w, m); if (how && !(await look(w, -1))) { by = w.name; break } }
    }
    appendFileSync(DONE, JSON.stringify({ m, at: LIST[m], by, how: by && how, reached: hit.get(m).length, tried }) + '\n')
    if (j % 50 === 49) console.log(`# ${j + 1}/${mine.length} ${sec()}ث`)
  }
  console.log(`# انتهى ${mine.length} ${sec()}ث`)
})
process.exit(0)
