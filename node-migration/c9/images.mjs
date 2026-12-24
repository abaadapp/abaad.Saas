// C9 — رفعُ صور المتجر والموقع إلى النظامين: الردُّ، والأبعادُ والنوعُ والألوانُ، والنسخُ المصغَّرة، وفهرسُ البصمات. البايتاتُ لا تتطابق (GD ⇄ libvips): يُسمح بفرق لونٍ متوسّطه ≤ 3 من 255.
//   node c9/images.mjs        يمحو ما كتبه من قرص المرجع
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { actor, L, N, OUT, POC, world } from './world.mjs'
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
    const jar = await actor(who), before = have(), body = new FormData(); body.append('image', new Blob([f.data]), 'x.jpg'); if (f.original) body.append('original', f.original)
    const r = await fetch(base + path, { method: 'POST', body, redirect: 'manual', headers: { Cookie: jar.ck(), 'X-XSRF-TOKEN': xsrf(jar), Referer: L + '/admin/website', Accept: json ? 'application/json' : 'text/html', ...(json ? {} : { 'X-Inertia': 'true' }) } })
    const text = await r.text(), made = [...have().keys()].filter((k) => !before.has(k)), main = made.find((k) => !/\\.w\\d+\\.webp$/.test(k)) ?? made.find((k) => !/\.w\d+\.webp$/.test(k)), stem = main?.split('/')[1]
    const shape = {}; for (const k of made) { const m = await sharp(`${PUB}/${k}`).metadata().catch(() => null); shape[k.split('/')[1].replace(stem, '«f»')] = m && [m.format, m.width, m.height, Boolean(m.exif)] }
    const row = index(bid)[`website/${main}`]
    return { status: r.status, body: json && r.status < 500 ? JSON.parse(text.replace(/\w{40}(?=\.)/, '«f»')) : null, shape, row: row && { ...row, at: 0, px: Boolean(row.px) }, main, made }
  }
  const load = (x) => writeFileSync(resolve(OUT, 'loadavg'), `${x} 0.1 0.1 1/100 1\n`), waiting = () => ['backlog', 'state'].map((f) => { try { return Object.entries(JSON.parse(readFileSync(`${VAR}/${f}.json`, 'utf8'))).map(([k, v]) => [k.replace(/\w{40}/, '«f»'), v.reason, v.attempts, v.status, v.skips]) } catch { return [] } })
  const pixels = async (a, b) => { const raw = (x) => sharp(x).ensureAlpha().raw().toBuffer(), [x, y] = [await raw(a), await raw(b)]; let s = 0, c = 0; for (let i = 0; i < x.length; i += 4) { if (x[i + 3] < 8 && y[i + 3] < 8) continue; for (let j = 0; j < 4; j++) s += Math.abs(x[i + j] - y[i + j]); c += 4 } return c ? s / c : 0 }
  for (const [who, path, json, bid, busy] of [['admin_e', '/admin/marketing/store/image', true, 5], ['admin_e', '/admin/marketing/store/image', false, 5], ['admin_a', '/admin/website/media', false, 1], ['admin_e', '/admin/marketing/store/image', true, 5, 'مشغول']]) for (const f of files) {
    load(busy ? 9 : 0.1)
    const out = []; for (const base of [L, N]) { clean(); if (f.same !== undefined) await side(base, who, path, files[f.same], json, bid); const r = await side(base, who, path, f, json, bid); r.wait = waiting(); r.bytes = r.made.map((k) => [k.replace(/\w{40}/, ''), readFileSync(`${PUB}/${k}`)]); out.push(r) }
    n++; const [a, b] = out, say = (what, x, y) => { if (JSON.stringify(x) !== JSON.stringify(y)) bad.push(`${path} ${f.name} ${what}: L=${JSON.stringify(x)} N=${JSON.stringify(y)}`) }
    say('الحالة', a.status, b.status); say('الردّ', a.body, b.body); codec(a, b); say('الملفّات', Object.entries(a.shape).sort(), Object.entries(b.shape).sort()); say('البصمة', a.row && Object.entries(a.row).sort(), b.row && Object.entries(b.row).sort()); say('الانتظار', a.wait, b.wait)
    if (JSON.stringify(Object.keys(a.shape).sort()) === JSON.stringify(Object.keys(b.shape).sort())) for (const [k, x] of a.bytes) { const y = b.bytes.find((z) => z[0] === k)?.[1]; if (y && a.shape['«f»' + k.split('/')[1]] ) { const d = await pixels(x, y).catch((e) => String(e)); if (!(d <= 3)) bad.push(`${path} ${f.name} ${k} لونٌ يختلف ${d}`) } }
  }
  clean(); load(0.1)
})
void createHash, writeFileSync
for (const x of bad.slice(0, 40)) console.log('  ✗ ' + x.slice(0, 420))
console.log(`${bad.length ? 'FAIL' : 'PASS'}  [c9] الصور — ${n} رفعًا، ${bad.length} فرقًا (و${margin} نسخةً حفظتها مكتبةٌ وتركتها الأخرى لقلّة الوفر)`)
process.exit(bad.length ? 1 : 0)
