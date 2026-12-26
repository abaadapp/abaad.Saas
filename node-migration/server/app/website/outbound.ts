/** C9 — النداءاتُ الخارجيّة كما يجريها Http في Laravel (Guzzle): ترويساتٌ ومهلةٌ وجسم، والعطبُ استثناء. في الاختبار يُحوَّل كلُّ مضيفٍ إلى بديلٍ على 127.0.0.1. */
import { config } from './base.js'

export type Reply = { status: number; ok: boolean; text: string; json: (path?: string) => any; header: (name: string) => string | null; url: string }
export type Call = { headers?: Record<string, string>; query?: Record<string, unknown>; json?: unknown; form?: Record<string, unknown>; timeout: number; accept?: string }
/** http_build_query: المسافةُ + والفراغاتُ (null) تسقط */
export const formQuery = (data: Record<string, unknown>): string =>
  Object.entries(data).filter(([, v]) => v !== null && v !== undefined).map(([k, v]) => `${enc(k)}=${enc(String(v))}`).join('&')
const enc = (s: string) => encodeURIComponent(s).replace(/%20/g, '+').replace(/[!'()*~]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase())
/** بديلُ الاختبار: http://127.0.0.1:PORT/المضيف/المسار — ولا يُقبل إلّا محلّيًّا */
export function target(url: string): string {
  const stub = config('C9_HTTP_STUB')
  if (!stub) return url
  if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(stub)) throw new Error('C9_HTTP_STUB: محلّيٌّ فقط')
  if (/^https?:\/\/127\.0\.0\.1[:/]/.test(url)) return url // كما في خطّاف المرجع: المحلّيُّ لا يُحوَّل
  return `${stub}/${url.replace(/^https?:\/\//, '')}`
}
export async function call(method: string, url: string, o: Call): Promise<Reply> {
  const headers: Record<string, string> = { ...(o.accept === undefined ? {} : { Accept: o.accept }), ...o.headers }
  let body: string | undefined
  if (o.json !== undefined) { body = JSON.stringify(o.json); headers['Content-Type'] = 'application/json' }
  if (o.form) { body = formQuery(o.form); headers['Content-Type'] = 'application/x-www-form-urlencoded' }
  const q = o.query ? formQuery(o.query) : ''
  const r = await fetch(target(q ? `${url}?${q}` : url), { method, headers, body, signal: AbortSignal.timeout(o.timeout * 1000) })
  const text = await r.text()
  let parsed: any
  return {
    status: r.status, ok: r.status >= 200 && r.status < 300, text, url: r.url, header: (n) => r.headers.get(n),
    json: (path) => {
      if (parsed === undefined) { try { parsed = JSON.parse(text) } catch { parsed = null } }
      return (path ? path.split('.') : []).reduce((v, k) => (v !== null && typeof v === 'object' && Object.hasOwn(v, k) ? v[k] : null), parsed) ?? null
    },
  }
}
