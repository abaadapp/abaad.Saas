// أيُستورد معالِجو الطابور خارج خادم Adonis؟ عاملُ الطابور عمليّةٌ وحدها، وما يقرأ `app` عند الاستيراد يُسقطه (c3-two-owners، الجولة 8)
import { resolve } from 'node:path'
const h = await (await import(resolve(import.meta.dirname, '../server/app/console/job_handlers.ts'))).runnable(), names = Object.keys(h)
console.log(`${names.length ? 'PASS' : 'FAIL'}  worker: ${names.length} job handlers loaded without the web server: ${names.map((n) => n.split('\\').pop()).join(', ')}`); process.exit(names.length ? 0 : 1)
