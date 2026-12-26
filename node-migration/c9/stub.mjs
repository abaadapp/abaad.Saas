// C9 — بديلُ الشبكة للطرفين على 127.0.0.1:8980: ‎/المضيف/المسار‎. القواعدُ تُضبط بـPOST ‎/__set‎ وتُقرأ النداءاتُ بـGET ‎/__calls‎ (تُمحى بالقراءة).
// قاعدة: { url: 'جزءٌ من المضيف+المسار+الاستعلام', method?, status?, json?|text?, headers?, down? } — أوّلُ مطابقٍ يفوز؛ ومصفوفةُ `seq` تُستهلك بالترتيب وآخرُها يتكرّر.
import { createServer } from 'node:http'
const PORT = Number(process.env.C9_STUB_PORT ?? 8980)
let rules = [], calls = []
const read = async (req) => { const b = []; for await (const c of req) b.push(c); return Buffer.concat(b).toString('utf8') }
createServer(async (req, res) => {
  const body = await read(req)
  if (req.url === '/__set') { rules = JSON.parse(body).map((r) => ({ ...r, n: 0 })); calls = []; return res.end('ok') }
  if (req.url === '/__calls') { res.end(JSON.stringify(calls)); calls = []; return }
  const url = decodeURIComponent(req.url.slice(1).replace(/\+/g, ' '))
  const h = req.headers
  calls.push({ method: req.method, url, body: h['content-type']?.includes('json') ? JSON.parse(body || 'null') : body, auth: h.authorization ?? null, key: h['x-goog-api-key'] ?? null, mask: h['x-goog-fieldmask'] ?? null, accept: h.accept === '*/*' ? null : (h.accept ?? null) /* fetch يكتبها حيث يسكت Guzzle */, type: h['content-type'] ?? null, agent: /Abaad/.test(h['user-agent'] ?? '') ? h['user-agent'] : null })
  const rule = rules.find((r) => url.includes(r.url) && (!r.method || r.method === req.method))
  if (!rule) { res.statusCode = 418; return res.end('no rule') }
  const r = rule.seq ? { ...rule, ...rule.seq[Math.min(rule.n++, rule.seq.length - 1)] } : rule
  if (r.down) return req.socket.destroy()
  res.statusCode = r.status ?? 200
  for (const [k, v] of Object.entries(r.headers ?? {})) res.setHeader(k, v)
  if (r.json !== undefined) { res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify(r.json)) }
  res.setHeader('content-type', r.type ?? 'text/html'); res.end(r.text ?? '')
}).listen(PORT, '127.0.0.1', () => console.log(`stub ${PORT}`))
