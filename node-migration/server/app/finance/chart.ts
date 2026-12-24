/** C7 — شجرة الحسابات: Admin\Finance\ChartController */
import * as rules from '../core/validation/generated/admin_finance_chart_controller.js'
import type { Row } from '../console/ctx.js'
import type { Reply } from '../settings/http.js'
import { ACCOUNT_TYPES } from './constants.js'
import { errors, findOrFail, id, toast, type F } from './core.js'
import { displayName } from './support/bank.js'
import { ensureSystemAccounts, trialBalance } from './support/ledger.js'

/** ChartController::panelData — تقرؤه شاشةُ الإعدادات أيضًا */
export async function panelData({ x, bid }: Pick<F, 'x' | 'bid'>) {
  await ensureSystemAccounts(x, bid)
  const accounts = await x.q('select * from accounts where business_id = $1 order by code asc', [bid])
  const trial = await trialBalance(x, bid)
  const balances = new Map(trial.accounts.map((a) => [a.id, a.balance]))
  const used = new Set((await x.q('select id from accounts a where business_id = $1 and exists (select 1 from journal_lines l where l.account_id = a.id)', [bid])).map((r) => r.id))
  const parents = new Set(accounts.map((a) => a.parent_id).filter((p) => p !== null))
  return {
    accounts: accounts.map((a) => ({
      id: a.id,
      parent_id: a.parent_id,
      code: a.code,
      name: a.name,
      type: a.type,
      normal_side: a.normal_side,
      active: a.active,
      system: a.system_key !== null && a.system_key !== '' && a.system_key !== '0',
      is_parent: parents.has(a.id),
      has_lines: used.has(a.id),
      balance: balances.get(a.id) ?? 0,
    })),
    trial,
    types: Object.keys(ACCOUNT_TYPES),
  }
}
export const index = async (f: F): Promise<Reply> => ({ page: 'Admin/Finance/Chart', props: await panelData(f) })

const blank = (v: unknown) => v === null || v === undefined || (typeof v === 'string' && v.trim() === '')
const hasLines = (f: F, accountId: number) => f.x.has('select 1 from journal_lines where account_id = $1 limit 1', [accountId])

/** أبٌ يرحّل إليه النظام، أو عليه قيود، لا يصير أبًا: الحسابُ الذي تحته فروعٌ لا يقبل قيدًا */
async function parentRefusal(f: F, parentId: unknown): Promise<string | null> {
  if (blank(parentId)) return null
  const parent = await f.x.one('select * from accounts where business_id = $1 and id = $2 limit 1', [f.bid, parentId])
  if (!parent) return null
  if (parent.system_key)
    return f.t('«:name» يرحّل إليه النظام تلقائيًّا — والحسابُ الذي تحته فروعٌ لا يقبل قيدًا. اجعله أختًا له لا ابنًا.', { name: parent.name })
  if (await hasLines(f, parent.id))
    return f.t('«:name» عليه قيودٌ مُرحَّلة — والحسابُ الذي تحته فروعٌ لا يقبل قيدًا بعدها. أنشئ حسابًا أبًا وانقله تحته أخًا لهذا الفرع.', { name: parent.name })
  return null
}
async function wouldLoop(f: F, account: Row, parentId: number): Promise<boolean> {
  const seen = new Set<number>()
  const find = (accountId: number | null) => (accountId === null ? null : f.x.one('select id, parent_id from accounts where id = $1 limit 1', [accountId]))
  for (let cursor = await find(parentId); cursor; cursor = await find(cursor.parent_id)) {
    if (cursor.id === account.id || seen.has(cursor.id)) return true
    seen.add(cursor.id)
  }
  return false
}

export async function store(f: F): Promise<Reply> {
  const data = await f.r.validateSet(rules.store({ bid: f.bid }))
  const refusal = await parentRefusal(f, data.parent_id)
  if (refusal) return { back: true, errors: { parent_id: refusal } }
  await f.x.insert('accounts', {
    active: true,
    business_id: f.bid,
    parent_id: data.parent_id ?? null,
    code: data.code,
    name: data.name,
    type: data.type,
    normal_side: data.normal_side ?? ACCOUNT_TYPES[data.type as keyof typeof ACCOUNT_TYPES],
    notes: data.notes ?? null,
  })
  await f.x.log('created', `أضاف حسابًا في الشجرة: ${data.code} ${data.name}`)
  return toast(f.t('أُضيف الحساب'))
}
export async function update(f: F): Promise<Reply> {
  const account = await findOrFail(f, 'Account', id(f))
  let data = await f.r.validateSet(rules.update({ bid: f.bid, id: account.id }))
  const parent = Math.trunc(Number(data.parent_id ?? 0)) || 0
  if (parent && (await wouldLoop(f, account, parent))) return errors({ parent_id: f.t('لا يصير الحساب تابعًا لأحد فروعه') })
  if (parent !== (account.parent_id ?? 0)) {
    const refusal = await parentRefusal(f, data.parent_id)
    if (refusal) return errors({ parent_id: refusal })
  }
  // نوعُ الحساب وجهتُه يثبتان بعد أوّل قيد
  if (!(await hasLines(f, account.id))) data = { ...(await f.r.validateSet(rules.update2())), ...data }
  await f.x.update('accounts', account, data)
  return toast(f.t('حُفظ الحساب'))
}
export async function toggle(f: F): Promise<Reply> {
  const account = await findOrFail(f, 'Account', id(f))
  if (account.system_key && account.active)
    return toast(f.t('حسابٌ يرحّل إليه النظام تلقائيًّا — إغلاقه يوقف البيع والشراء'), 'warning')
  await f.x.update('accounts', account, { active: !account.active }, { active: 'bool' })
  return toast(account.active ? f.t('فُتح الحساب') : f.t('أُغلق الحساب'))
}
export async function destroy(f: F): Promise<Reply> {
  const account = await findOrFail(f, 'Account', id(f))
  if (account.system_key) return toast(f.t('حسابٌ نظاميّ لا يُحذف — أغلقه إن لم تعد تستعمله'), 'warning')
  if (await hasLines(f, account.id)) return toast(f.t('على الحساب حركة — أغلقه ولا تحذفه'), 'warning')
  if (await f.x.has('select 1 from accounts where parent_id = $1 limit 1', [account.id])) return toast(f.t('احذف الحسابات الفرعية أولًا'), 'warning')
  const owner = await f.x.one('select * from bank_accounts where business_id = $1 and account_id = $2 limit 1', [f.bid, account.id])
  if (owner)
    return toast(f.t('هذه ورقةُ «:name» في الشجرة — تُحذف بحذف الحساب البنكيّ لا من هنا.', { name: displayName(f.x, owner) }), 'warning')
  await f.x.log('deleted', `حذف الحساب: ${account.code} ${account.name}`, { subjectId: account.id })
  await f.x.q('delete from accounts where id = $1', [account.id])
  return toast(f.t('حُذف الحساب'), 'warning')
}
