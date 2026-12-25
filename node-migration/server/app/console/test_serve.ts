/** C3 — المُدخلان كما هما، بساعةٍ تبدأ حيث يريد الاختبار (c3/serve.mjs): schedule|worker  ["yyyy-MM-dd HH:mm:ss"] */
import { startAt } from './clock.js'
import { db } from './ctx.js'
if (process.argv[3]) startAt(process.argv[3])
try { if (process.argv[2] === 'worker') await (await import('./serve_worker.js')).serve({ sleep: 200 }); else await (await import('./serve_schedule.js')).serve() } catch (e: any) { process.stderr.write(e.message + '\n'); process.exitCode = 1 }
await db.end()
