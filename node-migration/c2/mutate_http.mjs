// C2 — طفرات الحرّاس وشكل الردّ (المتحكّم وhttp.ts): كلُّ طفرةٍ تُكتب في الخادم، يُعاد تشغيل Node، وتُشغَّل مجموعاتُ c2/http.mjs المعنيّة.
//   node c2/mutate_http.mjs   (القاعدة مبذورة ببذور C2 والخوادم شغّالة) — يعيد الملفّ والخادم في كلّ حال. النتيجة: results/c2/mutants-http.json
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
const POC = resolve(import.meta.dirname, '..'), H = 'server/app/reports/http.ts', K = 'server/app/controllers/c2_controller.ts', A = 'server/app/reports/activity_log.ts', PR = 'server/app/reports/platform_reports.ts', B = 'server/app/reports/plain_book.ts', SB = 'server/app/reports/sales_book.ts'
const M = [
  ['ملفّ القائمة بلا رقم نشاط', K, 'open(ctx, route, { export: true }', 'open(ctx, route, {}', 'C'], ['شهرُ المصروفات في سطر السجلّ', K, 'log + month', 'log', 'C'], ['اسمُ مسار القائمة (الصلاحيّة)', K, 'open(ctx, route, {', "open(ctx, 'admin.reports.index', {", 'C'],
  ['ميزة الباقة لا تُفرض على الشاشة', H, 'if (opts.feature) await enforce(e, opts.feature)', '', 'R'], ['ميزة الباقة لا تُفرض داخل التصدير', K, 'if (FEATURE[key]) await enforce(e, FEATURE[key])', '', 'C'], ['التصدير المتقدّم بلا ميزة', K, 'const feature = openExport ? null : C.EXPORT_FEATURE', 'const feature = null', 'C'],
  ['تقرير الضريبة يُقفل مع غيره', K, 'const feature = openExport ? null : C.EXPORT_FEATURE', 'const feature = C.EXPORT_FEATURE', 'C'], ['قسم التقرير لا يُسأل عنه', K, 'if (!P.allows(e.user, section))', 'if (false)', 'R'], ['سجلّ النقل لكلّ من يدخل', K, 'if (!P.isOwner(e.user) && !P.may(e.user, C.STR.TRANSFER_VIEW_ALL))', 'if (false)', 'R'],
  ['ترتيب فحصَي سجلّ النقل في الشاشة', K, "if (key === 'transfers') seesAllTransfers(e) // قبل", 'mayRead(e, key) // قبل', 'R'], ['التصدير بلا رقم نشاط', H, "? 'missing'", '? null', 'C'], ['رقم نشاطٍ غير صالح', H, "? 'invalid'", '? null', 'C'], ['نشاطٌ آخر', H, "? 'stale'", '? null', 'C'],
  ['سطر السجلّ لا يُكتب', K, 'await logActivity(ctx, e, \'report\', `صدّر', 'void (`صدّر', 'C'], ['صاحبُ السطر', A, 'e.user.name,', "'x',", 'C'], ['كعكة التنزيل', K, "ctx.response.plainCookie('download_token', token", "ctx.response.plainCookie('download_tokem', token", 'C,CK'],
  ['الحساب من متجرٍ آخر يُقبل', K, 'from accounts where business_id = ${e.c.bid}', 'from accounts where business_id is not null', 'Q'], ['الفهرس يعرض ما لا يُفتح (صلاحيّة)', K, 'P.allows(e.user, r.section) &&', 'true &&', 'R'], ['الفهرس يعرض ما لا يُفتح (باقة)', K, '(!FEATURE[r.key] || on[FEATURE[r.key]])', 'true', 'R'],
  ['الملخّص يتجاهل الفرع المختار', K, 'await Sales.tillOf(e.c, e.session.current_branch)', 'await Sales.tillOf(e.c, null)', 'B'], ['عملة العرض تُتجاهل', K, 'e.session.display_currency ?? null', 'null', 'B'], ['سقف الشاشة يبقى على الملفّ', K, 'const c = { ...e.c, cap: null }', 'const c = { ...e.c, cap: 100 }', 'C'],
  ['الأقواسُ والأرقامُ العربيّة لا تُعالج كما في Laravel', H, 'const seen = requestAll({ method: \'GET\', query: parseStr(rawQuery(ctx)) })', 'const seen = parseStr(rawQuery(ctx))', 'N'], ['الرفضُ بلا JSON', H, 'return expectsJson(ctx)\n    ? json(ctx, status, { message })', 'return false\n    ? json(ctx, status, { message })', 'J'],
  // بوّابةُ الاشتراك (c2/seed_plans.php): كلُّ مصدرٍ من مصادر الميزة يُغفل وحده
  ['الإضافةُ السارية لا تُقرأ', H, 'features: async () => featureMap(shop)', 'features: async () => featureMap({ ...shop!, addons: [] })', 'PL'], ['الاتفاقُ الموقَّع لا يُقرأ في الخصائص', H, 'features: async () => featureMap(shop)', 'features: async () => featureMap({ ...shop!, agreement: null })', 'PL'],
  ['الاتفاقُ الموقَّع لا يُقرأ عند الباب', H, 'if (!featureAllowed(e.shop, key))', 'if (!featureAllowed({ ...e.shop, agreement: null }, key))', 'PL'], ['ما تشمله الباقة في السياسة الجديدة', H, 'features: async () => featureMap(shop)', 'features: async () => featureMap({ ...shop!, included: [] })', 'PL'],
  ['السياسةُ الجديدة تُعامل كالسابقة', H, 'features: async () => featureMap(shop)', "features: async () => featureMap({ ...shop!, business: { ...shop!.business, pricing_policy: 'legacy' } })", 'PL'], ['نصُّ الرفض بلا اسم الباقة', H, 'featureRefusal(e.c.locale, e.shop, key)', 'featureRefusal(e.c.locale, null, key)', 'PL'],
  ['علما الصندوق والبوتيك من ملفّ الإعداد لا من القاعدة', H, 'if (shop) K.UNPORTED_BUSINESS_FLAGS', 'if (false) K.UNPORTED_BUSINESS_FLAGS', 'PL'],
  // ورقةُ تقرير المبيعات
  ['سطرُ السجلّ لورقة المبيعات', K, "'صدّر تقرير المبيعات (Excel)'", "'صدّر تقرير المبيعات'", 'SX'], ['ورقةُ المبيعات بلا ميزة', K, 'const gate = { feature: C.SALES_EXPORT_FEATURE, export: true }', 'const gate = { export: true }', 'PX'], ['ورقةُ المبيعات بلا رقم نشاط', K, 'const gate = { feature: C.SALES_EXPORT_FEATURE, export: true }', 'const gate = { feature: C.SALES_EXPORT_FEATURE }', 'SX'], ['اسمُ الملفّ بلا يومه', K, "filename('sales-report', parts, 'xlsx')", "filename('sales-report', p.fileParts(), 'xlsx')", 'SX'],
  ['«=» تصير صيغة', B, "value[0] === '='", 'false', 'SX'], ['رقمُ التنسيق المدمج', B, 'BUILT_IN[x.format] ??', '', 'SX'], ['النمطُ غيرُ المستعمَل يبقى', B, 'i === 0 || used.has(i)', 'true', 'SX'], ['المدموجُ يُقاس عرضُه', B, "cell.value === '' || merged(row, col)", "cell.value === ''", 'SX'], ['الصفرُ البادئ يصير عددًا', B, 'NUMERIC.test(raw) && !padded', 'NUMERIC.test(raw)', 'SX'],
  ['الفترةُ الآتية تُكتب صفرًا', SB, 'if (value !== null) line([label, real(value)', 'line([label, real(value ?? 0)', 'SX'], ['وسائلُ الدفع تُنسب إلى البوتيك', SB, 'if (report.boutique === null)\n', 'if (true)\n', 'SX'],
  // تقاريرُ المنصّة (تُنسخ حيث C12 وحده)
  ['إيرادُ المنصّة من غير المدفوع', PR, "[Views.PAID]", "[Views.UNPAID]", 'PT'], ['المتاجرُ التجريبيّة تُعدّ', PR, 'from businesses b where ${Views.REAL}', 'from businesses b', 'PT'], ['الاشتراكاتُ كلُّها في ملخّص الباقات', PR, 'where s.status = $1', "where s.status <> $1 or true", 'PT'], ['بريدُ المتجر بدل بريد مالكه', PR, 'b.owner_email ?? b.email', 'b.email', 'PT'],
  ['حالةُ الشركة لا تُترجم', PR, 'x.__(str(b.status))', 'str(b.status)', 'PT'], ['مرشِّحاتُ الشركات تُهمل', PR, "${where.join(' and ')}", "${where.slice(0, 1).join(' and ')}", 'PT'], ['النسبةُ السنويّة', PR, 'monthly * 12', 'monthly * 11', 'PT'],
]
for (let i = M.length - 1; i >= 0; i--) if (!existsSync(resolve(POC, M[i][1]))) M.splice(i, 1)
const only = process.argv.includes('--check'), res = []
const sh = (c, args, env = {}) => spawnSync(c, args, { cwd: POC, encoding: 'utf8', env: { ...process.env, ...env }, timeout: 400000 })
const up = () => sh('bash', ['servers.sh', 'restart-node'], { PGOPTIONS: '-c enable_indexscan=off' })
for (const [name, f, from] of M) if (!readFileSync(resolve(POC, f), 'utf8').includes(from)) { console.log('STALE', name); res.push('stale') }
if (res.length) process.exit(2); if (only) { console.log(M.length, 'طفرة صالحة'); process.exit(0) }
const pick = process.argv.includes('--only') ? new RegExp(process.argv[process.argv.indexOf('--only') + 1]) : null // --only <نمط>: بعضُها باسمها
for (const [name, f, from, to, groups] of M.filter((m) => !pick || pick.test(m[0]))) {
  const file = resolve(POC, f), src = readFileSync(file, 'utf8')
  try { writeFileSync(file, src.replaceAll(from, to)); const boot = up(); const alive = /adonis 4\d\d|adonis 200/.test(boot.stdout); const r = sh('node', ['c2/http.mjs', '--quick', '--bail', `--groups=${groups}`]); const m = /failed=(\d+)/.exec(r.stdout); const why = (/✗?.*\[(\w+)\].*/.exec(r.stdout)?.[0] ?? '').slice(0, 220); res.push({ name, groups, why, booted: alive, killed: alive && r.status !== 0 && Number(m?.[1]) > 0 && !why.includes('وإلّا فالفحصُ لا يثبت شيئًا') /* سقوطُ فحص الفحص ليس قتلًا */, failed: Number(m?.[1] ?? -1) }) } finally { writeFileSync(file, src) }
  const x = res.at(-1); console.log(`${x.killed ? 'KILLED  ' : 'SURVIVED'} ${name} — ${x.failed} فحوص ساقطة (${groups})${x.booted ? '' : ' — لم يُقلع'}\n         ${x.why}`)
}
up(); writeFileSync(resolve(POC, 'results/c2/mutants-http.json'), JSON.stringify(res, null, 1)); const left = res.filter((r) => !r.killed).length
console.log(`\nC2-MUTANTS-HTTP total=${res.length} killed=${res.length - left} survived=${left}`); process.exit(left ? 1 : 0)
