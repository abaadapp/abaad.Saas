// T5A — اختبار الطفرات: عيبٌ صغيرٌ واحد في كود AdonisJS (رصيد الفرع بدل الإجماليّ، إسقاط استثناء الأمانة من القيمة، عتبة الحالة، قلب علامة الصلاحية، ترقيم ينقص صفحة،
// إسقاط مرشّح المستأجر، تجاهل اللغة، قلب اتّجاه الترتيب، إسقاط تطبيع البحث، تجاهل قفل الباقة …) ثمّ يُعاد تشغيل الخادم وتُشغَّل المجموعة المعنيّة فيجب أن تسقط.
// يعاد الملفّ بايتًا ببايت (try/finally وإشارتا SIGINT/SIGTERM) وتُفحص الشجرة بـgit diff في النهاية.
// الاستعمال: ABAAD_POC_DB=abaad_mig node t5a/mutate.mjs [--only id1,id2] [--out results/t5a-mutation.json]
import '../slot.mjs' // حارس الفتحة: ‎.slot‎ (يملأ ABAAD_POC_DB… ويرفض المخالِف)
import { readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'

const POC = resolve(import.meta.dirname, '..')
const REPO = resolve(POC, '..')
const APP = 'node-migration/server/app'
const env0 = { ...process.env, ABAAD_POC_DB: process.env.ABAAD_POC_DB ?? 'abaad_mig' }
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null
const outFile = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : resolve(POC, 'results/t5a-mutation.json')

// [المعرّف، الملفّ، ما يُستبدل (مرّةً واحدة بالضبط)، بديله، المجموعات، وصف العيب، وضع الترتيب]
const M = (id, file, find, repl, groups, what, sort = 'bytes') => ({ id, file: `${APP}/${file}`, find, repl, groups, what, sort })
const MUTANTS = [
  M('m01', 't5/shared.ts', 'const qty = here ? hereQty : total', 'const qty = total', ['I', 'T'], 'the branch quantity is replaced by the company total'),
  M('m02', 't5/shared.ts', 'status: here ? statusAt(tracked, hereQty, alert) : statusAt(tracked, total, alert),', 'status: statusAt(tracked, total, alert),', ['I', 'T'], 'the status ignores the branch balance'),
  M('m03', 't5/shared.ts', '((p.tracks_stock ?? true) && !p.boutique_id ? round3', '((p.tracks_stock ?? true) ? round3', ['I'], 'consigned (boutique) goods enter the stock value'),
  M('m04', 't5/shared.ts', '((p.tracks_stock ?? true) && !p.boutique_id ? round3', '(!p.boutique_id ? round3', ['I'], 'an untracked item gets a stock value'),
  M('m05', 't5/round.ts', 'qty <= 0 ? OUT : qty < alert ? LOW : OK', 'qty <= 0 ? OUT : qty <= alert ? LOW : OK', ['I', 'P'], 'wrong low-stock threshold (<= instead of <)'),
  M('m07', 'products/inventory.ts', "rows.slice((page - 1) * INVENTORY_PAGE, page * INVENTORY_PAGE)", "rows.slice((page - 1) * INVENTORY_PAGE + 1, page * INVENTORY_PAGE + 1)", ['I'], "inventory pagination is off by one"),
  M('m08', 't5/shared.ts', 'from products where business_id = $1 and deleted_at is null order by id", [bid])', 'from products where $1::int > 0 and deleted_at is null order by id", [bid])', ['I'], 'the tenant filter is dropped from the inventory query'),
  M('m09', 't5/shared.ts', "locale === 'en' && en !== null && en !== ''", "false && en !== null && en !== ''", ['I', 'P'], 'the locale is ignored for names (ln)'),
  M('m12', 't5/plan.ts', 'out[k] = allowedBy(plan, k)', 'out[k] = true', ['I'], 'plan feature gates are ignored (planFeatures)'),
  M('m13', 'controllers/t4_controller.ts', '...(planFeatures ? { translations: translations(locale) } : {}),', '...(planFeatures ? { translations: null } : {}),', ['I'], 'the English translation dictionary is not shared'),
  M('m15', 'products/inventory.ts', "loss: roundN(Math.abs(sum((n) => n < 0)), 3)", "loss: roundN(Math.abs(sum((n) => n > 0)), 3)", ['A'], "adjustments loss summary takes the gains"),
  M('m17', 'products/inventory.ts', "if (reason !== '' && reason !== '0') where +=", "if (false as boolean) where +=", ['A'], "the adjustments reason filter is dropped"),
  M('m19', 'products/inventory.ts', "let where = `a.business_id = $1${within}`", "let where = `$1::int > 0${within}`", ['A'], "the tenant filter is dropped from the adjustments query"),
  M('m20', 'products/inventory.ts', "boutiques: await boutiqueOptions(c.bid, c.shop.business, c.locale)", "boutiques: []", ['D'], "the addons screen of a shop with boutiques lists none"),
  M('m21', 't5/php.ts', ".sort((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)))", "", ['I'], 'the Inertia page url keeps the query keys unsorted'),
  M('m22', 't5/php.ts', "pairs.push(['page', String(p)])", "pairs.unshift(['page', String(p)])", ['I'], 'the page parameter is put first in pagination links'),
  M('m23', 'products/inventory.ts', "  await transaction(c, (tx) => ensureSystemAccounts(ledgerOn(c, tx), c.bid))\n", "", ['W'], "reading the adjustments no longer completes the chart of accounts"),
  M('m25', 'products/inventory.ts', "currentBranchId: here,", "currentBranchId: null,", ['I'], "the current branch id is not reported"),
  // ───── شاشات المنتج الثلاث (R) وحدود الرفع (G) ─────
  M('m27', 't5/product_view.ts', 'return { perFile: Math.min(perFile, batch), batch }', 'return { perFile: Math.max(perFile, batch), batch }', ['G'], 'galleryLimits: the per-file limit takes the wider of file and request limits'),
  M('m28', 't5/product_view.ts', 'const batch = Math.max(1, postKb - 512)', 'const batch = Math.max(1, postKb)', ['G'], 'galleryLimits: the 512 KB request overhead is not subtracted'),
  M('m29', 't5/product_view.ts', "case 'm': return n * 1024;", "case 'm': return n * 1000;", ['G'], 'iniKb: megabytes are read as 1000 KB'),
  M('m30', 't5/product_view.ts', 'if (id > 9223372036854775807n) return null', '', ['R'], 'an id above int64 reaches PostgreSQL (500 instead of 404)'),
  M('m31', 't5/product_view.ts', "where p.business_id = $1 and p.deleted_at is null and p.id = $2'", "where $1::int > 0 and p.deleted_at is null and p.id = $2'", ['R'], 'the tenant filter is dropped from the product lookup (another shop\'s product leaks)'),
  M('m32', 't5/product_view.ts', "where p.business_id = $1 and p.deleted_at is null and p.id = $2'", "where p.business_id = $1 and p.id = $2'", ['R'], 'a soft-deleted product is served'),
  M('m34', 't5/product_view.ts', "order by id desc limit 6", "order by id desc limit 7", ['R'], 'the product page shows 7 movements instead of 6'),
  M('m35', 't5/product_view.ts', "order by id desc limit 6", "order by id asc limit 6", ['R'], 'the movements are the oldest six, not the newest'),
  M('m36', 't5/product_view.ts', "and o.is_held = false and o.status <> $2\", [productId, K.ORDER_CANCELLED]", "and o.is_held = false and $2::text is not null\", [productId, K.ORDER_CANCELLED]", ['R'], 'cancelled orders count in total sales'),
  M('m38', 't5/product_view.ts', 'const chosen = cur.decimals', 'const chosen = 3', ['R'], 'money ignores the merchant-chosen decimals'),
  M('m39', 't5/product_view.ts', 'p.tax === null ? await vatRate(bid)', 'p.tax === null ? 0', ['R'], 'a product without its own tax rate gets 0 instead of the shop rate'),
  M('m40', 't5/product_view.ts', '.filter((a: any) => a.product_id === null || Number(a.product_id) === productId)', '.filter((a: any) => true)', ['R'], 'a product-private addon is offered with every product'),
  M('m41', 't5/product_view.ts', 'const legacy = rows.filter((id) => !selected.includes(id))', 'const legacy = rows', ['R'], 'the legacy addon list keeps range-selected addons'),
  M('m42', 't5/product_view.ts', 'inherited: Boolean(variant && r.variant_id === null)', 'inherited: false', ['R'], 'a variant recipe row inherited from the product is not flagged'),
  M('m43', 't5/product_view.ts', 'if (own.length) return own', 'if (false) return own', ['R'], 'a variant never uses its own recipe rows'),
  M('m47', 't5/product_view.ts', ": (await vatEnabled(bid)) ? tr(locale, 'مستحقُّ البوتيك", ": false ? tr(locale, 'مستحقُّ البوتيك", ['R'], 'the boutique-dues link ignores the shop VAT setting'),
  M('m48', 't5/product_view.ts', 'own_boutique: product.boutique_id !== null', 'own_boutique: false', ['R'], 'the boutique parts say the product is not a boutique item'),
  M('m49', 't5/product_view.ts', 'boutique: p.boutique_id !== null && !linkable,', 'boutique: p.boutique_id !== null,', ['R'], 'a boutique stock item is blocked even when dues linking is open'),
  M('m50', 't5/product_view.ts', "return cur.before ? symbol + ' ' + amount : amount + ' ' + symbol", "return amount + ' ' + symbol", ['R'], 'the currency symbol position choice is ignored'),
  M('m51', 't5/product_view.ts', "if (/^[0-9]+$/.test(raw)) return { kind: 'id', id: BigInt(raw) }", "if (/^[0-9a-z.\\- ]+$/.test(raw)) return { kind: 'id', id: BigInt(raw) }", ['R'], 'a non-decimal id is accepted instead of answering 501'),
  M('m54', 't5/product_view.ts', "const posDescription = !bool(p.description_pos_enabled, false) || !(active && posEnabled) ? null", "const posDescription = !bool(p.description_pos_enabled, false) ? null", ['R'], 'the POS description is shown for a product that is not sold at the POS'),
  M('m55', 't5/product_view.ts', 'if (needs.rowCount) throw new NotPorted', 'if (false) throw new NotPorted', ['R'], 'the Lexicon guard is dropped (English page for categories without an English name)'),
  M('m56', 't5/product_view.ts', "if (truthy(p.image) || (await db.query('select 1 from product_images", "if ((await db.query('select 1 from product_images", ['R'], 'a product with a main image is served (URLs cannot be reproduced)'),
  M('m57', 't5/product_view.ts', "(await db.query('select 1 from product_images where product_id = $1 limit 1', [p.id])).rowCount) throw", "false) throw", ['R'], 'a product with extra gallery images is served'),
  M('m59', 'products/inventory.ts', "reason: 'a.reason', delta:", "reason: 'a.number', delta:", ['A'], "sorting adjustments by reason sorts by number instead (the tie-group order check must see it)"),
  M('m58', 't5/product_view.ts', 'return Boolean(r.rows[0]?.old)', 'return false', ['R'], 'a shop created before the VAT default-off date reads VAT disabled when no setting exists'),
  M('m78', 't5/product_view.ts', "(product_id = $2 or (product_id is null and product_name = $3))", "(product_name = $3)", ['R'], 'product movements are matched by name again (#461): two products of the same name mix their history'),
  M('m79', 't5/product_view.ts', "(product_id = $2 or (product_id is null and product_name = $3))", "(product_id = $2)", ['R'], 'legacy movements without a product id are lost (#461)'),
]

const originals = new Map()
const restore = () => { for (const [file, buf] of originals) writeFileSync(resolve(REPO, file), buf) }
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { restore(); process.exit(130) })
process.on('exit', restore)
const sh = (cmd, args, opts = {}) => spawnSync(cmd, args, { cwd: POC, env: { ...env0, ...(opts.env ?? {}) }, encoding: 'utf8', timeout: opts.timeout ?? 600000, maxBuffer: 64 * 1024 * 1024 })
const restartNode = (sort) => sh('bash', ['servers.sh', 'restart-node'], { env: { T4_SESSION_OWNER: 'laravel', T5_SORT_ORDER: sort }, timeout: 120000 })
const healthy = async () => { for (let i = 0; i < 20; i++) { try { const r = await fetch(`http://127.0.0.1:${process.env.ABAAD_NODE_PORT ?? 3333}/admin/branches`, { redirect: 'manual', signal: AbortSignal.timeout(4000) }); if (r.status < 600) return true } catch {} await new Promise((r) => setTimeout(r, 1500)) } return false }

