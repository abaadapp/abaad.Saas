import type { Ctx, Row } from '../ctx.js'

/** Builder::chunkById — صفحاتٌ بالمعرّف: ما غيّره المعالجُ لا يُسقط صفًّا من الصفحة التالية */
export async function chunkById(x: Ctx, table: string, where: string, values: any[], size: number, fn: (row: Row) => Promise<void>): Promise<void> {
  let last: number | null = null
  for (;;) {
    const rows: Row[] = await x.q(`select * from "${table}" where (${where})${last === null ? '' : ` and id > ${last}`} order by id asc limit ${size}`, values)
    for (const r of rows) await fn(r)
    if (rows.length < size) return
    last = Number(rows.at(-1)!.id)
  }
}
/** Builder::chunk/each بترتيبٍ وإزاحة — يُعاد الاستعلامُ لكلّ صفحة */
export async function chunk(x: Ctx, sql: string, values: any[], size: number, fn: (row: Row) => Promise<void>): Promise<void> {
  for (let page = 0; ; page++) {
    const rows = await x.q(`${sql} limit ${size} offset ${page * size}`, values)
    for (const r of rows) await fn(r)
    if (rows.length < size) return
  }
}
