// C13 — the HTML error pages: what a browser gets from each system for the same refusal (status, content type, title, size, Inertia page or plain text).   node c13/errors.mjs
import { L, N, db, jarOf, fetchPage } from '../auto/lib.mjs'
const CASES = [['guest unknown url', null, '/no-such-page'], ['admin unknown url', 'admin_a', '/admin/no-such-page'], ['404 record (C14)', 'admin_a', '/admin/products/99999999'], ['404 record (C8)', 'admin_a', '/admin/customers/99999999'], ['404 record (C11)', 'admin_a', '/admin/purchases/99999999'], ['404 record (C6)', 'admin_a', '/admin/projects/99999999'],
  ['403 ability (C4)', 'cashier_a', '/admin/employees'], ['403 ability (C7)', 'cashier_a', '/admin/finance'], ['403 ability (C8)', 'cashier_a', '/admin/customers'], ['403 ability (C9)', 'cashier_a', '/admin/marketing'], ['403 ability (T5A)', 'cashier_a', '/admin/inventory'], ['403 platform (T12)', 'admin_a', '/super-admin/dashboard'], ['403 ability (C2)', 'cashier_a', '/admin/reports']]
const see = (r) => ({ status: r.status, to: r.location, type: (r.headers['content-type'] ?? '').split(';')[0], title: r.text?.match(/<title[^>]*>([^<]*)/)?.[1]?.trim() ?? null, inertia: r.page?.component ?? null, bytes: r.text?.length })
let diff = 0
for (const [name, who, url] of CASES) for (const xhr of [false, true]) {
  const jar = who ? await jarOf(who) : { ck: () => '', c: {} }
  const [l, n] = [see(await fetchPage(L, jar, url, { xhr })), see(await fetchPage(N, jar, url, { xhr }))]
  const same = l.status === n.status && l.type === n.type && l.title === n.title && l.inertia === n.inertia && l.bytes === n.bytes
  if (!same) diff++
  console.log(`${same ? 'same' : 'DIFF'}  ${name} ${xhr ? 'xhr' : 'html'} ${url}\n      L ${JSON.stringify(l)}\n      N ${JSON.stringify(n)}`)
}
console.log(`errors: ${diff} different`); await db.end(); process.exit(diff ? 1 : 0)
