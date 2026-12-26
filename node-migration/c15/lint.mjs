// C15 — كلُّ دالّةِ كائنٍ يناديها المولَّد لها تعريفٌ في المكتبة أو في صنفٍ مولَّد؛ فلا يُكتشف اسمٌ ناقصٌ عند أوّل ورقةٍ تبلغه
import './ts.mjs'
import { readdirSync, readFileSync } from 'node:fs'
const G = import.meta.dirname + '/../server/app/pdf/', rt = await import('../server/app/pdf/runtime/index.ts'), extra = await Promise.all(['request', 'facades', 'eloquent', 'core', 'env'].map((n) => import(`../server/app/pdf/runtime/${n}.ts`)))
const have = new Set(), take = (o) => { for (let p = o; p && p !== Object.prototype && p !== Function.prototype; p = Object.getPrototypeOf(p)) Object.getOwnPropertyNames(p).forEach((n) => have.add(n)) }
for (const M of [rt, ...extra]) for (const v of Object.values(M)) { if (typeof v === 'function') { take(v); if (v.prototype) take(v.prototype) } else if (v && typeof v === 'object') take(v) }
take(rt.Storage.disk('public')); take(rt.F.app()); take(rt.F.session()); take(new rt.Req().route()); for (const n of ['getContent', 'join', 'cursor']) have.add(n)
const src = ['classes', 'views'].flatMap((d) => readdirSync(`${G}generated/${d}`).map((f) => [f, readFileSync(`${G}generated/${d}/${f}`, 'utf8')]))
for (const [, t] of src) for (const m of t.matchAll(/^ {2}(?:static )?(?:async )?([A-Za-z_]\w*)\(/gm)) { have.add(m[1]); if (/^scope[A-Z]/.test(m[1])) have.add(m[1][5].toLowerCase() + m[1].slice(6)) }
const miss = new Map(); for (const [f, t] of src) for (const m of t.matchAll(/R\.call\(\s*(?:[\s\S]*?)/g)) void m
for (const [f, t] of src) { let i = 0; while ((i = t.indexOf('R.call(', i)) >= 0) { i += 7; let d = 0, q = '', j = i; for (; j < t.length; j++) { const c = t[j]; if (q) { if (c === '\\') j++; else if (c === q) q = '' } else if (c === "'" || c === '"' || c === '`') q = c; else if ('([{'.includes(c)) d++; else if (')]}'.includes(c)) d--; else if (c === ',' && d === 0) break } const n = /^,\s*['"](\w+)['"]/.exec(t.slice(j, j + 90))?.[1]; if (n && !have.has(n)) (miss.get(n) ?? miss.set(n, new Set()).get(n)).add(f) } }
// وكلُّ نوعِ تحويلٍ (casts) في نموذجٍ مولَّد تعرفه المكتبة: نوعٌ مجهولٌ يرمي عند أوّل متجرٍ له صفٌّ فيه
const known = new Set([...readFileSync(`${G}runtime/eloquent.ts`, 'utf8').split('private cast(')[1].split('\n  }\n')[0].matchAll(/case '([\w\\]+)'/g)].map((m) => m[1])), classes = new Set(src.map(([f]) => f.replace('.ts', '')))
for (const [f, t] of src) for (const m of (/^ {4}casts: \{([\s\S]*?)\n? *\},/m.exec(t)?.[1] ?? '').matchAll(/(\w+): '([^']+)'/g)) { const k = m[2].split(':')[0]; if (!known.has(k) && !classes.has(k.split(/\\+/).pop())) (miss.get('cast ' + k) ?? miss.set('cast ' + k, new Set()).get('cast ' + k)).add(f) }
// وكلُّ قالبٍ يُسمّى في الشيفرة مولَّد: صفحةُ «النتائج كبيرة جدًّا» لم تكن، فكان تقريرٌ فوق 3000 صفٍّ يسقط بـ500
const views = new Set(readdirSync(`${G}generated/views`).map((f) => f.replace('.ts', '').replaceAll('__', '.')))
for (const [f, t] of src) for (const m of t.matchAll(/(?:view|render|make)\w*\(\s*['"]((?:[a-z0-9-]+\.)+[a-z0-9_-]+)['"]/g)) if (!views.has(m[1])) (miss.get('view ' + m[1]) ?? miss.set('view ' + m[1], new Set()).get('view ' + m[1])).add(f)
for (const [n, f] of miss) console.log(`✗ ${n}  ← ${[...f].slice(0, 4).join(' ')}`)
console.log(`C15-LINT ${miss.size ? 'FAIL ' + miss.size : 'ok'}`); process.exit(miss.size ? 1 : 0)
