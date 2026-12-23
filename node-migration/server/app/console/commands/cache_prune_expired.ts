import { command, OK } from '../define.js'
import { unix } from '../clock.js'
import { env } from '../ctx.js'

const CHUNK = 1000
/** CachePruneExpired — دفعاتٌ صغيرة، والشرطُ يُعاد عند المحو: مفتاحٌ جُدّد بين القراءة والمحو حيّ */
export default command({
  name: 'cache:prune-expired',
  description: 'محو صفوف الكاش المنتهية من جدول القاعدة',
  options: [{ name: 'dry-run', description: 'يعدّ ولا يمحو' }],
  async run(x, input) {
    if (env('CACHE_STORE', 'database') !== 'database') { x.line('cache store is not the database: nothing to prune'); return OK }
    const table = env('DB_CACHE_TABLE', 'cache')!.replaceAll('"', '')
    const at = unix()
    if (input.flag('dry-run')) { x.line('expired rows: ' + (await x.one(`select count(*) as n from "${table}" where expiration <= $1`, [at]))!.n); return OK }
    let gone = 0
    for (;;) {
      const keys = (await x.q(`select key from "${table}" where expiration <= $1 limit ${CHUNK}`, [at])).map((r) => r.key)
      if (keys.length) gone += (await x.exec(`delete from "${table}" where key = any($1) and expiration <= $2`, [keys, at])).count
      if (keys.length !== CHUNK) break
    }
    x.line(`pruned expired cache rows: ${gone}`)
    return OK
  },
})
