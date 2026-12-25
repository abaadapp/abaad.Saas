// C9 — شرطٌ في دالّةٍ مولَّدةٍ نصُّها عندنا وعند C16 واحدٌ حرفًا، وصنفُها في نطاق طفراته: حُكم فيه هناك (PROGRESS-C16 §2: 2310 من 2350، ولكلّ باقيةٍ سببُها في c16/equivalents.json)
// فلا يُعاد. ويُستثنى ما أحاله إلينا: صفحةُ سجلّ واتساب. النصُّ يُقرأ من الملفّين كلَّ مرّة: إن افترقا عاد الشرطُ إلينا.
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
const POC = resolve(import.meta.dirname, '..'), MINE = [resolve(POC, 'c9/results/generated.held/classes'), resolve(POC, 'server/app/website/front/generated/classes')], THEIRS = resolve(POC, 'server/app/t11/gen/generated/classes'), memo = new Map()
const methods = (dir, cls) => { const f = resolve(dir, cls + '.ts'); if (!existsSync(f)) return null; return new Map([...readFileSync(f, 'utf8').matchAll(/^ {2}(?:static )?(?:async )?(\w+)\((?:.*?)^ {2}\}/gms)].map((m) => [m[1], m[0]])) }
const pair = (cls) => { if (!memo.has(cls)) memo.set(cls, [methods(MINE.find((d) => existsSync(d)), cls), methods(THEIRS, cls)]); return memo.get(cls) }
const SCOPE = /WhatsApp|Instagram|ChannelAutomations|Integration/, OURS = /WhatsAppLog::|WhatsAppController::log/
/** الاسمُ كما تطبعه الأداة: App\Support\X::دالّة:سطر */
export function judgedByC16(where) {
  const m = /^(?:App\\)?([\w\\]+)::(\w+):\d+/.exec(where); if (!m || OURS.test(where)) return false
  const cls = m[1].split('\\').at(-1); if (!SCOPE.test(cls)) return false
  const [a, b] = pair(cls); return Boolean(a?.get(m[2]) && a.get(m[2]) === b?.get(m[2]))
}
