// C9 — رفعُ صور المتجر والموقع إلى النظامين: الردُّ، والأبعادُ والنوعُ والألوانُ، والنسخُ المصغَّرة، وفهرسُ البصمات. البايتاتُ لا تتطابق (GD ⇄ libvips): يُسمح بفرق لونٍ متوسّطه ≤ 3 من 255.
//   node c9/images.mjs [--mutants]    (الطفرات: كلُّ شرطٍ في store_image.ts وimage_size.ts يُقلب في الخادم الحيّ وتُعاد الحالاتُ نفسُها على Node وحده)        يمحو ما كتبه من قرص المرجع
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { actor, L, N, OUT, payload, POC, q, state, stub, world } from './world.mjs'
import { xsrf } from './runner.mjs'
let sharp; try { sharp = createRequire(resolve(POC, 'server/package.json'))('sharp') } catch { console.log('FAIL  [c9] الصور — الحزمة sharp غير مثبَّتة'); process.exit(1) }
const PUB = resolve(POC, 'laravel-ref/storage/app/public/website'), PRINT = resolve(POC, 'laravel-ref/storage/app/private/image-fingerprints'), dir = resolve(OUT, 'images'); mkdirSync(dir, { recursive: true })
// صورٌ يرسمها GD: تدرّجٌ وأشكال، ومعها اتّجاهاتُ EXIF
const draw = `$o=[];foreach(json_decode(file_get_contents('php://stdin'),true) as [$w,$h,$t,$a]){$i=imagecreatetruecolor($w,$h);imagealphablending($i,false);imagesavealpha($i,true);for($x=0;$x<$w;$x+=max(1,intdiv($w,64)))imagefilledrectangle($i,$x,0,$x+intdiv($w,64)+1,$h,imagecolorallocatealpha($i,(int)(255*$x/$w),120,(int)(255-255*$x/$w),$a?(int)(90*$x/$w):0));imagealphablending($i,true);imagefilledellipse($i,intdiv($w,3),intdiv($h,3),intdiv($w,4)+1,intdiv($h,4)+1,imagecolorallocate($i,20,200,60));if($t==='pal')imagetruecolortopalette($i,false,64);ob_start();match($t){'jpg'=>imagejpeg($i,null,90),'png','pal'=>imagepng($i),'webp'=>imagewebp($i,null,90),'gif'=>imagegif($i)};$o[]=base64_encode(ob_get_clean());}echo json_encode($o);`
const shapes = [[3000, 2000, 'jpg', 0], [1600, 1600, 'jpg', 0], [700, 500, 'jpg', 0], [300, 200, 'jpg', 0], [2700, 900, 'png', 1], [500, 500, 'png', 1], [800, 600, 'pal', 0], [2600, 1700, 'webp', 1], [900, 900, 'webp', 0], [320, 240, 'gif', 0], [40, 40, 'png', 0]]
const p = spawnSync('php', ['-r', draw], { input: JSON.stringify(shapes), encoding: 'utf8', maxBuffer: 1e9 }); if (p.status) throw new Error(p.stderr)
const files = JSON.parse(p.stdout).map((b, i) => ({ name: `${shapes[i].slice(0, 3).join('x')}`, data: Buffer.from(b, 'base64') }))
const exif = (j, o) => { const t = Buffer.alloc(26); t.write('MM', 0); t.writeUInt16BE(42, 2); t.writeUInt32BE(8, 4); t.writeUInt16BE(1, 8); t.writeUInt16BE(0x112, 10); t.writeUInt16BE(3, 12); t.writeUInt32BE(1, 14); t.writeUInt16BE(o, 18); const h = Buffer.from([0xff, 0xe1, 0, 0]); h.writeUInt16BE(34, 2); return Buffer.concat([j.subarray(0, 2), h, Buffer.from('Exif\0\0'), t, j.subarray(2)]) }
for (let o = 2; o <= 8; o++) files.push({ name: `اتّجاه ${o}`, data: exif(files[2].data, o) })
files.push({ name: 'نصّ', data: Buffer.from('ليس صورة') }, { name: 'مبتورة', data: files[0].data.subarray(0, 9000) }, { name: 'heic', data: Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypheic\0\0\0\0mif1heic'), Buffer.alloc(200)]) }, { name: 'فارغة', data: Buffer.alloc(0) }, { name: 'صورةٌ نصُّها SVG', data: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>') }, { name: 'الملفُّ نفسُه ثانيةً', data: files[2].data, same: 2 })
const VAR = resolve(POC, 'laravel-ref/storage/app/private/image-variants'), hadVar = existsSync(VAR)
const have = () => { const o = new Map(); for (const b of [1, 5]) if (existsSync(`${PUB}/${b}`)) for (const f of readdirSync(`${PUB}/${b}`)) o.set(`${b}/${f}`, 1); return o }
const bad = []; let n = 0, margin = 0
/** «تُحفظ ما وفّرت عُشرًا»: حجمُ الملفّ من المكتبة، فقد تحفظ إحداهما نسخةً وتتركها الأخرى **وتقول ذلك** في state.json. تُحصى ولا تُخفى */
const SIDE = { display: 2560, mid: 1280, thumb: 640 }
const codec = (a, b) => { const left = (r) => (r.wait[1][0]?.[4] ?? []).map((k) => `«f».w${SIDE[k]}.webp`); for (const [x, y] of [[a, b], [b, a]]) for (const k of left(y)) if (x.shape[k] && !y.shape[k]) { margin++; delete x.shape[k] } for (const r of [a, b]) r.wait[1] = r.wait[1].map(([k, ...v]) => [k, ...v.slice(0, 3)]); if (a.wait[1].length !== b.wait[1].length) a.wait[1] = b.wait[1] = [] }
await world(['admin_a', 'admin_e'], async () => {
  const start = have(), prints = existsSync(PRINT)
  const index = (b) => { try { return JSON.parse(readFileSync(`${PRINT}/${b}/index.json`, 'utf8')) } catch { return {} } }
  if (prints && Object.keys(index(5)).length) throw new Error('فهرسُ بصماتٍ سابقٌ في قرص المرجع: لا يُمحى ما لم أكتبه')
  const clean = () => { for (const f of have().keys()) if (!start.has(f)) rmSync(`${PUB}/${f}`); if (!prints) rmSync(PRINT, { recursive: true, force: true }); if (!hadVar) rmSync(VAR, { recursive: true, force: true }) }
  const side = async (base, who, path, f, json, bid) => {
    const jar = await actor(who), before = have(), body = new FormData(); if (!f.none) body.append('image', new Blob([f.data]), 'x.jpg'); if (f.original) body.append('original', f.original)
    const r = await fetch(base + path, { method: 'POST', body, redirect: 'manual', headers: { Cookie: jar.ck(), 'X-XSRF-TOKEN': xsrf(jar), Referer: L + '/admin/website', Accept: json ? 'application/json' : 'text/html', ...(json ? {} : { 'X-Inertia': 'true' }) } })
    const text = await r.text(), made = [...have().keys()].filter((k) => !before.has(k)), main = made.find((k) => !/\\.w\\d+\\.webp$/.test(k)) ?? made.find((k) => !/\.w\d+\.webp$/.test(k)), stem = main?.split('/')[1]
    const shape = {}; for (const k of made) { const m = await sharp(`${PUB}/${k}`).metadata().catch(() => null); shape[k.split('/')[1].replace(stem, '«f»')] = m && [m.format, m.width, m.height, Boolean(m.exif)] }
    const row = index(bid)[`website/${main}`]
    const p = json ? null : await payload(jar.sid), fl = p && JSON.stringify([p.toast, p.uploaded, p.uploaded_meta, p.errors, p._flash]).replace(/\w{40}(?=\.)/g, '«f»')
    return { status: r.status, raw: text, flash: fl, body: json && r.status < 500 ? JSON.parse(text.replace(/\w{40}(?=\.)/, '«f»')) : null, shape, row: row && { ...row, at: 0, px: Boolean(row.px) }, main, made }
  }
  const load = (x) => writeFileSync(resolve(OUT, 'loadavg'), `${x} 0.1 0.1 1/100 1\n`), waiting = () => ['backlog', 'state'].map((f) => { try { return Object.entries(JSON.parse(readFileSync(`${VAR}/${f}.json`, 'utf8'))).map(([k, v]) => [k.replace(/\w{40}/, '«f»'), v.reason, v.attempts, v.status, v.skips]) } catch { return [] } })
  const pixels = async (a, b) => { const raw = (x) => sharp(x).ensureAlpha().raw().toBuffer(), [x, y] = [await raw(a), await raw(b)]; let s = 0, c = 0; for (let i = 0; i < x.length; i += 4) { if (x[i + 3] < 8 && y[i + 3] < 8) continue; for (let j = 0; j < 4; j++) s += Math.abs(x[i + j] - y[i + j]); c += 4 } return c ? s / c : 0 }
  const mem = (kb) => writeFileSync(resolve(OUT, 'meminfo'), kb === null ? 'لا شيء\n' : `MemTotal: 16000000 kB\nMemAvailable:    ${kb} kB\n`)
  const S = ['admin_e', '/admin/marketing/store/image'], one = (name, f, o = {}) => ({ name: `▸ ${name}`, who: S[0], path: S[1], json: true, bid: 5, f, ...o })
  const png = async (w, h, o = {}, tint = 90) => sharp(Buffer.from(Array.from({ length: w * h * 4 }, (_, i) => (i % 4 === 3 ? 255 : (i * 7 + tint) % 251))), { raw: { width: w, height: h, channels: 4 } }).png(o).toBuffer()
  const small = { name: 's', data: await png(60, 40) }, again = { name: 's2', data: await png(60, 40, { compressionLevel: 0 }) }, other = { name: 'o', data: await png(60, 40, {}, 33) }, wide = { name: 'w', data: await png(80, 40, {}, 33) }, H = 'ab'.repeat(32), sha = (b) => createHash('sha256').update(b).digest('hex')
  const flat = (w, h, kind) => sharp({ create: { width: w, height: h, channels: 3, background: '#c08040' } })[kind]().toBuffer(), idx = () => `${PRINT}/5/index.json`, rows = () => JSON.parse(readFileSync(idx(), 'utf8')), put = (v) => writeFileSync(idx(), typeof v === 'string' ? v : JSON.stringify(v)), last = () => Object.keys(rows()).at(-1), pub = (x) => `${PUB}/${x.replace('website/', '')}`
  const EXTRA = [
    one('البكسلاتُ نفسُها بترميزٍ آخر', again, { first: [small] }), one('بكسلاتٌ أخرى بالمقاس نفسه', other, { first: [small] }),
    one('الأصلُ نفسُه والمقاسُ نفسُه', { ...other, original: H }, { first: [{ ...small, original: H }] }), one('الأصلُ نفسُه وعرضٌ آخر', { ...wide, original: H }, { first: [{ ...small, original: H }] }), one('الأصلُ نفسُه وارتفاعٌ آخر', { name: 'h', data: await png(60, 44, {}, 33), original: H }, { first: [{ ...small, original: H }] }), one('الأصلُ هو ملفٌّ رُفع', { ...other, original: sha(small.data) }, { first: [small] }), one('أصلٌ هو نفسُه', { ...small, original: sha(small.data) }), one('أصلٌ لا يصلح', { ...small, original: 'xyz' }),
    one('سبق الفهرس', small, { first: [small], then: () => rmSync(idx()) }), one('سبق الفهرسَ بحجمٍ آخر', other, { first: [small], then: () => rmSync(idx()) }), one('فهرسٌ مبتور', small, { first: [small], then: () => put('{bad') }), one('فهرسٌ قائمة', small, { first: [small], then: () => put('[1]') }), one('فهرسٌ نصّ', small, { first: [small], then: () => put('"x"') }),
    one('الملفُّ مُحي من القرص', small, { first: [small], then: () => rmSync(pub(last())) }), one('الملفُّ فارغ', small, { first: [small], then: () => writeFileSync(pub(last()), '') }), one('الملفُّ ليس صورة', small, { first: [small], then: () => writeFileSync(pub(last()), 'نصّ') }), one('بصمةٌ لمتجرٍ آخر', small, { first: [small], then: () => { const r = rows(), k = last(); put({ [k.replace('/5/', '/1/')]: r[k] }); rmSync(pub(k)) } }),
    one('بكسلاتٌ ثمّ الملفُّ نفسُه', again, { first: [small], then: () => { const r = rows(), k = last(); writeFileSync(pub(k.replace(/\/\w+\./, '/z.')), again.data); put({ ...r, [k.replace(/\/\w+\./, '/z.')]: { sha: sha(again.data), at: 1 } }) } }),
    one('مثلان: بأصله ثمّ ببايتاته', { ...other, original: H }, { first: [{ ...small, original: H }, { ...other }] }), one('للانتظار أفقٌ سابق', files[2], { set: () => { load(9); mkdirSync(VAR, { recursive: true }); writeFileSync(`${VAR}/horizon.json`, '{"since":5}') } }), one('jpeg بحشو', { name: 'j', data: Buffer.concat([files[3].data.subarray(0, 2), Buffer.from([0xff, 0xff]), files[3].data.subarray(2)]) }), one('jpeg بعلامةٍ بلا طول', { name: 'j', data: Buffer.concat([files[3].data.subarray(0, 2), Buffer.from([0xff, 0x01]), files[3].data.subarray(2)]) }), one('jpeg بعلامة RST', { name: 'j', data: Buffer.concat([files[3].data.subarray(0, 2), Buffer.from([0xff, 0xd0]), files[3].data.subarray(2)]) }), one('jpeg ببايتٍ شارد', { name: 'j', data: Buffer.concat([files[3].data.subarray(0, 2), Buffer.from([0x00]), files[3].data.subarray(2)]) }),
    one('ذاكرةٌ قليلة', files[2], { set: () => mem(1000) }), one('ذاكرةٌ لا تُقرأ', files[2], { set: () => mem(null) }), one('حِملٌ لا يُقرأ', files[2], { set: () => writeFileSync(resolve(OUT, 'loadavg'), 'x\n') }), one('موقوف', files[2], { set: () => q("insert into cache (key, value, expiration) values ('abad-pos-cache-images:halt', 's:3:\"now\";', 2147483647)") }), one('الطابورُ مزدحم', files[2], { set: () => q("insert into jobs (queue, payload, attempts, available_at, created_at) select 'default', '{}', 0, 1, 1 from generate_series(1, 21)") }), one('الطابورُ عند حدّه', files[2], { set: () => q("insert into jobs (queue, payload, attempts, available_at, created_at) select 'default', '{}', 0, 1, 1 from generate_series(1, 20)") }), one('مشغولٌ مرّتين', files[3], { first: [files[2]], set: () => load(9) }), one('قائمةُ انتظارٍ تالفة', files[2], { set: () => { load(9); mkdirSync(VAR, { recursive: true }); writeFileSync(`${VAR}/backlog.json`, '[1]') } }), one('قائمةُ انتظارٍ نصٌّ', files[2], { set: () => { load(9); mkdirSync(VAR, { recursive: true }); writeFileSync(`${VAR}/backlog.json`, '"x"') } }),
    one('avif', { name: 'avif', data: await flat(300, 200, 'avif') }), one('avif في الموقع المبنيّ', { name: 'avif', data: await flat(300, 200, 'avif') }, { who: 'admin_a', path: '/admin/website/media', json: false, bid: 1 }), one('avif مُدار', { name: 'avif', data: await sharp(await flat(64, 200, 'jpeg')).withMetadata({ orientation: 6 }).avif().toBuffer() }), one('avif مبتور', { name: 'avif', data: (await flat(300, 200, 'avif')).subarray(0, 120) }), one('فوق حدّ البكسلات', { name: '51', data: await flat(7300, 7000, 'png') }), one('فوق حدّ النسخ', { name: '25', data: await flat(5100, 5000, 'png') }), one('فوق حدّ البصمة مرّتين', { name: 'x', data: await sharp(await flat(2100, 2000, 'png')).png({ compressionLevel: 1 }).toBuffer() }, { first: [{ name: 'y', data: await flat(2100, 2000, 'png') }] }),
    ...(await Promise.all([[2560, 400], [2561, 400], [1536, 300], [1535, 300], [640, 300], [641, 300]].flatMap(([w, h]) => ['webp', 'jpeg'].map(async (k) => one(`${w}×${h} ${k}`, { name: 'n', data: await sharp(await png(w, h)).toFormat(k, { quality: 95 }).toBuffer() }))))), one('webp بلا فقد', { name: 'l', data: await sharp(await png(700, 300)).webp({ lossless: true }).toBuffer() }), one('jpeg متدرّج', { name: 'p', data: await sharp(await png(700, 300)).jpeg({ progressive: true }).toBuffer() }), one('بلا ملفّ', { name: '0', none: true }), one('webp مبتور الترويسة', { name: 'v', data: Buffer.concat([Buffer.from('RIFF\x20\0\0\0WEBPVP9 '), Buffer.alloc(40)]) }), one('heic بعلامة avif', { name: 'v', data: Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypheic\0\0\0\0avifmif1'), Buffer.alloc(200)]) }),
  ]
  const CASES = [['admin_e', '/admin/marketing/store/image', true, 5], ['admin_e', '/admin/marketing/store/image', false, 5], ['admin_a', '/admin/website/media', false, 1], ['admin_e', '/admin/marketing/store/image', true, 5, 'مشغول']].flatMap(([who, path, json, bid, busy]) => files.map((f) => ({ name: f.name, who, path, json, bid, f, first: f.same === undefined ? [] : [files[f.same]], set: () => load(busy ? 9 : 0.1), always: true }))).concat(EXTRA)
  const only = process.argv.includes('--only') ? new RegExp(process.argv[process.argv.indexOf('--only') + 1]) : /./
  const go = async (base, c) => {
    clean(); load(0.1); mem(8000000); await q("delete from jobs"); await q("delete from cache where key like '%images:halt'")
    if (c.always) c.set()
    for (const f of c.first ?? []) await side(base, c.who, c.path, f, c.json, c.bid)
    c.then?.(); if (!c.always) await c.set?.()
    const r = await side(base, c.who, c.path, c.f, c.json, c.bid); r.wait = waiting(); r.bytes = r.made.map((k) => [k.replace(/\w{40}/, ''), readFileSync(`${PUB}/${k}`)]); r.keys = Object.keys(index(c.bid)).length; r.nth = r.body?.url && Object.keys(index(c.bid)).findIndex((k) => r.raw.includes(k.split('/').at(-1))); r.horizon = (() => { try { const { since } = JSON.parse(readFileSync(`${VAR}/horizon.json`, 'utf8')); return since === 5 ? 5 : 'الآن' } catch { return null } })(); r.left = [...have().keys()].filter((k) => !start.has(k) && !/\.w\d+\.webp$/.test(k)).length; return r
  }
  if (process.argv.includes('--mutants')) {
    const { hunt, live } = await import('./mutlive.mjs'), t0 = Date.now()
    // الردُّ كاملًا ببصمة ما كُتب؛ الأسماءُ العشوائيّة والأوقاتُ خارجها
    const flatOf = (r) => ({ k: JSON.stringify([r.status, r.body, Object.entries(r.shape).sort(), r.row && Object.entries(r.row).sort(), r.wait, r.keys, r.left, r.nth, r.horizon, r.flash, r.bytes.map(([k, b]) => [k, sha(b)]).sort()]) })
    await state.createBaseline(); await stub([])
    await live(['website/store_image.ts', 'website/image_size.ts'], async (h) => {
      const r = await hunt(h, CASES.map((c) => ({ name: c.name, go: async () => flatOf(await go(N, c)) })), (a, b) => !a.broke && a.k === b.k, { limit: 9999, only: only.source === '.' ? '.' : only.source, note: (x, a, b) => console.log('  · ' + x + (a ? ` ${a.k.slice(0, 200)} ⇄ ${b.k.slice(0, 200)}` : '')) })
      writeFileSync(resolve(OUT, 'mutants_images.json'), JSON.stringify(r, null, 1)); for (const x of r.alive) console.log('  ✗ نجت: ' + x)
      console.log(`INFO  [c9] طفراتُ الصور — ${r.killed}/${r.hit} قُتلت · ${r.alive.length} نجت · ${r.missed.length} لم تُبلَغ · ${r.cases} حالة (${r.shaky} غيرُ ثابتة) · ${((Date.now() - t0) / 1000).toFixed(0)}ث`)
    })
    clean(); load(0.1); mem(8000000); return
  }
  for (const c of CASES) { if (!only.test(c.name)) continue; const { f, path } = c
    const out = []; for (const base of [L, N]) out.push(await go(base, c))
    n++; const [a, b] = out, say = (what, x, y) => { if (JSON.stringify(x) !== JSON.stringify(y)) bad.push(`${path} ${c.name} ${what}: L=${JSON.stringify(x)} N=${JSON.stringify(y)}`) }
    say('الحالة', a.status, b.status); say('الردّ', a.body, b.body); codec(a, b); say('الملفّات', Object.entries(a.shape).sort(), Object.entries(b.shape).sort()); say('البصمة', a.row && Object.entries(a.row).sort(), b.row && Object.entries(b.row).sort()); say('الانتظار', a.wait, b.wait); say('ما بقي', [a.keys, a.left, a.nth, a.horizon], [b.keys, b.left, b.nth, b.horizon]); say('الوميض', a.flash, b.flash)
    if (JSON.stringify(Object.keys(a.shape).sort()) === JSON.stringify(Object.keys(b.shape).sort())) for (const [k, x] of a.bytes) { const y = b.bytes.find((z) => z[0] === k)?.[1]; if (y && a.shape['«f»' + k.split('/')[1]] ) { const d = await pixels(x, y).catch((e) => String(e)); if (!(d <= 3)) bad.push(`${path} ${c.name} ${k} لونٌ يختلف ${d}`) } }
  }
  mem(8000000)
  clean(); load(0.1)
})
for (const x of bad.slice(0, 40)) console.log('  ✗ ' + x.slice(0, 420))
console.log(`${bad.length ? 'FAIL' : 'PASS'}  [c9] الصور — ${n} رفعًا، ${bad.length} فرقًا (و${margin} نسخةً حفظتها مكتبةٌ وتركتها الأخرى لقلّة الوفر)`)
process.exit(bad.length ? 1 : 0)
