// C10 — متّجهاتٌ دالّةً بدالّة مقابل PHP: دمجُ الجلسة، مفاتيحُ الحدّ، التقنيع، أسماءُ الملفّات، نافذةُ الصفحات، والتعميةُ وكلماتُ السرّ في الاتّجاهين
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { randomBytes } from 'node:crypto'
import { resolve } from 'node:path'
import '../slot.mjs'
const POC = resolve(import.meta.dirname, '..')
// مفتاحا نسخٍ للاختبار وحده: الجاري وسابقُه
const OLD = randomBytes(32).toString('base64'); process.env.BACKUP_ENCRYPTION_KEY = 'base64:' + randomBytes(32).toString('base64'); process.env.BACKUP_ENCRYPTION_PREVIOUS_KEYS = `junk, ${OLD}`
process.chdir(resolve(POC, 'server'))
// المصدرُ TypeScript يستورد ‎.js‎: يُحمَّل كما يحمّله خادمُ Adonis
await import(createRequire(resolve(POC, 'server/package.json')).resolve('@poppinss/ts-exec'))
const from = (f) => import(resolve(POC, 'server/app', f))
const { mergePayload } = await from('shell/store.ts'), { cleanKey } = await from('shell/rate_limiter.ts'), { maskEmail, normalizeEmail } = await from('shell/mask.ts'), { ascii, disposition } = await from('shell/download.ts'), { pageWindow } = await from('shell/paginator.ts'), { sessionHash } = await from('shell/till.ts')
const { permissionList } = await from('shell/permission_list.ts'), { phpJson } = await from('t5/php.ts')
const { encryptBackup, decryptBackup } = await from('shell/backup_cipher.ts')
const { encryptLaravelCookie, decryptLaravelCookie } = await from('t4/laravel_cookie.ts'), { appKey, db } = await from('t4/env.ts'), { checkPassword, hashPassword } = await from('settings/password.ts')
let seed = 20261223; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff), pick = (a) => a[Math.floor(rnd() * a.length)], some = (n, f) => Array.from({ length: Math.floor(rnd() * (n + 1)) }, f)
const CHARS = [...'abzABZ019 ._-+@/\\%"\'&<>()äéñßøŁžαβЖщ٠٥ابتثجحخدذرزسشصضطظعغفقكلمنهويىةءأإآؤئـًٌٍَُِّْ،؛؟«»–—…€'], text = (n) => some(n, () => pick(CHARS)).join('')
const jobs = []
const add = (f, a, mine) => jobs.push({ f, a, mine })
// الدمج: ثلاثُ نسخٍ من مفاتيح قليلة كي تتلاقى التعديلات
const KEYS = ['locale', 'toast', 'errors', 'url', 'x'], value = () => pick([1, 'ar', 'en', null, true, [], { a: 1 }, { a: 2, b: [1] }, 'نصّ/', 1.5])
const session = (b) => { const s = b ? structuredClone(b) : { _token: 't' }; for (const k of KEYS) { const r = rnd(); if (r < 0.25) s[k] = value(); else if (r < 0.4) delete s[k] } if (rnd() < 0.95) s._flash = { old: some(3, () => pick(KEYS)), new: some(2, () => pick(KEYS)) }; else delete s._flash; return s }
for (let i = 0; i < 4000; i++) { const b = session(), m = session(b), t = session(b), js = [b, m, t].map((x) => JSON.stringify(x)); if (i % 97 === 0) js[i % 3] = pick(['', 'null', '[]', '{', '"x"']); add('merge', js, () => mergePayload(...js)) }
for (let i = 0; i < 2000; i++) { const s = text(24); add('cleanKey', [s], () => cleanKey(s)); add('ascii', [s], () => ascii(s)); add('normalize', [s], () => normalizeEmail(s)); add('mask', [s], () => maskEmail(s)); if (!/[\\/]/.test(s) && ascii(s).replaceAll('%', '') !== '') add('disposition', [s], () => disposition(s)) }
for (const s of [null, '', ' ', 'a@b', '@b', 'اب@x', 'abc@d@e', '&eacute;', '&amp;', '&sup2;']) { add('mask', [s], () => maskEmail(s)); add('normalize', [s], () => normalizeEmail(s)); if (s !== null) add('cleanKey', [s], () => cleanKey(s)) }
for (const base of [null, [], ['products'], ['products', 'stock.adjust', 'أ/ب'], { a: 'x' }, 'products', 5, true, 0, '', '{x', '[', 'null', '"', ' ["a"] ']) for (let k = 0; k < 5; k++) { let v = base; for (let i = 0; i < k; i++) v = JSON.stringify(v); add('permissions', [v], () => { const l = permissionList(v); return [l, l && phpJson(l)] }) }
for (let last = 1; last <= 32; last++) for (let page = 1; page <= last + 2; page++) add('window', [page, last], () => pageWindow(page, last))
for (let i = 0; i < 200; i++) { const s = text(40); add('sessionHash', [s || 'x'], () => sessionHash(s || 'x')) }
for (let i = 0; i < 300; i++) { const v = text(200), n = pick(['abad-pos-session', 'XSRF-TOKEN', 'pos_device']); const raw = encryptLaravelCookie(n, v, appKey); add('decrypts', [n, raw], () => v) }
for (const p of ['password1', 'كلمةُ سرٍّ طويلة ١٢٣', 'x'.repeat(72), 'y'.repeat(90), '٨'.repeat(40), 'a b\tc', '$2y$12$']) { const h = await hashPassword(p); add('checks', [p, h], () => true) }
const back = [], enc = Array.from({ length: 300 }, () => text(120)), plain = ['password1', 'كلمةُ سرٍّ', 'zy' + 'z'.repeat(78)]
for (const v of enc) jobs.push({ f: 'encrypts', a: ['c', v], back: (r) => decryptLaravelCookie('c', r, appKey) === v && decryptLaravelCookie('d', r, appKey) === null })
for (const p of plain) jobs.push({ f: 'hashes', a: [p], back: async (h) => (await checkPassword(p, h)) && !(await checkPassword(p.slice(1), h)) })
for (const size of [0, 1, 15, 16, 1000, 1048576, 1048577, 2500000]) {
  const plain = randomBytes(size), sealed = encryptBackup(plain)
  add('bkOpens', [sealed.toString('base64')], () => plain.toString('base64'))
  jobs.push({ f: 'bkSeals', a: [plain.toString('base64')], back: (r) => decryptBackup(Buffer.from(r, 'base64')).equals(plain) })
}
const current = process.env.BACKUP_ENCRYPTION_KEY; process.env.BACKUP_ENCRYPTION_KEY = OLD
add('bkOpens', [encryptBackup(Buffer.from('بالمفتاح السابق')).toString('base64')], () => Buffer.from('بالمفتاح السابق').toString('base64')); process.env.BACKUP_ENCRYPTION_KEY = current
{ // عبثٌ بكلّ موضع: يُرفض عند النظامين
  const good = encryptBackup(Buffer.from('abc'))
  for (let i = 0; i < good.length; i += 3) { const b = Buffer.from(good); b[i] ^= 1; const refused = () => { try { decryptBackup(b); return false } catch { return true } }; jobs.push({ f: 'bkOpens', a: [b.toString('base64')], refused }) }
  jobs.push({ f: 'bkOpens', a: [good.subarray(0, 60).toString('base64')], refused: () => { try { decryptBackup(good.subarray(0, 60)); return false } catch { return true } } })
}
const php = spawnSync('php', [resolve(import.meta.dirname, 'vectors.php')], { input: jobs.map((j) => JSON.stringify({ f: j.f, a: j.a })).join('\n') + '\n', encoding: 'utf8', maxBuffer: 1 << 30 })
if (php.status !== 0) { console.log('FAIL vectors: php', php.stderr.slice(0, 800)); process.exit(1) }
const out = php.stdout.trim().split('\n').map((l) => JSON.parse(l)); let bad = 0; const count = {}
if (out.length !== jobs.length) { console.log(`FAIL vectors: ${out.length} من ${jobs.length}`); process.exit(1) }
for (const [i, j] of jobs.entries()) {
  count[j.f] ??= [0, 0]; count[j.f][0]++
  let ok, got; if (j.refused) ok = 'e' in out[i] && j.refused(); else if (j.back) ok = await j.back(out[i].r); else { got = j.mine(); ok = 'r' in out[i] && JSON.stringify(got) === JSON.stringify(out[i].r) }
  if (!ok) { count[j.f][1]++; if (bad++ < 12) console.log(`✗ ${j.f} ${JSON.stringify(j.a).slice(0, 300)}\n   PHP ${JSON.stringify(out[i]).slice(0, 300)}\n   TS  ${JSON.stringify(got)?.slice(0, 300)}`) }
}
for (const [f, [n, x]] of Object.entries(count)) console.log(`${x ? 'FAIL' : 'PASS'}  [vectors] ${f} ${n - x}/${n}`)
console.log(`vectors: ${jobs.length - bad}/${jobs.length}`); await db.end(); process.exit(bad ? 1 : 0)
