// ط0 — فحوص الدفتر والمخزون العامّة على حالتَين (الأساس والنهائيّة) لجانبٍ واحد. تُستعمل لكلّ سيناريو على Laravel وعلى Node ثمّ يقارَن الناتجان.
// تعيد قائمة «انتهاكات جديدة» (غير موجودة في الأساس): قيدٌ غير متوازن، مستند ≠ قيده، قيدٌ يتيم، حركة مخزون ≠ تغيّر الرصيد.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
const rules = JSON.parse(readFileSync(resolve(import.meta.dirname, 'ledger-rules.json'), 'utf8'))
const baisa = (x) => Math.round(Number(x) * 1000)
function violations(state) {
  const v = []
  const entries = state.journal_entries ?? [], lines = state.journal_lines ?? []
  const sums = new Map(); for (const l of lines) { const s = sums.get(l.journal_entry_id) ?? { d: 0, c: 0 }; s.d += baisa(l.debit); s.c += baisa(l.credit); sums.set(l.journal_entry_id, s) }
  for (const e of entries) { const s = sums.get(e.id) ?? { d: 0, c: 0 }; if (s.d !== s.c) v.push(`unbalanced entry#${e.id} debit=${s.d} credit=${s.c} (بيسة)`) }
  for (const l of lines) if (!entries.some((e) => e.id === l.journal_entry_id)) { v.push(`orphan line#${l.id}`) }
  for (const r of rules.docRules) {
    const docs = new Map((state[r.table] ?? []).map((d) => [d.id, d]))
    for (const e of entries) if (e.sourceable_type === r.sourceable) {
      const d = docs.get(e.sourceable_id)
      if (!d) { v.push(`entry#${e.id} → ${r.table}#${e.sourceable_id} غير موجود`); continue }
      const s = sums.get(e.id) ?? { d: 0 }
      if (e.reverses_id == null && baisa(d[r.amountCol]) !== s.d) v.push(`doc≠entry ${r.table}#${d.id} ${r.amountCol}=${d[r.amountCol]} مقابل مدين القيد#${e.id}=${s.d / 1000}`)
    }
  }
  return v
}
/** الانتهاكات الجديدة بعد التشغيل (الحاليّة − ما في الأساس) */
export function ledgerNew(base, now) { const b = new Set(violations(base)); return violations(now).filter((x) => !b.has(x)) }
/** مخزون: Δ الرصيد لكلّ (فرع، منتج) = Σ كمّيّة الحركات الجديدة. غير القابل للتحليل يُبلَّغ كملاحظة لا كانتهاك */
export function stockNew(base, now) {
  const s = rules.stock; const out = { violations: [], unparsed: 0, movements: 0 }
  const key = (r, ks) => ks.map((k) => r[k]).join('|')
  const bs = new Map((base[s.stockTable] ?? []).map((r) => [key(r, s.stockKey), Number(r[s.qtyCol])]))
  const ns = new Map((now[s.stockTable] ?? []).map((r) => [key(r, s.stockKey), Number(r[s.qtyCol])]))
  // ‎BranchStock::books‎: صنفٌ بلا صفٍّ في أيّ فرعٍ رصيدُه كلُّه للفرع الأوّل؛ فتوزيعُه الأوّل ليس حركةً، ويُطلب أن يوضع في ذلك الفرع بتلك الكمّيّة. (والأوّلُ بعد السيناريو: من حذف الفرعَ في تهيئته انتقل الرصيدُ إلى تاليه)
  if (s.stockKey.join() === 'branch_id,product_id') for (const [state, m] of [[base, bs], [now, ns]]) {
    const shelved = new Set((state[s.stockTable] ?? []).map((r) => String(r.product_id))), first = new Map()
    for (const b of now.branches ?? []) if (b.deleted_at == null && !(Number(first.get(String(b.business_id))) < Number(b.id))) first.set(String(b.business_id), b.id)
    for (const p of state.products ?? []) if (!shelved.has(String(p.id)) && first.has(String(p.business_id))) m.set(`${first.get(String(p.business_id))}|${p.id}`, Number(p.quantity))
  }
  const baseIds = new Set((base[s.movementTable] ?? []).map((r) => r.id))
  const mv = new Map()
  for (const m of (now[s.movementTable] ?? [])) if (!baseIds.has(m.id)) {
    out.movements++; const q = Number(String(m[s.movementQtyCol]).replace('+', ''))
    if (!Number.isFinite(q)) { out.unparsed++; continue }
    mv.set(key(m, s.movementKey), (mv.get(key(m, s.movementKey)) ?? 0) + q)
  }
  for (const k of new Set([...ns.keys(), ...bs.keys(), ...mv.keys()])) {
    const delta = (ns.get(k) ?? 0) - (bs.get(k) ?? 0), mvq = mv.get(k) ?? 0
    if (delta !== mvq) out.violations.push(`stock ${s.stockKey.join('/')}=${k}: Δالرصيد=${delta} مقابل Σالحركات=${mvq}`)
  }
  return out
}
