// فحصُ ما بعد التشغيل، من الخادم نفسه: الصحّة، والدخول، وصفحةٌ من كلّ قسم، وملفُّ PDF وExcel، والخروج. لا يكتب مالًا ولا يتّصل بالخارج.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
const root = resolve(import.meta.dirname, '..'), at = `http://127.0.0.1:${process.env.PORT}`, word = readFileSync(root + '/config/test-password.txt', 'utf8').trim(); let bad = 0
const say = (ok, what, more = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${what}${ok ? '' : ' :: ' + more}`); if (!ok) bad++ }
const browser = () => { const c = {}; return { c, async go(path, o = {}) { const r = await fetch(at + path, { redirect: 'manual', ...o, headers: { Cookie: Object.entries(c).map(([k, v]) => `${k}=${v}`).join('; '), Accept: 'text/html', ...(c['XSRF-TOKEN'] && o.method ? { 'X-XSRF-TOKEN': decodeURIComponent(c['XSRF-TOKEN']) } : {}), ...o.headers } }); for (const l of r.headers.getSetCookie()) { const [p] = l.split(';'), i = p.indexOf('='); c[p.slice(0, i)] = p.slice(i + 1) } return r } } }
const h = await fetch(at + '/health').then(async (r) => [r.status, await r.text()]).catch((e) => [0, String(e.cause?.code)]); say(h[0] === 200, 'الصحّة', h.join(' ')); if (!h[0]) process.exit(1)
for (const [email, pages] of [['admin_a@poc.test', ['/admin/dashboard', '/admin/orders', '/admin/products', '/admin/customers', '/admin/customer-invoices', '/admin/expenses', '/admin/finance', '/admin/finance/journal', '/admin/purchases', '/admin/payroll', '/admin/inventory', '/admin/reports', '/admin/products/boutiques', '/admin/website', '/admin/integrations', '/admin/settings', '/admin/employees']], ['super@poc.test', ['/super-admin/dashboard', '/super-admin/businesses', '/super-admin/crm', '/super-admin/subscriptions']], ['cashier_a@poc.test', ['/pos']]]) {
  const b = browser(); await b.go('/login'); const r = await b.go('/login', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ email, login: email, password: word }) })
  const to = r.headers.get('location') ?? ''; say([302, 303].includes(r.status) && !/\/(login)?$/.test(to), `دخولُ ${email}`, `${r.status} ${to}`)
  for (const p of pages) { const x = await b.go(p), t = await x.text(), ok = x.status === 200 && t.includes('data-page'); say(ok || (x.status === 302 && !/\/(login)?$/.test(x.headers.get('location') ?? '')), `${p}`, `${x.status} ${x.headers.get('location') ?? t.slice(0, 120)}`) }
  if (email.startsWith('admin')) {
    const css = (await (await b.go('/admin/dashboard')).text()).match(/\/(?:build\/)?assets\/[\w.-]+\.(?:js|css)/)?.[0]; const s = css && (await fetch(at + css)); say(Boolean(s?.ok), `ملفُّ الواجهة ${css}`, String(s?.status))
    const x = await b.go('/admin/orders/export-xlsx?expected_business_id=1').catch(() => null); const y = x && Buffer.from(await x.arrayBuffer()); say(Boolean(y) && [200, 302].includes(x.status) && (x.status !== 200 || y.subarray(0, 2).toString() === 'PK'), 'تصديرُ Excel', String(x?.status))
    const d = await b.go('/admin/reports/orders/export/pdf?expected_business_id=1'), z = Buffer.from(await d.arrayBuffer()); say(d.status === 200 && z.subarray(0, 4).toString() === '%PDF', 'ملفُّ PDF', `${d.status} ${z.subarray(0, 100)}`)
    const o = await b.go('/logout', { method: 'POST' }); say([302, 303].includes(o.status), 'الخروج', String(o.status)); const after = await b.go('/admin/dashboard'); say(after.status === 302, 'لا دخولَ بعد الخروج', String(after.status))
  }
}
console.log(bad ? `FAIL  ${bad}` : 'PASS  النسخةُ تعمل'); process.exit(bad ? 1 : 0)
