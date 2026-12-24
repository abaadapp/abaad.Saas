// C6 — طفراتُ الشيفرة المولَّدة: شروطٌ من الأفعال التي يقودها هذا القسم تُقلب واحدًا واحدًا (عيّنةٌ ثابتة بالخطوة)، ثمّ تُشغَّل سيناريوهاتُها. الناجي إمّا فرعٌ لا يُبلغ أو سيناريو ينقص.
//   node c6/mutate_generated.mjs [جزء من اسم الملفّ] [--step=3] [--from=0] [--only=دالّة:سطر,…] [--lab]     (--lab: ما خلف السياسات، والمختبرُ مفتوح)
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { OUT, POC } from './lib.mjs'
import { restart } from './node.mjs'
import { run } from './runner.mjs'
import scenarios, { actorsOf } from './scenarios.mjs'
import { id, world } from './world.mjs'
const DIR = resolve(POC, 'server/app/invoices/generated/classes'), arg = (n, d) => Number(process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1] ?? d)
const lab = process.argv.includes('--lab')
const want = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? '', step = arg('step', 3), from = arg('from', 0), t0 = Date.now()
/** [الصنف، الدوالّ، السيناريوهات بترتيب احتمال كشفها] */
const TARGETS = [
  ['CustomerInvoiceController', ['collect'], 'save/المدفوعُ,save/بصفرٍ,save/وحُصّل'], ['CustomerInvoiceController', ['alreadyWritten'], 'save/النموذجُ'], ['CustomerInvoiceController', ['preview', 'previewBank'], 'preview/'], ['CustomerInvoiceController', ['branding'], 'brand/'],
  ['CustomerInvoiceController', ['savePreparation', 'removePreparation', 'activatePreparation'], 'prep/'], ['CustomerInvoiceController', ['remind'], 'remind/'], ['CustomerInvoiceController', ['sendWhatsApp'], 'wa/'], ['CustomerInvoiceController', ['store'], 'save/,prep/مع'],
  ['InvoiceLineDetails', null, 'save/أسماءُ,save/صنفٌ,save/إضافةُ,save/مسودّةٌ بكلّ,preview/'],
  ['CustomerInvoices', ['create', 'draft', 'compute', 'issue', 'assertLinesBelong', 'loyaltyQuote', 'spendPoints'], 'save/,preview/'],
  ['CustomerInvoicePreparations', ['save', 'remove', 'activate', 'afterPayment', 'afterIssuedPaid', 'blocker', 'normalize'], 'prep/'],
  ['CustomerPayments', ['record'], 'save/وحُصّل,save/المدفوعُ,save/الدفاترُ'],
  ['InvoiceBranding', ['save', 'storeLogo'], 'brand/'],
]
const LAB = [
  ['CustomerInvoiceEdits', ['apply', 'applyDraft', 'applyCorrection', 'plan', 'replace', 'replaceRefusal', 'assertMayReplace', 'periodRefusal', 'prior', 'mayOpen', 'draftLines', 'correctionLines', 'headerChanges', 'loyaltyOnDraft', 'planCorrection', 'planDraft', 'write', 'boutiquePieceRefusal', 'missing', 'standing'], 'edit/'],
  ['FinancialCorrections', ['gate', 'request', 'requestCreditNote', 'requestCancel', 'approve', 'reject', 'withdraw', 'assertDecider', 'guard', 'open', 'requestReplace', 'lockPending', 'twin', 'nobodyToApprove', 'issueApprovedCreditNote', 'cancelApproved', 'mayDecide', 'present'], 'edit/تعديلٌ ينتظر,edit/نقصٌ,edit/ينتظر,edit/استبدالٌ ينتظر,edit/حُصّل,edit/ذهبت,edit/أُ,loyalty/ينتظر,boutique/ينتظر'],
  ['CustomerInvoices', ['creditNote', 'debitNote', 'returnLines', 'returnedQuantities', 'cancel'], 'loyalty/,boutique/,edit/'],
  ['InvoiceLoyalty', null, 'loyalty/'], ['EarnedPointsOnReturn', null, 'loyalty/'],
  ['BoutiqueInvoiceDues', null, 'boutique/'], ['BoutiqueInvoicePieces', null, 'boutique/'], ['BoutiqueAmountCap', null, 'boutique/'],
]
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7)
const chosen = (lab ? LAB : TARGETS).filter(([c]) => c.includes(want)), prefixes = [...new Set(chosen.flatMap(([, , p]) => p.split(',')))], original = {}, alive = []
/** نهايةُ القوس الذي يفتح عند i */
const close = (s, i) => { let depth = 0, quote = ''; for (; i < s.length; i++) { const c = s[i]; if (quote) { if (c === '\\') i++; else if (c === quote) quote = ''; continue } if ("'\"`".includes(c)) quote = c; else if (c === '(') depth++; else if (c === ')' && --depth === 0) return i } throw new Error('قوسٌ لا يُغلق') }
function conditions([name, methods]) {
  const file = resolve(DIR, name + '.ts'), s = (original[file] ??= readFileSync(file, 'utf8')), out = []
  const starts = [...s.matchAll(/^  (?:static )?(?:async )?(\w+)\(/gm)].map((m) => [m.index, m[1]])
  for (const m of s.matchAll(/\bif \(/g)) {
    const method = starts.filter(([at]) => at < m.index).at(-1)?.[1]
    if ((methods && !methods.includes(method)) || /R\.isA\(err/.test(s.slice(m.index, m.index + 14))) continue
    const open = m.index + 3, end = close(s, open)
    if (/^\(\$\w+ != null\)$/.test(s.slice(open, end + 1))) continue // صبُّ نوع المعامل كما يصبّه PHP عند الدخول: قلبُه لا يُرى
    out.push({ file, name, method, open, end, line: s.slice(0, open).split('\n').length, text: s.slice(open, end + 1).replace(/\s+/g, ' ') })
  }
  return out
}
await world(actorsOf((d) => prefixes.some((p) => d.name.startsWith(p)), lab), async () => {
  const all = scenarios(id, { lab })
  let n = 0
  try {
    // بلا طفرةٍ أوّلًا وبعد إعادة تشغيلٍ مثلِها: ما لا ينجح هنا لا يشهد على طفرة
    await restart()
    for (const d of all.filter((x) => prefixes.some((p) => x.name.startsWith(p)))) { const r = await run(d, { cached: true }); if (!r.ok) throw new Error(`لا يمرّ بلا طفرة: ${d.name} ${r.crash ?? JSON.stringify(r.diffs[0])}`.slice(0, 600)) }
    for (const target of chosen) for (const c of conditions(target).filter((c, i) => (only ? only.split(',').includes(`${c.method}:${c.line}`) : i % step === from))) {
      const s = original[c.file]
      writeFileSync(c.file, `${s.slice(0, c.open)}(!${s.slice(c.open, c.end + 1)})${s.slice(c.end + 1)}`)
      let how = '', dead = !(await restart()) && 'لم يُقلع'
      for (const prefix of target[2].split(',')) for (const d of dead ? [] : all.filter((x) => x.name.startsWith(prefix))) { const r = await run(d, { cached: true }); if (!r.ok) { dead = d.name; how = r.crash ?? JSON.stringify(r.diffs[0]); break } }
      writeFileSync(c.file, s)
      n++
      console.log(`${dead ? 'قُتلت' : '✗ نجت'}  ${c.name}.${c.method}:${c.line} ${c.text.slice(0, 110)} ${dead ? '← ' + dead : ''} ${Math.round((Date.now() - t0) / 1000)}s`); if (how) console.log('   ' + how.slice(0, 260))
      if (!dead) alive.push(`${c.name}.${c.method}:${c.line} ${c.text}`)
    }
  } finally {
    for (const [f, s] of Object.entries(original)) writeFileSync(f, s)
    await restart()
  }
  writeFileSync(resolve(OUT, 'mutants-generated.json'), JSON.stringify({ total: n, alive }, null, 1))
  console.log(`[c6] طفراتُ المولَّد — ${n}: قُتلت ${n - alive.length}، ناجية ${alive.length}`)
})
process.exit(0)
