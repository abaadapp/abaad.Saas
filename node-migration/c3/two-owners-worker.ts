/** C3 — عاملُ Node للاختبار وحده: يعالج الطابورَ حتّى تنقضي مهلتُه ثمّ يخرج (c3/two-owners.mjs) */
const { withCtx, db } = await import(`../server/app/${process.env.C3_CONSOLE ?? 'console'}/ctx.js`)
const { HANDLERS } = await import(`../server/app/${process.env.C3_CONSOLE ?? 'console'}/job_handlers.js`)
const { processNext } = await import(`../server/app/${process.env.C3_CONSOLE ?? 'console'}/queue_worker.js`)
while (Date.now() < Number(process.env.C3_UNTIL)) {
  let r: unknown = null
  await withCtx(async (x) => { r = await processNext(x, HANDLERS, { queues: ['whatsapp', 'default'], tries: 3 }); return 0 })
  if (!r) await new Promise((ok) => setTimeout(ok, 50))
}
await db.end()
