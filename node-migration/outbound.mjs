// C13 — the only way out of a test: a local proxy that refuses everything and writes down who was asked for. env.sh points every process at it (outbound_guard); run-all.sh fails the step whose log grew.
//   node outbound.mjs <port> <log>      a second start on a busy port ends quietly: the guard is already up
import { createServer } from 'node:http'
import { appendFileSync } from 'node:fs'
const [port, log] = [Number(process.argv[2]), process.argv[3]]
const note = (method, target) => appendFileSync(log, JSON.stringify({ at: new Date().toISOString(), method, target: String(target).replace(/[?#].*$/, '').slice(0, 200) }) + '\n')
const s = createServer((req, res) => { note(req.method, req.url); res.writeHead(403, { 'content-type': 'text/plain' }).end('outbound-guard: refused\n') })
s.on('connect', (req, socket) => { note('CONNECT', req.url); socket.on('error', () => {}); socket.end('HTTP/1.1 403 Forbidden\r\ncontent-length: 0\r\nconnection: close\r\n\r\n') })
s.on('error', (e) => process.exit(e.code === 'EADDRINUSE' ? 0 : 1))
s.listen(port, '127.0.0.1')
