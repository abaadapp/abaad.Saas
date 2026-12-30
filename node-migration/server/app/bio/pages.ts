/** صفحة الروابط — الصفحةُ الواحدةُ للمتجر: إنشاؤها، ومسودتُها، واسمُها. كلُّ استعلامٍ مقيّدٌ بالمتجر */
import { transaction } from '../settings/rows.js'
import { group, NOW, rows, type Row } from '../website/base.js'
import { identity } from '../website/merchant_data.js'
import { db } from '../t4/env.js'
import type { Queryable } from '../settings/business.js'
import { empty, Invalid, read, type Document } from './document.js'
import { first, rename } from './handles.js'

export class AlreadyStarted extends Error {}
export class NotStarted extends Error {}
/** حفظ غيرُه قبله */
export class Stale extends Error {
  constructor(readonly revision: number) { super() }
}
const COLUMNS = 'id, handle, draft, draft_revision, published_version_id, published_revision, paused, published_at'
export async function pageOf(bid: number, on: Queryable = db, lock = false): Promise<Row | null> {
  const [p] = await rows(`select ${COLUMNS} from bio_pages where business_id = $1${lock ? ' for update' : ''}`, [bid], on)
  return p ? { ...p, draft: typeof p.draft === 'string' ? JSON.parse(p.draft) : p.draft } : null
}
/** أرقامُ المنتجات والتصنيفات من المتصفّح: ما ليس لهذا المتجر يسقط بلا كلمة، فلا يُعرف منه أنّه موجودٌ عند غيره. والمحذوفُ يبقى رقمُه: قد يُستعاد */
async function ownedOnly(bid: number, doc: Document, on: Queryable): Promise<Document> {
  const of = (type: string) => doc.blocks.filter((b) => b.type === type)
  const mine = async (table: 'products' | 'categories', ids: number[]) => new Set(ids.length ? (await rows(`select id from ${table} where business_id = $1 and id = any($2::bigint[])`, [bid, ids], on)).map((r) => Number(r.id)) : [])
  const products = await mine('products', of('products').flatMap((b) => b.data.ids)), categories = await mine('categories', of('menu').flatMap((b) => b.data.category_id ?? []))
  for (const b of of('products')) b.data.ids = b.data.ids.filter((id: number) => products.has(id))
  for (const b of of('menu')) if (!categories.has(b.data.category_id)) b.data.category_id = null
  return doc
}
const cut = (s: string, max: number) => [...s.replace(/<[^>]*>?/g, '').trim()].slice(0, max).join('')
/** مسودةٌ أولى باسم المتجر ومدينته. والقوالبُ والتعبئةُ الكاملةُ في الدفعة الرابعة */
async function firstDraft(bid: number): Promise<Document> {
  const me = await identity(bid), doc = empty()
  // من أخفى أسعارَه في موقعه لا تظهر هنا قبل أن يختار
  doc.page.prices = (await group(bid, 'website')).store_show_prices !== '0'
  Object.assign(doc.header, { name: cut(me.name, 80), bio: cut(me.tagline, 160), place: cut(me.city, 60) })
  return read(doc)
}
export async function start(bid: number, asked: unknown): Promise<Row> {
  const draft = await firstDraft(bid)
  return transaction(async (tx) => {
    // ضغطتان معًا: الثانيةُ تنتظر ثمّ تجد الصفحة
    await tx.query("select pg_advisory_xact_lock(hashtextextended('bio-page:' || $1::text, 0))", [bid])
    if (await pageOf(bid, tx)) throw new AlreadyStarted()
    const handle = await first(tx, bid, asked)
    await tx.query(`insert into bio_pages (business_id, handle, draft, draft_revision, created_at, updated_at) values ($1, $2, $3, 1, ${NOW}, ${NOW})`, [bid, handle, JSON.stringify(draft)])
    return (await pageOf(bid, tx))!
  })
}
export async function saveDraft(bid: number, given: unknown, revision: unknown): Promise<Row> {
  const doc = read(given)
  if (typeof revision !== 'number' || !Number.isSafeInteger(revision)) throw new Invalid('revision', 'قيمة غير مقبولة.')
  return transaction(async (tx) => {
    const p = await pageOf(bid, tx, true)
    if (!p) throw new NotStarted()
    const clean = JSON.stringify(await ownedOnly(bid, doc, tx))
    // حُفظ وضاع الجوابُ في الطريق فأُعيد الطلبُ نفسُه: هو صاحبُ ما في القاعدة، لا متأخّرٌ عن غيره
    if (Number(p.draft_revision) === revision + 1 && JSON.stringify(p.draft) === clean) return p
    if (Number(p.draft_revision) !== revision) throw new Stale(Number(p.draft_revision))
    await tx.query(`update bio_pages set draft = $2, draft_revision = draft_revision + 1, updated_at = ${NOW} where business_id = $1`, [bid, clean])
    return (await pageOf(bid, tx))!
  })
}
export async function changeHandle(bid: number, asked: unknown): Promise<{ from: string; page: Row }> {
  return transaction(async (tx) => {
    const p = await pageOf(bid, tx, true)
    if (!p) throw new NotStarted()
    const handle = await rename(tx, bid, p.handle, asked)
    if (handle !== p.handle) await tx.query(`update bio_pages set handle = $2, updated_at = ${NOW} where business_id = $1`, [bid, handle])
    return { from: p.handle, page: (await pageOf(bid, tx))! }
  })
}
