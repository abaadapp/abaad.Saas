// Loaded into the server before its own code. Nothing leaves this machine: a call to any other host goes to the stand-in
// of the test (kit.mjs, w.outside), as http://127.0.0.1:<port>/<host>/<path>. Without one it is refused.
const real = globalThis.fetch, stand = process.env.NT_OUTSIDE
globalThis.fetch = (input, init) => {
  const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url)
  if (['127.0.0.1', 'localhost'].includes(url.hostname)) return real(input, init)
  return real(`${stand}/${url.host}${url.pathname}${url.search}`, init ?? (input instanceof Request ? input : undefined))
}
