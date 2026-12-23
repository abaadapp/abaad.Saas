// C1 — كائنات Rule: النصّ الذي تُسلسَل إليه في TypeScript هو نصُّها في Laravel، وشروطُ إغلاقاتها هي شروطها.   (--replay: من الناتج المحفوظ)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { POC, V, php } from './lib/codec.mjs'
const { Rule, DbRule, Conditional } = await V('rule.ts')
const X = [
  [`Rule::exists('a')`, () => Rule.exists('a')], [`Rule::exists('a', 'id')->where('b', 1)->whereNull('d')`, () => Rule.exists('a', 'id').where('b', 1).whereNull('d')], [`Rule::exists('a', 'id')->where('b', null)->whereNotNull('d')->whereNot('e', 'x"y')`, () => Rule.exists('a', 'id').where('b', null).whereNotNull('d').whereNot('e', 'x"y')],
  [`Rule::exists('a', 'id')->where('b', true)->where('c', false)->where('d', '')`, () => Rule.exists('a', 'id').where('b', true).where('c', false).where('d', '')],
  [`Rule::unique('u', 'email')`, () => Rule.unique('u', 'email')], [`Rule::unique('u')->ignore(5)`, () => Rule.unique('u').ignore(5)], [`Rule::unique('u', 'e')->ignore('a\\'b"c\\\\', 'uid')->withoutTrashed()`, () => Rule.unique('u', 'e').ignore('a\'b"c\\', 'uid').withoutTrashed()], [`Rule::unique('u', 'e')->ignore(null)`, () => Rule.unique('u', 'e').ignore(null)], [`Rule::unique('u', 'e')->ignore(0)->onlyTrashed()`, () => Rule.unique('u', 'e').ignore(0).onlyTrashed()], [`Rule::unique('u', 'e')->ignore('0')`, () => Rule.unique('u', 'e').ignore('0')], [`Rule::unique('u', 'e')->ignore('')`, () => Rule.unique('u', 'e').ignore('')], [`Rule::unique('u', 'e')->ignore(false)`, () => Rule.unique('u', 'e').ignore(false)],
  [`Rule::in(['a', 'b"c', 1, null, true, 1.5])`, () => Rule.in(['a', 'b"c', 1, null, true, 1.5])], [`Rule::notIn(['x,y'])`, () => Rule.notIn(['x,y'])], [`Rule::in([])`, () => Rule.in([])], [`Rule::requiredIf(true)`, () => Rule.requiredIf(true)], [`Rule::requiredIf(false)`, () => Rule.requiredIf(false)], [`Rule::requiredIf(fn () => true)`, () => Rule.requiredIf(() => true)], [`Rule::requiredIf(fn () => false)`, () => Rule.requiredIf(() => false)],
]
const Q = [
  [`fn ($q) => $q->whereNull('p')->orWhere('p', 7)`, (q) => q.whereNull('p').orWhere('p', 7)], [`fn ($q) => $q->where('a', '>', 1)->where('b', null)->where('c', '!=', null)`, (q) => q.where('a', '>', 1).where('b', null).where('c', '!=', null)], [`fn ($q) => $q->where(fn ($w) => $w->where('x', 1)->orWhereNull('y'))->orWhere(fn ($w) => $w->whereNotNull('z')->whereNotIn('k', [1]))->whereIn('m', [1, 2])`, (q) => q.where((w) => w.where('x', 1).orWhereNull('y')).orWhere((w) => w.whereNotNull('z').whereNotIn('k', [1])).whereIn('m', [1, 2])],
  [`fn ($q) => $q->where(fn ($w) => $w)`, (q) => q.where((w) => w)],
]
const f = resolve(POC, 'c1/results/rule_unit.json'); mkdirSync(resolve(POC, 'c1/results'), { recursive: true })
if (!process.argv.includes('--replay')) {
  const code = `require '${resolve(POC, 't4/boot.php')}'; use Illuminate\\Validation\\Rule; $w = function ($ws) use (&$w) { return array_map(fn ($x) => $x['type'] === 'Nested' ? ['n', $x['boolean'], $w($x['query']->wheres)] : [$x['type'], $x['boolean'], $x['column'], $x['operator'] ?? null, $x['value'] ?? $x['values'] ?? null], $ws); }; echo json_encode(['s' => [${X.map((x) => `(string) (${x[0]})`).join(',')}], 'q' => [${Q.map((x) => `$w((function () { $q = DB::table('t'); (${x[0]})($q); return $q->wheres; })())`).join(',')}]]);`
  writeFileSync(f, php(['-r', code]))
}
const L = JSON.parse(readFileSync(f, 'utf8')), T = { null: 'Null', notnull: 'NotNull', in: 'In', notin: 'NotIn', basic: 'Basic' }
const w = (l) => l.map((x) => (x.t === 'nested' ? ['n', x.b, w(x.w)] : [T[x.t], x.b, x.c, x.o ?? null, x.v ?? null]))
let bad = 0
const eq = (n, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) { bad++; console.log(`DIFF ${n}\n  php=${JSON.stringify(a)}\n  ts =${JSON.stringify(b)}`) } }
X.forEach(([n, g], i) => eq(n, L.s[i], String(g())))
Q.forEach(([n, g], i) => { const r = Rule.exists('t').where(g); eq(n, L.q[i], w(r.using[0])) })
const many = Rule.exists('t', 'c').where('m', [1, 2]).whereNot('n', [3])
eq('where مع مصفوفة', [[['In', 'and', 'm', null, [1, 2]]], [['NotIn', 'and', 'n', null, [3]]]], many.using.map(w))
eq('raw', ['unique:a,b', 'exists:a,b', 'unique', 1], [String(DbRule.raw('unique:a,b', [])), String(DbRule.raw('exists:a,b', [])), DbRule.raw('unique:a,b', []).kind, DbRule.raw('exists:a,b', [[]]).using.length])
eq('when', [true, 'x', []], (() => { const c = Rule.when(true, 'x'); return [c instanceof Conditional && c.condition, c.rules, c.otherwise] })())
console.log(`rule objects: ${X.length + Q.length + 3} حالة، ${bad} فرق`)
process.exit(bad ? 1 : 0)
