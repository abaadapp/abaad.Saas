/** C7 — القيود اليوميّة: Admin\Finance\JournalController */
import * as rules from '../core/validation/generated/admin_finance_journal_controller.js'
import { num } from '../console/ctx.js'
import { round3 } from '../t3/money.js'
import type { Reply } from '../settings/http.js'
import { branchId, carbon, errors, findOrFail, given, id, only, orderBy, paginate, perPage, query, runtimeMessage, sortParams, term, toast, today, type F } from './core.js'
import { ensureSystemAccounts, parse, post, reverse as reverseEntry } from './support/ledger.js'

const SORTS = { number: 'number', date: 'entry_date', description: 'description', source: 'source' }
const MANUAL = 'يدوي'

export async function index(f: F): Promise<Reply> {
  const { x, bid } = f
  await ensureSystemAccounts(x, bid)
  const values: unknown[] = [bid]
  const p = (v: unknown) => `$${values.push(v)}`
  let where = 'business_id = $1'
  const s = term(f)
  if (given(s)) {
    const like = p(`%${s}%`)
    where += ` and (number ilike ${like} or description ilike ${like})`
  }
  const [source, from, to] = [query(f, 'source'), query(f, 'from'), query(f, 'to')]
  if (given(source)) where += ` and source = ${p(source)}`
  if (given(from)) where += ` and entry_date::date >= ${p(from)}`
  if (given(to)) where += ` and entry_date::date <= ${p(to)}`
  const { rows, meta } = await paginate(f, {
    select: 'select *',
    from: `from journal_entries where ${where}`,
    order: orderBy(f, SORTS, 'entry_date desc, id desc'),
    values,
    per: perPage(f, 20),
  })
  const ids = rows.map((e) => e.id)
  const lines = await x.q(
    'select l.*, a.id as aid, a.code, a.name from journal_lines l left join accounts a on a.id = l.account_id where l.journal_entry_id = any($1) order by l.id',
    [ids]
  )
  const authors = new Map((await x.q('select id, name from users where id = any($1) and deleted_at is null', [rows.map((e) => e.created_by).filter(Boolean)])).map((u) => [u.id, u.name]))
  const mayReverse = f.may('journal.reverse')
  return {
    page: 'Admin/Finance/Journal',
    props: {
      entries: rows.map((e) => {
        const own = lines.filter((l) => l.journal_entry_id === e.id)
        return {
          id: e.id,
          number: e.number,
          date: e.entry_date,
          description: e.description,
          source: e.source,
          author: authors.get(e.created_by) ?? null,
          reversed: e.reversed_at !== null,
          reverses: e.reverses_id !== null,
          mayReverse: e.source === MANUAL && e.reversed_at === null && e.reverses_id === null && mayReverse,
          total: round3(own.reduce((a, l) => a + num(l.debit), 0)),
          lines: own.map((l) => ({ account: `${l.code ?? ''} — ${l.name ?? ''}`, debit: num(l.debit), credit: num(l.credit), memo: l.memo })),
        }
      }),
      pagination: meta,
      filters: { ...only(f, 'q', 'source', 'from', 'to'), ...sortParams(f, SORTS) },
      sorts: Object.keys(SORTS),
      accounts: (
        await x.q(
          'select id, code, name, type from accounts where business_id = $1 and active = true and id not in (select parent_id from accounts where business_id = $1 and parent_id is not null) order by code asc',
          [bid]
        )
      ).map((a) => ({ value: a.id, label: `${a.code} — ${a.name}`, type: a.type })),
      sources: (await x.q('select distinct "source" from "journal_entries" where "business_id" = $1', [bid])).map((r) => r.source).filter(given),
      today: today(),
    },
  }
}
export async function store(f: F): Promise<Reply> {
  const { x, bid } = f
  const data = await f.r.validateSet(rules.store({ bid }))
  const lines = Object.values(data.lines) as Record<string, any>[]
  const accounts = new Map((await x.q('select * from accounts where business_id = $1 and id = any($2::bigint[])', [bid, lines.map((l) => String(l.account_id).trim())])).map((a) => [String(a.id), a]))
  try {
    await post(x, {
      bid,
      description: data.description,
      lines: lines.map((l) => ({
        account: accounts.get(String(Number(l.account_id)))!,
        debit: num(l.debit),
        credit: num(l.credit),
        memo: l.memo ?? null,
      })),
      date: carbon(data.entry_date),
      source: MANUAL,
      branchId: await branchId(f),
      userId: f.uid,
    })
  } catch (e) {
    return { back: true, errors: { lines: runtimeMessage(e, f.t) } }
  }
  await x.log('created', 'قيّد: ' + data.description)
  return toast(f.t('رُحّل القيد'))
}
export async function reverse(f: F): Promise<Reply> {
  const entry = await findOrFail(f, 'JournalEntry', id(f))
  if (entry.reverses_id !== null) return errors({ entry: f.t('هذا قيدُ عكسٍ — ولا يُعكس العكس.') })
  if (entry.source !== MANUAL) return errors({ entry: f.t('قيدُ :source يُلغى من مستنده لا من هنا.', { source: entry.source }) })
  const data = await f.r.validateSet(rules.reverse())
  // بتاريخ القيد نفسه: فترتُه المقفلة ترفضه (ClosedPeriod)
  const reversal = await reverseEntry(f.x, entry.id, parse(entry.entry_date), f.uid, data.reason ?? null)
  if (!reversal) return errors({ entry: f.t('القيد معكوسٌ أصلًا.') })
  await f.x.log('deleted', `عكس القيد ${entry.number}: ${entry.description}`)
  return toast(f.t('عُكس القيد — رقم العكس :n', { n: reversal.number }))
}
