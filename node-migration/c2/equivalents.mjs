// C2 — يكتب c2/EQUIVALENT-MUTANTS.md: كلُّ طفرةٍ لم تُقتل، واحدةً واحدة، بموضعها وما تغيّر وسببها — للمراجعة قبل الدمج.
//   node c2/equivalents.mjs     يقرأ results/c2/mutants.json (القاعدة المبذورة) وresults/c2h/mutants-hostile.json (العدائيّة)
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
const POC = resolve(import.meta.dirname, '..'), read = (f) => JSON.parse(readFileSync(resolve(POC, f), 'utf8')).res
const first = read('results/c2/mutants.json'), second = new Map()
for (const f of readdirSync(resolve(POC, 'results/c2h')).filter((x) => /^mutants-hostile.*\.json$/.test(x))) for (const r of read(`results/c2h/${f}`)) if (r.killed || !second.has(r.id)) second.set(r.id, r)
/** فروعٌ لا تُبلَغ إلّا بسياسةٍ محاسبيّةٍ موقوفةٍ في سجلّ main (AccountingPolicies::REGISTRY) — باسمها */
const POLICY = JSON.parse(readFileSync(resolve(import.meta.dirname, 'mutants-policies.json'), 'utf8'))
const left = first.filter((r) => !r.killed), hostile = left.filter((r) => second.get(r.id)?.killed), open = left.filter((r) => !second.get(r.id)?.killed)
const policyOf = (r) => POLICY.find((p) => p.file === r.id.split(':')[0] && new RegExp(p.ctx).test(r.ctx ?? ''))
const groups = { policy: [], equivalent: [], survived: [] }
for (const r of open) { const p = r.equivalent ? null : policyOf(r); groups[r.equivalent ? 'equivalent' : p ? 'policy' : 'survived'].push({ ...r, reason: r.equivalent ?? (p ? `سياسة \`${p.policy}\` — ${p.why}` : 'لا سببَ مثبتًا') }) }
const code = (s) => '`' + String(s ?? '').replace(/\s+/g, ' ').replace(/`/g, 'ˋ').replace(/\|/g, '\\|').trim() + '`'
const table = (rows) => '| # | الموضع | المشغّل | ما تبدّل | السياق | السبب |\n|---|---|---|---|---|---|\n' + rows.map((r, i) => { const [file, line, , op] = r.id.startsWith('hand:') ? [r.id, '', '', 'يدويّة'] : r.id.split(':'); return `| ${i + 1} | ${file}${line ? ':' + line : ''} | ${op} | ${code(r.was)} | ${code((r.ctx ?? '').slice(20, 135))} | ${r.reason} |` }).join('\n') + '\n'
const md = `# طفراتٌ لم تُقتل — تقارير C2 (مولَّد: \`node c2/equivalents.mjs\` — لا يُحرَّر)

المجموع ${first.length}: قُتلت ${first.length - left.length} على القاعدة المبذورة، و**${hostile.length}** ممّا بقي قُتلت على القاعدة العدائيّة (\`c2/hostile.php\`: مبالغُ عشوائيّة، وعُشرُ الصفوف في متجرٍ غير متجر مراجعه).
بقي ${open.length}: مكافئةٌ بحجّةٍ مكتوبة ${groups.equivalent.length}، وعلى سياسةٍ موقوفة ${groups.policy.length}، وناجيةٌ بلا سببٍ مثبت ${groups.survived.length}.
«مكافئة» حُكمٌ بالحجّة لا قياس: كلُّ سطرٍ أدناه يحتمل المراجعة.

## ناجية بلا سببٍ مثبت (${groups.survived.length})

${groups.survived.length ? table(groups.survived) : 'لا شيء.\n'}
## على سياساتٍ موقوفةٍ في main (${groups.policy.length})

${groups.policy.length ? table(groups.policy) : 'لا شيء.\n'}
## مكافئة (${groups.equivalent.length})

${table(groups.equivalent)}`
writeFileSync(resolve(import.meta.dirname, 'EQUIVALENT-MUTANTS.md'), md)
console.log(`طفرات=${first.length} قُتلت=${first.length - left.length} عدائيّة=${hostile.length} مكافئة=${groups.equivalent.length} سياسة=${groups.policy.length} ناجية=${groups.survived.length}`)
