// C15 — عزلُ Chromium مفتوحًا: كلُّ عمليّة عرضٍ في فضاء مستخدمٍ وعمليّاتٍ وشبكةٍ غير فضاء الخادم، وبمرشّح seccomp؛ وبلا إذنٍ واحد. يُقرأ من ‎/proc‎ أثناء الرسم.   node c15/sandbox.mjs
import './ts.mjs'
import { readFileSync, readlinkSync, readdirSync } from 'node:fs'
const { PdfEngine } = await import('../server/app/pdf/engine/engine.ts')
if (process.getuid() === 0) { console.log('✗ يُشغَّل بمستخدمٍ غير root'); process.exit(1) }
const e = new PdfEngine({ parallel: 1 }), job = { kind: 'strip', html: '<p>سطر</p>'.repeat(3000), widthMm: 80, locale: 'ar' }, st = (p) => Object.fromEntries(readFileSync(`/proc/${p}/status`, 'utf8').split('\n').map((l) => l.split(':\t'))), ns = (p, k) => { try { return readlinkSync(`/proc/${p}/ns/${k}`) } catch { return 'محجوب' } }
await e.render(job); const seen = new Map()
/** سلالةُ متصفّحنا وحده */
const tree = () => { const kids = {}; for (const p of readdirSync('/proc')) if (/^\d+$/.test(p)) try { const x = readFileSync(`/proc/${p}/stat`, 'utf8'); (kids[x.slice(x.lastIndexOf(')') + 2).split(' ')[1]] ??= []).push(p) } catch {} ; const out = [], go = (p) => { out.push(p); (kids[p] ?? []).forEach(go) }; go(String(e.pid)); return out }
// آخرُ حالٍ لكلّ عمليّة: المرشّحُ يُركَّب بعد ولادتها بأجزاءٍ من الثانية وقبل أن تقرأ الورقة
const t = setInterval(() => { for (const p of tree()) try { const cmd = readFileSync(`/proc/${p}/cmdline`, 'latin1').replaceAll('\0', ' '), type = /--type=([\w-]+)/.exec(cmd)?.[1], s = st(p); if (type) seen.set(p, { type, off: /--no-sandbox/.test(cmd), seccomp: s.Seccomp, nnp: s.NoNewPrivs, cap: s.CapEff, user: ns(p, 'user') !== ns('self', 'user'), pid: ns(p, 'pid') !== ns('self', 'pid'), net: ns(p, 'net') !== ns('self', 'net') }) } catch {} }, 15)
for (let i = 0; i < 6; i++) await e.render(job); clearInterval(t); await e.stop()
const r = [...seen.values()].filter((x) => x.type === 'renderer'); for (const x of [...seen.values()]) console.log(JSON.stringify(x))
const good = r.length > 0 && r.every((x) => !x.off && x.seccomp === '2' && x.nnp === '1' && /^0+$/.test(x.cap) && x.user && x.pid && x.net)
console.log(`C15-SANDBOX ${good ? 'PASS' : 'FAIL'} — ${r.length} عمليّة عرض معزولة`); process.exit(good ? 0 : 1)
