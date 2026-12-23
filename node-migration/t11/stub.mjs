// T11/C16 — بديلُ Meta (Graph) للطرفين على 127.0.0.1:8981. لا شيءَ هنا يخرج من الجهاز.
//   POST ‎/__set‎ [قواعد]   ·   GET ‎/__calls‎ (تُمحى بالقراءة)
// قاعدة: { url: جزءٌ من المسار+الاستعلام، method?، body?: جزءٌ من الجسم، status?، json?|text?|bytes(base64)?، type?، down?، seq? } — أوّلُ مطابقٍ يفوز، و`seq` تُستهلك بالترتيب وآخرُها يتكرّر.
// بلا قاعدة: الإرسالُ يُقبل بمعرّفٍ متسلسل، والرفعُ كذلك، وما سواهما 400 بصيغة خطأ Graph.
import { createServer } from 'node:http'
const PORT = Number(process.env.T11_STUB_PORT ?? 8981)
let rules = [], calls = [], n = 0
const read = async (req) => { const b = []; for await (const c of req) b.push(c); return Buffer.concat(b) }
/** أجزاءُ multipart بلا حدّها العشوائيّ */
function parts(buf, type) {
  const b = /boundary="?([^";]+)"?/.exec(type)?.[1]
  return buf.toString('latin1').split(`--${b}`).slice(1, -1).map((p) => {
    const at = p.indexOf('\r\n\r\n'), head = p.slice(0, at), h = (k) => new RegExp(`${k}="([^"]*)"`, 'i').exec(head)?.[1] ?? null, u = (x) => (x === null ? null : Buffer.from(x, 'latin1').toString('utf8'))
    const file = u(h('filename')), body = Buffer.from(p.slice(at + 4, -2), 'latin1')
    return { name: h(' name'), file, type: file === null ? null : (/content-type:\s*([^\r\n]+)/i.exec(head)?.[1] ?? null), body: file === null ? body.toString('utf8') : body.toString('base64') }
  }).sort((x, y) => (x.name < y.name ? -1 : 1))
}
createServer(async (req, res) => {
  const buf = await read(req), h = req.headers, type = h['content-type'] ?? ''
  if (req.url === '/__set') { rules = JSON.parse(buf.toString()).map((r) => ({ ...r, n: 0 })); calls = []; n = 0; return res.end('ok') }
  if (req.url === '/__peek') return res.end(JSON.stringify(calls)) // بلا محو: يقرأ السيناريو أزرارَ آخر رسالة
  if (req.url === '/__calls') { res.end(JSON.stringify(calls)); calls = []; return }
  const url = decodeURIComponent(req.url.replace(/\+/g, ' ')), text = buf.toString('utf8')
  const body = type.includes('multipart') ? parts(buf, type) : type.includes('json') ? JSON.parse(text || 'null') : type.includes('form-urlencoded') ? Object.fromEntries(new URLSearchParams(text)) : buf.length ? text : null
  calls.push({ method: req.method, url, body, auth: h.authorization ?? null, accept: h.accept === '*/*' ? null : (h.accept ?? null), type: type.replace(/;\s*boundary=.*/, '') || null, offset: h.file_offset ?? null })
  const rule = rules.find((r) => url.includes(r.url ?? '') && (!r.method || r.method === req.method) && (!r.body || text.includes(r.body)))
  const r = rule?.seq ? { ...rule, ...rule.seq[Math.min(rule.n++, rule.seq.length - 1)] } : rule
  const json = (st, x) => { res.statusCode = st; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(x)) }
  if (!r) {
    n++
    if (req.method === 'POST' && /\/messages$/.test(url)) return json(200, { messaging_product: 'whatsapp', contacts: [{ input: body?.to, wa_id: body?.to }], messages: [{ id: `wamid.STUB.${n}` }] })
    if (req.method === 'POST' && /\/media$/.test(url)) return json(200, { id: `MEDIA.${n}` })
    return json(400, { error: { message: 'stub: no rule', type: 'OAuthException', code: 100 } })
  }
  if (r.down) return req.socket.destroy()
  if (r.json !== undefined) return json(r.status ?? 200, r.json)
  res.statusCode = r.status ?? 200
  res.setHeader('content-type', r.type ?? 'text/html')
  res.end(r.bytes ? Buffer.from(r.bytes, 'base64') : (r.text ?? ''))
}).listen(PORT, '127.0.0.1', () => console.log(`stub ${PORT}`))
