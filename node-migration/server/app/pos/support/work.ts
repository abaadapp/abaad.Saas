/**
 * C5 — كتابةُ الصندوق: معاملاتٌ متداخلة كـDB::transaction وEloquent create/update من سياق C3 (console/ctx.ts)، ومعها ما يسمعه LiveStamp
 * من جُمل الطلب، وActivity::log بصاحب الطلب داخل المعاملة نفسها.
 */
import type { PoolClient } from 'pg'
import { Ctx as Base } from '../../console/ctx.js'
import { logActivity } from '../../settings/activity.js'
import { db } from '../../t4/env.js'
import type { Ctx } from '../http.js'
import { C } from '../constants.js'
import { holding } from './conn.js'

const WRITES = /^\s*(?:insert\s+(?:or\s+\w+\s+)?into|update|delete\s+from)\s+[`"[]?(\w+)/i
const QUIET = new Set<string>(C.QUIET)
export { num, type Row } from '../../console/ctx.js'

export class Work extends Base {
  constructor(readonly conn: PoolClient, readonly req: Ctx) { super(conn, req.locale, () => {}) }
  override async exec(text: string, values: any[] = []) {
    const out = await super.exec(text, values)
    const table = WRITES.exec(text)?.[1]?.toLowerCase()
    if (table && !QUIET.has(table)) this.req.wrote = true
    return out
  }
  /** لمكتباتٍ تأخذ اتّصال pg: على المعاملة نفسها وبأنواعها */
  readonly pg: any = { query: async (sql: string, values?: unknown[]) => { const { rows, count } = await this.exec(sql, values as any[]); return { rows, rowCount: count } } }
  /** Activity::log */
  log(action: string, description: string, o: { subjectId?: number; subjectType?: string; icon?: string; color?: string } = {}) {
    return logActivity(this.conn as any, this.req, action, description, o)
  }
}
/** اتّصالٌ واحدٌ لعمل الطلب كلّه */
export async function working<T>(c: Ctx, fn: (x: Work) => Promise<T>): Promise<T> {
  const client = await db.connect()
  try { return await holding.run(client, () => fn(new Work(client, c))) } finally { client.release() }
}
