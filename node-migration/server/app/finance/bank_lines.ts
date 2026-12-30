/** C7 — كشفُ البنك المستورد ومطابقتُه: Admin\BankStatementController */
import * as rules from '../core/validation/generated/admin_bank_statement_controller.js'
import { str } from '../core/validation/php.js'
import { num, type Row } from '../console/ctx.js'
import { diffDays, parse, stamp } from '../console/clock.js'
import type { Reply } from '../settings/http.js'
import { toast, type F } from './core.js'
import * as Bank from './support/bank.js'
import { expected } from './support/paymob_bank.js'
import { BANK_MATCH, enabled } from './support/paymob_refunds.js'
import { readSheet, TooLarge, type Cells } from './support/sheet.js'
import { detectColumns, fingerprint, parseDate, rowAmount } from './support/statement_file.js'

const AMOUNT_TOLERANCE = 0.005
const DAYS_TOLERANCE = 3
const MINE = 'business_id = $1 and (bank_account_id = $2 or bank_account_id is null)'

/** الحسابُ المطلوب إن كان للمتجر، وإلّا الرئيسيّ */
async function accountOf(f: F): Promise<Row | null> {
  const asked = str(f.r.input('bank_account_id'))
  if (asked !== '' && asked !== '0') {
    const found = await f.x.one('select * from bank_accounts where business_id = $1 and id = $2 limit 1', [f.bid, asked])
    if (found) return found
  }
  return Bank.current(f.x, f.bid)
}
const noAccount = (f: F) => toast(f.t('أضف حسابك البنكي أوّلًا — لا يُنسب كشفٌ إلى حسابٍ غير موجود'), 'warning')

