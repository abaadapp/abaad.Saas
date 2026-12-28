// C13 — كلُّ PUT وPATCH في سيناريوهات الأقسام يُرسل كما يُرسله نموذجٌ يرفع ملفًّا: POST ومعه ‎_method‎ في جسمه، إلى النظامين. لا يبدّل سيناريو ولا توقّعًا.
//   NODE_OPTIONS="--import $PWD/c13/spoofed_fetch.mjs" bash run-all.sh --targeted c14      وSPOOFED_LOG يعدّ ما أُرسل
import { appendFileSync } from 'node:fs'
const real = globalThis.fetch
globalThis.fetch = (url, o = {}) => {
  const m = String(o.method ?? 'GET').toUpperCase()
  if ((m !== 'PUT' && m !== 'PATCH') || !/^http:\/\/127\.0\.0\.1:(80|33|34)\d\d\//.test(String(url))) return real(url, o)
  let { body } = o; const headers = new Headers(o.headers), _method = m.toLowerCase()
  if (body instanceof FormData || body instanceof URLSearchParams) { const b = new body.constructor(); for (const [k, v] of body) b.append(k, v); b.append('_method', _method); body = b }
  else if (typeof body === 'string' && /json/.test(headers.get('content-type') ?? '')) { let j; try { j = JSON.parse(body) } catch { return real(url, o) } if (j === null || typeof j !== 'object' || Array.isArray(j)) return real(url, o); body = JSON.stringify({ ...j, _method }) }
  else if (body === undefined || body === null) { body = new FormData(); body.append('_method', _method) }
  else return real(url, o)
  if (process.env.SPOOFED_LOG) appendFileSync(process.env.SPOOFED_LOG, `${m} ${new URL(url).port} ${new URL(url).pathname}\n`)
  return real(url, { ...o, method: 'POST', body, headers })
}
