// C15 — تقريرٌ طويلٌ يُرسم دفعاتٍ (engine/split.ts) أمام رسمه كاملًا: كلُّ قالبٍ جدولُه يطول، بصفوفٍ مكرَّرة من أوراق run.sh ومبالغَ تتبدّل. والحكمُ لـsplit.py.
//   node c15/split.mjs [--only re] [--rows 1000] [--every n] [--part 120: الدفعةُ لخادمٍ ضيّق الذاكرة]       يكتب results/c15/split/<ورقة>.{whole,parts}.pdf
import './ts.mjs'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { registerHooks, stripTypeScriptTypes } from 'node:module'
import { fileURLToPath } from 'node:url'
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1] }, R = import.meta.dirname + '/../results/c15', O = `${R}/split`, N = Number(arg('rows', 1000)), re = new RegExp(arg('only', '')); rmSync(O, { recursive: true, force: true }); mkdirSync(O, { recursive: true })
// --small: أشكالُ split_cases.mjs بحدودٍ أصغر
const SMALL = process.argv.includes('--small'); if (SMALL) registerHooks({ load(u, c, n) { if (!u.endsWith('/engine/split.ts')) return n(u, c); const s = readFileSync(fileURLToPath(u), 'utf8'), k = 'export const sizeOf = (batch: number): Size => {'; if (!s.includes(k)) throw new Error('حدودُ القسمة'); return { format: 'module', shortCircuit: true, source: stripTypeScriptTypes(s.replace(k, k + ' if (batch === 500) return { split: 120, batch: 90, tail: 45 };'), { mode: 'transform' }) } } })
const { PdfEngine } = await import('../server/app/pdf/engine/engine.ts'), { plan } = await import('../server/app/pdf/engine/split.ts'), seen = new Set(), jobs = []
for (const l of SMALL ? [] : readFileSync(`${R}/pdf/jobs.jsonl`, 'utf8').trim().split('\n')) {
  const j = JSON.parse(l), fam = j.id?.replace(/-\d+$/, ''); if (j.kind !== 'sheet' || seen.has(fam) || !re.test(fam)) continue
  const best = [...j.html.matchAll(/<table class="grid">(?:(?!<table)[^])*?<\/table>/g)].sort((a, b) => b[0].split('<tr').length - a[0].split('<tr').length)[0]; if (!best || /^<div class="paper"/m.test(j.html)) continue
  const rows = (best[0].replace(/<(thead|tfoot)[^]*?<\/\1>/g, '').match(/<tr\b[^]*?<\/tr>/g) ?? []).filter((r) => r.includes('<td') && !/span=|<th/.test(r)); if (rows.length < 3) continue
  seen.add(fam); const at = best.index + best[0].lastIndexOf(rows.at(-1)) + rows.at(-1).length
  // كلُّ صفٍّ يفرق عن أخيه، ونصفُ الكلمات الطويلة في آخر الجدول: عرضُ الأعمدة يجب أن يأتي من الصفوف كلِّها لا من أوّلها
  const many = Array.from({ length: N }, (_, i) => rows[i % rows.length].replace(/>(\d+)\.(\d{3})/g, (_, a, b) => `>${(Number(a) + i * 7) % (i > N * 0.8 ? 9999999 : 999)}.${b}`)).join('')
  jobs.push({ ...j, id: fam, html: j.html.slice(0, at) + many + j.html.slice(at) })
}
if (SMALL) { const { E } = await import('./split_cases.mjs'); for (const [k, v] of Object.entries(E)) { const [html, x] = Array.isArray(v) ? v : [v, {}]; jobs.push({ kind: 'sheet', id: k.replace(/ /g, '_'), html, preset: { width: 210, height: 297, top: 14, side: 13, bottom: 20, footer: 6 }, landscape: false, header: null, context: null, locale: 'ar', ...x }) } }
const list = jobs.filter((_, i) => i % Number(arg('every', 1)) === 0), args = process.env.ABAAD_PDF_NO_SANDBOX === '1' ? ['--no-sandbox'] : [], PART = Number(arg('part', 500)), mk = () => new PdfEngine({ args, part: PART, parallel: 2, queue: 1e6, timeoutMs: 90000 }), whole = mk(), parts = mk(); setInterval(() => 0, 1e3); let bad = 0
whole.parts = async () => null; const real = parts.parts.bind(parts); parts.parts = async (...a) => { const r = await real(...a); if (!r && !(SMALL && /^(ثابتٌ_فاض|عرضٌ_بالأنماط|رأسٌ_أوسع|صفوفٌ_تنقص)/.test(list.find((j) => j.html === a[0].html)?.id))) { bad++; console.log('✗ لم يُقسم: ' + list.find((j) => j.html === a[0].html)?.id) } return r }
await Promise.all(list.map(async (j) => { if (!plan(j.html, PART)) { bad++; console.log('✗ بلا خطّة: ' + j.id) } for (const [k, e] of [['whole', whole], ['parts', parts]]) try { writeFileSync(`${O}/${j.id}.${k}.pdf`, await e.render(j)) } catch (x) { bad++; console.log('✗', j.id, k, x.message) } }))
await whole.stop(); await parts.stop(); console.log(SMALL ? `${list.length} شكلًا` : `${list.length} ورقةً من ${N} صفٍّ وأكثر`); process.exit(bad ? 1 : 0)
