/** C3 — مهمّةٌ عالقة في عاملٍ حقيقيّ تُقتل عمليّتُه (c3/two-owners.mjs). العالقُ يكتب بعد ثلاث ثوانٍ — فإن بقي حيًّا رُئي أثرُه */
const { withCtx, db } = await import(`../server/app/${process.env.C3_CONSOLE ?? 'console'}/ctx.js`)
const { workNext } = await import(`../server/app/${process.env.C3_CONSOLE ?? 'console'}/job_handlers.js`)
const hang = { handle: async () => { await new Promise((r) => setTimeout(r, 3000)); await db.query("insert into c3_taken (job, app) values (-1, 'finished anyway')") } }
await withCtx(async (x) => { await workNext(x, { tries: Number(process.argv[2]), timeout: 1 }, { [process.argv[3]]: hang }); return 0 })
await db.end()
