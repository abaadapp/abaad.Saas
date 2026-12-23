// C8 — الخدماتُ النقيّة دالّةً دالّة أمام PHP: node c8/services.mjs [اسم]
import specs from './fn-specs/orders.mjs'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
await import(pathToFileURL(createRequire(resolve(import.meta.dirname, '../server/package.json')).resolve('@poppinss/ts-exec')).href)
const { runSpec } = await import('../auto/fn-parity.mjs')
const want = process.argv[2] ?? ''
const done = await Promise.all(specs.filter((s) => s.name.includes(want)).map((s) => runSpec(s)))
for (const r of done) { console.log(`${r.mismatches ? 'FAIL' : 'PASS'}  ${r.name} — ${r.vectors} متّجهًا، ${r.mismatches} فرق`); for (const e of r.examples.slice(0, 4)) console.log('   ✗', JSON.stringify(e).slice(0, 300)) }
const bad = done.filter((r) => r.mismatches).length
console.log(`${bad ? 'FAIL' : 'PASS'}  [c8] الخدمات — ${done.length} دوالّ، ${done.reduce((n, r) => n + r.vectors, 0)} متّجهًا، ${bad} مختلفة`)
process.exit(bad ? 1 : 0)
