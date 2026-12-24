// C16 (عن c15/lint.mjs) — كلُّ دالّةِ كائنٍ يناديها المولَّد لها تعريفٌ في المكتبة أو في صنفٍ مولَّد؛ فلا يُكتشف اسمٌ ناقصٌ عند أوّل ورقةٍ تبلغه
import './ts.mjs'
import { readdirSync, readFileSync } from 'node:fs'
const G = import.meta.dirname + '/../server/app/t11/gen/', rt = await import('../server/app/t11/gen/runtime/index.js'), extra = await Promise.all(['request', 'facades', 'eloquent', 'core', 'env', 'ext'].map((n) => import(`../server/app/t11/gen/runtime/${n}.js`)))
const have = new Set(), take = (o) => { for (let p = o; p && p !== Object.prototype && p !== Function.prototype; p = Object.getPrototypeOf(p)) Object.getOwnPropertyNames(p).forEach((n) => have.add(n)) }
for (const M of [rt, ...extra]) for (const v of Object.values(M)) { if (typeof v === 'function') { take(v); if (v.prototype) take(v.prototype) } else if (v && typeof v === 'object') take(v) }
take(rt.Storage.disk('public')); take(rt.F.app()); take(rt.F.session()); take(new rt.Req().route()); take(rt.Http.timeout(1)); take(rt.F.redirect()); for (const n of ['successful', 'serverError', 'body', 'currentPage', 'lastPage', 'firstItem', 'lastItem', 'previousPageUrl', 'nextPageUrl', 'withQueryString', 'setCollection', 'getContent', 'join', 'cursor', 'json']) have.add(n)
const src = ['classes', 'views'].flatMap((d) => readdirSync(`${G}generated/${d}`).map((f) => [f, readFileSync(`${G}generated/${d}/${f}`, 'utf8')]))
for (const [, t] of src) for (const m of t.matchAll(/^ {2}(?:static )?(?:async )?([A-Za-z_]\w*)\(/gm)) { have.add(m[1]); if (/^scope[A-Z]/.test(m[1])) have.add(m[1][5].toLowerCase() + m[1].slice(6)) }
const miss = new Map(); for (const [f, t] of src) for (const m of t.matchAll(/R\.call\(\s*(?:[\s\S]*?)/g)) void m
for (const [f, t] of src) { let i = 0; while ((i = t.indexOf('R.call(', i)) >= 0) { i += 7; let d = 0, q = '', j = i; for (; j < t.length; j++) { const c = t[j]; if (q) { if (c === '\\') j++; else if (c === q) q = '' } else if (c === "'" || c === '"' || c === '`') q = c; else if ('([{'.includes(c)) d++; else if (')]}'.includes(c)) d--; else if (c === ',' && d === 0) break } const n = /^,\s*['"](\w+)['"]/.exec(t.slice(j, j + 90))?.[1]; if (n && !have.has(n)) (miss.get(n) ?? miss.set(n, new Set()).get(n)).add(f) } }
for (const [n, f] of miss) console.log(`✗ ${n}  ← ${[...f].slice(0, 4).join(' ')}`)
console.log(`C16-LINT ${miss.size ? 'FAIL ' + miss.size : 'ok'}`); process.exit(miss.size ? 1 : 0)
