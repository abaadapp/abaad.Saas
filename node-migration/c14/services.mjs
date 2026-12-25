// C14 — الخدماتُ دالّةً دالّة أمام PHP نفسه (بلا خادم): قارئُ الجداول.   node c14/services.mjs [--replay]
import { createRequire } from 'node:module'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { OUT, POC } from './lib.mjs'
import { mulberry32 } from '../auto/fn-lib.mjs'
import { samples, zip } from '../c11/samples.mjs'
import { formats, ods, xls, xml2003 } from '../c11/samples_formats.mjs'
import { limits, xlsFormulas, xlsxFormulas } from '../c11/samples_limits.mjs'
await import(pathToFileURL(createRequire(resolve(POC, 'server/package.json')).resolve('@poppinss/ts-exec')).href)
// قارئُ C11 يصل إلى متحكّمٍ يقرأ مسارَ التطبيق عند الاستيراد: تطبيقٌ مُنشأٌ بلا إقلاع يكفيه
const { Ignitor } = await import(pathToFileURL(createRequire(resolve(POC, 'server/package.json')).resolve('@adonisjs/core')).href)
await new Ignitor(pathToFileURL(resolve(POC, 'server') + '/')).createApp('console').init()
const load = (file) => import(pathToFileURL(resolve(process.env.C14_SRC ?? resolve(POC, 'server/app/products'), file)).href)
const php = (script, ...args) => { const p = spawnSync('php', [resolve(POC, 'c14', script), ...args], { encoding: 'utf8', maxBuffer: 1 << 28 }); if (p.status !== 0) throw new Error(`${script}: ${p.stderr}${p.stdout}`.slice(0, 3000)); return p.stdout }
let failed = 0
/** أوّلُ موضعٍ يختلف */
const first = (a, b, path = '') => { if (a && b && typeof a === 'object' && typeof b === 'object') { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = first(a[k], b[k], `${path}.${k}`); if (d) return d } return null } return JSON.stringify(a) === JSON.stringify(b) ? null : `${path}: PHP=${JSON.stringify(a)?.slice(0, 200)} Node=${JSON.stringify(b)?.slice(0, 200)}` }
const report = (name, total, bad) => { for (const b of bad.slice(0, +(process.env.C14_SHOW ?? 8))) console.log('  ✗', JSON.stringify(b).slice(0, 900)); if (bad.length) failed++; console.log(`${bad.length ? 'FAIL' : 'PASS'}  ${name} — ${total} حالة، ${bad.length} مختلفة`) }

