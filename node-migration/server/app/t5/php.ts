/** T5A — ما تفعله PHP/Laravel في القراءة ويلزم تقليده حرفيًّا: trim، urlencode، (int)، ومُرقِّم LengthAwarePaginator. */

/** trim() في PHP: " \t\n\r\0\x0B" فقط (لا مسافات Unicode) */
export const phpTrim = (s: string) => s.replace(/^[ \t\n\r\0\x0B]+|[ \t\n\r\0\x0B]+$/g, '')

/** urlencode() في PHP */
export const urlencode = (s: string) =>
  encodeURIComponent(s).replace(/%20/g, '+').replace(/[!'()*~]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase())

/** (int) على نصّ: البادئة الرقميّة وإلّا 0، مع تشبّع حدود int64 */
export function phpInt(v: any): number {
  if (typeof v === 'number') return Math.trunc(v)
  const m = /^[ \t\n\r\v\f]*([+-]?\d+)(?:\.\d*)?(?:[eE]([+-]?\d+))?/.exec(String(v ?? ''))
  if (!m) return 0
  const n = m[2] !== undefined ? Number(`${m[1]}e${m[2]}`) : Number(m[1])
  return Number.isFinite(n) ? Math.trunc(n) : 0
}

/** Paginator::resolveCurrentPage — filter_var(FILTER_VALIDATE_INT) وأكبر من 0 وإلّا 1 */
export function resolvePage(v: string | undefined): number {
  if (v !== undefined && /^[ \t\n\r\v\f]*[+-]?(0|[1-9]\d*)[ \t\n\r\v\f]*$/.test(v) && Number(v) >= 1) return Number(v)
  return 1
}

/** Arr::query = http_build_query(PHP_QUERY_RFC3986) لمفاتيح ونصوص مسطّحة بالترتيب المُدخَل */
export const buildQuery = (pairs: Array<[string, string | null]>) => pairs.filter(([, v]) => v !== null).map(([k, v]) => `${rawurlencode(k)}=${rawurlencode(v as string)}`).join('&')

export type Meta = { current_page: number; last_page: number; from: number | null; to: number | null; total: number; prev_page_url: string | null; next_page_url: string | null }

/** Pagination::meta(LengthAwarePaginator): الروابط تحمل مسار الطلب واستعلامه (withQueryString) ثمّ page بموضعه الأصليّ أو في الآخر */
export function paginateMeta(total: number, perPage: number, page: number, count: number, path: string, query: Array<[string, string | null]>): Meta {
  const lastPage = Math.max(Math.ceil(total / perPage), 1)
  const url = (p: number) => {
    // Paginator::appends يُسقط مفتاح الصفحة من الاستعلام، ثمّ يُضاف page في آخره دائمًا (array_merge)
    const pairs = query.filter(([k]) => k !== 'page') as Array<[string, string | null]>
    pairs.push(['page', String(p)])
    return path + '?' + buildQuery(pairs)
  }
  const first = count > 0 ? (page - 1) * perPage + 1 : null
  return {
    current_page: page,
    last_page: lastPage,
    from: first,
    to: first === null ? null : first + count - 1,
    total,
    prev_page_url: page > 1 ? url(page - 1) : null,
    next_page_url: page < lastPage ? url(page + 1) : null,
  }
}

/** json_encode بالعلامات الافتراضيّة: كلّ غير ASCII يصير \uXXXX (أحرف صغيرة) والشرطة المائلة تُهرَّب. الأعداد الصحيحة وحدها تتطابق حرفيًّا (2.0 تُكتب 2). */
export const phpJson = (v: unknown) =>
  JSON.stringify(v).replace(/[\u0080-\uffff]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')).replace(/\//g, '\\/')

/** rawurlencode */
export const rawurlencode = (s: string) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase())

/** Symfony Request::normalizeQueryString: parse_str ثمّ ksort ثمّ http_build_query (RFC3986). المفاتيح ذات [] غير مدعومة (يُردّ null) */
export function normalizeQueryString(raw: string): string | null {
  const map = new Map<string, string>()
  for (const part of raw.replace(/^\?/, '').split('&')) {
    if (part === '') continue
    const i = part.indexOf('=')
    const dec = (x: string) => { try { return decodeURIComponent(x.replace(/\+/g, ' ')) } catch { return x } }
    const key = dec(i < 0 ? part : part.slice(0, i)) // HeaderUtils::parseQuery يُبقي النقطة والمسافة في المفتاح
    if (key.includes('[')) return null
    if (key === '') continue
    map.set(key, i < 0 ? '' : dec(part.slice(i + 1)))
  }
  const keys = [...map.keys()].sort((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)))
  return keys.map((k) => `${rawurlencode(k)}=${rawurlencode(map.get(k)!)}`).join('&')
}
