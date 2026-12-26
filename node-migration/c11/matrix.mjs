// C11 — مراجعةُ الصلاحيات: كلُّ مسارٍ مسجَّل × كلُّ فاعل، قرارُ Laravel وقرارُ Node. يُكتب c11/ACCESS-MATRIX.md.
// الكتابةُ على معرّفٍ غائب (404) أو بمدخلٍ فارغ (302): يُفصل بهما «مُنع عند الباب» (403) عمّن دخل، بلا تغيير بيانات. وما يكتب بلا مدخلٍ (الإلغاء والاعتماد) يُطلب على معرّفٍ غائب.
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { actor, fetchPage, id, L, N, POC, q, world, xsrf } from './world.mjs'
const names = [...readFileSync(resolve(POC, 'server/start/routes_c11.ts'), 'utf8').matchAll(/^ {2}'([\w.]+)': \[C/gm)].map((m) => m[1])
const all = JSON.parse(readFileSync(resolve(POC, 'manifest/routes.json'), 'utf8')).routes, routes = names.flatMap((n) => all.filter((r) => r.name === n && !r.domain))
const ACTORS = ['admin_a', 'manager_a', 'accountant_a', 'inventory_a', 'sales_a', 'delivery_a', 'cashier_a', 'manual_a', 'manualempty_a', 'admin_b', 'cashier_b', 'admin_c', 'admin_e', 'super', 'psales', 'c11_buyer', 'c11_blind', 'c11_approver', 'c11_payer', 'c11_reverser', 'c11_hidden', 'c11_spender', 'c11_spendro', 'c11_sheets', 'support:admin_a', 'support:admin_c']
const SUSPENDED = 'bound_a' // دخل ثمّ أُوقف: Laravel يُخرجه، وNode يحيل القراءة إلى ‎/session/resume‎ ويردّ الكتابة 409 (T4C)
const cells = {}, cols = ['guest', ...ACTORS, SUSPENDED]; let bad = 0, n = 0
await world([...ACTORS, SUSPENDED], async () => {
  await q(`update users set status = 'موقوف' where id = ${id[SUSPENDED]}`)
  const one = async (who) => {
    for (const r of routes) {
      const jar = who === 'guest' ? null : await actor(who), read = r.method === 'GET', b_ = who.endsWith('_b')
      const own = r.uri.includes('admin/expense') ? (b_ ? id.x_b : id.x_branch) : r.uri.includes('settlements') ? id.set_prev : r.uri.includes('receipts') ? (b_ ? id.grn_d2 : id.grn_part) : r.uri.includes('invoices') ? (b_ ? id.d3 : id.inv_wait) : r.name.endsWith('receiptFile') ? id.po_done : b_ ? id.po_d1 : id.po_open
      const path = r.uri.replace('{id}', read ? own : '999999').replace(/\{\w+\}/, '999999') + (/xlsx/.test(r.name) ? `?expected_business_id=${who.endsWith('_b') ? 2 : who.endsWith('_c') ? 3 : who.endsWith('_e') ? 5 : 1}` : '')
      const ask = (base) => fetchPage(base, jar, path, { method: r.method, xhr: !/xlsx|ttachment|receiptFile/.test(r.name), body: read ? undefined : '{}', headers: read ? {} : { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf(jar), Referer: L + '/admin/purchases' } })
      const [a, b] = who === SUSPENDED ? [null, await ask(N)] : [await ask(L), await ask(N)]
      const show = (x) => (x === null ? '—' : [302, 303].includes(x.status) && !/admin\/purchases$/.test(x.location ?? '') ? `${x.status} ${x.location}` : String(x.status))
      const ok = who === SUSPENDED ? (read ? b.status === 302 && /^\/session\/resume/.test(b.location) : b.status === 409) : show(a) === show(b)
      n++; if (!ok) { bad++; console.log(`  ✗ ${r.method} ${r.uri} ${who}: L=${show(a)} N=${show(b)}`) }
      ;(cells[`${r.method} ${r.uri}`] ??= {})[who] = who === SUSPENDED ? show(b) : ok ? show(a) : `**${show(a)} ≠ ${show(b)}**`
    }
  }
  for (let i = 0; i < cols.length; i += 6) await Promise.all(cols.slice(i, i + 6).map(one))
})
writeFileSync(resolve(POC, 'c11/ACCESS-MATRIX.md'), `# C11 — مصفوفة الصلاحيات (مولَّدة: node c11/matrix.mjs)\n\n${routes.length} مسارًا × ${cols.length} فاعلًا = ${n} قرارًا، المختلف: ${bad}. القيمةُ حالةُ Laravel وNode معًا، و\`a ≠ b\` حيث يختلفان.\n200 قرأ · 403 مُنع عند الباب · 404 دخل ولم يجد (معرّفٌ غائبٌ أو لمتجرٍ آخر، أو متجرٌ بلا تسويات) · 302/303 دخل ورُفض مدخلُه الفارغ أو حُوِّل إلى المكتوب · \`${SUSPENDED}\` موقوفٌ بجلسةٍ حيّة (حكمُ Node وحده).\n\n| المسار | ${cols.join(' | ')} |\n|---|${cols.map(() => '---').join('|')}|\n${Object.entries(cells).map(([r, c]) => `| ${r} | ${cols.map((k) => c[k].replace(/\/session\/resume.*/, '/session/resume')).join(' | ')} |`).join('\n')}\n`)
console.log(`${bad ? 'FAIL' : 'PASS'}  [c11] مصفوفة الصلاحيات — ${n} قرارًا، ${bad} مختلف`)
process.exit(bad ? 1 : 0)
