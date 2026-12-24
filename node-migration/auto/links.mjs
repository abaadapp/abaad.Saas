// ط0 — مقارنةُ الصفوف حين يختلف ترتيب وصول الطلبات (خطوة parallel): المعرّفات والأرقام تتبدّل، والروابط لا.
// كان كلّ ‎*_id‎ وnumber وreference يُفرَّغ، فقيدٌ مربوطٌ بمستند غيره يمرّ. هنا يُستبدل كلُّ رابطٍ إلى صفٍّ جديد ببصمة ذلك الصفّ (محتواه وروابطه، ومن يشير إليه)،
// والرابطُ إلى صفٍّ قديم يبقى معرّفًا حرفيًّا؛ ورقمُ مستندٍ داخل نصٍّ (وصف القيد) رابطٌ أيضًا. ثمّ تُقارن البصمات متعدّدًا.
import { createHash } from 'node:crypto'
import { q } from './lib.mjs'
const hash = (x) => createHash('md5').update(JSON.stringify(x)).digest('hex').slice(0, 12)
const LINK = (c) => c.endsWith('_id')
const OWN = (c) => c === 'number' || c === 'reference' || c === 'invoice_number'
let fks
export async function foreignKeys() {
  return (fks ??= new Map((await q(`select tc.table_name t, k.column_name c, u.table_name r from information_schema.table_constraints tc
    join information_schema.key_column_usage k on k.constraint_name = tc.constraint_name and k.table_schema = tc.table_schema
    join information_schema.constraint_column_usage u on u.constraint_name = tc.constraint_name and u.table_schema = tc.table_schema
    where tc.constraint_type = 'FOREIGN KEY' and tc.table_schema = 'public' and u.column_name = 'id'`)).map((x) => [`${x.t}.${x.c}`, x.r])))
}
const plural = (s, meta) => [s + 's', s.replace(/y$/, 'ies'), s + 'es', s].find((x) => meta[x])
const snake = (s) => s.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase()
/** جدولُ ما يشير إليه العمود: مفتاحٌ أجنبيّ، أو نوعٌ متعدّد الأشكال (sourceable_type)، أو اسمُه */
function target(t, c, row, meta, keys) {
  const kind = row[c.replace(/_id$/, '_type')]
  if (typeof kind === 'string' && kind.includes('\\')) return plural(snake(kind.split('\\').pop()), meta)
  return keys.get(`${t}.${c}`) ?? plural(c.replace(/_id$/, ''), meta)
}
/** نقطةٌ لكلّ صفٍّ تغيّر على جانبٍ واحد */
function graph(delta, side, { meta, keys, token, known, exists }) {
  const nodes = [], index = new Map(), unresolved = new Set(), dangling = []
  for (const [t, d] of Object.entries(delta)) for (const kind of ['inserted', 'updated', 'deleted']) for (const r of d[kind]) {
    const row = r.after ?? r, n = { t, kind, row, flat: {}, out: [], in: [] }
    nodes.push(n); if (kind === 'inserted') index.set(`${t}#${row.id}`, n)
  }
  // رقمُ مستندٍ جديد ⇒ صاحبُه: جدولٌ عمودُه number أولى من reference منقولة
  const owner = new Map()
  for (const c of ['number', 'invoice_number', 'reference']) for (const n of nodes) if (n.kind === 'inserted' && typeof n.row[c] === 'string' && n.row[c].length > 3 && !owner.has(n.row[c])) owner.set(n.row[c], n)
  const names = [...owner.keys()].sort((a, b) => b.length - a.length).map((s) => s.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&'))
  const re = names.length ? new RegExp(`(${names.join('|')})(?!\\d)`) : null
  for (const n of nodes) {
    for (const [c, v] of Object.entries(n.row)) {
      if (c === 'id') { if (n.kind !== 'inserted') n.flat.id = v }
      else if (c === 'request_key' || c === 'request_fingerprint') n.flat[c] = v == null ? null : '«موجود»'
      else if (LINK(c) && v != null) {
        const to = target(n.t, c, n.row, meta, keys)
        const hit = to && index.get(`${to}#${v}`)
        if (hit) { n.out.push([c, hit]); hit.in.push([`${n.t}.${c}`, n]) }
        else if (!to) { unresolved.add(`${n.t}.${c}`); n.flat[c] = '«رابطٌ بلا جدول»' }
        else { n.flat[c] = v; if (n.kind !== 'deleted' && !exists(to, v)) dangling.push(`${n.t}#${n.row.id}.${c} → ${to}#${v} غير موجود`) }
      } else if (typeof v === 'string' && re && !/timestamp/.test(meta[n.t]?.cols[c] ?? '')) {
        n.flat[c] = v.split(re).map((s, i) => { if (i % 2 === 0) return s; const hit = owner.get(s); if (hit === n) return '«رقمه»'; n.out.push([`${c}~`, hit]); return '«رقم»' }).join('')
      } else n.flat[c] = token(side, n.t, c, v, known)
    }
    n.seed = n.label = hash([n.t, n.kind, Object.entries(n.flat).sort()])
  }
  for (let i = 0; i < 6; i++) {
    const next = nodes.map((n) => hash([n.seed, n.out.map(([c, x]) => [c, x.label]).sort(), n.in.map(([c, x]) => [c, x.label]).sort()]))
    nodes.forEach((n, k) => { n.label = next[k] })
  }
  return { nodes, unresolved, dangling }
}
const show = (n) => JSON.stringify({ ...n.flat, ...Object.fromEntries(n.out.map(([c, x]) => [c, `→${x.t}#${x.row.id}`])), id: n.row.id })
/** @returns {{diffs: object[], unresolved: string[]}} */
export async function compareLinked(dL, dN, { meta, token, states }) {
  const keys = await foreignKeys(), literal = (d) => new Set(Object.values(d).flatMap((x) => [...x.inserted, ...x.updated.map((u) => u.after ?? u), ...x.deleted]).flatMap((r) => Object.values(r)))
  const a = literal(dL), b = literal(dN), known = new Set([...a].filter((v) => b.has(v)))
  const has = (st) => { if (!st) return () => true; const m = new Map(); return (t, id) => { if (!st[t]) return true; if (!m.has(t)) m.set(t, new Set(st[t].map((r) => String(r.id)))); return m.get(t).has(String(id)) } }
  const g = { laravel: graph(dL, 'laravel', { meta, keys, token, known, exists: has(states.laravel) }), node: graph(dN, 'node', { meta, keys, token, known, exists: has(states.node) }) }
  const diffs = []
  for (const side of ['laravel', 'node']) for (const x of g[side].dangling) if (side === 'node' ? !g.laravel.dangling.includes(x) : !g.node.dangling.includes(x)) diffs.push({ table: x.split('#')[0], what: `رابطٌ معلَّق عند ${side}`, row: x })
  for (const t of new Set([...g.laravel.nodes, ...g.node.nodes].map((n) => n.t))) {
    const pick = (s) => g[s].nodes.filter((n) => n.t === t)
    const list = (s, c) => pick(s).filter((n) => n.kind === 'inserted' && n.row[c] != null).map((n) => String(n.row[c])).sort().join(',')
    for (const c of ['id', 'number']) if (list('laravel', c) !== list('node', c)) diffs.push({ table: t, what: `مجموعة ${c}`, laravel: list('laravel', c), node: list('node', c) })
    const left = pick('node'), extra = []
    for (const n of pick('laravel')) { const i = left.findIndex((x) => x.label === n.label); i < 0 ? extra.push(n) : left.splice(i, 1) }
    for (let i = 0; i < Math.max(extra.length, left.length); i++) diffs.push({ table: t, what: 'صفٌّ أو رابطُه غير مطابق', laravel: extra[i] && show(extra[i]), node: left[i] && show(left[i]) })
  }
  return { diffs, unresolved: [...new Set([...g.laravel.unresolved, ...g.node.unresolved])] }
}
