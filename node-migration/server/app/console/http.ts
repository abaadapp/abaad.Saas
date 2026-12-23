/** C3 — نداءاتُ HTTP للأوامر من بابٍ واحد يُستبدل في الاختبار (setHttp): لا نداءَ حقيقيًّا يخرج من البيئة المعزولة */
export type Reply = { status: number; body: string }
export type Http = (method: 'GET' | 'POST', url: string, o: { bearer?: string; form?: Record<string, string>; timeout: number }) => Promise<Reply>
let http: Http = async (method, url, o) => {
  const r = await fetch(url, { method, signal: AbortSignal.timeout(o.timeout * 1000), headers: { Accept: 'application/json', ...(o.bearer ? { Authorization: 'Bearer ' + o.bearer } : {}) }, body: o.form ? new URLSearchParams(o.form) : undefined })
  return { status: r.status, body: await r.text() }
}
export const setHttp = (h: Http) => { http = h }
export const request: Http = (m, u, o) => http(m, u, o)
/** Response::json() */
export const json = (r: Reply): any => { try { return JSON.parse(r.body) } catch { return null } }
