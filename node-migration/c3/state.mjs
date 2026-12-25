// C3 — جدولُ مداخل الجدول والمهامّ في هذه الشجرة: ما يعمل في Node وما يُرفض وسببُه — من المصدر الذي يقرأه المُدخلان نفسُهما.   node --import …/ts-exec c3/state.mjs
import { JOBS, jobRefusal, refusal } from '../server/app/console/state.js'
import { SCHEDULE } from '../server/app/console/schedule.js'
const cell = (s) => String(s).replace(/\|/g, '\\|'); let runs = 0, takes = 0
console.log('| # | command | cron | condition | Node on the test server |\n|---|---|---|---|---|')
for (const [i, e] of SCHEDULE.entries()) { const why = await refusal(e); if (why === null) runs++; console.log(`| ${i + 1} | \`${cell(e.command)}\` | \`${e.cron}\` | ${cell(e.when ?? '')} | ${why === null ? 'runs' : 'refused: ' + cell(why)} |`) }
console.log('\n| # | job | Node on the test server |\n|---|---|---|')
for (const [i, j] of JOBS.entries()) { const why = await jobRefusal(j); if (why === null) takes++; console.log(`| ${i + 1} | \`${j.split('\\').at(-1)}\` | ${why === null ? 'handled' : 'left in the queue: ' + cell(why)} |`) }
console.log(`\n${SCHEDULE.length} schedule entries: ${runs} run, ${SCHEDULE.length - runs} refused. ${JOBS.length} jobs: ${takes} handled, ${JOBS.length - takes} left.`)
process.exit(0)
