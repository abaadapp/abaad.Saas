// ط0 — مقارنةُ الصفوف حين يختلف ترتيب وصول الطلبات (خطوة parallel): المعرّفات والأرقام تتبدّل، والروابط لا.
// كان كلّ ‎*_id‎ وnumber وreference يُفرَّغ، فقيدٌ مربوطٌ بمستند غيره يمرّ. هنا يُستبدل كلُّ رابطٍ إلى صفٍّ جديد ببصمة ذلك الصفّ (محتواه وروابطه، ومن يشير إليه)،
// والرابطُ إلى صفٍّ قديم يبقى معرّفًا حرفيًّا؛ ورقمُ مستندٍ داخل نصٍّ (وصف القيد) رابطٌ أيضًا. ثمّ تُقارن البصمات متعدّدًا.
import { createHash } from 'node:crypto'
const hash = (x) => createHash('md5').update(JSON.stringify(x)).digest('hex').slice(0, 12)
const LINK = (c) => c.endsWith('_id')
const OWN = (c) => c === 'number' || c === 'reference' || c === 'invoice_number'
/** عمودٌ يقول من فعل أو من أيّ جهاز: رابطٌ إلى المستخدمين أو الأجهزة، أو ينتهي بـ‎_by‎ */
const actor = (t, c, keys) => (/device/.test(c) || keys.get(`${t}.${c}`) === 'pos_devices' ? 'device' : /_by$|_by_(user_)?id$/.test(c) || /^(user|causer|employee|cashier|actor|staff)_id$/.test(c) || keys.get(`${t}.${c}`) === 'users' ? 'user' : null)
const plural = (s, meta) => [s + 's', s.replace(/y$/, 'ies'), s + 'es', s].find((x) => meta[x])
const snake = (s) => s.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase()
/** جدولُ ما يشير إليه العمود: مفتاحٌ أجنبيّ، أو نوعٌ متعدّد الأشكال (sourceable_type)، أو اسمُه */
function target(t, c, row, meta, keys) {
  const kind = row[c.replace(/_id$/, '_type')]
  if (typeof kind === 'string' && kind) return plural(snake(kind.split('\\').pop()), meta) // صنفٌ كامل أو اسمٌ قصير (order)
  if (/(^|_)by(_user)?(_id)?$/.test(c)) return 'users'
  return keys.get(`${t}.${c}`) ?? plural(c.replace(/_id$/, ''), meta)
}
/** نقطةٌ لكلّ صفٍّ تغيّر على جانبٍ واحد */
function graph(delta, side, { meta, keys, token, known, exists, ignore, shape, racers, names }) {
  const done = {}, nodes = [], index = new Map(), unresolved = new Set(), dangling = []
  for (const [t, d] of Object.entries(delta)) for (const kind of ['inserted', 'updated', 'deleted']) for (const r of d[kind]) {
    const row = r.after ?? r, n = { t, kind, row, was: kind === 'updated' ? r.before : null, flat: {}, loose: [], out: [], in: [] }
    nodes.push(n); if (kind === 'inserted') index.set(`${t}#${row.id}`, n)
  }
  // رقمُ مستندٍ جديد ⇒ صاحبُه: جدولٌ عمودُه number أولى من reference منقولة
  const owner = new Map()
  for (const c of ['number', 'invoice_number', 'reference']) for (const n of nodes) if (n.kind === 'inserted' && typeof n.row[c] === 'string' && n.row[c].length > 3 && !owner.has(n.row[c])) owner.set(n.row[c], n)
  const fresh = new Set(nodes.filter((n) => n.kind === 'inserted').map((n) => n.row.id))
  const numbers = [...owner.keys()].sort((a, b) => b.length - a.length).map((s) => s.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&'))
  const re = numbers.length ? new RegExp(`(${numbers.join('|')})(?!\\d)`) : null
  for (const n of nodes) {
    for (const [c, given] of Object.entries(n.row)) {
      const v = shape && given !== null && !/timestamp/.test(meta[n.t]?.cols[c] ?? '') && /string|object/.test(typeof given) ? shape(typeof given === 'string' ? given : JSON.stringify(given), side) : given
      // العمودُ المستثنى يُستثنى محتواه لا رابطُه: رقمُ مستندٍ جديد داخل وصفٍ مستثنى يبقى رابطًا
      // ووقتٌ مستثنى (updated_at يتبع من كتب آخرًا) يُقبل إن وقع أثناء الطلب أو بقي كما كان؛ وغيرُه خطأُ توقيتٍ يُقال
      if (ignore.includes(c) && typeof v === 'string' && /timestamp/.test(meta[n.t]?.cols[c] ?? '')) { const at = token(side, n.t, c, v, known); if (at !== '«الآن»' && !(n.was && n.was[c] === v)) n.flat[c] = at; continue }
      if (ignore.includes(c)) { if (!LINK(c) && typeof v === 'string' && re) for (const m of v.matchAll(new RegExp(re, 'g'))) if (owner.get(m[1]) !== n) n.out.push([`${c}~`, owner.get(m[1])])
        // واسمُ فاعلٍ في عمودٍ مستثنى (user_name): أهو اسمُ فاعلِ الصفّ نفسِه؟
        if (typeof v === 'string' && names[v] != null) { const by = Object.entries(n.row).filter(([k, x]) => typeof x === 'number' && actor(n.t, k, keys) === 'user').map(([, x]) => x); if (by.length) n.flat[`${c}~`] = by.includes(names[v]) ? '«اسمُ فاعله»' : '«اسمُ غيره»' }
        continue }
      if (c === 'id') { if (n.kind !== 'inserted') n.flat.id = v }
      else if (c === 'request_key' || c === 'request_fingerprint') n.flat[c] = v == null ? null : '«موجود»'
      else if (LINK(c) && v != null) {
        const to = target(n.t, c, n.row, meta, keys)
        const hit = to && index.get(`${to}#${v}`)
        if (hit) { n.out.push([c, hit]); hit.in.push([`${n.t}.${c}`, n]) }
        else if (!to) { unresolved.add(`${n.t}.${c}`); fresh.has(v) ? n.loose.push([c, v]) : (n.flat[c] = v) }
        else { n.flat[c] = v; if (n.kind !== 'deleted' && !exists(to, v)) dangling.push(`${n.t}#${n.row.id}.${c} → ${to}#${v} غير موجود`) }
      } else if (typeof v === 'string' && re && !/timestamp/.test(meta[n.t]?.cols[c] ?? '')) {
        n.flat[c] = v.split(re).map((s, i) => { if (i % 2 === 0) return s; const hit = owner.get(s); if (hit === n) return '«رقمه»'; n.out.push([`${c}~`, hit]); return '«رقم»' }).join('')
      } else n.flat[c] = token(side, n.t, c, v, known)
    }
  }
  // رابطٌ بلا جدولٍ معروف (activity_logs.subject_id بلا نوع) إلى صفٍّ جديد: أهو المستندُ الذي يذكره نصُّ الصفّ نفسه؟
  for (const n of nodes) for (const [c, v] of n.loose) n.flat[c] = n.out.some(([k, x]) => k.endsWith('~') && x.row.id === v) ? '«المستندُ المذكور في نصّه»' : '«رابطٌ إلى صفٍّ جديد بلا جدولٍ معروف»'
  // البصمةُ وحدها لا تفرّق بين مستندين متشابهين: يُكتب في الصفّ أيُّ روابطه إلى المستند **نفسه**، مباشرةً أو عبر صفٍّ يشير إليه (حركةٌ وقيدُها على الفاتورة نفسها)
  for (const n of nodes) {
    const same = new Set()
    for (const [c, x] of n.out) for (const [e, y] of n.out) {
      if (c < e && x === y) same.add(`${c}=${e}`)
      if (x !== y) for (const [k, z] of x.out) if (z === y) same.add(`${c}.${k}=${e}`)
    }
    if (same.size) n.flat['«روابطٌ إلى المستند نفسه»'] = [...same].sort().join(' ')
  }
  // سباقٌ بين فاعلين مختلفين: أيُّهم سبق صدفة. ما كُتب في عمليّةٍ واحدة (صفوفٌ يصل بينها رابط) يجب أن يحمل فاعلًا واحدًا في المواضع نفسها، وأن يكون من المتسابقين
  if (racers) {
    const root = new Map(nodes.map((n) => [n, n])), find = (n) => { while (root.get(n) !== n) n = root.get(n); return n }, seen = new Map()
    for (const n of nodes) for (const [, x] of n.out) root.set(find(x), find(n))
    const each = (f) => { for (const n of nodes) for (const [c, v] of Object.entries(n.flat)) if (typeof v === 'number' && n.was?.[c] !== v && actor(n.t, c, keys)) f(n, c, `${actor(n.t, c, keys)}|${v}`, (seen.get(find(n)) ?? seen.set(find(n), new Map()).get(find(n)))) }
    // من فعل ومن أيّ جهاز معًا، بأرقامهما
    for (const n of nodes) if (n.kind === 'inserted') { const who = Object.entries(n.flat).filter(([c, v]) => typeof v === 'number' && actor(n.t, c, keys)); if (who.length) (done[n.t] ??= []).push(JSON.stringify(who.sort())) }
    each((n, c, v, m) => m.set(v, (m.get(v) ?? new Set()).add(`${n.t}.${c}`)))
    const roles = []
    each((n, c, v, m) => roles.push([n, c, `«${actor(n.t, c, keys) === 'device' || racers.ids.includes(n.flat[c]) ? 'متسابق' : `غريبٌ ${n.flat[c]}`} في ${[...m.get(v)].sort().join('+')}»`]))
    for (const [n, c, v] of roles) n.flat[c] = v
  }
  for (const n of nodes) n.seed = n.label = hash([n.t, n.kind, Object.entries(n.flat).sort()])
  for (let i = 0; i < 6; i++) {
    const next = nodes.map((n) => hash([n.seed, n.out.map(([c, x]) => [c, x.label]).sort(), n.in.map(([c, x]) => [c, x.label]).sort()]))
    nodes.forEach((n, k) => { n.label = next[k] })
  }
  return { nodes, unresolved, dangling, done }
}
const show = (n) => JSON.stringify({ ...n.flat, ...Object.fromEntries(n.out.map(([c, x]) => [c, `→${x.t}#${x.row.id}`])), id: n.row.id })
/** @returns {{diffs: object[], unresolved: string[]}} */
// racers: { ids: معرّفاتُ المستخدمين المتسابقين حين يختلفون }
// ignore: أعمدةٌ يقرّرها أيُّ الطلبين سبق، يصرّح بها السيناريو؛ shape: قناعُ العشوائيّ في النصوص (auto/gate.mjs)
export function compareLinked(dL, dN, { meta, token, states = {}, links, ignore = [], shape = null, racers = null, names = {} }) {
  const keys = new Map(links), literal = (d) => new Set(Object.values(d).flatMap((x) => [...x.inserted, ...x.updated.map((u) => u.after ?? u), ...x.deleted]).flatMap((r) => Object.values(r)))
  const a = literal(dL), b = literal(dN), known = new Set([...a].filter((v) => b.has(v)))
  const has = (st) => { if (!st) return () => true; const m = new Map(); return (t, id) => { if (!st[t]) return true; if (!m.has(t)) m.set(t, new Set(st[t].map((r) => String(r.id)))); return m.get(t).has(String(id)) } }
  const g = { laravel: graph(dL, 'laravel', { meta, keys, token, known, ignore, shape, racers, names, exists: has(states.laravel) }), node: graph(dN, 'node', { meta, keys, token, known, ignore, shape, racers, names, exists: has(states.node) }) }
  const diffs = [], found = { seed: [], label: [] }
  for (const side of ['laravel', 'node']) for (const x of g[side].dangling) if (side === 'node' ? !g.laravel.dangling.includes(x) : !g.node.dangling.includes(x)) diffs.push({ table: x.split('#')[0], what: `رابطٌ معلَّق عند ${side}`, row: x })
  for (const t of new Set([...g.laravel.nodes, ...g.node.nodes].map((n) => n.t))) {
    const pick = (s) => g[s].nodes.filter((n) => n.t === t)
    const list = (s, c) => pick(s).filter((n) => n.kind === 'inserted' && n.row[c] != null).map((n) => String(n.row[c])).sort().join(',')
    // والمعرّفاتُ لا تُقارَن: محاولةٌ مرفوضة تستهلك معرّفًا، فالفجوةُ في التسلسل تتبع ترتيب الوصول. وعددُ الصفوف ومحتواها يُقارنان أدناه
    for (const c of ['number']) if (!ignore.includes(c) && list('laravel', c) !== list('node', c)) diffs.push({ table: t, what: `مجموعة ${c}`, laravel: list('laravel', c), node: list('node', c) })
    // الأصلُ أوّلًا: صفٌّ محتواه نفسُه بلا نظير؛ فإن تطابق المحتوى كلُّه فالخطأُ في الروابط وحدها
    for (const by of ['seed', 'label']) {
      const left = pick('node'), extra = []
      for (const n of pick('laravel')) { const i = left.findIndex((x) => x[by] === n[by]); i < 0 ? extra.push(n) : left.splice(i, 1) }
      for (let i = 0; i < Math.max(extra.length, left.length); i++) found[by].push({ table: t, what: by === 'seed' ? 'محتوى صفٍّ غير مطابق' : 'رابطُ صفٍّ غير مطابق', laravel: extra[i] && show(extra[i]), node: left[i] && show(left[i]) })
    }
  }
  // فاز أكثرُ من متسابق ⇒ تُقارَن أزواجُ «من فعل ومن أيّ جهاز» كما هي (وإن كان الفائزون يتبدّلون أُعيد Laravel: gateRace وraced). والفائزُ الواحد أيُّهم كان
  if (racers) for (const t of Object.keys(g.laravel.done)) {
    const [x, y] = [g.laravel, g.node].map((s) => (s.done[t] ?? []).sort())
    if (new Set(x).size > 1 && x.length === y.length && x.join() !== y.join()) diffs.push({ table: t, what: 'الفاعلون وأجهزتهم', laravel: x.join(' '), node: y.join(' ') })
  }
  diffs.push(...(found.seed.length ? found.seed : found.label))
  return { diffs, unresolved: [...new Set([...g.laravel.unresolved, ...g.node.unresolved])] }
}
