// C15 — يرسم حالةً واحدة بشيفرة Node داخل معاملةٍ تُلغى: { out } أو { throws }، ومعه مهمّاتُ المحرّك (jobs)
const { db, laravelBase } = await import('../server/app/t4/env.ts')
const { withCtx } = await import('../server/app/pdf/runtime/ctx.ts')
const { Req } = await import('../server/app/pdf/runtime/index.ts')
const { ops, R, F } = await import('./ops.mjs')
const { setRandom } = await import('../server/app/pdf/runtime/facades.ts')
const { conf } = await import('../server/app/pdf/conf.ts'), { mkdirSync, rmSync, writeFileSync } = await import('node:fs'), { dirname } = await import('node:path')
export async function draw(c) {
  let rnd = 0; F.setRandomBytes((n) => Buffer.alloc(n, 7)); setRandom((n) => `R${++rnd}`.padEnd(n, 'x'))
  const client = await db.connect(), was = conf.config
  if (c.config) conf.config = (k) => (k in c.config ? c.config[k] : was(k))
  for (const [disk, path, b64] of c.files ?? []) { const f = `${conf.storage(disk)}/${path}`; mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, Buffer.from(b64, 'base64')) }
  try {
    await client.query('begin'); if (c.sql?.length) await client.query('select pg_advisory_xact_lock(15)') // من يعدّل صفوفًا يدخل وحده: لا تتعارك عمليّاتُ الاختبار
    for (const q of c.sql ?? []) { await client.query('savepoint q'); try { await client.query(q); await client.query('release savepoint q') } catch (e) { await client.query('rollback to savepoint q'); if (e.code === '40P01') throw e } }
    return await withCtx({ db: client, tx: true, locale: c.locale ?? 'ar', now: c.now ? nowOf(c.now) : null, baseUrl: c.https ? laravelBase.replace('http:', 'https:') : laravelBase, console: true, request: new Req(R.fromJs(c.query ?? {}), { ...(c.cookies ?? {}) }, '/'), session: new Map(Object.entries(c.session ?? {})) }, async () => {
      const { ctx } = await import('../server/app/pdf/runtime/ctx.ts')
      if (c.user) ctx().user = await (await import('../server/app/pdf/generated/classes/User.ts')).User.query().find(c.user)
      if (c.policies) { const { AccountingPolicies: P } = await import('../server/app/pdf/generated/classes/AccountingPolicies.ts'), all = P.REGISTRY.copy(); for (const [k, e] of all) { const x = e.copy(); x.set('available', true); all.set(k, x) } P._fake = all }
      const out = await ops[c.op](c); return { out, jobs: ctx().request.drawn ?? jobOf(c, out) }
    })
  } catch (e) { if (e.code === '40P01') return await (await client.query('rollback'), draw(c)) // تعاركُ أقفالٍ بين عمليّات الاختبار: تُعاد الحالة
    return { throws: e.kind ?? e.name, status: e.status, message: String(e.message), stack: String(e.stack).split('\n').slice(0, 9).join('\n').replace(/file:\/\/\S*node-migration/g, '') } } finally { conf.config = was; for (const [disk, path] of c.files ?? []) rmSync(`${conf.storage(disk)}/${path}`, { force: true }); await client.query('rollback'); client.release() }
}
const nowOf = (s) => { const m = s.match(/\d+/g).map(Number); return Date.UTC(m[0], m[1] - 1, m[2], m[3] ?? 0, m[4] ?? 0, m[5] ?? 0) }

/** رسمٌ يعيد HTML وحده (لا يبلغ المحرّك) يُلبَس مقاسَه كما يفعل متحكّمُه */
const PRE = { A4: { width: 210, height: 297, top: 14, side: 13, bottom: 20, footer: 6 }, A5: { width: 148, height: 210, top: 10, side: 10, bottom: 15, footer: 5 } }
const jobOf = (c, out) => { const o = R.toJs(out), html = typeof o === 'string' ? o : o?.html, paper = o?.paper ?? 'A4'; if (typeof html !== 'string') return null; return [/mm$/.test(paper) ? { kind: 'strip', html, widthMm: parseInt(paper), locale: c.locale } : { kind: 'sheet', html, preset: PRE[paper], landscape: false, header: null, context: 'C15-1 · متجر أ', locale: c.locale }] }
