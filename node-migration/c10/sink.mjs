// C10 — خادمُ SMTP للاختبار على 127.0.0.1: يلتقط ما يرسله النظامان ولا يُسلّم شيئًا
import { createServer } from 'node:net'
const word = (s) => s.replace(/\?=\s+=\?/g, '?==?').replace(/=\?utf-8\?([BQ])\?(.*?)\?=/gi, (_, k, v) => (k.toUpperCase() === 'B' ? Buffer.from(v, 'base64').toString('latin1') : v.replace(/_/g, ' ').replace(/=([0-9A-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))))
const utf8 = (s) => Buffer.from(s, 'latin1').toString('utf8')
/** الرسالةُ كما يراها القارئ: المرسِل والمستلِم والعنوان والمتن بعد فكّ ترميزاتها */
export function parseMail(raw) {
  const at = raw.indexOf('\r\n\r\n'), head = {}
  for (const l of raw.slice(0, at).replace(/\r\n[ \t]+/g, ' ').split('\r\n')) { const i = l.indexOf(':'); head[l.slice(0, i).toLowerCase()] = l.slice(i + 1).trim() }
  const body = raw.slice(at + 4), enc = (head['content-transfer-encoding'] ?? '').toLowerCase()
  const text = enc === 'base64' ? Buffer.from(body, 'base64').toString('utf8') : enc === 'quoted-printable' ? utf8(body.replace(/=\r\n/g, '').replace(/=([0-9A-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))) : utf8(body)
  return { from: utf8(word(head.from)).replace(/"/g, ''), to: head.to, subject: utf8(word(head.subject)), type: head['content-type'].split(';')[0], html: text.replace(/\r\n/g, '\n').trimEnd() }
}
export const mails = []
export const sink = (port) => new Promise((ready) => {
  const server = createServer((s) => {
    let buf = '', data = false
    s.setEncoding('latin1'); s.write('220 sink\r\n'); s.on('error', () => {})
    s.on('data', (d) => {
      buf += d
      for (;;) {
        if (data) { const e = buf.indexOf('\r\n.\r\n'); if (e < 0) return; mails.push(parseMail(buf.slice(0, e).replace(/^\.\./gm, '.'))); buf = buf.slice(e + 5); data = false; s.write('250 ok\r\n'); continue }
        const e = buf.indexOf('\r\n'); if (e < 0) return
        const line = buf.slice(0, e); buf = buf.slice(e + 2)
        if (/^DATA/i.test(line)) { data = true; s.write('354 go\r\n') } else if (/^QUIT/i.test(line)) { s.write('221 bye\r\n'); s.end() } else s.write('250 ok\r\n')
      }
    })
  }).listen(port, '127.0.0.1', () => ready(server))
})
