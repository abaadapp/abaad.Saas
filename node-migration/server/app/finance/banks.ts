/** C7 — الحسابات البنكيّة: Admin\Finance\BankAccountController */
import * as rules from '../core/validation/generated/admin_finance_bank_account_controller.js'
import { stamp } from '../console/clock.js'
import { num, type Row } from '../console/ctx.js'
import { ClosedPeriod } from '../console/support/ledger.js'
import { routeUrl, type Reply } from '../settings/http.js'
import { dateColumn, findOrFail, id, toast, today, type F } from './core.js'
import * as Bank from './support/bank.js'
import { balancesFor, ensureSystemAccounts, freeCode } from './support/ledger.js'

const PRIMARY_FIRST = 'select * from bank_accounts where business_id = $1 order by is_primary desc, id asc'
const CASTS = { opening_balance: 'dec3', opening_date: 'date', active: 'bool', is_primary: 'bool' } as const
const fresh = async (f: F, accountId: number) => (await f.x.one('select * from bank_accounts where id = $1', [accountId]))!
const leafFor = (f: F, a: Row) => Bank.leafFor(f.x, f.bid, a, (code) => freeCode(f.x, f.bid, code))

export async function index(f: F): Promise<Reply> {
  const { x, bid } = f
  await ensureSystemAccounts(x, bid)
  // حسابٌ من قبل الشجرة يُربط بورقته عند أوّل فتح؛ وما رصيدُه الافتتاحيّ في فترةٍ مقفلة يبقى كما هو
  for (const a of await x.q('select * from bank_accounts where business_id = $1 and account_id is null order by id asc', [bid])) {
    try {
      await x.tx(async () => {
        await x.update('bank_accounts', a, { account_id: (await leafFor(f, a)).id })
        await Bank.syncOpening(x, await fresh(f, a.id), f.uid)
      })
    } catch (e) {
      if (!(e instanceof ClosedPeriod)) throw e
    }
  }
  const accounts = await x.q(PRIMARY_FIRST, [bid])
  const codes = new Map((await x.q('select id, code from accounts where id = any($1)', [accounts.map((a) => a.account_id).filter(Boolean)])).map((a) => [a.id, a.code]))
  const counts = new Map(
    (await x.q('select bank_account_id, count(*) as total, sum(case when match_status = $2 then 1 else 0 end) as matched from bank_statement_lines where business_id = $1 group by bank_account_id', [bid, Bank.MATCHED])).map((r) => [r.bank_account_id, r])
  )
  const balances = await balancesFor(x, accounts.map((a) => a.account_id))
  return {
    page: 'Admin/Finance/Banks',
    props: {
      accounts: accounts.map((a) => ({
        id: a.id,
        label: Bank.displayName(x, a),
        bank_name: a.bank_name,
        account_name: a.account_name,
        iban: a.iban,
        opening_balance: num(a.opening_balance),
        opening_date: a.opening_date,
        active: a.active,
        is_primary: a.is_primary,
        balance: balances.get(a.account_id) ?? 0,
        account_code: codes.get(a.account_id) ?? null,
        lines: Number(counts.get(a.id)?.total ?? 0),
        matched: Number(counts.get(a.id)?.matched ?? 0),
      })),
      summary: { count: accounts.filter((a) => a.active).length, balance: await Bank.total(x, bid) },
      today: today(),
    },
  }
}
async function input(f: F): Promise<Row> {
  const data = await f.r.validateSet(rules.rules())
  if ((data.opening_balance ?? '') === '') data.opening_balance = 0
  if ('opening_date' in data) data.opening_date = dateColumn(data.opening_date)
  return data
}
export async function store(f: F): Promise<Reply> {
  const { x, bid } = f
  const data = await input(f)
  await x.tx(async () => {
    await x.q('select id from businesses where id = $1 for update', [bid])
    const a = await x.insert('bank_accounts', {
      ...data,
      business_id: bid,
      is_primary: !(await x.has('select 1 from bank_accounts where business_id = $1 limit 1', [bid])),
    })
    await x.update('bank_accounts', a, { account_id: (await leafFor(f, a)).id })
    await Bank.syncOpening(x, await fresh(f, a.id), f.uid)
  })
  await x.log('created', `أضاف حسابًا بنكيًّا: ${data.label ?? data.bank_name ?? ''}`)
  return toast(f.t('أُضيف الحساب البنكي'))
}
export async function update(f: F): Promise<Reply> {
  const { x } = f
  const a = await findOrFail(f, 'BankAccount', id(f))
  const data = await input(f)
  await x.tx(async () => {
    await x.update('bank_accounts', a, data, CASTS)
    const leaf = a.account_id && (await x.one('select * from accounts where id = $1', [a.account_id]))
    if (leaf && !leaf.system_key) await x.update('accounts', leaf, { name: f.t('البنك: ') + Bank.displayName(x, await fresh(f, a.id)) })
    else if (!leaf) await x.update('bank_accounts', a, { account_id: (await leafFor(f, await fresh(f, a.id))).id })
    await Bank.syncOpening(x, await fresh(f, a.id), f.uid)
  })
  return toast(f.t('حُفظ الحساب البنكي'))
}
export async function primary(f: F): Promise<Reply> {
  const { x, bid } = f
  const a = await findOrFail(f, 'BankAccount', id(f))
  await x.tx(async () => {
    const at = stamp()
    await x.q('update bank_accounts set is_primary = false, updated_at = $2 where business_id = $1', [bid, at])
    await x.q('update bank_accounts set is_primary = true, active = true, updated_at = $2 where id = $1', [a.id, at])
  })
  return toast(f.t('صار الحساب الرئيسيّ'))
}
export async function destroy(f: F): Promise<Reply> {
  const { x, bid } = f
  const a = await findOrFail(f, 'BankAccount', id(f))
  const leaf = a.account_id && (await x.one('select * from accounts where id = $1', [a.account_id]))
  if (leaf && (await x.has('select 1 from journal_lines where account_id = $1 limit 1', [leaf.id])))
    return toast(f.t('على الحساب حركةٌ في الدفتر — أوقفه ولا تحذفه'), 'warning')
  if (a.is_primary && (await x.count('select count(*) as n from bank_accounts where business_id = $1', [bid])) > 1)
    return toast(f.t('عيّن حسابًا رئيسيًّا آخر قبل الحذف'), 'warning')
  await x.tx(async () => {
    await x.q('delete from bank_statement_lines where bank_account_id = $1', [a.id])
    if (leaf && !leaf.system_key) await x.update('accounts', leaf, { active: false }, { active: 'bool' })
    await x.q('delete from bank_accounts where id = $1', [a.id])
  })
  await x.log('deleted', 'حذف حسابًا بنكيًّا', { subjectId: a.id })
  return toast(f.t('حُذف الحساب البنكي'), 'warning')
}
export async function statement(f: F): Promise<Reply> {
  const { x, bid } = f
  const accounts = await x.q(PRIMARY_FIRST, [bid])
  const asked = Math.trunc(Number(id(f) ?? 0))
  const a = (asked ? accounts.find((r) => r.id === asked) : undefined) ?? accounts[0]
  if (!a) return { to: routeUrl('admin.finance.index'), toast: { msg: f.t('أضف حسابك البنكي أوّلًا ليُقرأ كشفه'), type: 'warning' } }
  return {
    page: 'Admin/Finance/Statement',
    props: {
      account: {
        id: a.id,
        label: Bank.displayName(x, a),
        bank_name: a.bank_name,
        account_name: a.account_name,
        iban: a.iban,
        opening_balance: num(a.opening_balance),
        opening_date: a.opening_date,
      },
      statement: await Bank.statement(x, bid, a),
      lines: await Bank.lines(x, bid, a.id),
      reconciliation: await Bank.reconciliation(x, bid, a.id),
      accounts: accounts.map((r) => ({ id: r.id, label: Bank.displayName(x, r) })),
      today: today(),
    },
  }
}
