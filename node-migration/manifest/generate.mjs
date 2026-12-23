// يولّد manifest/routes.json من Laravel المرجعيّ (generate.php). الناتج حتميّ: شغّله مرّتين تحصل على الملفّ نفسه بايتًا ببايت.
//   node node-migration/manifest/generate.mjs        (يتطلّب setup.sh: laravel-ref + القاعدة المعزولة)
import '../slot.mjs'
import { execFileSync } from 'node:child_process'
import { writeFileSync, renameSync } from 'node:fs'
import { resolve } from 'node:path'
const here = import.meta.dirname
const out = execFileSync('php', [resolve(here, 'generate.php')], { encoding: 'utf8', maxBuffer: 1 << 28, env: process.env })
JSON.parse(out) // يفشل إن لم يكن JSON سليمًا
writeFileSync(resolve(here, 'routes.json.tmp'), out); renameSync(resolve(here, 'routes.json.tmp'), resolve(here, 'routes.json')) // ذرّيّ: لا يقرأ ingest نصف ملفّ
const d = JSON.parse(out)
console.log(`routes.json: ${d.count} صفًّا (طريقة×مسار)`)
