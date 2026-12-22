// حارس الفتحة لسكربتات Node المباشرة (node tN/run.mjs بلا env.sh): يقرأ ‎.slot‎ ويملأ المتغيّرات غير المضبوطة، ويوقف التشغيل إن خالفتها قيمةٌ مضبوطة.
// يُستورد أوّلًا في كلّ ملفٍّ ينشئ اتّصالًا بالقاعدة. المرجع الشلّيّ: env.sh.
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const file = resolve(import.meta.dirname, '.slot')
export const SLOT = {}
if (existsSync(file)) {
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const m = /^(ABAAD_POC_DB|ABAAD_LARAVEL_PORT|ABAAD_NODE_PORT)=(.*)$/.exec(line.trim())
    if (m) SLOT[m[1]] = m[2]
  }
  for (const [k, want] of Object.entries(SLOT)) {
    if (!process.env[k]) process.env[k] = want
    else if (process.env[k] !== want) {
      console.error(`slot-guard: ${k}=${process.env[k]} يخالف فتحة هذا المجلّد (${file}: ${want}) — رُفض التشغيل.`)
      process.exit(1)
    }
  }
}
