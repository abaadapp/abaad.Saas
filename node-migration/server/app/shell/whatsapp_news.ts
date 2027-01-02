/**
 * C10 — ما يقوله الجرسُ عن واتساب: ‎WhatsAppSender::bell‎ (علّةُ الرقم، وانتظارُه، واعتمادُه) و‎WhatsAppClientLinks::recent‎.
 * الحكمُ على الرقم وكلماتُه من أصناف C16 المولَّدة (`problems` و`say` و`paramsOf`)؛ وهنا الاختيارُ والترتيبُ وحدَهما.
 * ‎`bid = null`‎ لجرس الفريق عن كلّ متجر (platform_bell.ts).
 */
import '../t11/gen/runtime/index.js' // أوّلًا: دائرةُ conf ← config المولَّد ← index
import '../t11/gen/generated/models.js'
import { WhatsAppSender } from '../t11/gen/generated/classes/WhatsAppSender.js'
import { WhatsAppBillingFree } from '../t11/gen/generated/classes/WhatsAppBillingFree.js'
import { WhatsAppConnection } from '../t11/gen/generated/classes/WhatsAppConnection.js'
import { EloquentCollection, R } from '../t11/gen/runtime/index.js'
import { withCtx } from '../t11/gen/runtime/ctx.js'
import { classOf } from '../t11/gen/runtime/eloquent.js'
import { Req } from '../t11/gen/runtime/request.js'
import { db, K, laravelBase } from '../t4/env.js'
import { S } from './constants.js'
import { rawRows } from './tenant_tables.js'

type Row = Record<string, any>
/** صفحةُ الرقم المعنيّ — ‎WhatsAppBusinessApp::urlFor‎ */
export type Home = 'api' | 'business'
export type SenderNews = {
  broken: { id: number; business_id: number; since: string | null; why: string; home: Home }[]
  waiting: {
    id: number
    business_id: number
    at: string | null
    stamp: string | null
    why: string
    home: Home
  }[]
  adopted: {
    id: number
    business_id: number
    at: string | null
    stamp: string | null
    phone: string | null
    home: Home
  }[]
}
const NONE: SenderNews = { broken: [], waiting: [], adopted: [] }
const { SENDER_DAYS, LINK_DAYS, TELL_AFTER, ADOPTED, CHECKING, INACTIVE, OWNER } = S.WA_NEWS
const DAY = `(now() at time zone '${K.APP_TZ}')`
const MINUTE = 'YYYY-MM-DD HH24:MI'
const text = (v: any): string => R.s(v)

const homeOf = async (c: any): Promise<Home> =>
  text(await R.call(c, 'kind', [])) === text(WhatsAppConnection.KIND_BUSINESS_APP)
    ? 'business'
    : 'api'
