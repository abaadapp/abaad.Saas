// يقارن Intl.Collator('ar') في Node بمتّجهات PHP Collator('ar') (ICU الخاصّ بكلٍّ منهما يُسجَّل). يخرج بـ1 عند أيّ اختلاف.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
const V = JSON.parse(readFileSync(resolve(import.meta.dirname, 'data/collator-vectors.json'), 'utf8'))
const col = new Intl.Collator('ar')
let bad = 0; const diffs = []
for (const [i, j, want] of V.pairs) { const got = Math.sign(col.compare(V.names[i], V.names[j])); if (got !== want) { bad++; if (diffs.length < 12) diffs.push([V.names[i], V.names[j], want, got]) } }
const sorted = [...V.names].sort((a, b) => col.compare(a, b))
const orderSame = JSON.stringify(sorted) === JSON.stringify(V.sorted)
console.log(`php ${V.php} ICU ${V.icu} | node ${process.version} ICU ${process.versions.icu} CLDR ${process.versions.cldr}`)
console.log(`pairs ${V.pairs.length}: mismatches ${bad} | sorted order identical: ${orderSame}`)
for (const d of diffs) console.log('  ✗', JSON.stringify(d))
process.exit(bad === 0 && orderSame ? 0 : 1)
