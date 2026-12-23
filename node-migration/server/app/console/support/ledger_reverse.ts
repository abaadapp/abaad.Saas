/** C7 — عكسُ القيد: App\Support\Ledger::reverse، بجوار الترحيل (`ledger.ts` لـC3) — النسخةُ الواحدة لكلّ الأقسام. الأقفالُ: القيدُ ثمّ ما يقفله الترحيل */
import { num, type Ctx, type Row } from '../ctx.js'
import { now, stamp, type DateTime } from '../clock.js'
import { fit, post, type Line, type Source } from './ledger.js'
import { MODELS } from './ledger_sources.js'

const len = (s: string) => [...s].length

/** ‎$entry->sourceable‎: المستندُ كما تجده morphTo — المحذوفُ حذفًا ليّنًا لا يُوجد */
async function sourceOf(x: Ctx, type: string | null, id: number | null): Promise<Source | null> {
  if (type === null || id === null) return null
  const m = MODELS[type]
  if (!m) throw new Error(`Class "${type}" not found`)
  const row = await x.one(
    `select ${m.owned ? '"business_id"' : 'null as business_id'} from "${m.table}" where "id" = $1${m.soft ? ' and "deleted_at" is null' : ''}`,
    [id]
  )
  return row && { type, id: Number(id), business_id: row.business_id === null ? null : Number(row.business_id) }
}

async function linesOf(x: Ctx, entryId: number): Promise<Row[]> {
  return x.q(
    `select l.debit as l_debit, l.credit as l_credit, l.memo as l_memo, a.* from journal_lines l join accounts a on a.id = l.account_id where l.journal_entry_id = $1 order by l.id`,
    [entryId]
  )
}
async function lockLive(x: Ctx, id: number): Promise<Row | null> {
  const original = await x.one('select * from journal_entries where id = $1 limit 1 for update', [id])
  return original && original.reversed_at === null ? original : null
}
async function postReversal(x: Ctx, original: Row, lines: Line[], date: DateTime, userId: number | null, reason: string | null): Promise<Row> {
  const tail = reason !== null && reason !== '' && reason !== '0' ? ' — ' + reason : ''
  const reversal = await post(x, {
    bid: Number(original.business_id),
    description: fit(fit(x.__('عكس: ') + original.description, Math.max(0, 255 - len(tail))) + tail, 255),
    lines,
    date,
    source: fit(x.__('عكس ') + original.source, 30),
    branchId: original.branch_id,
    userId,
    from: await sourceOf(x, original.sourceable_type, original.sourceable_id),
    unwinding: true,
  })
  await x.q('update journal_entries set reverses_id = $2, updated_at = $3 where id = $1', [reversal.id, original.id, stamp()])
  await x.q('update journal_entries set reversed_at = $2, updated_at = $2 where id = $1', [original.id, stamp()])
  return reversal
}
/** Ledger::reverse — قيدٌ يقلب الأطراف، أو null لما عُكس أصلًا */
export function reverse(x: Ctx, entryId: number, date: DateTime | null, userId: number | null, reason: string | null): Promise<Row | null> {
  return x.tx(async () => {
    const original = await lockLive(x, entryId)
    if (!original) return null
    const lines = (await linesOf(x, entryId)).map((l) => ({ account: l, debit: num(l.l_credit), credit: num(l.l_debit), memo: l.l_memo }))
    if (lines.length < 2) return null
    return postReversal(x, original, lines, date ?? now(), userId, reason)
  })
}
