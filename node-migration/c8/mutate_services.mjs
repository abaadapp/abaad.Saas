// C8 — طفراتُ ما يُثبَت بالمتّجهات لا بالطلبات (support/card_identity.ts): كلُّ شرطٍ يُقلب، وكلُّ «و» تصير «أو» وعكسُه، وكلُّ حدٍّ يُزاد؛ ثمّ c8/services.mjs يجب أن يسقط
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { REASONED } from './equivalents.mjs'
const POC = resolve(import.meta.dirname, '..'), file = 'support/card_identity.ts', path = resolve(POC, 'server/app/orders', file), s = readFileSync(path, 'utf8'), list = []
const close = (i) => { let d = 0; for (; i < s.length; i++) { if (s[i] === '(') d++; else if (s[i] === ')' && --d === 0) return i } }
const code = (i) => !/^\s*(\*|\/\/|\/\*)/.test(s.slice(s.lastIndexOf('\n', i) + 1, i))
for (const m of s.matchAll(/\bif \(/g)) { const a = m.index + 3, b = close(a); list.push([a, b + 1, `(!${s.slice(a, b + 1)})`]) }
for (const m of s.matchAll(/&&|\|\|/g)) list.push([m.index, m.index + 2, m[0] === '&&' ? '||' : '&&'])
for (const m of s.matchAll(/(>=|<|>) (\d+)/g)) list.push([m.index, m.index + m[0].length, `${m[1]} ${Number(m[2]) + 1}`])
let alive = 0, same = 0
const passes = () => spawnSync('node', ['c8/services.mjs', 'c8.'], { cwd: POC }).status === 0
if (!passes()) throw new Error('المتّجهاتُ تسقط بلا طفرة')
try {
  for (const [a, b, to] of list.filter(([a]) => code(a))) {
    writeFileSync(path, s.slice(0, a) + to + s.slice(b))
    const dead = !passes(), near = s.slice(Math.max(0, a - 40), b + 30).replace(/\s+/g, ' '), why = !dead && REASONED.find(([f, x, , t]) => f === file && t === to && s.indexOf(x) <= a && a < s.indexOf(x) + x.length)?.[2]
    if (!dead) why ? same++ : alive++
    console.log(`${dead ? 'قُتلت' : why ? 'مكافئة' : '✗ نجت'}  ${file}:${s.slice(0, a).split('\n').length} «…${near}…» ⇒ ${to.slice(0, 60)} ${why || ''}`)
  }
} finally { writeFileSync(path, s) }
const n = list.filter(([a]) => code(a)).length
console.log(`${alive ? 'FAIL' : 'PASS'}  [c8] طفرات المتّجهات — ${n}: قُتلت ${n - alive - same}، مكافئة ${same}، ناجية ${alive}`)
process.exit(alive ? 1 : 0)
