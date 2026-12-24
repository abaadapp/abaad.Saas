// C14 — كلُّ شرطٍ في شيفرة المحادثات يُقلب في خادم Node الحيّ، ويجب أن يفترق جانبُ Node عن نفسِه السليمة في سيناريو بلغه.   bash c14/conversations/mutate.sh   (لا يُشغَّل مباشرةً)
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { alike, side, stateless } from '../../c16/runner.mjs'
import { N, POC, world } from '../../c16/world.mjs'
import scenarios, { plant, uproot } from './scenarios.mjs'
const LIST = JSON.parse(readFileSync(resolve(POC, 'server/app/t11/gen/generated/mutants.json'))), CAP = 60
/** ما لا يستعمله إلّا هذا القسم: يُعدّ كلُّ شرطٍ فيه ولو لم يُبلَغ؛ وما يشاركه C16 (الواردُ والإرسال) يُعدّ منه ما بُلغ */
const OWN = /\\(ConversationController|CrmConversationController|ConversationHandover|CrmAttachmentController|SupportAttachmentController|CrmAssistant|AnthropicProvider|NullProvider|CrmSignals|CrmKnowledge)::/, SHARED = /\\(Support|SupportWhatsApp|CrmWhatsApp|CrmLeads|Crm|WhatsAppMedia|CrmLead|SupportConversation|SupportMessage|CrmMessage)::/
const EQUAL = JSON.parse(readFileSync(resolve(import.meta.dirname, 'equivalents.json')))
const control = async (m) => (await fetch(`http://127.0.0.1:${process.env.C16_MUT_PORT}/${m}`, { signal: AbortSignal.timeout(5000) })).json()
const plain = (x) => JSON.parse(JSON.stringify(x ?? null, (_, v) => (typeof v === 'number' && v > 17e8 && v < 2e9 ? String(v) : v)))
const lean = (rows) => Object.fromEntries(Object.entries(rows).sort(([a], [b]) => (a < b ? -1 : 1)).map(([t, d]) => [t, { ...d, updated: d.updated.map(({ before, after }) => ({ id: after.id, ...Object.fromEntries(Object.entries(after).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(before[k]))) })) }]))
const shape = async (def) => {
  const r = await side(N, def); r.replies.flat().forEach((x) => x && stateless(x))
  return plain({ r: r.replies.map((x) => x && { status: x.status, page: x.page, json: x.json, location: x.location, text: !x.page && !x.json ? x.text : null, file: x.headers?.['content-disposition'], type: x.headers?.['content-type'] }), sessions: r.sessions, rows: lean(r.rows), disk: r.disk, calls: r.calls, live: r.live })
}
const once = async (def, m) => { await control(m); try { return await shape(def) } catch (e) { return { broke: String(e.message).slice(0, 80) } } }
const defs = scenarios().filter((d) => !d.anyOrder), only = process.argv[2] ? new RegExp(process.argv[2]) : /./
const left = []; let killed = 0, equal = 0, unreached = []
plant()
try {
  await world([...new Set(defs.map((d) => d.as).filter(Boolean))], async () => {
    const base = [], hit = new Map()
    for (let i = 0; i < defs.length; i++) { base[i] = await once(defs[i], -1); for (const m of await control(-1)) (hit.get(m) ?? hit.set(m, []).get(m)).push(i) }
    const own = LIST.map((w, m) => [w, m]).filter(([w]) => OWN.test(w)), all = [...own, ...LIST.map((w, m) => [w, m]).filter(([w, m]) => SHARED.test(w) && !OWN.test(w) && hit.has(m))].filter(([w]) => only.test(w))
    unreached = all.filter(([, m]) => !hit.has(m)).map(([w]) => w)
    console.log(`# ${defs.length} سيناريو، ${all.length} شرطًا، لم يُبلَغ ${unreached.length}`)
    for (const [w, m] of all) {
      if (!hit.has(m)) continue
      const xs = hit.get(m), step = Math.max(1, Math.floor(xs.length / CAP)); let by = null
      for (let k = 0; k < xs.length && by === null; k += step) { const i = xs[k]; const x = await once(defs[i], m); if (alike(x, base[i])) continue; const now = await once(defs[i], -1); /* الأساسُ يشيخ (نافذةٌ «قبل ساعتين»): يُقاس بسليمٍ أُخذ الآن */ if (!alike(x, now) && alike(await once(defs[i], -1), now)) by = defs[i].name }
      if (by) killed++; else if (EQUAL[w]) equal++; else { left.push(w); console.log('✗ نجت', w, xs.length) }
    }
  })
} finally { uproot() }
for (const w of unreached.filter((w) => !EQUAL[w])) console.log('لم يُبلَغ', w)
writeFileSync(resolve(POC, 'c14/results/conv-mutants.json'), JSON.stringify({ left, unreached }, null, 1))
const open = unreached.filter((w) => !EQUAL[w]).length
console.log(`${left.length || open ? 'FAIL' : 'PASS'}  [c14] طفراتُ المحادثات — قُتلت ${killed}، ناجية ${left.length}، مكافئةٌ بسببها ${equal}، لم تُبلَغ ${open}`)
process.exit(left.length || open ? 1 : 0)
