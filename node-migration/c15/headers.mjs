// C15 — كلُّ ترويسات الردّ وأسماءُ كعكاته، لا سبعٌ منها: ما اختلف بين Laravel وNode. تستعمله http.mjs وportal.mjs في كلّ طلبٍ لهما.
import { AsyncLocalStorage } from 'node:async_hooks'
import { mkdirSync, writeFileSync } from 'node:fs'
import { inflateSync } from 'node:zlib'
import { fetchPage as page } from '../auto/lib.mjs'
const store = new AsyncLocalStorage(), real = globalThis.fetch
globalThis.fetch = async (...a) => { const r = await real(...a), s = store.getStore(); if (s) { s.all = Object.fromEntries(r.headers); if (s.all['content-type'] === 'application/pdf') s.bin = Buffer.from(await r.clone().arrayBuffer()) } return r }
/** ‎fetchPage‎ ومعها ‎all‎: ترويساتُ الردّ كلُّها (الأداةُ المشتركة تُبقي سبعًا) */
export const fetchPage = (...a) => { const s = {}; return store.run(s, async () => ({ ...(await page(...a)), all: s.all, bin: s.bin })) }
const EDGE = `${import.meta.dirname}/../results/c15/edge`
/** ورقةٌ اختلف عددُ صفحاتها: تُحفظ من الخادمين، والحكمُ لقاعدة المالك (rule.py --edge): المحتوى والمبالغُ والأرقام */
export const keep = (name, l, n) => { mkdirSync(EDGE, { recursive: true }); const f = `${EDGE}/${name.replace(/[^\w\u0600-\u06ff-]+/g, '_').slice(0, 110)}`; writeFileSync(f + '.L.pdf', l); writeFileSync(f + '.N.pdf', n) }
/** ما يضيفه الناقلُ لا التطبيق. و‎x-t4-auth‎ ترويسةُ تشخيصٍ من حارس T4 المشترك ليست في Laravel (PROGRESS-C15 §7) */
const CARRIER = new Set(['date', 'host', 'connection', 'keep-alive', 'transfer-encoding', 'content-length', 'x-powered-by', 'x-request-id', 'etag', 'accept-ranges', 'set-cookie', 'server', 'x-t4-auth'])
const same = (k, v) => v === undefined || v === null ? null : k === 'cache-control' ? v.split(/,\s*/).sort().join() : k === 'content-type' ? v.toLowerCase() : k === 'retry-after' || k === 'x-ratelimit-reset' ? '«n»' : k === 'location' ? v.replace(/^https?:\/\/[^/]+\/?/, '/') : k === 'vary' ? v.toLowerCase().split(/,\s*/).sort().join() : v.replace(/nonce-[\w-]+/, 'nonce')
/** قرارُ المالك ج٤-٩: ترويساتُ الأمان على كلّ ردٍّ في Node. فما خرج من Laravel بلا الثلاث معًا (الزائرُ والموقوفُ قبل الوسيط) يُطلَب في Node بقيمه، ويسقط ما نقص أو خالف */
const SAFE = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', 'x-frame-options': 'SAMEORIGIN' }
export const owed = (l) => (Object.keys(SAFE).every((k) => l[k] === undefined) ? { ...l, ...SAFE } : l)
export function headerDiff(laravel, n) {
  const out = [], l = owed(laravel)
  for (const k of new Set([...Object.keys(l), ...Object.keys(n)])) if (!CARRIER.has(k) && same(k, l[k]) !== same(k, n[k])) out.push(`${k}: ${l[k]} ≠ ${n[k]}`)
  return out
}

/** بنيةُ الملفّ نصًّا: ما ضغطه pdf-lib من كائناتٍ (ObjStm) يُفكّ، فتُرى صفحاتُه ومقاسُها كما في ملفّ mPDF */
export const skeleton = (r) => { const b = r.bin ?? Buffer.from(r.text ?? ''), s = b.toString('latin1'); let o = s; for (const m of s.matchAll(/\/Type\s*\/ObjStm[^]*?stream\r?\n/g)) try { o += '\n' + inflateSync(b.subarray(m.index + m[0].length), { finishFlush: 2 }).toString('latin1') } catch { /* ليس مضغوطًا */ } return o }
