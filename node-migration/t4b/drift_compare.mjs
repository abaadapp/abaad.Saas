// يقارن قرارات AdonisJS الحيّة بحَكَم Laravel الحاليّ، ويطبع عدد الخلايا المختلفة وأمثلة
import { readFileSync } from 'node:fs'; import { resolve } from 'node:path'; import { createHash } from 'node:crypto'
const POC = resolve(import.meta.dirname, '..')
const O = JSON.parse(readFileSync(resolve(POC, 't4/data/oracle-users.json'), 'utf8'))
const n = await (await fetch(`http://127.0.0.1:${process.env.ABAAD_NODE_PORT ?? 3333}/__t4/decisions`)).json()
let cells = 0; const bad = []
for (const [e, o] of Object.entries(O)) {
  for (const k of ['blockReason', 'entersPanel', 'entersBySections', 'inboxCanView', 'isEmployee', 'panelEntry']) { cells++; if (JSON.stringify(o[k]) !== JSON.stringify(n[e]?.[k])) bad.push(`${e}:${k}`) }
  for (const g of ['sections', 'actions']) for (const k of Object.keys(o[g])) { cells++; if (o[g][k] !== n[e]?.[g][k]) bad.push(`${e}:${k}`) }
}
const sha = (f) => createHash('sha256').update(readFileSync(resolve(POC, f))).digest('hex')
const ported = JSON.parse(readFileSync(resolve(POC, 't4b/drift/ported-from.json'), 'utf8'))
const changed = Object.entries(ported).filter(([f, h]) => sha(f) !== h).map(([f]) => f.split('/').pop())
console.log(`${process.argv[2]}: خلايا ${cells}، اختلافات ${bad.length}${bad.length ? ' (مثل ' + bad.slice(0, 3).join('، ') + ')' : ''} | بصمة المصدر: ${changed.length ? 'تغيّر ' + changed.join(', ') : 'مطابقة'}`)
