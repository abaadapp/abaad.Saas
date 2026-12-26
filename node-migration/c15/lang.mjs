// C15 — المولّدُ نفسُه أمام PHP: كلُّ دالّةٍ في c15/lang/Lang.php تُشغَّل في PHP وفي ما وُلّد منها، ويُقارن الناتجُ بمفاتيحه وترتيبه وأنواعه.   node c15/lang.mjs
import './ts.mjs'
import { execFileSync } from 'node:child_process'
import { readFileSync, rmSync } from 'node:fs'
const POC = import.meta.dirname + '/..', G = POC + '/server/app/pdf/generated-lang'; rmSync(G, { recursive: true, force: true })
const log = execFileSync('php', [import.meta.dirname + '/lang.php', G], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); console.log(log)
const want = JSON.parse(readFileSync(G + '/php.json', 'utf8')), { Lang } = await import('../server/app/pdf/generated-lang/classes/Lang.ts'), { R } = await import('../server/app/pdf/runtime/index.ts'), { withCtx } = await import('../server/app/pdf/runtime/ctx.ts')
const num = (v) => R.s(v), show = (v) => (v instanceof R.PArr ? '[' + [...v].map(([k, x]) => `${typeof k === 'number' ? k : `'${k}'`} => ${show(x)}`).join(', ') + ']' : typeof v === 'number' || typeof v === 'bigint' || v instanceof Number ? 'num ' + num(v) : typeof v === 'string' || v instanceof String ? `'${v}'` : v === null || v === undefined ? 'null' : typeof v === 'boolean' ? String(v) : v.constructor?.name)
let bad = 0
for (const [n, w] of Object.entries(want)) { let g; try { g = await withCtx({ db: null, locale: 'ar', baseUrl: 'http://x' }, async () => show(await Lang[n]())) } catch (e) { g = `يرمي ${e.kind ?? e.name}: ${e.message}` } if (g === w) continue; bad++; const a = w.split(', '), b = g.split(', '), i = a.findIndex((x, j) => x !== b[j]); console.log(`✗ ${n}\n   PHP  …${a.slice(Math.max(0, i - 1), i + 3).join(', ').slice(0, 200)}\n   Node …${b.slice(Math.max(0, i - 1), i + 3).join(', ').slice(0, 200)}`) }
rmSync(G, { recursive: true, force: true })
console.log(`C15-LANG ${bad || /MISSING/.test(log) ? 'FAIL' : 'PASS'} ${Object.keys(want).length - bad}/${Object.keys(want).length}`); process.exit(bad || /MISSING/.test(log) ? 1 : 0)