const dirty = sh('git', ['diff', '--quiet', '--', APP], { timeout: 20000 }); if (dirty.status !== 0) { console.error('server/app has uncommitted changes — commit first so the mutants can be restored from git'); process.exit(2) }
sh('php', ['t5/oracle.php']); sh('php', ['t5/seed.php'])
const results = []
try {
  for (const m of MUTANTS) {
    if (only && !only.includes(m.id)) continue
    const path = resolve(REPO, m.file); const src = readFileSync(path)
    originals.set(m.file, src)
    const text = src.toString('utf8'); const count = text.split(m.find).length - 1
    if (count !== 1) { results.push({ id: m.id, what: m.what, status: 'invalid', note: `target occurs ${count} times` }); console.log(m.id, 'INVALID (target ×' + count + ')'); originals.delete(m.file); continue }
    writeFileSync(path, text.replace(m.find, () => m.repl))
    let status = 'survived'; let by = null; const t = Date.now()
    try {
      // قاعدة أساس نظيفة لكلّ طفرة: بذور T5 من جديد ثمّ إعادة ما تغيّره فحوص R مؤقّتًا
      sh('php', ['t5/seed.php']); sh('bash', ['-c', 'source env.sh && psql -q -v ON_ERROR_STOP=0 -f t5a/reset.sql'])
      restartNode(m.sort)
      if (!(await healthy())) { status = 'invalid'; by = 'server did not boot' } else {
        for (const g of m.groups) {
          const r = sh('node', ['t5a/run.mjs'], { env: { T5A_GROUPS: g, MUTATE_FAILFAST: '1', T5A_OUT: 't5a-mutant.json', ...(m.sort === 'bytes' ? { T5_SORT_ORDER: 'bytes' } : {}) }, timeout: 900000 })
          const out = (r.stdout ?? '') + (r.stderr ?? '')
          const hit = /KILLED_BY (.*)/.exec(out)
          if (r.status === 3 && hit) { status = 'killed'; by = `${g}: ${hit[1].slice(0, 160)}`; break }
          if (r.error?.code === 'ETIMEDOUT') { status = 'killed'; by = `${g}: timeout (hang)`; break }
          const total = /TOTAL (\d+) PASS (\d+) FAIL (\d+)/.exec(out)
          if (total && Number(total[3]) > 0) { status = 'killed'; by = `${g}: ${total[3]} failed checks`; break }
          if (!total) { status = 'invalid'; by = `${g}: no summary (${out.slice(-200).replace(/\s+/g, ' ')})`; break }
        }
      }
    } finally { writeFileSync(path, src); originals.delete(m.file) }
    results.push({ id: m.id, file: m.file, what: m.what, groups: m.groups, status, by, seconds: Math.round((Date.now() - t) / 1000) })
    console.log(m.id, status.toUpperCase(), by ?? '', `(${Math.round((Date.now() - t) / 1000)}s)`)
    writeFileSync(outFile, JSON.stringify({ results }, null, 1))
  }
} finally {
  restore()
  try { restartNode('') } catch {}
}
const tally = (s) => results.filter((r) => r.status === s).length
const summary = { total: results.length, killed: tally('killed'), survived: tally('survived'), invalid: tally('invalid') }
writeFileSync(outFile, JSON.stringify({ summary, results }, null, 1))
console.log(JSON.stringify(summary))
const clean = sh('git', ['diff', '--exit-code', '--', APP], { timeout: 20000 })
if (clean.status !== 0) { console.error('TREE NOT CLEAN after mutation run!\n' + clean.stdout.slice(0, 500)); process.exit(4) }
console.log('git diff --exit-code -- ' + APP + ': clean')
process.exit(summary.survived || summary.invalid ? 1 : 0)
