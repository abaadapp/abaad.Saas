// C12 — يدمج جولات mutate.mjs ويصنّف ما لم يُقتل بأسبابٍ مكتوبة؛ وما لا سببَ له يبقى «مفتوحًا» باسمه.   node c12/mutants-report.mjs جولة.json [جولةٌ أحدث.json …] > c12/MUTANTS.md
import { readFileSync } from 'node:fs'
const at = new Map(); for (const f of process.argv.slice(2)) for (const m of JSON.parse(readFileSync(f, 'utf8'))) if (at.get(m.id)?.state !== 'killed') at.set(m.id, m)
const all = [...at.values()], open = all.filter((m) => m.state !== 'killed')
/** [الصنف، الملفّ، الأسطر أو null لكلِّه، شرطٌ على نصّ الطفرة] — القاعدةُ الأولى المطابقة */
const R = [
  ['المحقّقُ يسبق الحارس', 'support/addon_orders.ts', [40, 42, 71, 78, 105, 216, 218, 219, 225, 230, 232], null],
  ['المحقّقُ يسبق الحارس', 'support/quote.ts', [24, 25, 28, 29, 30, 50, 54, 59, 68, 76, 82, 88, 89, 95], null],
  ['المحقّقُ يسبق الحارس', 'support/signup.ts', [218, 230, 233, 246, 247], null],
  ['ورقُ PDF/HTML (C15)', 'support/theme.ts', null, null], ['ورقُ PDF/HTML (C15)', 'support/design.ts', [28, 30, 68, 69, 70], null], ['كودٌ لا يستدعيه أحد', 'support/pricing.ts', [14, 15, 17], null],
  ['ميزةٌ مطفأةٌ في البيئة', 'controllers/businesses.ts', [154, 156, 157, 160, 162, 169, 170, 171, 172, 270, 271, 276, 281, 285, 286], null], ['ميزةٌ مطفأةٌ في البيئة', 'controllers/pages.ts', [102], null], ['ميزةٌ مطفأةٌ في البيئة', 'support/connections.ts', [18, 22, 23, 24, 25, 32, 33, 34, 66, 67, 68], null],
  ['ميزةٌ مطفأةٌ في البيئة', 'support/sends.ts', [84, 113], null], ['ميزةٌ مطفأةٌ في البيئة', 'support/signup.ts', [403, 409, 427], null],
]
const why = {
  'المحقّقُ يسبق الحارس': 'قاعدةُ التحقّق نفسُها (min/max/in/exists) ترفض القيمةَ قبل بلوغ الخدمة، في `super_admin_addon_controller` و`super_admin_signup_request_controller` و`support_signup_signup_requests` (`clean`). الحارسُ في الخدمة نسخةٌ من حارس Laravel لمن يناديها من غير هذا الباب.',
  'ورقُ PDF/HTML (C15)': 'يُحسب للورق المطبوع وحده، ومساراتُه لـC15 وغيرُ مسجَّلةٍ هنا. **يجب أن تُقتل هناك.**',
  'كودٌ لا يستدعيه أحد': '`pricing.describe` (وصفُ الإضافة لشاشة التاجر) نُقلت ولا مستدعيَ لها في القسم — تُحذف أو يستعملها صاحبُ شاشة التاجر.',
  'ميزةٌ مطفأةٌ في البيئة': 'الحذفُ النهائيّ، والبريد، ومفاتيحُ Meta وGoogle غيرُ مضبوطةٍ في بيئة الاختبار، فلا يُبلَغ ما وراءها. **غيرُ مختبَرٍ، لا مكافئ.**',
}
const by = new Map(), kind = (m) => R.find(([, f, lines, re]) => m.file === f && (!lines || lines.includes(m.line)) && (!re || re.test(m.src)))?.[0] ?? 'مفتوح'
for (const m of open) { const k = kind(m); by.set(k, [...(by.get(k) ?? []), m]) }
const n = (s, l = all) => l.filter((m) => m.state === s).length, files = [...new Set(all.map((m) => m.file))].sort()
const out = [`# C12 — الطفرات (مولَّد: \`node c12/mutants-report.mjs\`)`, '', `**${all.length} = ${n('killed')} مقتولة + ${n('survived')} باقية + ${n('uncovered')} غير مغطّاة.**`, '', '| الصنف | العدد | السبب |', '|---|---|---|', ...Object.keys(why).map((k) => `| ${k} | ${by.get(k)?.length ?? 0} | ${why[k]} |`), `| **مفتوح** | **${by.get('مفتوح')?.length ?? 0}** | لا سببَ مكتوبًا بعد: يُقتل بسيناريو أو يُبرَّر |`, '', '| الملفّ | مقتولة | باقية | غير مغطّاة | منها مفتوح |', '|---|---|---|---|---|', ...files.map((f) => { const l = all.filter((m) => m.file === f); return `| ${f} | ${n('killed', l)} | ${n('survived', l)} | ${n('uncovered', l)} | ${(by.get('مفتوح') ?? []).filter((m) => m.file === f).length} |` }), '', '## المفتوحة', '', '| الملفّ:السطر | الحال | الطفرة | النصّ |', '|---|---|---|---|', ...(by.get('مفتوح') ?? []).sort((a, b) => a.id - b.id).map((m) => `| ${m.file}:${m.line} | ${m.state === 'survived' ? 'باقية' : 'غير مغطّاة'} | ${m.what.replaceAll('|', '\\|')} | \`${m.src.slice(0, 90).replaceAll('|', '\\|').replaceAll('`', "'")}\` |`)]
console.log(out.join('\n'))