/** نوعُ الرقم لكلّ صفٍّ يشير إلى وصلة؛ ومن لا وصلةَ له فصفحةُ API */
async function homes(rows: Row[]): Promise<Map<string, Home>> {
  const ids = rows.map((r) => r.whatsapp_connection_id).filter((id) => id !== null)
  const Connection = classOf('App\\Models\\WhatsAppConnection') as any
  const found = ids.length
    ? await rawRows(db, 'select * from whatsapp_connections where id = any($1)', [ids])
    : []
  const out = new Map<string, Home>()
  for (const row of found) out.set(String(row.id), await homeOf(Connection.hydrate(row)))
  return out
}
/** أرقامُ المتاجر: الأحدثُ لكلّ (متجر، نوع)، ثمّ يُترك المفصول — بهذا الترتيب */
async function ownNumbers(bid: number | null): Promise<any[]> {
  const Connection = classOf('App\\Models\\WhatsAppConnection') as any
  const rows = await rawRows(
    db,
    `select * from whatsapp_connections where owner_type = $1 and business_id is not null and ($2::bigint is null or business_id = $2) order by id desc`,
    [OWNER, bid]
  )
  const seen = new Set<string>()
  const out = []
  for (const row of rows) {
    const c = Connection.hydrate(row)
    const key = `${row.business_id}|${text(await R.call(c, 'kind', []))}`
    if (seen.has(key)) continue
    seen.add(key)
    if (row.status !== INACTIVE) out.push(c)
  }
  return out
}
async function news(limit: number, bid: number | null, who: string[]): Promise<SenderNews> {
  const said = (code: any, params: any) => {
    const say = WhatsAppSender.say(code, params)
    return { why: text(R.at(say, 'text')), who: text(R.at(say, 'who')) }
  }
  const numbers = await ownNumbers(bid)
  const problems = await WhatsAppSender.problems(new EloquentCollection(R.list(numbers) as any))
  const down = numbers
    .map((c) => ({ c, found: R.at(problems, R.prop(c, 'id')) }))
    .filter(({ found }) => found !== null && found !== undefined)
    .slice(0, limit)
  // من يردّ على البداية المجانيّة رسائلُه تخرج: لا يُقال له «لا تخرج». وعدّادُه وما يلزمه في freeReplies
  const free = await Promise.all(down.map(({ c }) => WhatsAppBillingFree.using(c)))
  const broken = await Promise.all(
    down.filter((_, i) => !free[i]).map(async ({ c, found }) => ({
      id: Number(R.prop(c, 'id')),
      business_id: Number(R.prop(c, 'business_id')),
      since: R.at(found, 'since') ?? null,
      why: said(R.at(found, 'code'), R.at(found, 'params')).why,
      home: await homeOf(c),
    }))
  )
  const Adoption = classOf('App\\Models\\WhatsAppSenderAdoption') as any
  const rows: Row[] = await rawRows(
    db,
    `select *, to_char(adopted_at, '${MINUTE}') as adopted_minute, to_char(created_at, '${MINUTE}') as created_minute from whatsapp_sender_adoptions
      where ($1::bigint is null or business_id = $1)
        and ((state = $2 and adopted_at >= ${DAY} - $3 * interval '1 day') or (state = $4 and code is not null and created_at <= ${DAY} - $5 * interval '1 minute'))
      order by id desc`,
    [bid, ADOPTED, SENDER_DAYS, CHECKING, TELL_AFTER]
  )
  const pages = await homes(rows)
  const home = (r: Row): Home => pages.get(String(r.whatsapp_connection_id)) ?? 'api'
  const waiting = rows
    .filter((r) => r.state === CHECKING)
    .map((r) => ({ r, ...said(String(r.code), WhatsAppSender.paramsOf(Adoption.hydrate(r))) }))
    .filter((x) => who.includes(x.who))
    .slice(0, limit)
    .map(({ r, why }) => ({
      id: r.id,
      business_id: r.business_id,
      at: r.created_minute,
      stamp: r.created_at,
      why,
      home: home(r),
    }))
  const adopted = rows
    .filter((r) => r.state === ADOPTED)
    .slice(0, limit)
    .map((r) => ({
      id: r.id,
      business_id: r.business_id,
      at: r.adopted_minute,
      stamp: r.adopted_at,
      phone: r.phone,
      home: home(r),
    }))
  return { broken, waiting, adopted }
}
const context = (locale: string) => ({
  db,
  locale,
  user: null,
  request: new Req(),
  console: true,
  baseUrl: laravelBase.replace(/\/+$/, ''),
  wrote: new Set<string>(),
  after: [],
  session: new Map(),
})
/** صفٌّ لا يُقرأ (رمزٌ تلف) لا يُسقط الجرس: يُبلَّغ عنه ويخلو مكانُه، كما في Laravel */
export async function senderNews(
  limit: number,
  bid: number | null,
  who: string[],
  locale: string,
  report: (e: unknown) => void
): Promise<SenderNews> {
  try {
    return await withCtx(context(locale), () => news(limit, bid, who))
  } catch (e) {
    report(e)
    return NONE
  }
}
/** ما رُبط من الروابط في آخر أيّام */
export async function linkedByLink(
  limit: number,
  bid: number | null,
  locale = 'ar'
): Promise<Row[]> {
  const rows = await rawRows(
    db,
    `select id, business_id, whatsapp_connection_id, connected_phone, to_char(connected_at, '${MINUTE}') as at, connected_at as stamp from whatsapp_client_links
      where ($1::bigint is null or business_id = $1) and connected_at >= ${DAY} - $2 * interval '1 day' order by connected_at desc limit $3`,
    [bid, LINK_DAYS, limit]
  )
  const pages = rows.length
    ? await withCtx(context(locale), () => homes(rows))
    : new Map<string, Home>()
  return rows.map((r) => ({ ...r, home: pages.get(String(r.whatsapp_connection_id)) ?? 'api' }))
}

/** البداية المجانيّة: من بلغ 800 ردٍّ من ألفه، أو وقف عند حدّه. يُقرأ العدّادُ أوّلًا، فلا يُسأل عن القفل إلّا من قارب */
export async function freeReplies(
  bid: number | null,
  locale: string,
  report: (e: unknown) => void
): Promise<{ id: number; month: string; used: number; spent: boolean; home: Home }[]> {
  try {
    const near = await rawRows(
      db,
      `select c.* from whatsapp_flow_marks m join whatsapp_connections c on c.business_id = m.business_id and c.owner_type = 'business'
       where m.business_id = $1 and m.kind = 'free' and case when m.kind = 'free' then split_part(m.value, ':', 2)::int >= 800 else false end`,
      [bid]
    )
    if (!near.length) return []
    return await withCtx(context(locale), async () => {
      const out = []
      for (const row of near) {
        const c = (classOf('App\\Models\\WhatsAppConnection') as any).hydrate(row)
        const used = await WhatsAppBillingFree.used(c)
        if (used < 800 || !(await WhatsAppBillingFree.using(c))) continue
        out.push({ id: Number(row.id), month: WhatsAppBillingFree.month(), used, spent: used >= WhatsAppBillingFree.STOP_AT, home: await homeOf(c) })
      }
      return out
    })
  } catch (e) {
    report(e)
    return []
  }
}
