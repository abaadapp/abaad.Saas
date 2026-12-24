// C1 — واجهة المحرّك في TypeScript: ما لا نظير له في متّجهات Laravel (أشكال المدخل في JS، الخطّافات، الأخطاء الصريحة)
import { V } from './lib/codec.mjs'
const { Validator, ValidationException, MessageBag, RULES } = await V('validator.ts'), { Rule, DbRule } = await V('rule.ts'), { Password } = await V('password.ts'), { UploadedFile } = await V('files.ts'), { PhpArray } = await V('php.ts'), { trans } = await V('translator.ts')
const o = { locale: 'en' }
let bad = 0, n = 0
const eq = (name, got, want) => { n++; if (JSON.stringify(got) !== JSON.stringify(want)) { bad++; console.log(`DIFF ${name}\n  got =${JSON.stringify(got)}\n  want=${JSON.stringify(want)}`) } }
const run = async (d, r, m, a, prep = (v) => v) => { try { return await prep(new Validator(d, r, m, a, o)).validate() } catch (e) { return e instanceof ValidationException ? e.errors : `${e.name}: ${e.message}`.slice(0, 90) } }
// القواعد: كائن، وMap، وأزواج — والبيانات كائن JS أو PhpArray
const want = { a: ['The a field is required.'], b: ['The b field must be an integer.'] }
eq('object', await run({ b: 'x' }, { a: 'required', b: ['integer'] }), want)
eq('map', await run({ b: 'x' }, new Map([['a', 'required'], ['b', ['integer']]])), want)
eq('pairs', await run(PhpArray.of([['b', 'x']]), [['a', 'required'], ['b', 'integer']]), want)
eq('maps for messages', await run({}, { a: 'required' }, new Map([['a.required', 'M :attribute']]), new Map([['a', 'A']])), { a: ['M A'] })
eq('validated is plain JS', await run({ a: { b: [1, 2.5, null] }, z: 1, u: undefined }, { a: 'array', 'a.b.*': 'nullable', u: 'nullable' }), { u: null, a: { b: [1, 2.5, null] } })
// Rule.when قاعدةً كاملة للحقل، ودالّةً تقرأ البيانات، وبفرعيها
eq('when spec', await run({ t: 'x' }, { a: Rule.when((d) => d.t === 'x', 'required|integer'), b: Rule.when(false, 'required', ['nullable']), c: ['nullable', Rule.when((d) => d.t !== 'x', ['required'], 'required')] }), { a: ['The a field is required.'], c: ['The c field is required.'] })
eq('when spec empty', await run({ t: 'x' }, { a: Rule.when(false, 'required') }), {})
// الإغلاق يستقبل قيمة JS عاديّة، ويجوز أن يكون غير متزامن
const seen = []
eq('closure', await run({ a: [1, { b: 2 }], n: 5 }, { a: async (k, v, fail) => { seen.push([k, v, Array.isArray(v)]); await null; fail('no') }, n: (k, v) => { seen.push([k, v, typeof v]) } }), { a: ['no'] })
eq('closure args', seen, [['a', [1, { b: 2 }], true], ['n', 5, 'number']])
// after وaddFailure والإيقاف عند أوّل فشل
eq('after', await run({ a: 'x' }, { a: 'string' }, {}, {}, (v) => v.after((x) => { x.messages.add('z', 'late'); x.addFailure('a', 'Integer') })), { z: ['late'], a: ['The a field must be an integer.'] })
eq('stop', await run({}, { a: 'required', b: 'required' }, {}, {}, (v) => v.stopOnFirstFailure()), { a: ['The a field is required.'] })
eq('stop off', await run({}, { a: 'required', b: 'required' }, {}, {}, (v) => v.stopOnFirstFailure(false)), { a: ['The a field is required.'], b: ['The b field is required.'] })
eq('stop none failed', await run({ a: 1, b: 2 }, { a: 'required', b: 'required' }, {}, {}, (v) => v.stopOnFirstFailure()), { a: 1, b: 2 })
// الاستثناء
const e = ValidationException.withMessages({ a: 'x', b: ['y', 'z', 'y'] }, 'ar')
eq('withMessages', [e.errors, e.message, e.status, e.errorBag, e.redirectTo], [{ a: ['x'], b: ['y', 'z'] }, 'x (and 2 more errors)', 422, 'default', null])
eq('one error', ValidationException.withMessages({ a: 'x' }, 'ar').message, 'x'); eq('no errors', ValidationException.withMessages({}, 'ar').message, 'The given data was invalid.')
eq('two', ValidationException.withMessages({ a: 'x', b: 'y' }, 'en').message, 'x (and 1 more error)')
const bag = new MessageBag(); eq('bag', [bag.isEmpty(), bag.has('a'), (bag.add('a', ''), bag.has('a')), (bag.add('b', 'q'), bag.has('b')), bag.all()], [true, false, false, true, ['', 'q']])
// __() ببدائلها: الأطول أوّلًا ومرّةً واحدة
eq('trans', [trans('ar', 'a :name :names :Name :NAME', { name: 'x:names', names: 'y' }), trans('en', 'لا مفتاح كهذا :n', { n: null }), trans('ar', 'k')], ['a x:names y X:names X:NAMES', 'لا مفتاح كهذا ', 'k'])
// أخطاءٌ صريحة لا نتائج مخترعة
const boom = async (name, r, d, part, m) => { const x = await run(d ?? { a: '1' }, r, m); eq(name, typeof x === 'string' && x.includes(part), true) }
await boom('unported', { a: 'ip' }, null, 'غير منقولة'); await boom('unknown', { a: 'nope' }, null, 'does not exist'); await boom('no db', { a: 'exists:x,id' }, null, 'opt.db'); await boom('no password', { a: 'current_password' }, null, 'تحتاج'); await boom('email dns', { a: 'email:dns' }, null, 'غير منقول')
await boom('null rule', { a: [null] }, null, 'Passing null'); await boom('undefined rule', { a: [undefined] }, null, 'Passing null'); await boom('nested when', { a: Rule.when(true, [Rule.when(true, 'string')]) }, null, 'متداخلة'); await boom('unported absent', { b: 'ip' }, null, 'غير منقولة'); eq('unknown absent', await run({}, { b: 'nope' }), {}); await boom('uuid version', { a: 'uuid:4' }, null, 'غير منقولة'); await boom('svg dimensions', { a: 'dimensions:width=1' }, { a: new UploadedFile({ name: 'a.svg', bytes: Buffer.from('<svg xmlns="x"/>') }) }, 'SVG'); await boom('array message', { a: 'integer' }, { a: 'x' }, 'not a string', { 'a.integer': { q: 1 } }); eq('connection', await (async () => { try { await new Validator({ a: 1 }, { a: 'exists:c.t,id' }, {}, {}, { ...o, db: { query: async () => ({ rows: [{ aggregate: 1 }] }) } }).validate() } catch (e) { return e.message.includes('مسمّى') } })(), true)
await boom('where operator', { a: Rule.exists('t', 'id').where((q) => q.where('x', 'regexp', 1)) }, null, 'opt.db'); eq('where operator', await (async () => { try { await new Validator({ a: 1 }, { a: Rule.exists('t', 'id').where((q) => q.where('x', '; drop', 1)) }, {}, {}, { ...o, db: { query: async () => ({ rows: [{ aggregate: 1 }] }) } }).validate(); return 'ran' } catch (e) { return e.message } })(), 'where operator ; drop')
// الاستعلام مصدرُ GET، والجسم مصدرُ غيره، وJSON مصدرٌ في الحالين
const { requestAll } = await V('normalise.ts'), kv = (q) => PhpArray.of(Object.entries(q)), all = (r) => [...requestAll({ query: kv({ a: 'q', b: ' ' }), body: kv({ a: 'b', c: '٣' }), ...r }).entries()]
eq('source GET', all({ method: 'GET' }), [['a', 'q'], ['b', null]]); eq('source HEAD', all({ method: 'head' }), [['a', 'q'], ['b', null]]); eq('source GET json', all({ method: 'GET', json: true }), [['a', 'b'], ['c', '3'], ['b', null]]); eq('source POST', all({ method: 'POST' }), [['a', 'b'], ['c', '3'], ['b', null]])
// Password: صلاحيّة الغائب والفارغ
eq('password absent', await run({}, { p: Password.min(8) }), {}); eq('password nullable', await run({ p: null }, { p: ['nullable', Password.min(8)] }), { p: null }); eq('password min 0', await run({ p: '' }, { p: ['required', Password.min(0)] }), { p: ['The p field is required.'] })
eq('password rules', await run({ p: 'abcd' }, { p: Password.min(1).rules(['in:zzz']) }), { p: ['The selected p is invalid.'] })
// الملفّ
const f = new UploadedFile({ name: 'C:\\x\\a.tar.GZ', bytes: Buffer.from('hello') }), g = new UploadedFile({ name: 'noext', path: '', error: 1 })
eq('file', [f.name, f.clientExtension(), f.size(), f.isValid(), f.hasPath(), f.mimeType(), f.guessExtension(), g.clientExtension(), g.isValid(), g.hasPath(), g.size(), f.clientMime, f.bytes().toString()], ['a.tar.GZ', 'GZ', 5, true, true, null, null, '', false, false, 0, 'application/octet-stream', 'hello'])
const png = (n) => { const b = Buffer.alloc(n); b.write('\x89PNG\r\n\x1a\n\0\0\0\rIHDR', 'latin1'); return new UploadedFile({ name: 'a.png', bytes: b }) }, { automationImage } = await V('app_rules.ts')
const { fromBytes, toBytes, toJs, fromJs, PhpFloat, float, jsonEncode, strlen: slen, mbStrlen: mlen } = await V('php.ts')
for (const c of ['\x7f', '\x80', '\u07ff', '\u0800', '\uffff', '\ufeff', '\u{10000}', '\u{10ffff}']) { const b = Buffer.concat([Buffer.from([0xff]), Buffer.from(c)]); eq(`bytes ${escape(c)}`, [fromBytes(b) === '\udcff' + c, toBytes(fromBytes(b)).equals(b), fromBytes(Buffer.from(c)) === c, mlen('\udcff' + c)], [true, true, true, 2]) }
for (const b of [[0xc0, 0x80], [0xc1, 0xbf], [0xed, 0xa0, 0x80], [0xf4, 0x90, 0x80, 0x80], [0xf5, 0x80, 0x80, 0x80], [0xe0, 0x80, 0x80], [0xc2], [0xe1, 0x80], [0xf1, 0x80, 0x80]]) eq(`bad bytes ${b}`, [[...toBytes(fromBytes(Buffer.from(b)))], slen(fromBytes(Buffer.from(b))), [...fromBytes(Buffer.from(b))].length], [b, b.length, b.length])
class Own { a = 1 }
const own = new Own(), back = toJs(PhpArray.of([['__proto__', 1], ['b', float(2)], ['c', PhpArray.list([PhpArray.of([[1, 'x']])])]]))
eq('fromJs', [fromJs(new Map([['a', [1]]])).get('a').values(), fromJs(Infinity) instanceof PhpFloat, fromJs(1.5), fromJs(own) === own, fromJs(Object.assign(Object.create(null), { q: 1 })).get('q'), fromJs(undefined), fromJs({ a: { b: 1 } }).get('a').get('b'), float(NaN) instanceof PhpFloat, float(0.5)], [[1], true, 1.5, true, 1, null, 1, true, 0.5])
back.b = 5; delete back.c[0][1]
eq('jsonEncode JS', [jsonEncode([1, { a: [2.5] }, null]), jsonEncode(new Map([['b', 1], ['a', undefined]])), jsonEncode(new Map([[0, 'x']]))], ['[1,{"a":[2.5]},null]', '{"b":1,"a":null}', '["x"]'])
eq('toJs', [JSON.stringify(back), toJs(new PhpFloat(3)), toJs(new PhpArray())], ['{"__proto__":1,"b":5,"c":[{}]}', 3, []])
eq('automationImage 5MB', [5120 * 1024, 5120 * 1024 + 1].map((k) => { let m = 0; automationImage('a', png(k), () => { m++ }, { locale: 'ar' }); return m }), [0, 1])
eq('extension', ['.png', 'a.', 'a', 'a.b.C'].map((name) => new UploadedFile({ name, path: '' }).clientExtension()), ['png', '', '', 'C'])
eq('DbRule kinds', [Rule.exists('a').kind, Rule.unique('a').kind, Rule.exists('a') instanceof DbRule, typeof RULES.Required], ['exists', 'unique', true, 'function'])
console.log(`api: ${n} فحصًا، ${bad} فرق`)
process.exit(bad ? 1 : 0)
