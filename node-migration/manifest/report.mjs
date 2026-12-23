// يطبع عدّاد الحالات (كلّيًّا وحسب القسم/البادئة) ويولّد reports/MANIFEST-STATUS.md من status.json وroutes.json. لا يكتب شيئًا آخر.
//   node manifest/report.mjs [--md]  (--md يكتب الملخّص إلى reports/MANIFEST-STATUS.md)  |  --verify: يفحص أنّ كلّ حالةٍ غير الافتراضيّة لها أدلّة
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { POC, loadRoutes, loadStatus, rkey } from './lib.mjs'
const man = loadRoutes(), st = loadStatus()
const ST = ['complete', 'partial501', 'registered-untested', 'not-ported']
const section = (uri) => { const p = uri.split('/').filter(Boolean); if (!p.length) return '/'; return ['admin', 'super-admin', 'platform', 'api', 'webhooks'].includes(p[0]) && p[1] && !p[1].startsWith('{') ? `/${p[0]}/${p[1]}` : `/${p[0]}` }
const rows = man.routes.filter((r) => r.method && !r.ref_patch)
const total = Object.fromEntries(ST.map((s) => [s, 0])); const by = {}; const byM = {}
for (const r of rows) {
  const s = st.routes[rkey(r)]?.status ?? 'not-ported'; total[s]++
  const sec = section(r.uri); (by[sec] ??= Object.fromEntries(ST.map((x) => [x, 0])))[s]++
  ;(byM[r.method] ??= Object.fromEntries(ST.map((x) => [x, 0])))[s]++
}
if (process.argv.includes('--verify')) {
  let bad = 0
  for (const [k, e] of Object.entries(st.routes)) if (e.status !== 'not-ported' && e.status !== 'registered-untested' && !e.evidence.length) { console.log('بلا أدلّة:', k, e.status); bad++ }
  console.log(bad ? `FAIL ${bad}` : 'PASS كلّ حالةٍ فوق «مسجَّل» لها أدلّة'); process.exit(bad ? 1 : 0)
}
const line = (n, o) => `| ${n} | ${ST.map((s) => o[s]).join(' | ')} | ${ST.reduce((a, s) => a + o[s], 0)} |`
const md = []
md.push('# حالة المسارات (مولَّد آليًّا — لا يُحرَّر يدويًّا)', '', 'المصدر: `manifest/routes.json` (من Laravel المرجعيّ) + `manifest/status.json` (أدلّة الاختبار وحدها). يُعاد توليده بـ`node node-migration/manifest/report.mjs --md`.', '',
  `الخطوات المُدخَلة: ${Object.entries(st.steps).map(([k, v]) => `${k}(${v.passed ? '✔' : '✘'} ${v.checks})`).join('، ') || '—'}`, '',
  `مسارات التطبيق (بلا رقع المرجع): ${rows.length} صفّ طريقة×مسار.`, '',
  '| الحالة | العدد |', '|---|---|', ...ST.map((s) => `| ${s} | ${total[s]} |`), '',
  '## حسب الطريقة', '', `| الطريقة | ${ST.join(' | ')} | المجموع |`, `|---|${ST.map(() => '---').join('|')}|---|`, ...Object.entries(byM).sort().map(([k, o]) => line(k, o)), '',
  '## حسب القسم', '', `| القسم | ${ST.join(' | ')} | المجموع |`, `|---|${ST.map(() => '---').join('|')}|---|`,
  ...Object.entries(by).sort((a, b) => ST.reduce((s, x) => s + b[1][x], 0) - ST.reduce((s, x) => s + a[1][x], 0)).map(([k, o]) => line('`' + k + '`', o)), '')
const p501 = Object.entries(st.routes).filter(([, e]) => e.status === 'partial501')
if (p501.length) { md.push('## 501 قابلة للوصول (مرصودة)', ''); for (const [k, e] of p501) md.push(`- \`${k}\` — ${e.reasons501.map((w) => w.slice(0, 160)).join(' | ')}`); md.push('') }
const extra = st.node_routes.filter((r) => !rows.some((m) => r.methods.includes(m.method) && !m.domain && m.uri.replace(/\{[^}]+\}/g, ':p') === r.pattern.replace(/:\w+/g, ':p')))
if (extra.length) { md.push('## مسارات في Node بلا مقابل في Laravel (تجريبيّة/مساعدة)', '', ...extra.map((r) => `- ${r.methods.join(',')} \`${r.pattern}\``), '') }
console.log(md.join('\n').split('\n').filter((l) => !l.startsWith('- `')).join('\n'))
if (process.argv.includes('--md')) writeFileSync(resolve(POC, 'reports/MANIFEST-STATUS.md'), md.join('\n') + '\n')
