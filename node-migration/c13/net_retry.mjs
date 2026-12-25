// C13 — test clients only: a GET whose kept-alive socket the server had just closed (Node closes them after 5 s idle) is asked once more, and said so. A server that is really down fails the second time too. Never for a request that writes.
// And no idle socket is left to go stale: every request closes its own, so a POST never meets a closed one (c2 stopped on that three times, once after 74 minutes; a write is never repeated).
const RUNS_SERVER_CODE = /\/c16\/(command|run_command|job|call)\.mjs$/ // the scheduled command or job itself, started by a test: what it asks and how often is what is being measured
const mine = /\.mjs$/.test(process.argv[1] ?? '') && !RUNS_SERVER_CODE.test(process.argv[1])   // test clients are .mjs; the server (ace, bin/server.ts, build/bin/server.js) keeps its own fetch
const real = (u, o = {}) => { const h = new Headers(o.headers); h.set('connection', 'close'); return plain(u, { ...o, headers: h }) }, plain = globalThis.fetch
if (mine) globalThis.fetch = async (url, o = {}) => { try { return await real(url, o) } catch (e) { const c = e?.cause?.code
  if (!/^(GET|HEAD)$/i.test(o.method ?? 'GET') || !(c === 'UND_ERR_SOCKET' || c === 'ECONNRESET')) throw e
  console.log(`NOTE  net: idle connection closed by the server, asked again: ${new URL(String(url)).pathname}`); return real(url, o) } }
