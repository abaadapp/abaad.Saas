/** صفحة الروابط — اسمُ الرابط: من حجزه لا يأخذه غيرُه، ومنه الأسماءُ القديمة. قواعدُ الاسم والمحجوزُ منه قواعدُ المتجر الإلكترونيّ نفسُها */
import type { PoolClient } from 'pg'
import { slug } from '../website/storefront.js'

export const BIO_TABLES = ['bio_pages', 'bio_versions', 'bio_handles']
/** الأسماءُ القديمةُ محجوزةٌ لصاحبها أبدًا؛ وبلا حدٍّ يحجز متجرٌ واحدٌ ما شاء */
export const OLD_NAMES = 10
export class HandleRefused extends Error {}

/** الاسمُ في جدولين، ولا قيدَ في القاعدة يجمعهما: فمن يطلب اسمًا يقفله بنصّه حتى ينتهي. والترتيبُ واحدٌ فلا ينتظر اثنان بعضَهما */
async function lock(tx: PoolClient, names: string[]) {
  for (const n of [...new Set(names)].sort()) await tx.query("select pg_advisory_xact_lock(hashtextextended('bio-handle:' || $1, 0))", [n])
}
const takenBy = "select 1 from bio_pages where handle = $1 and business_id <> $2 union all select 1 from bio_handles where handle = $1 and business_id <> $2 limit 1"
async function claim(tx: PoolClient, bid: number, asked: unknown, also: string[] = []): Promise<string> {
  const handle = slug(typeof asked === 'string' ? asked : '')
  if (handle === null) throw new HandleRefused('الاسم 3 إلى 40 حرفًا إنجليزيًا صغيرًا أو رقمًا أو شرطة، وليس من الأسماء المحجوزة.')
  await lock(tx, [handle, ...also])
  if ((await tx.query(takenBy, [handle, bid])).rows.length) throw new HandleRefused('هذا الاسم محجوز. اختر اسمًا آخر.')
  return handle
}
/** أمتاحٌ هذا الاسمُ لهذا المتجر الآن؟ جوابٌ لمن يكتب، والحجزُ نفسُه يسأل من جديد */
export async function available(bid: number, asked: unknown, on: { query: (sql: string, v: unknown[]) => Promise<{ rows: unknown[] }> }): Promise<{ handle: string | null; free: boolean }> {
  const handle = slug(typeof asked === 'string' ? asked : '')
  return { handle, free: handle !== null && !(await on.query(takenBy, [handle, bid])).rows.length }
}
/** أوّلُ حجز */
export const first = (tx: PoolClient, bid: number, asked: unknown): Promise<string> => claim(tx, bid, asked)
/** تبديلُ الاسم: القديمُ يبقى لصاحبه ويحوّل إلى الجديد، ومن رجع إلى اسمٍ قديمٍ له أخذه. والصفُّ مقفولٌ عند المستدعي */
export async function rename(tx: PoolClient, bid: number, old: string, asked: unknown): Promise<string> {
  const handle = await claim(tx, bid, asked, [old])
  if (handle === old) return handle
  await tx.query('delete from bio_handles where business_id = $1 and handle = $2', [bid, handle])
  const held = Number((await tx.query('select count(*) n from bio_handles where business_id = $1', [bid])).rows[0].n)
  if (held >= OLD_NAMES) throw new HandleRefused('بدّلت الاسم مرات كثيرة. ارجع إلى أحد أسمائك السابقة أو تواصل مع الدعم.')
  await tx.query("insert into bio_handles (business_id, handle, created_at, updated_at) values ($1, $2, now() at time zone 'Asia/Muscat', now() at time zone 'Asia/Muscat')", [bid, old])
  return handle
}
/**
 * استعادةُ نسخةٍ احتياطيّة: اسمٌ أخذه متجرٌ آخر بعد النسخة لا يُسقط استعادةَ المتجر كلِّه. القديمُ يُترك، واسمُ الصفحة يُزاد عليه رقمُ
 * المتجر فتعود الصفحةُ وصاحبُها يبدّله. ونسخةٌ عُبث باسمها كذلك
 */
export async function freeHandles(tx: PoolClient, table: string, rows: Record<string, any>[], bid: number): Promise<void> {
  const free = async (h: string) => { await lock(tx, [h]); return !(await tx.query(takenBy, [h, bid])).rows.length }
  for (const r of [...rows]) {
    const given = String(r.handle ?? ''), good = slug(given) === given && (await free(given))
    if (good) continue
    if (table === 'bio_handles') { rows.splice(rows.indexOf(r), 1); continue }
    const base = (slug(given) ?? 'page').slice(0, 24)
    for (let n = 0; ; n++) { const next = `${base}-${bid}${n ? `-${n}` : ''}`; if (await free(next)) { r.handle = next; break } }
  }
}
