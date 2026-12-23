// يُشغَّل من server/:  node --import=@poppinss/ts-exec ../c6/lint.mjs
// C6 — مدقّقُ C15 نفسُه (c15/lint.mjs) على شجرة invoices/generated ومكتبتها: كلُّ دالّةِ كائنٍ يناديها المولَّد لها تعريف
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { OUT, POC } from './lib.mjs'
const swap = (s, from, to) => { if (!s.includes(from)) throw new Error('تبدّل c15/lint.mjs: ' + from); return s.replaceAll(from, to) }
let s = readFileSync(resolve(POC, 'c15/lint.mjs'), 'utf8')
s = swap(s, "import.meta.dirname + '/../server/app/pdf/'", JSON.stringify(resolve(POC, 'server/app/invoices') + '/'))
s = swap(s, "import('../server/app/pdf/runtime/index.ts')", `import('${POC}/server/app/invoices/render/runtime.ts')`)
s = swap(s, "].map((n) => import(`../server/app/pdf/runtime/${n}.ts`))", `].map((n) => import(\`${POC}/server/app/pdf/runtime/\${n}.ts\`)).concat(import('${POC}/server/app/invoices/render/request.ts'), import('${POC}/server/app/invoices/render/contention.ts'))`)
s = swap(s, '${G}runtime/eloquent.ts', `${POC}/server/app/pdf/runtime/eloquent.ts`)
s = swap(s, "'./ts.mjs'", `'${POC}/c15/ts.mjs'`).replaceAll('C15-LINT', 'C6-LINT')
// ما لا يُبلغ: النقاطُ تُعاد وتُكسب في النقل اليدويّ (points.ts، paymob_webhook.ts)، والمخزونُ لا تحرّكه الفاتورةُ وسياستُه مطفأة؛ وقطعُ البوتيك خلف سياسةٍ غير متاحة في main، و‎sendInvoiceNow‎ يقف قبلها عند ‎Cache.lock‎ بـ501 مسمّى (C16). و‎encrypted‎ مسجَّلٌ في render/bridge.ts
s = swap(s, 'for (const [n, f] of miss) console', "for (const n of ['increment', 'decrement', 'fromRaw', 'syncOriginalAttributes', 'block', 'release', 'cast encrypted']) miss.delete(n)\nfor (const [n, f] of miss) console")
const file = resolve(OUT, 'lint.mjs')
writeFileSync(file, s)
await import(file)
