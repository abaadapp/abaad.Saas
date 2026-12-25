// ط0 — بوّابةٌ واحدة للأوقات والروابط تمرّ بها مشغّلاتُ الأقسام كلُّها (c3…c16) فوق مقارنتها الخاصّة لا بدلًا منها: لا تُسقط فرقًا يراه المشغّل، وتزيد ما كانت نوافذُه تُخفيه.
//   في side():  rows: await delta(), raw: state.raw()          (الفرقُ الخام وساعتُه كما حسبهما auto/state.mjs)
//   في run():   diffs.push(...gate(l.raw, n.raw, { parallel, ignore: def.ignore }))
// (1) الأوقات: كلُّ عمود وقت، وكلُّ وقتٍ داخل نصٍّ أو JSON، إمّا مطابقٌ حرفًا أو على البعد نفسه من بداية طلبه (auto/moments.mjs)
// (2) الروابط: بعد طلباتٍ متزامنة يُستبدل كلُّ رابطٍ إلى صفٍّ جديد ببصمة ذلك الصفّ (auto/links.mjs)
import { compareLinked } from './links.mjs'
import { moments } from './moments.mjs'

const STAMP = /\d{4}-\d\d-\d\d[T ]\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d)?/g
const EPOCH = /(?<="createdAt":)\d{10}/g
const ms = (s) => (/^\d+$/.test(s) ? s * 1000 : Date.parse(s.replace(' ', 'T') + (/(Z|[+-]\d\d:\d\d)$/.test(s) ? '' : '+04:00')))
const byMinute = (s) => /[T ]\d\d:\d\d(Z|[+-]\d\d:\d\d)?$/.test(s)
/** العشوائيُّ بشكله لا بحرفه. المتزامنُ وحده يحتاجه: فيه تُقارَن الصفوفُ مجموعةً، وما عداه يقارنه المشغّلُ بأقنعته */
const RANDOM = [[/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, '«uuid»'], [/\$2y\$\d\d\$.{53}/g, '«bcrypt»'], [/\beyJ[\w+/=]{100,}/g, '«معمّى»'],
  [/(?<![A-Za-z0-9])(?=[A-Za-z0-9]*\d)(?=[A-Za-z0-9]*[A-Za-z])(?:[A-Za-z0-9]{64}|[A-Za-z0-9]{60}|[A-Za-z0-9]{48}|[A-Za-z0-9]{40}|[A-Za-z0-9]{32}|[A-Za-z0-9]{22})(?![A-Za-z0-9])/g, (v) => `«عشوائيّ${v.length}»`],
  [/\b01[0-9A-HJKMNP-TV-Z]{24}\b/gi, '«ulid»'], [/\b628\d{10}\b/g, '«باركود»']]

/** @param l @param n ‎state.raw()‎ لكلّ جانب
 *  tables: هذه الجداولُ وحدها · without: إلّا هذه · drop: صفٌّ يصرّح السيناريو بأنّ Laravel نفسه يكتبه أو لا يكتبه · ignore: أعمدةٌ يصرّح السيناريو باستثنائها
 *  mask: (جدول، صفّ) ⇒ صفٌّ بعد حجب ما لا يتطابق بين محرّكين (بصمةُ PDF وحجمُه)، للمتزامن وحده
 *  def: السيناريو، ليُعرف المتسابقون إن اختلف فاعلوهم
 *  @param frozen ساعةٌ مجمَّدة في الجانبين (c3): الأوقاتُ حرفيّة عند المشغّل */
