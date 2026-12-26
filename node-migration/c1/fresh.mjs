// C1 — أما زالت الإعلاناتُ المولَّدة إعلاناتِ Laravel هذا؟   node c1/fresh.mjs      (يسبقه جردُ البيئة الثانية في c1/run.sh: rules-env2.json)
// المقارنةُ بـLaravel ترى قاعدةً تغيّرت في موضعٍ نعرفه، ولا ترى موضعَ تحقّقٍ جديدًا لم يُجرَد. فهنا: المواضعُ نفسُها، ونصُّ قواعد كلٍّ منها. وأرقامُ الأسطر لا تُسقط.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { POC } from './lib/codec.mjs'
const read = (f) => new Map(JSON.parse(readFileSync(resolve(POC, f), 'utf8')).sites.map((s) => [s.id, s])), now = read('c1/results/rules-env2.json'), kept = read('c1/rules.json')
const bad = [...[...now.keys()].filter((k) => !kept.has(k)).map((k) => `موضعٌ جديد في Laravel بلا إعلان: ${k} (${now.get(k).at})`), ...[...kept.keys()].filter((k) => !now.has(k)).map((k) => `زال من Laravel: ${k}`),
  ...[...now].filter(([k, s]) => kept.has(k) && kept.get(k).source !== s.source).map(([k, s]) => `تغيّر نصُّ قواعده: ${k} (${s.at})`)]
const moved = [...now].filter(([k, s]) => kept.has(k) && kept.get(k).at !== s.at).length
for (const x of bad) console.log(x)
console.log(`fresh: ${now.size} موضعًا، ${bad.length} يحتاج bash c1/run.sh --regen${moved ? `، و${moved} تغيّر سطرُه وحده` : ''}`)
process.exit(bad.length ? 1 : 0)
