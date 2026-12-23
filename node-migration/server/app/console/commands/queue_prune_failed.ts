import { command, OK } from '../define.js'
import { now, stamp } from '../clock.js'
import { num } from '../ctx.js'

/** queue:prune-failed (أمرُ الإطار نفسه، database-uuids) */
export default command({
  name: 'queue:prune-failed',
  description: 'Prune stale entries from the failed jobs table',
  options: [{ name: 'hours', value: true, description: 'The number of hours to retain failed jobs data' }],
  async run(x, input) {
    const before = stamp(now().minus({ hours: num(input.value('hours') ?? 24) }))
    let total = 0
    for (;;) {
      const { count } = await x.exec(`delete from failed_jobs where ctid in (select ctid from failed_jobs where failed_at < $1 limit 1000)`, [before])
      total += count
      if (count === 0) break
    }
    x.write(`\n   INFO  ${total} entries deleted.  \n\n`)
    return OK
  },
})
