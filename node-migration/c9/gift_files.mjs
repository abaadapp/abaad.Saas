// C9 — ملفُّ كرت الهدية على القرص: يُحفظ معلَّقًا، ويُكنس ما مضى عليه يومٌ ولم يُطلب، ويُنقل إلى مكانه مع الطلب. ما بقي على القرص بعد كلّ حالةٍ على النظامين.   node c9/gift_files.mjs [--mutants]
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { alike, side } from './runner.mjs'
import scenarios, { actorsOf } from './scenarios.mjs'
import { id, L, N, POC, world } from './world.mjs'
const ROOT = resolve(POC, 'laravel-ref/storage/app/private/gift-cards'), OLD = 'o'.repeat(40) + '.png', NEW = 'n'.repeat(40) + '.png'
const walk = (d) => (existsSync(d) ? readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p] }) : [])
const mine = (i) => scenarios(i).filter((d) => /^checkout\/(كرت|طلب: (بملفّ|ملفُّ))/.test(d.name)), before = new Set(walk(ROOT))
const clean = () => { for (const f of walk(ROOT)) if (!before.has(f)) rmSync(f) }
/** معلَّقٌ من أمس وآخرُ من ساعة */
const seed = () => { clean(); for (const [f, h] of [[OLD, 25], [NEW, 23]]) { const p = join(ROOT, 'pending', f), t = new Date(Date.now() - h * 3600e3); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, f); utimesSync(p, t, t) } }
const left = () => walk(ROOT).filter((f) => !before.has(f)).map((f) => `${relative(ROOT, f).replace(/\w{40}(?=\.)/, (x) => (x === OLD.slice(0, 40) ? 'قديم' : x === NEW.slice(0, 40) ? 'حديث' : '«ر»'))} ${createHash('md5').update(readFileSync(f)).digest('hex').slice(0, 8)}`).sort()
const strip = (x) => JSON.parse(JSON.stringify(x, (k, v) => (['ms', 'bytes', 'text'].includes(k) ? undefined : typeof v === 'string' ? v.replace(/«now-?\d*»/g, '«now»').replace(/[A-Za-z0-9]{40}/g, '«ر»').replace(/\b[0-9a-f]{20}\b/g, '«ر»').replace(/\d{4}-\d\d-\d\d[ T]\d\d:\d\d:\d\d/g, '«و»') : v)))
const go = async (base, d) => { seed(); const r = await side(base, d); return { files: left(), replies: strip(r.replies), rows: strip(r.rows) } }
let failed = 0, n = 0
await world(actorsOf(mine({ sched: '{}' })), async () => {
  try {
    if (process.argv.includes('--mutants')) {
      const { hunt, live } = await import('./mutlive.mjs')
      await live(['website/front/generated/classes/GiftCard.ts'], async (h) => { const r = await hunt(h, mine(id).map((d) => ({ name: d.name, go: () => go(N, d) })), (a, b) => !a.broke && alike(a, b), { limit: 99, note: (x, a, b) => { const p = JSON.stringify(a), s = JSON.stringify(b); let i = 0; while (p[i] === s[i]) i++; console.log('  · ' + x + ' ' + p.slice(Math.max(0, i - 60), i + 60)) } }); for (const x of r.alive) console.log('  ✗ نجت: ' + x); console.log(`INFO  [c9] طفراتُ ملفّ الكرت — ${r.killed}/${r.hit} قُتلت · ${r.alive.length} نجت · ${r.missed.length} لم تُبلَغ`) })
      return
    }
    for (const d of mine(id)) { const a = await go(L, d), b = await go(N, d), ok = JSON.stringify(a.files) === JSON.stringify(b.files) && (!d.steps[0].multipart || a.replies[0].status !== 200 || !a.files.some((x) => x.includes('قديم'))); n++; if (!ok) failed++; console.log(`${ok ? '  ✓' : '  ✗'} ${d.name} — ${a.files.map((f) => f.split(' ')[0]).join(' · ')}${ok ? '' : `\n     L ${a.files.join(' · ')}\n     N ${b.files.join(' · ')}`}`) }
  } finally { clean() }
})
if (n) console.log(`${failed ? 'FAIL' : 'PASS'}  [c9] ملفُّ كرت الهدية على القرص — ${n} حالة، ${failed} مختلفة`)
process.exit(failed ? 1 : 0)
