// C11 — ما يتحرّك من أرصدة المتجر بعد كلّ فعلٍ من أفعال «الثمنُ مرّةً واحدة»، في النظامين: البنوك، والصندوق 1100، وPaymob 1360، والمخزون 1400، والموردون 2100، والمشتريات المباشرة 5150، والربح، وميزانُ المراجعة.
//   node c11/balances.mjs [--md]        يخرج بـ1 عند أيّ رقمٍ يفترق فيه النظامان، أو ميزانٍ لا يتوازن، أو طلبٍ مردودٍ حرّك رصيدًا
import { side } from './runner.mjs'
import { id, L, N, T, world } from './world.mjs'
import { q } from '../auto/lib.mjs'
const md = process.argv.includes('--md'), X = '/admin/expenses', INV = '/admin/purchases/invoices', ACK = { acknowledge_overlap: 1, overlap_reason: 'عمليّةٌ أخرى' }
const COLS = ['البنوك', 'الصندوق 1100', 'Paymob 1360', 'المخزون 1400', 'الموردون 2100', 'المشتريات 5150', 'الربح', 'ميزان المراجعة']
async function read(bid) {
  const [r] = await q(`with l as (select l.debit - l.credit as v, a.code, a.type, a.id in (select account_id from bank_accounts where business_id = ${bid}) or a.system_key = 'bank' as bank from journal_lines l join journal_entries e on e.id = l.journal_entry_id join accounts a on a.id = l.account_id where e.business_id = ${bid} and e.posted)
    select coalesce(sum(v) filter (where bank), 0) as a, coalesce(sum(v) filter (where code = '1100'), 0) as b, coalesce(sum(v) filter (where code = '1360'), 0) as c, coalesce(sum(v) filter (where code = '1400'), 0) as d, coalesce(-sum(v) filter (where code = '2100'), 0) as e, coalesce(sum(v) filter (where code = '5150'), 0) as f, coalesce(-sum(v) filter (where type in ('إيراد', 'مصروف')), 0) as g, coalesce(sum(v), 0) as h from l`)
  return Object.values(r).map((v) => Number(v).toFixed(3))
}
const setting = (bid, m) => [`delete from settings where business_id = ${bid} and key = 'supplier_bills.mode'`, ...(m ? [`insert into settings (business_id, key, value) values (${bid}, 'supplier_bills.mode', '{"mode":"${m}","since":"2026-12-01T00:00:00+04:00"}')`] : [])]
const kind = (bid) => [`delete from expense_types where business_id = ${bid} and name = 'مشتريات'`, `insert into expense_types (business_id, name, account_key, created_at, updated_at) values (${bid}, 'مشتريات', 'direct_purchases', now(), now())`, `update supplier_invoices set issued_at = '2025-01-05' where business_id = ${bid}`, `update expenses set spent_at = '2025-01-05', created_at = '2025-01-05 09:00:00' where business_id = ${bid}`]
let bad = 0
const lines = []
await world(['admin_a', 'admin_e'], async () => {
  for (const [shop, bid, as, mode] of [['لم يختر', 1, 'admin_a', null], ['مباشر', 1, 'admin_a', 'direct'], ['شهريّ', 1, 'admin_a', 'monthly'], ['سعود القائمة', 5, 'admin_e', null]]) {
    const bill = 990901, supplier = bid === 5 ? id.s5 : id.s1, nature = mode ? 'direct_nonstock' : null
    const draft = `insert into supplier_invoices (id, business_id, supplier_id, supplier_ref, issued_at, subtotal, tax, total, paid, approval_status, purchase_nature, created_at, updated_at) values (${bill}, ${bid}, ${supplier}, 'BAL-1', '${T.today}', 10.5, 0, 10.5, 0, 'بانتظار الاعتماد', ${nature ? `'${nature}'` : 'null'}, now(), now())`
    const approve = { path: `${INV}/${bill}/approve`, body: {} }, pay = (o = {}) => ({ path: `${INV}/${bill}/pay`, body: { amount: '10.5', paid_at: T.today, from: 'cash', request_key: 'bal-1', ...o } }), spend = (o = {}) => ({ path: X, body: { type: 'مشتريات', amount: '10.5', method: 'نقدي', ...o } })
    const acts = [
      ['قبل كلّ فعل', []], ['اعتُمد السند', [approve]], ['وسُدّد نقدًا', [approve, pay()]], ['وأُعيد السدادُ بمفتاحه', [approve, pay(), pay()]], ['ثمّ مصروفٌ بمبلغه: مردود', [approve, pay(), spend()], 2], ['ثمّ مصروفٌ أُقرّ به', [approve, pay(), spend(ACK)]],
      ['مصروفٌ وحده', [spend()]], ['ثمّ اعتمادُ السند: مردود', [spend(), approve], 1], ['ثمّ اعتمادُه بإقرار، وسدادُه', [spend(), { ...approve, body: ACK }, pay()]],
    ]
    const seen = {}
    for (const [name, steps, after] of acts) {
      const def = { name, as, steps: steps.length ? steps : [{ path: '/admin/suppliers', method: 'GET' }], before: [...kind(bid), ...setting(bid, mode), draft] }, got = []
      for (const base of [L, N]) { await side(base, { ...def, steps: def.steps.map((s) => ({ ...s })) }); got.push(await read(bid)) }
      const same = got[0].join() === got[1].join(), level = got.every((g) => Number(g[7]) === 0), still = after === undefined || got[0].join() === seen[JSON.stringify(steps.slice(0, after))].join()
      seen[JSON.stringify(steps)] ??= got[0]
      if (!same || !level || !still) bad++
      const base0 = seen['[]'], d = (g) => g.map((v, i) => (acts[0][0] === name ? '—' : (Number(v) - Number(base0[i])).toFixed(3).replace(/^-?0\.000$/, '0')))
      lines.push([shop, name, ...d(got[0]).slice(0, 7), got[0][7], same ? 'مطابق' : 'مختلف: ' + got[1].join(' ')])
      if (!md) console.log(`${same && level && still ? 'PASS' : 'FAIL'}  ${shop} — ${name}: ${got[0].join(' ')}${same ? '' : '  N=' + got[1].join(' ')}${level ? '' : '  لا يتوازن'}${still ? '' : '  مردودٌ حرّك رصيدًا'}`)
    }
  }
})
if (md) console.log(['| المتجر | الفعل | ' + COLS.join(' | ') + ' | النظامان |', '|' + '---|'.repeat(COLS.length + 3), ...lines.map((l) => '| ' + l.join(' | ') + ' |')].join('\n'))
console.log(`${bad ? 'FAIL' : 'PASS'}  [c11] الأرصدة — ${lines.length} فعلًا، ${bad} مختلف`)
process.exit(bad ? 1 : 0)
