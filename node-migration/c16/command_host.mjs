// C13 — مضيفُ أوامر Node في السيناريوهات: عمليّةٌ واحدة تأخذ سطرَ الأمر وبيئتَه وتعيد مخرجَه ورمزَ خروجه (إقلاعُ TypeScript لكلّ أمرٍ ثوانٍ). الأمرُ نفسُه الذي في bin/command.ts
import './ts.mjs'
import { createInterface } from 'node:readline'
const { runCommand, mailToLog } = await import('../server/app/console/run.js'), { localOnly } = await import('../server/app/console/local_only.js')
localOnly(); mailToLog()
const say = process.stdout.write.bind(process.stdout), first = { ...process.env }
say('ready\n')
for await (const line of createInterface({ input: process.stdin })) {
  const { argv, env } = JSON.parse(line); let out = '', err = ''
  for (const k of Object.keys(process.env)) if (!(k in first)) delete process.env[k]
  Object.assign(process.env, first, env)
  process.stdout.write = (s) => ((out += s), true); process.stderr.write = (s) => ((err += s), true)
  let status = 1; try { status = await runCommand(argv) } catch (e) { err += e.stack }
  say(JSON.stringify({ status, stdout: out, stderr: err }) + '\n')
}
process.exit(0)
