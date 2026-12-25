// C8 — طفراتُ المتحكّمات والباب: كلُّ حارسٍ وكتابةٍ يُنزع في نسخة الخادم الجارية ثمّ تُشغَّل سيناريوهاتُه؛ ما لم يختلف شيءٌ فقد نجا.
//   node c8/mutate_http.mjs [جزء من الاسم] [--shard=1/3]      يعيد تشغيل خادم Node لكلّ طفرة ويعيد الملفّ كما كان دائمًا
import { execSync, spawn } from 'node:child_process'
import { readFileSync, readlinkSync, mkdirSync, openSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { POC } from '../c4/lib.mjs'
import { run } from './runner.mjs'
import { id, world } from './world.mjs'
import scenarios, { actorsOf } from './scenarios.mjs'
const DIR = resolve(POC, 'server/app/orders'), PORT = process.env.ABAAD_NODE_PORT ?? 3333, want = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? '', OUT = resolve(POC, 'c8/results')
/** [الملفّ، ما يُبدَّل (مرّةً واحدة فيه)، البديل، بادئاتُ السيناريوهات] */
const { default: MUTANTS } = await import('./mutants.mjs')
const [part, parts] = (process.argv.find((a) => a.startsWith('--shard='))?.slice(8) ?? '1/1').split('/').map(Number)
mkdirSync(OUT, { recursive: true })
/** ‎--auto‎: كلُّ «and» في SQL ملفّاتِ الأفعال تصير «or»، وتُشغَّل عليها سيناريوهاتُ قسمها كلُّها حتّى يختلف واحد. المبدَّلُ سطرٌ كامل بموضعه */
const AUTO = { 'preparation.ts': 'prep/', 'support/portal.ts': 'portal/,my/', 'customer_import.ts': 'import/', 'order_files.ts': 'file/', 'coupons.ts': 'coupon/', 'custom_templates.ts': 'template/', 'customers.ts': 'customer/', 'support/print_jobs.ts': 'prep/,slip/' }
if (process.argv.includes('--auto')) {
  MUTANTS.length = 0
  for (const [file, names] of Object.entries(AUTO)) { const s = readFileSync(resolve(DIR, file), 'utf8'); for (const m of s.matchAll(/\band\b(?=[^`\n]*[\w)])/g)) { if (/^\s*(\*|\/\/|\/\*)/.test(s.slice(s.lastIndexOf('\n', m.index) + 1, m.index))) continue; let from = 40; const cut = () => s.slice(Math.max(0, m.index - from), m.index + 3 + from); while (s.split(cut()).length !== 2) from += 20; const text = cut(), at = Math.min(m.index, from); MUTANTS.push([file, text, text.slice(0, at) + 'or' + text.slice(at + 3), names]) } }
}
/** ‎--generated‎: كلُّ شرطٍ في الأفعال المولَّدة التي يقودها هذا القسم يُقلب، وتُشغَّل سيناريوهاتُ فعله حتّى يختلف واحد. صبُّ نوع المعامل عند الدخول (‎$x != null‎) لا يُرى فيُستثنى */
const GENERATED = {
  CollectOnDelivery: 'cod/العرض,cod/ولا,cod/', CollectOnDeliveryController: 'cod/', OrderTransition: 'status/,cancel/,boutique/', OrderCorrection: 'edit/,cancel/,boutique/,cod/', BoutiqueReturns: 'boutique/', BoutiqueDues: 'edit/باقةُ بوتيك,boutique/,edit/,journey/', BilledOrderCancel: 'cod/', Ledger: 'cod/خصمٌ', CustomerInvoices: 'cod/بلا فاتورة,cod/,policy/نقاط,edit/,policy/,stock/', Books: 'edit/Paymob,edit/,journey/,cod/,cancel/',
  EarnedPointsOnReturn: 'policy/نقاط,policy/,edit/,cancel/,boutique/', WhatsAppAutomation: 'wa/', WhatsAppEvent: 'wa/', OrderDetailController: 'status/,boutique/', OrderController: 'cancel/,boutique/', PreparationController: 'prep/نقل,boutique/جوابٌ,question/', CustomerInvoicePreparations: 'prep/نقل', CouponLimits: 'cancel/', WebsiteConfirmPrint: 'status/',
  OrderEditController: 'edit/', OrderLineRemovals: 'edit/باقةُ بوتيك,edit/', TillRedemption: 'edit/',
}
const LOCKED = [['OrderCorrection', 'shelvesOf', "'isCustom'", 6], ['OrderCorrection', 'shelvesOf', 'standalone_addon_id', 7], ['OrderCorrection', 'shelvesOf', "R.prop($item, 'product_id'))", 8], ['OrderCorrection', 'shelvesOf', '$product', 9], ['OrderCorrection', 'cancel', "'coupon_code'", 10], ['TillRedemption', 'giveBack', "'customer_id'", 11]]
if (process.argv.includes('--generated')) {
  MUTANTS.length = 0
  const close = (s, i) => { let depth = 0, quote = ''; for (; i < s.length; i++) { const c = s[i]; if (quote) { if (c === '\\') i++; else if (c === quote) quote = ''; continue } if ("'\"`".includes(c)) quote = c; else if (c === '(') depth++; else if (c === ')' && --depth === 0) return i } return -1 }
  for (const [name, names] of Object.entries(GENERATED)) {
    const file = `generated/classes/${name}.ts`, s = readFileSync(resolve(DIR, file), 'utf8')
    for (const m of s.matchAll(/\bif \(/g)) {
      const open = m.index + 3, end = close(s, open), cond = s.slice(open, end + 1)
      if (/^\(\$\w+ != null\)$/.test(cond) || cond.startsWith('(R.isA(err')) continue
      let from = open, to = end + 1; while (s.split(s.slice(from, to)).length !== 2) { from = Math.max(0, from - 20); to = Math.min(s.length, to + 20) }
      // ما يختار قفلًا لا يراه طلبٌ بعد طلب: يحكم به c8/mutate_locks.sh (رقمُه)
      const inside = s.lastIndexOf('static async ', m.index), body = s.slice(inside, m.index), nth = LOCKED.find(([f, fn, what]) => f === name && body.startsWith(`static async ${fn}(`) && cond.includes(what))?.[3]
      MUTANTS.push([file, s.slice(from, to), `${s.slice(from, open)}(!${cond})${s.slice(end + 1, to)}`, nth ? `أقفال:${nth}` : names])
    }
  }
}
// ‎--equivalent‎: ما قيل متكافئًا بسُمّه (c8/equivalents.mjs): ينجو السمُّ ويسقط شاهدُه
const [SAME, WITNESS] = await import('./equivalents.mjs').then((m) => [m.default, m.WITNESS].map((l) => l.filter((x) => x.join(' ').includes(want)))), same = process.argv.includes('--equivalent')
if (same) MUTANTS.splice(0, MUTANTS.length, ...WITNESS, ...SAME)
const after = Number(process.argv.find((a) => a.startsWith('--after='))?.slice(8) ?? 0) // يُستأنف بعد ما حُكم به
const list = MUTANTS.filter((m) => m.join(' ').includes(want)).slice(after, Number(process.argv.find((a) => a.startsWith('--until='))?.slice(8) ?? 1e9)).filter((_, i) => i % parts === part - 1).slice(Number(process.argv.find((a) => a.startsWith('--skip='))?.slice(7) ?? 0)) // ‎--skip‎: ما حُكم به من الحصّة
if (process.argv.includes('--list')) { list.forEach((m, i) => console.log(i, m[0], m[1].replace(/\s+/g, ' ').trim().slice(0, 100), '|', m[3].slice(0, 40))); process.exit(0) }
const text = (path) => readFileSync(path, 'utf8')
// كلُّ طفرةٍ تطابق موضعًا واحدًا: يُفحص قبل البدء لا في وسطه
for (const [f, from] of MUTANTS) { const n = text(resolve(DIR, f)).split(from).length - 1; if (n !== 1) throw new Error(`الطفرة في ${n} موضع: ${f} «${from}»`) }
const mine = () => execSync('pgrep -f "ace serve|bin/server.ts" || true', { encoding: 'utf8' }).split('\n').filter(Boolean).filter((p) => { try { return readlinkSync(`/proc/${p}/cwd`).startsWith(POC) } catch { return false } })
const up = async () => { const r = await fetch(`http://127.0.0.1:${PORT}/admin/coupons`, { method: 'POST' }).catch(() => null); return r?.status === 419 }
async function restart() {
  // SIGKILL: الإغلاقُ الهادئ ينتظر اتّصالات المختبِر المفتوحة
  for (const p of mine()) try { process.kill(Number(p), 'SIGKILL') } catch { /* انتهى */ }
  while (mine().length) await new Promise((r) => setTimeout(r, 50))
  const log = openSync(resolve(POC, 'results/adonis-serve.log'), 'w')
  spawn('node', ['ace', 'serve'], { cwd: resolve(POC, 'server'), detached: true, stdio: ['ignore', log, log], env: { ...process.env, PORT: String(PORT), T4_SESSION_OWNER: 'laravel', T5_PHP_UPLOAD_MAX_FILESIZE: process.env.T5_PHP_UPLOAD_MAX_FILESIZE ?? '2M', T5_PHP_POST_MAX_SIZE: process.env.T5_PHP_POST_MAX_SIZE ?? '8M' } }).unref()
  for (let i = 0; i < 200; i++) { if (await up()) return true; await new Promise((r) => setTimeout(r, 100)) }
  return false
}
let excused = 0, lab = 0, locks = 0
const { REASONED } = await import('./equivalents.mjs')
const survived = [], original = {}, t0 = Date.now()
await world(actorsOf(scenarios({})), async () => {
  const all = scenarios(id)
  try {
    for (const [file, from, to, names] of list) {
      if (names.startsWith('أقفال:')) { console.log(`للأقفال  ${file} «${from.replace(/\s+/g, ' ').trim().slice(0, 90)}» (c8/mutate_locks.sh ${names.slice(6)})`); locks++; continue }
      const chosen = names.split(',').flatMap((n) => all.filter((d) => d.name.startsWith(n))) // بترتيب الأقسام المذكور
      // ما لا يبلغه إلّا سياسةٌ مغلقة يُحكم في المختبر (c8/policies.mjs) ويُسمّى هنا، لا يُعدّ مقتولًا
      if (((!chosen.length && /(^|,)policy\//.test(names)) || names.startsWith('policy/')) && !process.env.C8_POLICIES) { console.log(`للمختبر  ${file} «${from.slice(0, 90)}» (${names})`); lab++; continue }
      if (!chosen.length) throw new Error('لا سيناريو باسم ' + names)
      const path = resolve(DIR, file); original[path] ??= readFileSync(path, 'utf8')
      if (original[path].split(from).length !== 2) throw new Error(`الطفرة لا تطابق موضعًا واحدًا (${original[path].split(from).length - 1}): ${file} «${from}»`)
      writeFileSync(path, original[path].replace(from, () => to))
      let dead = !(await restart()) && 'لم يُقلع'
      for (const d of chosen) if (!dead) { const r = await run(d); if (!r.ok) dead = d.name }
      if (!dead && /(^|,)policy\//.test(names) && !process.env.C8_POLICIES) { console.log(`للمختبر  ${file} «${from.slice(0, 90)}» (${names})`); lab++; writeFileSync(path, original[path]); continue }
      const why = !dead && REASONED.find(([f, x]) => f === file && x === from)?.[2]; if (why) excused++
      console.log(`${dead ? 'قُتلت' : why ? 'مكافئة' : '✗ نجت'}  ${file} «${from.replace(/\s+/g, ' ').trim().slice(0, 90)}»⇒«${to.trim().slice(0, 40)}» ${dead ? '← ' + dead : (why ?? `(${names})`)} ${Math.round((Date.now() - t0) / 1000)}s`)
      if (!dead && !why) survived.push([file, from, to])
      writeFileSync(path, original[path])
    }
  } finally { for (const [p, c] of Object.entries(original)) writeFileSync(p, c); await restart() }
})
if (same) {
  const lived = survived.map((m) => m[2]), ok = WITNESS.every((m) => !lived.includes(m[2])) && SAME.every((m) => lived.includes(m[2]))
  console.log(`${ok ? 'PASS' : 'FAIL'}  [c8] المتكافئات — ${SAME.length}: لا قارئَ لما تتركه، والشاهدُ ${WITNESS.length} سقط`); process.exit(ok ? 0 : 1)
}
writeFileSync(resolve(OUT, `mutants-${part}.json`), JSON.stringify({ total: list.length, survived }, null, 1))
console.log(`${survived.length ? 'FAIL' : 'PASS'}  [c8] طفرات المسارات — ${list.length}: قُتلت ${list.length - survived.length - excused - lab - locks}، مكافئة ${excused}، ناجية ${survived.length}${lab ? `، للمختبر ${lab}` : ''}${locks ? `، للأقفال ${locks}` : ''}`)
process.exit(survived.length ? 1 : 0)
