// عقدة قاعدةٍ من c1/rules.json ⇒ قاعدةُ محرّك TypeScript
import { V } from './codec.mjs'
const { DbRule, Rule } = await V('rule.ts'), { Password } = await V('password.ts'), A = { ...(await V('app_rules.ts')), ...(await V('attachment.ts')) }
const INLINE = { 'buttons.*.url': A.automationButtonUrl, attachment: A.automationImage }
const CLOSURES = {
  'App\\Support\\Boutiques::refuseNewLink': (v) => A.refuseNewLink(v.businessId, v.kept),
  'App\\Support\\Customers::phoneRule': (v) => A.customerPhone(v.businessId, v.exceptId),
  'App\\Http\\Controllers\\Admin\\ProductController::boutiqueRule': (v) => A.archivedBoutique(1, v.keep),
}
/** نظير ‎@q:n‎ في oracle.php */
const P = () => Rule.exists('products', 'id')
const QUERIES = [
  () => P().where((q) => q.whereIn('id', [990001, 990003])), () => P().whereIn('id', []), () => P().whereNotIn('id', []), () => P().whereNotIn('id', [990001]),
  () => P().where((q) => q.where('sku', 'like', 'C1SKU%1').orWhere((w) => w.whereNotNull('deleted_at').where('business_id', '<>', 2))),
  () => Rule.unique('products', 'sku').where((q) => q.whereNull('deleted_at').where('tracks_stock', true)).ignore(990003), () => Rule.unique('products', 'sku').where((q) => q),
]
export function toRule(node, attr) {
  if (typeof node === 'string' && node.startsWith('@')) {
    if (node.startsWith('@closure:')) return (a, v, fail) => { for (const m of node.slice(9).split('+')) fail(m) }
    const args = node.split(':').slice(1).map((x) => (x === '-' ? null : Number(x)))
    if (node.startsWith('@boutique:')) return A.refuseNewLink(...args)
    if (node.startsWith('@phone:')) return A.customerPhone(...args)
    if (node.startsWith('@archived:')) return A.archivedBoutique(...args)
    if (node.startsWith('@pw:')) return node.slice(4).split(',').reduce((p, m) => (m === '' ? p : p[m]()), Password.min(2))
    if (node.startsWith('@q:')) return QUERIES[Number(node.slice(3))]()
    return node === '@safelink' ? new A.SafeLink() : Password.min(Number(node.slice(10))).letters().numbers().mixedCase().symbols().max(12)
  }
  if (node === null || typeof node === 'string') return node
  if (Array.isArray(node)) return node.map((n) => toRule(n, attr))
  if (node.db) return DbRule.raw(node.db, node.using)
  if ('when' in node) return Rule.when(node.when, toRule(node.rules, attr), toRule(node.else, attr))
  if (node.closure) { const f = node.closure === '{inline}' ? INLINE[attr] : CLOSURES[node.closure]?.(node.vars); if (!f) throw new Error(`closure ${node.closure} ${attr}`); return f }
  if (node.class === 'Illuminate\\Validation\\Rules\\Password') {
    const p = node.props
    if (p.uncompromised || p.customRules?.length) throw new Error('Password غير منقول')
    let r = Password.min(p.min)
    if (p.max) r = r.max(p.max)
    for (const k of ['mixedCase', 'letters', 'numbers', 'symbols']) if (p[k]) r = r[k]()
    return r
  }
  const C = A[node.class.split('\\').pop()]
  if (!C) throw new Error(`class ${node.class}`)
  return new C()
}
export const toRules = (rules) => rules.map(([k, n]) => [k, toRule(n, k)])
