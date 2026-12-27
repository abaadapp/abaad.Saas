/**
 * C13 — الظلّ لا يكتب (المرحلة 1، شرطُ المالك 2026-12-27). ‎ABAAD_NODE_READ_ONLY=1‎:
 *  1. كلُّ وصلةٍ ‎default_transaction_read_only=on‎: القاعدةُ نفسُها ترفض كلَّ كتابة. وهذا هو الضمان، وما بعده لتعمل الشاشات معه.
 *  2. مسكُ الدفاتر الذي يفعله كلُّ GET (آخرُ نشاطِ الجلسة، والكاشُ وأقفالُه، وسطرُ «صدّر تقريرًا» في سجلّ النشاط) يُجاب هنا ولا يُرسل.
 *  3. وما سوى GET وHEAD يُردّ قبل أن يبلغ مسارًا (read_only_middleware).
 * وما نُسي هنا ترفضه القاعدةُ فيظهر خطأً، ولا يُكتب.
 */
import type pg from 'pg'
export const READ_ONLY = process.env.ABAAD_NODE_READ_ONLY === '1'
export const readOnlyOptions = READ_ONLY ? { options: '-c default_transaction_read_only=on' } : {}
const BOOKS = /^\s*(?:insert\s+into|update|delete\s+from)\s+"?(?:sessions|cache|cache_locks|activity_logs)"?\b/i, LOCKS = /\s+for\s+(?:no\s+key\s+)?update(?:\s+of\s+\w+)?(?:\s+(?:skip\s+locked|nowait))?/gi
export function holdWrites(pool: pg.Pool): void {
  if (!READ_ONLY) return
  pool.on('connect', (client: any) => {
    const run = client.query.bind(client)
    client.query = (first: any, ...rest: any[]) => {
      const text: unknown = typeof first === 'string' ? first : first?.text
      if (typeof text !== 'string' || typeof first?.submit === 'function') return run(first, ...rest)
      if (BOOKS.test(text)) {
        const done = { command: 'READ ONLY', rowCount: 1, oid: 0, rows: /\breturning\b/i.test(text) ? [{ id: 0 }] : [], fields: [] }, cb = [first?.callback, ...rest].find((x) => typeof x === 'function')
        return cb ? void setImmediate(cb, null, done) : Promise.resolve(done)
      }
      // قفلُ الصفّ كتابةٌ عند PostgreSQL: القراءةُ تبقى، ولا كتابةَ بعدها تحتاجه
      const open = text.replace(LOCKS, '')
      return open === text ? run(first, ...rest) : run(typeof first === 'string' ? open : { ...first, text: open }, ...rest)
    }
  })
}
