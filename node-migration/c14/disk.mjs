// C14 — قرصُ الصور في الاختبار: صورٌ اصطناعيّة تُوضع قبل كلّ جانب، وما زاد أو زال بعدها، ثمّ يعود القرصُ كما كان قبل التشغيل.
// كلا النظامين على قرص Laravel المرجعيّ نفسه (laravel-ref/storage/app)، فالجانبان يتعاقبان عليه.
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, relative, resolve } from 'node:path'
import { OUT, POC } from './lib.mjs'

const ROOT = resolve(POC, 'laravel-ref/storage/app'), FIXTURES = resolve(OUT, 'fixtures')
/** المجلّداتُ التي يكتب فيها القسم */
const DIRS = ['public/products', 'public/website', 'private/image-fingerprints', 'private/image-variants', 'private/imports']
export const fixture = (name) => {
  if (!existsSync(resolve(FIXTURES, 'done')) || !existsSync(resolve(FIXTURES, name))) {
    mkdirSync(FIXTURES, { recursive: true })
    const p = spawnSync('php', [resolve(POC, 'c14/fixtures.php'), FIXTURES], { encoding: 'utf8' })
    if (p.status !== 0) throw new Error('fixtures: ' + p.stderr + p.stdout)
  }
  return resolve(FIXTURES, name)
}
const walk = (dir) => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(resolve(dir, e.name)) : [resolve(dir, e.name)])) : [])
const listing = () => new Map(DIRS.flatMap((d) => walk(resolve(ROOT, d))).map((f) => [relative(ROOT, f), readFileSync(f)]))
const original = listing()
/** يعيد القرص كما كان عند بدء التشغيل: يحذف ما أنشأته السيناريوهات وحدها ويردّ ما غيّرته */
export function restoreDisk() {
  for (const f of listing().keys()) if (!original.has(f)) unlinkSync(resolve(ROOT, f))
  for (const [f, bytes] of original) if (!existsSync(resolve(ROOT, f)) || !readFileSync(resolve(ROOT, f)).equals(bytes)) { mkdirSync(dirname(resolve(ROOT, f)), { recursive: true }); writeFileSync(resolve(ROOT, f), bytes) }
}
/** files: ‎{ 'public/products/a.webp': 'اسم صورةٍ من fixtures' }‎ أو نصٌّ يبدأ بـ«=» يُكتب كما هو */
export function prepareDisk(files = {}) {
  restoreDisk()
  for (const [to, from] of Object.entries(files)) {
    const full = resolve(ROOT, to); mkdirSync(dirname(full), { recursive: true })
    if (from.startsWith('=')) writeFileSync(full, from.slice(1)); else copyFileSync(fixture(from), full)
  }
  return listing()
}
const LOCK = /\/\.(lock|missed\.lock)[^/]*$/
const sha = (b) => createHash('sha256').update(b).digest('hex').slice(0, 16)
/** ما تبدّل: بأسماءٍ تُستر عشوائيّتُها، وحجمِ الملفّ وبصمته */
export function diskDelta(before, mask) {
  const now = listing(), name = (f) => mask(f)
  // ملفّاتُ JSON والادّعاء نصوصٌ فيها أسماءٌ عشوائيّة وأوقات: يُقارَن نصُّها بعد سترهما
  const text = (b) => mask(b.toString('utf8')).replace(/"(at|since)":(\d{10}|"[^"]+")/g, '"$1":«now»').replace(/^\d{10}$/, '«now»')
  const row = (f, b) => (/\.json$|claims\//.test(f) ? `${name(f)} ${text(b)}` : /website\/.*\.png$/.test(f) ? name(f) : `${name(f)} ${b.length} ${sha(b)}`) // PNG: طولُه من zlib؛ بكسلاتُه في services.mjs ونسخُه هنا
  return {
    added: [...now].filter(([f]) => !before.has(f) && !LOCK.test(f)).map(([f, b]) => row(f, b)).sort(),
    changed: [...now].filter(([f, b]) => before.has(f) && !before.get(f).equals(b)).map(([f, b]) => row(f, b)).sort(),
    removed: [...before.keys()].filter((f) => !now.has(f)).map(name).sort(),
  }
}
export const sizeOf = (f) => statSync(f).size
