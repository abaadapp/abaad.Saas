// C15 — كلُّ ترويسات الردّ وأسماءُ كعكاته، لا سبعٌ منها: ما اختلف بين Laravel وNode. تستعمله http.mjs وportal.mjs في كلّ طلبٍ لهما.
import { AsyncLocalStorage } from 'node:async_hooks'
import { fetchPage as page } from '../auto/lib.mjs'
const store = new AsyncLocalStorage(), real = globalThis.fetch
globalThis.fetch = async (...a) => { const r = await real(...a), s = store.getStore(); if (s) s.all = Object.fromEntries(r.headers); return r }
/** ‎fetchPage‎ ومعها ‎all‎: ترويساتُ الردّ كلُّها (الأداةُ المشتركة تُبقي سبعًا) */
export const fetchPage = (...a) => { const s = {}; return store.run(s, async () => ({ ...(await page(...a)), all: s.all })) }
/** ما يضيفه الناقلُ لا التطبيق. و‎x-t4-auth‎ ترويسةُ تشخيصٍ من حارس T4 المشترك ليست في Laravel (PROGRESS-C15 §7) */
const CARRIER = new Set(['date', 'host', 'connection', 'keep-alive', 'transfer-encoding', 'content-length', 'x-powered-by', 'x-request-id', 'etag', 'accept-ranges', 'set-cookie', 'server', 'x-t4-auth'])
const same = (k, v) => v === undefined || v === null ? null : k === 'cache-control' ? v.split(/,\s*/).sort().join() : k === 'content-type' ? v.toLowerCase() : k === 'retry-after' || k === 'x-ratelimit-reset' ? '«n»' : k === 'location' ? v.replace(/^https?:\/\/[^/]+\/?/, '/') : k === 'vary' ? v.toLowerCase().split(/,\s*/).sort().join() : v.replace(/nonce-[\w-]+/, 'nonce')
export function headerDiff(l, n) {
  const out = []
  for (const k of new Set([...Object.keys(l), ...Object.keys(n)])) if (!CARRIER.has(k) && same(k, l[k]) !== same(k, n[k])) out.push(`${k}: ${l[k]} ≠ ${n[k]}`)
  return out
}
