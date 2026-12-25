/** أمرٌ واحد ثمّ الخروج:  node bin/command.js payment-links:expire      ولا يخرج من الجهاز (app/console/local_only.ts) */
import { db } from '../app/t4/env.js'
import { localOnly } from '../app/console/local_only.js'
import { mailToLog, runCommand } from '../app/console/run.js'

localOnly()
mailToLog()
let code = 1
try { code = await runCommand(process.argv.slice(2)) } catch (e: any) { process.stderr.write(JSON.stringify({ level: 'error', message: String(e?.message ?? e), stack: e?.stack }) + '\n') }
const { stopEngine } = await import('../app/pdf/draw.js')
await Promise.allSettled([stopEngine(), db.end()])
process.exit(code)
