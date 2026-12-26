// C14 — طفراتُ قارئ الجداول: نسخةٌ مطفَّرة من server/app/products تُقارَن بنواتج Laravel المحفوظة (services.mjs --replay)، بلا خادم.   node c14/mutate_sheet.mjs [--check] [أرقامُ طفرات]
import { spawn } from 'node:child_process'
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { POC } from './lib.mjs'
const X = 'xlsx.ts', C = 'csv.ts', I = 'index.ts', V = 'cell.ts'
/** [الملفّ، النصّ (مرّةً واحدة فيه)، البديل، سببُ التكافؤ إن وُجد] */
const MUTANTS = [
  [I, 'bytes.length > MAX_BYTES', 'bytes.length >= MAX_BYTES'],
  [I, 'bytes.length > MAX_BYTES', 'false'],
  [I, 'if (e instanceof RangeError ||', 'if ('],
  [I, "code?.startsWith('Z_')", "code?.startsWith('Q_')"],
  [I, 'if (book) return', 'if (false) return'],
  [I, 'if (isXml2003(text))', 'if (false)'],
  [I, '(HTML_ENTITIES[k] ?? m)', 'm'],
  [I, 'if (bytes.length && !csvReadable', 'if (false && !csvReadable'],
  [I, "page === 1200 ? 'utf-16le' : ", ''],
  [I, 'd[7] & 1 ?', 'false ?'],
  [I, 'id === 0x85 && d[5] === 0', 'id === 0x85'],
  [I, "'table').map", "'sheet').map"],
  [I, "rows: '50,000'", "rows: '50000'"],
  [C, 'f === null || f === \'\' || !bounds.allow(row, column)', "f === null || f === ''"],
  [C, 'bounds.seen(row, column,', 'void (row, column,'],
  [C, 'if (bounds.broken) throw', 'if (false) throw'],
  [C, 'breaksParser(v)) throw', 'false) throw'],
  [C, "if (/^true$/i.test(v)) return true\n", ''],
  [C, "if (data.startsWith('\\xef\\xbb\\xbf'))", 'if (false)'],
  [C, 'if (median === 0) continue', ''],
  [X, "s !== '0' : s ===", "Number(s) !== 0 : s ==="],
  [X, "s === 'true' || s === 'TRUE'", "s.toLowerCase() === 'true'"],
  [X, "|| s === 'TRUE'", ''],
  [X, '> 16_384)) throw', '> 16_385)) throw'],
  [X, '> 16_384)) throw', '>= 16_384)) throw'],
  [X, 'Math.max(...span(attrs))', 'span(attrs)[1]'],
  [X, 'if (row > 0) {', 'if (true) {'],
  [X, "if (row === 0) throw new Unreadable('Row", "if (false) throw new Unreadable('Row"],
  [X, "at[2][0] === '0' ? (line[col - 1] ?? null) : v", 'v'],
  [X, "(line[col - 1] ?? null) : v", 'null : v'],
  [X, '/^([A-Z]{1,3})', '/^\\$?([A-Z]{1,3})'],
  [V, 'if (!code && !long &&', 'if (!long &&'],
  [V, 'if (!code && !long &&', 'if (!code &&'],
  [V, '.slice(0, 32767)', ''],
  [X, 'if (total > MAX_UNZIPPED)', 'if (false)'],
  [X, 'total += full', 'total = full'],
  [X, 'name.toLowerCase(), () =>', 'name, () =>'],
  [X, '(ENTITIES[k] ?? unknown(all))', '(ENTITIES[k] ?? all)'],
  [X, "?? missing('shared string')", "?? ''"],
  [X, "?? missing('worksheet part')", ''],
  [X, "v === '#VALUE!' && c.attrs.vm", "false && c.attrs.vm"],
  [X, "if (type === 'b') return v !== '' && v !== '0'\n", ''],
  [X, "!isNumericText(v) ? text(v)", "false ? text(v)"],
  [X, 'max === 16384 ? from : max', 'max'],
  [X, '|| on(a.hidden)', ''],
  [X, 'if (!cols.length || !rows.size) return 1', 'if (!cols.length) return 1'],
  [X, 'filter((i) => i > LIMITS.columns)', 'filter((i) => i > LIMITS.columns + 1)'],
  [X, 'for (const r of rows) if (!ask', 'for (const r of []) if (!ask'],
  [X, 'if (!ask(first, first > LIMITS.rows ? columns : far)) return width', ''],
  [X, "c.attrs.t === 's' ? undefined : child(c, 'f')", "child(c, 'f')"],
  [X, "(f.text !== '' || sharing)", "(f.text !== '')"],
  [X, ".replace(/_xlfn\\.|_xlws\\./g, '')", ''],
  [X, 'else if (allowed) formula = shift', 'else if (false) formula = shift'],
  [X, 'if (!allowed) continue', ''],
  [X, "if (formula !== null && (v === null || v === '')) {", 'if (false) {'],
  [X, "if (formula !== null && (v === null || v === '')) {", 'if (formula !== null) {'],
  [X, "'delete' : 'add'", "'add' : 'add'"],
  [X, 'bounds.seen(row - 1, col - 1, formula ??', 'bounds.seen(row - 1, col - 1, null ??'],
  [X, 'if (bounds.broken) throw', 'if (false) throw'],
  [X, 'tables.findLast((t) => t.formulas.size > 0) ??', ''],
  [X, 'if (width * height > 8_000_000) throw', 'if (false) throw', 'خانةٌ فارغة في آخر الجدول تُنفد ذاكرةَ PHP (500)، فلا ناتجَ يُقارَن: يُردّ الملفُّ في Node برسالته'],
  // الأنواعُ النادرة (C13)
  [X, "if (v !== null && isNumericText(v)) return toNumber(v)\n      if (type === 'd'", "if (type === 'd'"],
  [X, "if (type === 'd' && v) return serial(v)", "if (type === 'x' && v) return serial(v)"],
  [X, "if (type === 'f') return text(v ?? '')", "if (type === 'f') return text(v ?? 'x')"],
  [X, "if (type === 'null') return null", "if (type === 'null') return ''"],
  [X, "if (type !== '' && type !== 'n') throw new Unreadable(`Invalid datatype ${type}`)", ''],
  [X, 'book.sheets.map((s) => table(', 'book.sheets.slice(0, 1).map((s) => table('],
]
const src = resolve(POC, 'server/app/products'), at = (dir, f) => resolve(dir, 'support/sheet', f)
const loose = MUTANTS.filter(([f, from]) => readFileSync(at(src, f), 'utf8').split(from).length !== 2)
for (const [f, from] of loose) console.log('لا تطابق موضعًا واحدًا:', f, from)
if (loose.length || process.argv.includes('--check')) process.exit(loose.length ? 1 : 0)
const run = (dir) => new Promise((done) => { let out = ''; const p = spawn('node', [resolve(POC, 'c14/services.mjs'), '--replay'], { env: { ...process.env, C14_SRC: dir, C14_ONLY: 'sheets' } }); p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d)); p.on('close', (code) => done({ code, out })) })
if ((await run(src)).code !== 0) { console.log('FAIL  الأصلُ نفسه يختلف'); process.exit(1) }
const only = process.argv.slice(2).find((a) => /^[\d,]+$/.test(a))?.split(',').map(Number)
const queue = MUTANTS.map((m, i) => [m, i]).filter(([, i]) => !only || only.includes(i)), total = queue.length, alive = [], equal = []
await Promise.all(Array.from({ length: 4 }, async (_, w) => {
  const dir = resolve(POC, `server/app/.c14_mutant_${w}`)
  try {
    for (let next; (next = queue.shift());) {
      const [[f, from, to, why], i] = next
      rmSync(dir, { recursive: true, force: true }); cpSync(src, dir, { recursive: true })
      writeFileSync(at(dir, f), readFileSync(at(src, f), 'utf8').replace(from, () => to))
      const { code, out } = await run(dir)
      if (code === 0) (why ? equal : alive).push(from)
      console.log(`${code ? 'قُتلت' : why ? 'مكافئة' : '✗ نجت'}  ${i} ${f} «${from.slice(0, 70)}»⇒«${to.slice(0, 40)}» ${code ? (/✗.*/.exec(out)?.[0] ?? out.split('\n').find((l) => /Error/.test(l)) ?? '').slice(0, 110) : why ?? ''}`)
    }
  } finally { rmSync(dir, { recursive: true, force: true }) }
}))
console.log(`${alive.length ? 'FAIL' : 'PASS'}  [c14] طفرات قارئ الجداول — ${total}: قُتلت ${total - alive.length - equal.length}، ناجية ${alive.length}، مكافئة ${equal.length}`)
process.exit(alive.length ? 1 : 0)