export function gate(l, n, { parallel = false, ignore = [], frozen = false, tables = null, without = [], drop = null, mask = null, def = null } = {}) {
  if (!l?.clock || !n?.clock || (!frozen && ![...l.clock, ...n.clock].every(Number.isFinite))) throw new Error('auto/gate: لا فرقَ خامًا لأحد الجانبين (raw: state.raw())')
  const clock = { laravel: l.clock, node: n.clock }, { settle, token, slack } = moments(l.meta, frozen ? { laravel: [0, 0], node: [0, 0] } : clock)
  const pick = (d) => Object.fromEntries(Object.entries(d).filter(([t]) => (!tables || tables.includes(t)) && !without.includes(t)).map(([t, x]) => [t, drop ? { ...x, inserted: x.inserted.filter((r) => !drop(t, r)) } : x]).map(([t, x]) => [t, mask && parallel ? { ...x, inserted: x.inserted.map((r) => mask(t, r)), updated: x.updated.map((u) => ({ ...u, after: mask(t, u.after) })) } : x])), a = pick(l.delta), b = pick(n.delta)
  if (parallel) {
    const shape = (s, side) => RANDOM.reduce((x, [re, to]) => x.replace(re, to), s.replace(STAMP, (v) => { const off = ms(v) - clock[side][0]; return !frozen && off >= -1500 - (byMinute(v) ? 60000 : 0) && off <= slack ? '«الآن»' : v }).replace(EPOCH, '«الآن»'))
    const { diffs, unresolved } = compareLinked(a, b, { meta: l.meta, token: frozen ? (_s, _t, _c, v) => v : token, links: l.links, ignore, shape, racers: racers(def, l.people), names: l.names })
    if (process.env.GATE_SHOW && unresolved.length) console.log('# روابطُ بلا جدول: ' + unresolved)
    return diffs.map((d) => ({ what: `رابط ${d.table}: ${d.what}`, laravel: d.laravel ?? (d.row ? d.row : null), node: d.node ?? null }))
  }
  if (frozen) return []
  const out = [], say = (t, k, c, x, y) => out.push({ what: `وقت ${t}#${k}.${c}`, laravel: x, node: y })
  const apart = (x, y) => Math.abs(ms(x) - clock.laravel[0] - (ms(y) - clock.node[0]))
  for (const [t, d] of Object.entries(a)) for (const kind of ['inserted', 'updated']) {
    const key = (r) => (kind === 'updated' ? r.key : l.meta[t].pk.map((c) => r[c]).join('|')), other = new Map((b[t]?.[kind] ?? []).map((r) => [key(r), r]))
    for (const r of d[kind]) {
      const mate = other.get(key(r)); if (!mate) continue // صفٌّ ناقصٌ أو زائد يراه المشغّل
      const x = r.after ?? r, y = mate.after ?? mate, done = settle(t, x, y)
      for (const c of Object.keys(x)) {
        if (x[c] == null || y[c] == null || x[c] === y[c] || ignore.includes(c)) continue
        const timed = /timestamp/.test(l.meta[t].cols[c]) || (t === 'jobs' && /_at$/.test(c))
        if (timed) { if (done[c] !== x[c]) say(t, key(r), c, x[c], y[c]); continue }
        if (!/string|object/.test(typeof x[c])) continue
        if (t === 'failed_jobs' && c === 'exception') continue // أثرُ المكدّس بلغة كلّ نظام: يحمل فيه Laravel نصَّ الاستعلام بأوقاته؛ وما يراه التاجر في أعمدته يُقارَن
        const [s, w] = [x[c], y[c]].map((v) => (typeof v === 'string' ? v : JSON.stringify(v))), [p, q] = [s, w].map((v) => [...(v.match(STAMP) ?? []), ...(v.match(EPOCH) ?? [])])
        if (p.length !== q.length) { if (p.length + q.length) say(t, key(r), c, p.join(' '), q.join(' ')); continue }
        p.forEach((v, i) => { if (v !== q[i] && !(apart(v, q[i]) <= slack + (byMinute(v) ? 60000 : 0))) say(t, key(r), c, v, q[i]) })
      }
    }
  }
  return out
}
/**
 * المتزامنُ قد يكون له في Laravel نفسه أكثرُ من مآل (كاتبان على صفٍّ واحد: الأخيرُ يبقى). لا يُستثنى العمود: يُعاد جانبُ Laravel حتّى ‎tries‎ مرّات،
 * ويجب أن يساوي Node مآلًا وصل إليه Laravel فعلًا، كاملًا بصفوفه وروابطه. وإن لم يصل بقيت فروقُ المرّة الأولى.
 * @param again تعيد ‎raw‎ جانبِ Laravel من تشغيلٍ جديد؛ ومن أخذت السيناريو معاملًا (بلا قيمةٍ مفترضة) جُرِّب به الترتيبان
 */
export async function gateRace(l, n, o, again, tries = 6) {
  const first = gate(l, n, o); if (!first.length || !o.parallel) return first
  for (let i = 0; i < tries; i++) if (!gate(await again(), n, o).length) { console.log(`# ${o.def?.name}: مآلُ Node يساوي مآلَ Laravel في إعادته ${i + 1}`); return [] }
  // لم يبلغه Laravel صدفةً: طلبان معًا لهما ترتيبان، فيُشغَّل Laravel بكلٍّ منهما صراحةً (الطلبُ ثمّ الآخر)، ويُطلب التساوي نفسُه كاملًا
  const steps = [o.def?.steps].flat(), at = steps.findIndex((s) => s?.parallel), two = o.def?.race && again.length ? steps[at]?.parallel : null
  if (two?.length === 2) for (const pair of [two, [...two].reverse()]) if (!gate(await again({ ...o.def, steps: [...steps.slice(0, at), ...pair, ...steps.slice(at + 1)] }), n, o).length) { console.log(`# ${o.def?.name}: مآلُ Node يساوي Laravel والطلبان بالترتيب`); return [] }
  return first
}
/** مثلُها لمشغّلٍ حكمُه متزامن (c5 وc12): إن كانت فروقُ الروابط وحدَها هي الباقية، يُعاد جانبُ Laravel ويُحكم من جديد بكلّ شروط المشغّل */
export async function raced(def, verdict, again, tries = 6) {
  const linksOnly = (r) => !r.ok && r.diffs.length && r.diffs.every((d) => /^رابط /.test(d.what))
  if (!linksOnly(verdict)) return verdict
  for (let i = 0; i < tries; i++) { const r = await again(); if (r.ok) { console.log(`# ${def.name}: مآلُ Node يساوي مآلَ Laravel في إعادته ${i + 1}`); return r } }
  return verdict
}
/** معرّفاتُ المتسابقين إن اختلف فاعلو الخطوة المتزامنة، وإلّا null: «‎cashier_a@till1‎» و«‎second:cashier_a‎» صاحبُهما cashier_a@poc.test */
function racers(def, people) {
  const who = (def?.steps ?? []).flatMap((s) => (s?.parallel ?? []).map((x) => x.as ?? s.as ?? def.as)).filter((x) => typeof x === 'string')
  return new Set(who).size > 1 ? { ids: [...new Set(who.map((x) => people[x.split('@')[0].split(':').pop()]).filter((x) => x != null))] } : null
}
