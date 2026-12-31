/** صفحة الروابط — الصفحةُ الواحدةُ للمتجر: إنشاؤها، ومسودتُها، واسمُها، ونشرُها ونسخُها. كلُّ استعلامٍ مقيّدٌ بالمتجر */
import { transaction } from '../settings/rows.js'
import { NOW, rows, type Row } from '../website/base.js'
import { db } from '../t4/env.js'
import type { Queryable } from '../settings/business.js'
import { images, Invalid, read, salvage, VERSION, type Document } from './document.js'
import { mine as ownImage, touch } from './media.js'
import { first, rename } from './handles.js'
import { isDesign } from './designs.js'
import { firstDraft, isKind } from './templates.js'

export class AlreadyStarted extends Error {}
export class NotStarted extends Error {}
/** حفظ غيرُه قبله */
export class Stale extends Error {
  constructor(readonly revision: number) { super() }
}
// ‎changed‎ بالمحتوى لا بالرقم: من عدّل ثمّ رجع عن تعديله ليس عنده ما يُنشر
const COLUMNS = 'p.id, p.handle, p.draft, p.draft_revision, p.published_version_id, p.published_revision, p.paused, p.published_at, (p.published_version_id is not null and p.draft::text is distinct from v.payload::text) as changed'
export async function pageOf(bid: number, on: Queryable = db, lock = false): Promise<Row | null> {
  // القفلُ في جملةٍ والقراءةُ في أخرى: من انتظر يقرأ النسخةَ المنشورةَ بعد من سبقه، لا التي كانت حين بدأ
  if (lock) await rows('select id from bio_pages where business_id = $1 for update', [bid], on)
  const [p] = await rows(`select ${COLUMNS} from bio_pages p left join bio_versions v on v.id = p.published_version_id and v.bio_page_id = p.id where p.business_id = $1`, [bid], on)
  return p ? { ...p, draft: typeof p.draft === 'string' ? JSON.parse(p.draft) : p.draft } : null
}
/** أرقامُ المنتجات والتصنيفات ومساراتُ الصور من المتصفّح: ما ليس لهذا المتجر يسقط بلا كلمة، فلا يُعرف منه أنّه موجودٌ عند غيره. والمحذوفُ يبقى رقمُه: قد يُستعاد */
async function ownedOnly(bid: number, doc: Document, on: Queryable): Promise<Document> {
  // في الترويسة والمظهر يسقط الحقلُ كلُّه (اختياريٌّ لا يُكتب فارغًا)، وفي العناصر يفرغ
  for (const [holder, key] of images(doc)) if (!ownImage(bid, holder[key])) { if (holder === doc.header || holder === doc.look) delete holder[key]; else holder[key] = '' }
  const of = (type: string) => doc.blocks.filter((b) => b.type === type)
  const mine = async (table: 'products' | 'categories', ids: number[]) => new Set(ids.length ? (await rows(`select id from ${table} where business_id = $1 and id = any($2::bigint[])`, [bid, ids], on)).map((r) => Number(r.id)) : [])
  const products = await mine('products', [...of('products').flatMap((b) => b.data.ids), ...of('product').flatMap((b) => b.data.product ?? [])]), categories = await mine('categories', of('menu').flatMap((b) => b.data.category_id ?? []))
  for (const b of of('products')) b.data.ids = b.data.ids.filter((id: number) => products.has(id))
  for (const b of of('product')) if (!products.has(b.data.product)) b.data.product = null
  for (const b of of('menu')) if (!categories.has(b.data.category_id)) b.data.category_id = null
  return doc
}
export async function start(bid: number, asked: unknown, kind: unknown, design?: unknown): Promise<Row> {
  if (!isKind(kind)) throw new Invalid('kind', 'اختر نوع نشاطك.')
  if (design !== undefined && !isDesign(design)) throw new Invalid('design', 'قيمة غير مقبولة.')
  const draft = await firstDraft(bid, kind, design)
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
    // أوّلُ حفظٍ على وثيقةٍ من قبلُ يرفعها إلى شكل اليوم؛ والمنشورُ كما هو حتى يُنشر من جديد
    const clean = JSON.stringify(await ownedOnly(bid, { ...doc, v: VERSION }, tx))
    // حُفظ وضاع الجوابُ في الطريق فأُعيد الطلبُ نفسُه: هو صاحبُ ما في القاعدة، لا متأخّرٌ عن غيره
    if (Number(p.draft_revision) === revision + 1 && JSON.stringify(p.draft) === clean) return p
    if (Number(p.draft_revision) !== revision) throw new Stale(Number(p.draft_revision))
    await touch(bid, [p.draft])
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

// ───── النشرُ والنسخ ─────
/** ما يبقى من النسخ السابقة. والمنشورةُ لا تُحذف ولو كانت أقدمَ منها */
const KEPT = 10
export class NothingPublished extends Error {}
/**
 * ينشر المسودةَ المحفوظة كما رآها الناشر: ‎revision‎ رقمُها على شاشته، فإن حفظ غيرُه بعدها رُدّ. ومسودةٌ هي المنشورةُ نفسُها لا تُنشر مرّتين.
 * ولا يعيد تشغيلَ صفحةٍ أوقفها صاحبُها: ذاك زرُّه
 */
export async function publish(bid: number, userId: number, revision: unknown): Promise<{ page: Row; number: number | null }> {
  return transaction(async (tx) => {
    const p = await pageOf(bid, tx, true)
    if (!p) throw new NotStarted()
    if (Number(p.draft_revision) !== revision) throw new Stale(Number(p.draft_revision))
    if (p.published_version_id !== null && !p.changed) return { page: p, number: null }
    const [v] = await rows(`insert into bio_versions (bio_page_id, business_id, number, payload, created_by, published_at, created_at, updated_at)
        select p.id, p.business_id, coalesce((select max(number) from bio_versions x where x.bio_page_id = p.id), 0) + 1, p.draft, $2, ${NOW}, ${NOW}, ${NOW} from bio_pages p where p.business_id = $1 returning id, number`, [bid, userId], tx)
    await tx.query(`update bio_pages set published_version_id = $2, published_revision = draft_revision, published_at = ${NOW}, updated_at = ${NOW} where business_id = $1`, [bid, v.id])
    const dropped = await rows('delete from bio_versions where business_id = $1 and id <> $2 and id not in (select id from bio_versions where business_id = $1 order by number desc limit $3) returning payload', [bid, v.id, KEPT], tx)
    await touch(bid, dropped.map((r) => r.payload))
    return { page: (await pageOf(bid, tx))!, number: Number(v.number) }
  })
}
/** يوقفها أو يعيدها. لا يُحذف شيء، والرابطُ يبقى لصاحبه */
export async function pause(bid: number, paused: unknown): Promise<{ page: Row; done: boolean }> {
  if (typeof paused !== 'boolean') throw new Invalid('paused', 'قيمة غير مقبولة.')
  return transaction(async (tx) => {
    const p = await pageOf(bid, tx, true)
    if (!p) throw new NotStarted()
    if (p.published_version_id === null) throw new NothingPublished()
    if (p.paused === paused) return { page: p, done: false }
    await tx.query(`update bio_pages set paused = $2, updated_at = ${NOW} where business_id = $1`, [bid, paused])
    return { page: (await pageOf(bid, tx))!, done: true }
  })
}
export const versions = (bid: number): Promise<Row[]> =>
  rows(`select v.id, v.number, v.published_at, u.name as by, v.id = p.published_version_id as live from bio_versions v join bio_pages p on p.id = v.bio_page_id and p.business_id = v.business_id
      left join users u on u.id = v.created_by and u.deleted_at is null where v.business_id = $1 order by v.number desc`, [bid])
/** نسخةٌ سابقةٌ كما تُقرأ اليوم: تُفتح في المحرّر مسودةً، ولا تُنشر وحدها */
export async function versionOf(bid: number, id: string): Promise<{ number: number; draft: Document } | null> {
  const [v] = /^\d{1,15}$/.test(id) ? await rows('select number, payload from bio_versions where business_id = $1 and id = $2', [bid, id]) : []
  return v ? { number: Number(v.number), draft: salvage(typeof v.payload === 'string' ? JSON.parse(v.payload) : v.payload) } : null
}