export async function importLines(f: F): Promise<Reply> {
  const { x, bid } = f
  await f.r.validateSet(rules.importRules())
  let rows: Cells
  try {
    rows = readSheet(f.r.file('statement')!.bytes())
  } catch (e) {
    // SheetRefused
    if (e instanceof TooLarge) return toast(f.t(e.message, { rows: '50,000', cols: 100 }), 'danger')
    throw e
  }
  if (rows.length < 2) return toast(f.t('الملف فارغ أو لا يحتوي بيانات.'), 'danger')
  const cols = detectColumns(rows[0])
  if (cols.date === null || (cols.amount === null && cols.debit === null && cols.credit === null))
    return toast(f.t('تعذّر التعرّف على الأعمدة. يجب أن يحتوي الملف على عمود «التاريخ» وعمود «المبلغ» أو عمودَي «مدين» و«دائن».'), 'danger')
  const account = await accountOf(f)
  if (!account) return noAccount(f)
  const seen = new Set((await x.q(`select * from bank_statement_lines where ${MINE}`, [bid, account.id])).map((l) => fingerprint(l.date, num(l.amount), l.reference, l.description)))
  let imported = 0
  let duplicates = 0
  for (const row of rows.slice(1)) {
    const rawDate = row[cols.date] ?? null
    if (rawDate === null || rawDate === '') continue
    const amount = rowAmount(row, cols)
    if (amount === null) continue
    const date = parseDate(rawDate)
    if (!date) continue
    const description = cols.desc === null ? null : (row[cols.desc] ?? '')
    const reference = cols.ref === null ? null : (row[cols.ref] ?? '')
    const key = fingerprint(date, amount, reference, description)
    if (seen.has(key)) {
      duplicates++
      continue
    }
    seen.add(key)
    await x.insert('bank_statement_lines', { business_id: bid, bank_account_id: account.id, date, description, reference, amount })
    imported++
  }
  const matched = await reconcile(f, account)
  await x.log('created', `استورد كشف البنك (${imported} سطرًا) وطابَق ${matched}`)
  const tail = duplicates ? ' · ' + f.t('تُخطّي :n سطرًا مكرّرًا', { n: duplicates }) : ''
  return toast(f.t('تم استيراد :imported سطرًا · مطابَق تلقائيًا: :matched', { imported, matched }) + tail)
}
export async function rematch(f: F): Promise<Reply> {
  const matched = await reconcile(f, await accountOf(f))
  return toast(f.t('أُعيدت المطابقة — مطابَق: :matched', { matched }))
}
export async function clear(f: F): Promise<Reply> {
  const account = await accountOf(f)
  if (!account) return noAccount(f)
  await f.x.q(`delete from bank_statement_lines where ${MINE}`, [f.bid, account.id])
  await f.x.log('deleted', 'حذف كشف البنك المستورد')
  return toast(f.t('تم حذف الكشف المستورد'), 'warning')
}
/** يُفكّ كلُّ ربطٍ للحساب ثمّ يُعاد: الأقربُ تاريخًا أوّلًا، وكلُّ حركةٍ لسطرٍ واحد */
async function reconcile(f: F, account: Row | null): Promise<number> {
  const { x, bid } = f
  const id: number | null = account?.id ?? null
  const [mine, own]: [string, any[]] = id === null ? ['business_id = $1', [bid]] : [MINE, [bid, id]]
  const payouts = enabled(BANK_MATCH, bid)
  await x.q(`update bank_statement_lines set ${payouts ? 'paymob_settlement_id = null, ' : ''}transaction_id = null, match_status = $${own.length + 1}, updated_at = $${own.length + 2} where ${mine}`, [...own, Bank.UNMATCHED, stamp()])
  const held = (await x.q('select transaction_id as t from bank_statement_lines where business_id = $1 and transaction_id is not null', [bid])).map((r) => r.t)
  const { where, values } = await Bank.transactionsWhere(x, bid, id)
  const transactions = await x.q(`select * from transactions where ${where} and not (id = any($${values.push(held)})) order by id asc`, values as any[])
  const lines = await x.q(`select * from bank_statement_lines where ${mine} order by date asc, id asc`, own)
  const settlements = payouts ? await expected(x, bid, id, (await Bank.current(x, bid))?.id === id) : []
  const pairs: { line: Row; trx: Row; days: number; payout?: true }[] = []
  for (const line of lines) {
    const amount = num(line.amount)
    for (const trx of transactions) {
      if (Bank.isDeposit(trx) !== amount >= 0) continue
      if (Math.abs(Math.abs(num(trx.amount)) - Math.abs(amount)) > AMOUNT_TOLERANCE) continue
      if (!trx.occurred_at) continue
      const days = Math.abs(diffDays(parse(trx.occurred_at), parse(line.date)))
      if (days <= DAYS_TOLERANCE) pairs.push({ line, trx, days })
    }
    // صافي Paymob بالبيسة لا بالتقريب: فرقٌ صغيرٌ فيه فرقٌ يُعرض
    for (const s of settlements) {
      const days = Math.abs(diffDays(parse(s.date), parse(line.date)))
      // والمرجعُ نفسُه يسبق كلَّ شيء: تحويلان بصافٍ واحدٍ في يومٍ واحد
      const named = (s.reference ?? '').trim() !== '' && String(s.reference).trim() === String(line.reference ?? '').trim()
      if (Math.abs(num(s.amount) - amount) < 0.0005 && days <= DAYS_TOLERANCE) pairs.push({ line, trx: s, days: named ? -1 : days, payout: true })
    }
  }
  // الأقربُ ثمّ الأسبقُ سطرًا ثمّ حركةً: الأزواجُ مولَّدةٌ بهذا الترتيب أصلًا، والفرزُ مستقرّ
  pairs.sort((a, b) => a.days - b.days)
  const usedLines = new Set<number>()
  const usedTransactions = new Set<number>()
  const usedPayouts = new Set<number>()
  for (const { line, trx, payout } of pairs) {
    if (usedLines.has(line.id) || (payout ? usedPayouts : usedTransactions).has(trx.id)) continue
    usedLines.add(line.id)
    ;(payout ? usedPayouts : usedTransactions).add(trx.id)
    await x.update('bank_statement_lines', line, { ...(payout ? { paymob_settlement_id: trx.id } : { transaction_id: trx.id }), match_status: Bank.MATCHED })
  }
  return usedLines.size
}