{
  const dir = resolve(OUT, 'sheets')
if (!process.argv.includes('--replay') || !existsSync(resolve(dir, 'expected.jsonl'))) {
    rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true })
    const MB10 = 10 * 1024 * 1024, big = (n) => Buffer.concat([Buffer.from('name,price\nx,1\n'), Buffer.alloc(n - 15, 32)])
    const row = '<table:table-row><table:table-cell office:value-type="string"><text:p>x</text:p></table:table-cell></table:table-row>', three = ['ورقة', 'Café', 'S & <3>']
    const named = [ods([row, row]), xls([[['x']], [['y']], [[1]]], { names: three }), xls([[['x']]], { old: true, names: ['Plain'] }), xls([[['x']]], { old: true, page: 1256, names: ['Plain'] }), xml2003('<Row><Cell><Data ss:Type="String">x</Data></Cell></Row>', '<Worksheet ss:Name="ثانية &amp; أخيرة"><Table/></Worksheet>')]
    // أعمدةٌ وُصفت بعد المئة، بصفوفٍ وبلاها، ومع خلايا بعيدة
    const wide = (cols, rows, far = 0) => patchCols(rows, far, cols)
    const patchCols = (rows, far, cols) => zip([['_rels/.rels', `<Relationships xmlns="${RELS}"><Relationship Id="r1" Type="${DOC}/officeDocument" Target="xl/workbook.xml"/></Relationships>`], ['[Content_Types].xml', '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>'], ['xl/workbook.xml', `<workbook xmlns="${MAIN}" xmlns:r="${DOC}"><sheets><sheet name="S" sheetId="1" r:id="a"/></sheets></workbook>`], ['xl/_rels/workbook.xml.rels', `<Relationships xmlns="${RELS}"><Relationship Id="a" Type="${DOC}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`],
      ['xl/worksheets/sheet1.xml', `<worksheet xmlns="${MAIN}"><cols>${cols}</cols><sheetData>${Array.from({ length: rows }, (_, i) => `<row r="${i + 1}"><c r="A${i + 1}"><v>${i}</v></c>${i ? '' : Array.from({ length: far }, (_x, k) => `<c r="DA${k + 1}"/>`).join('')}</row>`).join('')}</sheetData></worksheet>`]])
    const RELS = 'http://schemas.openxmlformats.org/package/2006/relationships', DOC = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
    const c = (min, max, extra = 'width="9"') => `<col min="${min}" max="${max}" ${extra}/>`
    const columns = [wide(c(4, 16384), 2), wide(c(4, 16384), 0), wide(c(4, 16384, ''), 1), wide(c(1, 150), 19), wide(c(1, 150), 20), wide(c(1, 100), 900), wide(c(101, 101), 998), wide(c(101, 101), 999), wide(c(101, 101), 1000), wide(c(101, 101), 990, 9), wide(c(101, 101), 990, 10), wide(c(1, 150, ''), 3), wide(c(1, 600), 1), wide(c(1, 601), 1), wide(c(1, 5) + c(3, 140, 'hidden="true"'), 5)]
    // العلامةُ المنطقيّة في وصف العمود: أيُّ عددٍ غير «0»، و‎true‎ و‎TRUE‎ وحدهما. وعمودٌ بعد آخر الأعمدة
    const flags = ['2', '0.0', ' 0', '0 ', '-1', '1e0', '00', '.0', '1', '0', '', 'on', 'True', 'TRUE', 'true', 'yes'].flatMap((v) => [wide(c(1, 5, `hidden="${v}"`), 2), wide(c(1, 5, `collapsed="${v}"`), 2)])
    const beyond = [[c(16385, 16385), 1], [c(16385, 16385), 0], [c(16385, 16385, ''), 1], [c(16385, 16385, 'hidden="0"'), 2], [c(16384, 16385), 1], [c(16380, 16390), 1], [c(1, 16385), 1], [c(1, 16385, ''), 1], [c(16385, 16385), 1000], [c(16385, 16385), 1001], [c(101, 1000) + c(16385, 16385), 1], [c(101, 1000) + c(16385, 16385), 2], [c(101, 1100) + c(16385, 16385), 1], [c(101, 1101) + c(16385, 16385), 1], [c(16385, 16385) + c(101, 1100), 1], [c(1, 3) + c(18000, 18000), 1], [c(16390, 16384), 1]].map(([x, n]) => wide(x, n))
    // بصفٍّ يُكتب كما هو، وأجزاءٌ زائدة، وجزءٌ يُفسد
    const raw = (inner, extra = []) => zip([['_rels/.rels', `<Relationships xmlns="${RELS}"><Relationship Id="r1" Type="${DOC}/officeDocument" Target="xl/workbook.xml"/></Relationships>`], ['xl/workbook.xml', `<workbook xmlns="${MAIN}" xmlns:r="${DOC}"><sheets><sheet name="S" sheetId="1" r:id="a"/></sheets></workbook>`], ['xl/_rels/workbook.xml.rels', `<Relationships xmlns="${RELS}"><Relationship Id="a" Type="${DOC}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`], ...extra, ['xl/worksheets/sheet1.xml', `<worksheet xmlns="${MAIN}"><sheetData><row r="1"><c r="A1"><v>1</v></c>${inner}</row></sheetData></worksheet>`]])
    const xlsx2 = (cells) => zip([['_rels/.rels', `<Relationships xmlns="${RELS}"><Relationship Id="r1" Type="${DOC}/officeDocument" Target="xl/workbook.xml"/></Relationships>`], ['xl/workbook.xml', `<workbook xmlns="${MAIN}" xmlns:r="${DOC}"><sheets>${cells.map((_, i) => `<sheet name="S${i}" sheetId="${i + 1}" r:id="a${i}"/>`).join('')}</sheets></workbook>`], ['xl/_rels/workbook.xml.rels', `<Relationships xmlns="${RELS}">${cells.map((_, i) => `<Relationship Id="a${i}" Type="${DOC}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}</Relationships>`], ...cells.map((x, i) => [`xl/worksheets/sheet${i + 1}.xml`, `<worksheet xmlns="${MAIN}"><sheetData><row>${x}</row></sheetData></worksheet>`])])
    const zeros = (mb) => Buffer.alloc(mb * 1024 * 1024), farCells = Array.from({ length: 1001 }, (_, k) => `<c r="DA${k + 1}"/>`).join('')
    const spoil = (b, change) => { const at = b.indexOf('xl/worksheets/sheet1.xml'), end = b.lastIndexOf('xl/worksheets/sheet1.xml'); change(b, at, end); return b }
    const chart = xls([[['x']], [['y']]]), second = (() => { for (let i = 0, n = 0; i < chart.length - 9; i++) if (chart[i] === 0x85 && chart[i + 1] === 0 && chart.toString('latin1', i + 12, i + 14) === 'S' + (n + 1) && ++n === 2) return i })()
    chart[second + 9] = 2 // ورقةُ رسمٍ لا بيانات
    const odd = [raw('', [['x1', zeros(201)]]), raw('', [['x1', zeros(110)], ['x2', zeros(95)]]), raw('', [['x1', zeros(100)], ['x2', zeros(99)]]), raw(farCells + '<c r="DA1002" t="n"><v>abc</v></c>'), raw('<c r="DA1" t="str"><f>A1</f><v> </v></c>'), raw('<c r="DA1" t="b"><f>A1</f><v>0</v></c>'),
      spoil(raw(''), (b, at) => b.fill(0xff, at + 24, at + 40)), spoil(raw(''), (b, _at, end) => b.writeUInt32LE(0x7fffffff, end - 4)), chart, Buffer.from('name,price\n"=A1,",1\n'), Buffer.from('name,price\n"=SUM(1,",1\n')]
    // الصفُّ صفر: عنوانٌ يقبله PhpSpreadsheet ولا يقرؤه في الجدول
    const zero = ['<c r="C0"><v>5</v></c>', '<c r="C0"/>', '<c r="CW0"><v>5</v></c>', '<c r="CW0"/>', '<c r="A0"><f>1+1</f><v>2</v></c>', '<c r="C0"><f>1+1</f></c>', '<c r="A0" t="n"><v>zz</v></c>', '<c r="A0" t="s"><v>9</v></c>', '<c r="XFE0"><v>5</v></c>', '<c r="$B$0"><v>5</v></c>', '<c r="A00"><v>5</v></c>', '<c r="B01"><v>5</v></c>', '<c r="B01"><v>5</v></c><c r="B1"><v>6</v></c>', '<c r="B1"><v>6</v></c><c r="B01"><v>5</v></c>', '<c r="B01"><f>1+1</f></c>', '<c r="B$1"><v>5</v></c>', '<c r="$B1"><v>5</v></c>', '<c r="CW01"><v>5</v></c>', '<c r="A00" t="str"><f>1+1</f><v></v></c>', '<c r="A0"><f t="shared" si="0" ref="A0:A3">B1+1</f><v>2</v></c><c r="A3"><f t="shared" si="0"/></c>'].map((x) => raw(x))
    zero.push(...['A0', 'C0', 'B0'].map((r) => xlsx2([`<c r="A1"><v>1</v></c>`, `<c r="${r}"><f>1+1</f><v>2</v></c>`])))
    const csv = ['=1+2', '=HYPERLINK("http://x","y")', '=cmd|\'/c calc\'!A1', '=SUM(A1:A2)', '=', '==', '+1+2', '-1+2', '@SUM(1)', '=وردة'].map((f) => Buffer.from(`name,price\n"${f.replaceAll('"', '""')}",1\n`))
    const extra = [big(MB10 - 1), big(MB10), big(MB10 + 1), ...csv, ...columns, ...odd, ...limits(), ...xlsxFormulas(mulberry32(11)), ...xlsFormulas(mulberry32(5)), ...formats(mulberry32(7)), ...samples(mulberry32(3)), ...named, ...zero, ...flags, ...beyond]
    extra.forEach((b, i) => writeFileSync(resolve(dir, `extra-${String(i).padStart(4, '0')}`), b))
    php('sheet_oracle.php', dir)
  }
  const { readSheet, LIMITS } = await load('support/sheet/index.js')
  const { str } = await import(pathToFileURL(resolve(POC, 'server/app/core/validation/php.js')).href)
  const show = (v) => (v === null ? null : typeof v === 'boolean' ? (v ? 'b1' : 'b0') : typeof v === 'string' ? 's' + v : 'n' + str(v))
  const bad = []; let n = 0, big = 0
  for (const line of readFileSync(resolve(dir, 'expected.jsonl'), 'utf8').trimEnd().split('\n')) {
    const { file, ...want } = JSON.parse(line); n++
    let got
    try { const s = readSheet(readFileSync(resolve(dir, file))); got = { sheets: s.sheets, rows: s.rows.map((r) => r.map(show)) } } catch (e) { got = e.constructor.name === 'TooLarge' ? { error: 'App\\Support\\SheetRefused', message: e.message.replace(':rows', LIMITS.rows).replace(':cols', LIMITS.cols) } : { error: e.constructor.name } }
    if (got.error === 'Unreadable' && want.error && !want.message) continue
    // عددٌ يبلغ 1e15 في xlsx/xls يحمله قارئُ C11 نصًّا بصورته في PHP، ولا يُستعمل إلّا نصًّا: يُعدّ ولا يُخفى
    const same = (x, y) => JSON.stringify(x) === JSON.stringify(y), loose = (rows) => rows?.map((r) => r.map((v) => (typeof v === 'string' && /^[ns]-?(\d+\.\d+E\+\d+|\d{16,})$/.test(v) ? v.slice(1) : v)))
    if (!same(want, got) && same({ ...want, rows: loose(want.rows) }, { ...got, rows: loose(got.rows) })) { big++; continue }
    if (JSON.stringify(want) !== JSON.stringify(got)) bad.push({ file, d: first(want, got) })
  }
  console.log(`  عددٌ كبير يعود نصًّا بصورته: ${big}`)
  report('[c14] قارئ الجداول', n, bad)
}
if (process.env.C14_ONLY === 'sheets') process.exit(failed ? 1 : 0)
{
  const dir = resolve(OUT, 'gd'), G = await load('support/gd.js'), { createHash } = await import('node:crypto'), sha1 = (b) => createHash('sha1').update(b).digest('hex')
  if (!process.argv.includes('--replay') || !existsSync(resolve(dir, 'expected.jsonl'))) php('gd_oracle.php', dir)
  const hash = (im) => `${im.w}x${im.h} ${sha1(Buffer.from(im.px.buffer))}`, bad = []; let n = 0
  for (const line of readFileSync(resolve(dir, 'expected.jsonl'), 'utf8').trimEnd().split('\n')) {
    const { file, info, ...want } = JSON.parse(line), bytes = readFileSync(resolve(dir, file)); n++
    let im = await G.read(bytes, { jpg: 'jpeg', png: 'png', webp: 'webp' }[file.split('.')[1]])
    const got = { orientation: G.orientation(bytes), read: im !== null }
    if (im) {
      if (file.endsWith('.jpg')) im = G.oriented(im, got.orientation)
      got.px = im.w * im.h > 4e6 ? null : await G.fingerprint(im)
      im = await G.fitted(im, 1600); got.fitted = hash(im); got.webp = sha1(await G.webp(im, 80)); if (file.endsWith('.jpg')) got.jpeg = sha1(await G.jpeg(im, 88)); got.png = hash(await G.read(await G.png7(im), 'png'))
      const small = await G.fitted(im, 640); got.small = hash(small); got.thumb = sha1(await G.webp(small, 75))
    }
    const off = Object.keys({ ...want, ...got }).filter((k) => want[k] !== got[k])
    if (off.length) bad.push({ file, info, off, want: want[off[0]], got: got[off[0]] })
  }
  report('[c14] صور GD', n, bad)
}
{
  // ‏xxh128: كلُّ طولٍ قصير وحدودُ الكتل، مقابل hash('xxh128') في PHP
  const { xxh128 } = await load('support/xxh128.js'), { createHash } = await import('node:crypto'), lengths = [...Array(400).keys()].map((i) => i + 17).concat([511, 512, 513, 1023, 1024, 1025, 1088, 1089, 2047, 2048, 2049, 65536, 100003, 1048577, 5000000])
  const file = resolve(OUT, 'xxh.bin'); let seed = Buffer.from('c14'), parts = []
  for (let i = 0; i < 156251; i++) parts.push((seed = createHash('sha256').update(seed).digest()))
  const all = Buffer.concat(parts); (await import('node:fs')).writeFileSync(file, all)
  const p = spawnSync('php', ['-r', '$b = file_get_contents($argv[1]); foreach (json_decode($argv[2]) as $n) echo hash("xxh128", substr($b, 0, $n)), "\\n";', file, JSON.stringify(lengths)], { encoding: 'utf8' }), want = p.stdout.trim().split('\n')
  report('[c14] xxh128', lengths.length, lengths.map((n, i) => ({ n, want: want[i], got: xxh128(all.subarray(0, n)) })).filter((r) => r.want !== r.got))
}
{
  const { SHOPS, POLICIES_AVAILABLE } = await load('support/constants.js')
  const want = JSON.parse(php('constants_oracle.php', ...Object.keys(POLICIES_AVAILABLE))), got = { SHOPS, POLICIES: POLICIES_AVAILABLE }
  report('[c14] الثوابتُ والسياسات', 1, JSON.stringify(want) === JSON.stringify(got) ? [] : [{ want, got }])
}
process.exit(failed ? 1 : 0)
