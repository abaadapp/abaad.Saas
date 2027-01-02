// What people do with the screens, by hand: type, press, search, change, take away, sell; then the row in the database
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { screens } from './browser-kit.mjs'

const w = await screens(), S = process.env.SHOTS
const shot = (p, n) => (S ? p.screenshot({ path: `${S}/act-${n}.png` }) : null)
/** Waits for the database to say so: the screen answers before or after it, and both are right */
const until = async (sql, args, want) => { let got; for (let i = 0; i < 50; i++) { got = await w.q(sql, args); if (JSON.stringify(got) === JSON.stringify(want)) return; await new Promise((r) => setTimeout(r, 100)) } assert.deepEqual(got, want) }

describe('a customer', () => {
  const NAME = 'سالم للفحص', of = 'select name, phone from customers where business_id = 1 and phone like $1 and deleted_at is null'
  test('is refused without a name, added, found by the search, changed and taken away', async () => {
    const ctx = await w.browserOf('admin_a'), p = await ctx.newPage(), bad = w.listen(p)
    await p.goto(w.base + '/admin/customers', { waitUntil: 'networkidle' })
    await p.getByRole('button', { name: 'إضافة عميل' }).click(); const box = p.getByRole('dialog')
    await box.getByRole('button', { name: 'حفظ العميل' }).click(); await p.waitForTimeout(400); assert.ok(await box.isVisible(), 'the form stays open'); await until(of, ['%91234567'], [])
    await box.getByPlaceholder('مثال: محمد سالم').fill(NAME); await box.getByPlaceholder('+968 9xxxxxxx').fill('91234567'); await box.getByText('العربية', { exact: true }).last().click(); await box.getByRole('button', { name: 'حفظ العميل' }).click()
    await box.waitFor({ state: 'hidden' }); await p.getByText(NAME).first().waitFor(); await shot(p, 'customer-added')
    assert.equal((await w.q(of, ['%91234567'])).length, 1)
    const find = p.getByPlaceholder(/ابحث بالاسم/); await find.fill('زبون المتجر'); await p.getByText(NAME).waitFor({ state: 'detached' }); await p.getByText('زبون المتجر الأوّل').first().waitFor()
    await find.fill(NAME); await p.getByText('زبون المتجر الأوّل').waitFor({ state: 'detached' }); await p.getByRole('link', { name: 'عرض' }).first().click(); await p.waitForURL(/customers\/\d+/); await p.waitForLoadState('networkidle'); await shot(p, 'customer-file')
    const more = async (what) => { await p.locator('main').getByRole('button', { name: 'المزيد' }).click(); await p.getByRole('menuitem', { name: what }).click() }
    await more('تعديل بيانات العميل'); await box.locator('input').first().fill(NAME + ' الثاني'); await box.getByRole('button', { name: 'حفظ', exact: true }).click(); await box.waitFor({ state: 'hidden' })
    await p.getByText(NAME + ' الثاني').first().waitFor(); assert.equal((await w.one(of, ['%91234567'])).name, NAME + ' الثاني')
    await more('حذف العميل'); await box.getByRole('button', { name: 'إلغاء' }).click(); await box.waitFor({ state: 'hidden' }); assert.equal((await w.q(of, ['%91234567'])).length, 1, 'cancelled is not deleted')
    await more('حذف العميل'); await box.getByRole('button', { name: 'حذف', exact: true }).click(); await until(of, ['%91234567'], [])
    // The screen goes back to its list by itself and says so; the name in that word is not the name in the list
    await p.waitForURL(/customers$/); await p.getByText(/حُذف العميل/).first().waitFor(); await p.waitForLoadState('networkidle')
    await p.goto(w.base + '/admin/customers', { waitUntil: 'networkidle' }); assert.equal(await p.getByText(NAME).count(), 0); await p.getByText('زبون المتجر الأوّل').first().waitFor()
    assert.deepEqual(bad, []); await ctx.close()
  })
})
describe('the till', () => {
  for (const view of ['computer', 'telephone']) test(`sells once from a ${view}: one order, one piece off the shelf, the books balance`, async () => {
    const ctx = await w.browserOf('admin_a', { view }), p = await ctx.newPage(), bad = w.listen(p), n = async () => (await w.one('select count(*) n from orders where business_id = 1')).n; await w.till(p); await p.waitForLoadState('networkidle')
    const before = await n(), pieces = async () => (await w.one('select sum(quantity)::int n from products where business_id = 1')).n, stock = await pieces()
    await p.locator('section button').filter({ hasText: 'متوفر' }).filter({ hasText: 'ر.ع' }).first().click()
    await p.evaluate(() => { const e = document.querySelector('[data-testid=pos-columns]'); e?.scrollTo(0, e.scrollHeight) }); await p.locator('aside button').filter({ hasText: 'الدفع' }).last().click()
    const box = p.locator('[role=dialog]'); await box.locator('button').filter({ hasText: 'نقدي' }).first().click(); const pay = box.locator('button').filter({ hasText: 'تأكيد الدفع' }).last(); await pay.dblclick(); await shot(p, 'till-' + view)
    await until('select count(*) - $1::int n from orders where business_id = 1', [before], [{ n: 1 }]); await p.waitForTimeout(500)
    assert.equal(await n(), before + 1, 'pressed twice, sold once'); assert.equal(await pieces(), stock - 1); await w.sound(); assert.deepEqual(bad, []); await ctx.close()
  })
})
describe('the head of the till', () => {
  // The names of the staff, the language and the account took the whole width of a telephone and most of an upright tablet, and the sections were left with none or one
  const measure = (p) => p.evaluate(() => { const d = document.documentElement, h = document.querySelector('header'), n = h.querySelector('nav').getBoundingClientRect(); return { over: d.scrollWidth - d.clientWidth, sections: Math.round(n.width), tall: Math.round(h.getBoundingClientRect().height) } })
  for (const lang of ['ar', 'en']) test(`${lang}: its sections are seen and pressed on every telephone and upright tablet, and a wider one keeps its one row`, async () => {
    const ctx = await w.browserOf('admin_a', { view: 'telephone' }), p = await ctx.newPage(), bad = w.listen(p); await w.till(p)
    if (lang === 'en') { await p.goto(w.base + '/pos/orders', { waitUntil: 'networkidle' }); await p.getByLabel('تغيير اللغة').tap(); await p.getByRole('menuitem', { name: 'English' }).tap(); await p.waitForFunction(() => document.documentElement.lang === 'en') }
    for (const width of [320, 360, 390, 430, 744, 768, 834]) {
      await p.setViewportSize({ width, height: 800 }); await p.goto(w.base + '/pos/orders', { waitUntil: 'networkidle' }); const m = await measure(p)
      assert.ok(m.over <= 0, `${width}: ${m.over}px sideways`); assert.ok(m.sections >= width - 40, `${width}: the sections have ${m.sections}px`)
      await p.locator('header nav a').last().tap(); await p.waitForURL((u) => u.pathname !== '/pos/orders'); if (width === 360) await shot(p, 'till-head-' + lang)
    }
    for (const width of [1024, 1180, 1366]) { await p.setViewportSize({ width, height: 800 }); await p.goto(w.base + '/pos/orders', { waitUntil: 'networkidle' }); const m = await measure(p); assert.ok(m.over <= 0, `${width}: ${m.over}px sideways`); assert.ok(m.sections > 0, `${width}: the sections have ${m.sections}px`); assert.equal(m.tall, 64) }
    assert.deepEqual(bad, []); await ctx.close()
  })
})
describe('the search of the till', () => {
  // Beside the cart, from 768 on, it had less room than its row asked for: two of its buttons lay over the head of the cart
  for (const lang of ['ar', 'en']) test(`${lang}: the field, the barcode and the buttons stay in their own column, whole and within reach`, async () => {
    const ctx = await w.browserOf('admin_a', { view: 'telephone' }), p = await ctx.newPage(), bad = w.listen(p); await w.till(p)
    if (lang === 'en') { await p.goto(w.base + '/pos/orders', { waitUntil: 'networkidle' }); await p.getByLabel('تغيير اللغة').tap(); await p.getByRole('menuitem', { name: 'English' }).tap(); await p.waitForFunction(() => document.documentElement.lang === 'en') }
    for (const width of [360, 744, 768, 834, 1023, 1024, 1180, 1366]) {
      await p.setViewportSize({ width, height: 1024 }); await p.goto(w.base + '/pos', { waitUntil: 'networkidle' })
      const wrong = await p.evaluate(() => {
        const col = document.querySelector('[data-testid=pos-columns] > section'), box = col.getBoundingClientRect(), row = col.querySelector('input[type=search]').parentElement.parentElement
        const cart = document.querySelector('[data-testid=pos-columns] > aside').getBoundingClientRect(), beside = cart.right <= box.left + 1 || cart.left >= box.right - 1
        if (beside !== innerWidth >= 768) return ['the cart is ' + (beside ? 'beside' : 'under') + ' the products']
        return [...row.querySelectorAll('input, button')].flatMap((e) => {
          const r = e.getBoundingClientRect(), n = e.placeholder || e.innerText, top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
          return [r.left < box.left - 1 || r.right > box.right + 1 ? `${n} leaves its column` : '', top && (e === top || e.contains(top)) ? '' : `${n} is covered`, e.type === 'search' && r.width < 200 ? `the search has ${Math.round(r.width)}px` : ''].filter(Boolean)
        })
      })
      assert.deepEqual(wrong, [], String(width)); if (width === 768) await shot(p, 'till-search-' + lang)
    }
    await p.setViewportSize({ width: 768, height: 1024 }); await p.getByTestId('pos-movement').tap(); await p.getByRole('dialog').waitFor()
    assert.deepEqual(bad, []); await ctx.close()
  })
})
describe('what is not theirs is not shown', () => {
  const shows = async (who, url) => { const ctx = await w.browserOf(who), p = await ctx.newPage(), r = await p.goto(w.base + url, { waitUntil: 'networkidle' }), text = await p.content(); await ctx.close(); return { status: r.status(), text } }
  test("another shop's customer: the owner sees the name, the neighbour neither page nor name", async () => {
    const { id } = await w.one("select id from customers where business_id = 1 and phone = '96890000001'"), own = await shows('admin_a', '/admin/customers/' + id), other = await shows('admin_b', '/admin/customers/' + id)
    assert.equal(own.status, 200); assert.match(own.text, /زبون المتجر الأوّل/); assert.equal(other.status, 404); assert.doesNotMatch(other.text, /زبون المتجر الأوّل/)
    const list = await shows('admin_b', '/admin/customers'); assert.match(list.text, /زبون المتجر الثاني/); assert.doesNotMatch(list.text, /زبون المتجر الأوّل/)
  })
  test('the accounts: the accountant reads them, the seller is refused', async () => { assert.equal((await shows('accountant_a', '/admin/finance')).status, 200); assert.equal((await shows('sales_a', '/admin/finance')).status, 403) })
})

describe('an automation of an event on WhatsApp', () => {
  test('begun from a ready one, changed, refused for its words, published, paused and taken away; in English on a telephone too', async () => {
    await w.q("insert into whatsapp_connections (owner_type, business_id, waba_id, phone_number_id, display_phone_number, access_token, status, supports_inbox, coexistence, billing_exempt, connected_at, created_at, updated_at) values ('business', 1, '602', '6102', '+968 6000 0002', $1, 'active', true, true, true, now(), now(), now())", [w.sealed('t')])
    w.outside.rules.unshift({ url: '/message_templates', answer: { json: { id: '1', status: 'PENDING', category: 'UTILITY' } } })
    const ctx = await w.browserOf('admin_a'), p = await ctx.newPage(), bad = w.listen(p), of = 'select status, event, conditions from whatsapp_flows where business_id = 1'
    await p.goto(w.base + '/admin/integrations/whatsapp/flows', { waitUntil: 'networkidle' }); await p.getByText('الرقم نفسه يعمل على هاتفك وفي أبعاد معًا', { exact: false }).waitFor(); await shot(p, 'flows-empty')
    await p.getByTestId('recipe-ready').click(); await p.getByTestId('flow-preview-text').getByText('1024', { exact: false }).waitFor(); await p.getByTestId('flow-statuses').getByRole('button', { name: 'خرج للتوصيل' }).click(); await shot(p, 'flows-builder')
    const body = p.getByTestId('flow-body'), text = await body.inputValue(); await body.fill('{الاسم}'); await p.getByTestId('flow-publish').click(); await p.getByTestId('error-body_ar').waitFor(); assert.deepEqual(await w.q(of), [])
    await body.fill(text); await p.getByTestId('flow-publish').click(); await p.getByTestId('flow-list').waitFor(); await p.getByText('قيد مراجعة واتساب').first().waitFor(); await shot(p, 'flows-list')
    assert.deepEqual(await w.q(of), [{ status: 'published', event: 'board_status', conditions: { statuses: ['جاهز', 'خرج للتوصيل'] } }])
    await p.getByTestId('flow-flip').click(); await until('select status from whatsapp_flows', [], [{ status: 'paused' }])
    const small = await w.browserOf('admin_a', { view: 'telephone', lang: 'en' }), q = await small.newPage(); await q.goto(w.base + '/admin/integrations/whatsapp/flows', { waitUntil: 'networkidle' }); await q.getByText('Paused').first().waitFor(); await shot(q, 'flows-telephone')
    await q.getByTestId('flow-edit').click(); await q.getByTestId('flow-builder').waitFor(); assert.ok((await q.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 1, 'the builder scrolls sideways'); if (S) await q.screenshot({ path: `${S}/act-flows-builder-telephone.png`, fullPage: true }); await small.close()
    await ctx.request.get(w.base + '/up'); await p.reload({ waitUntil: 'networkidle' }); await p.getByTestId('flow-delete').click(); await p.getByRole('dialog').getByRole('button', { name: /^(حذف|Delete)$/ }).click(); await until('select count(*)::int n from whatsapp_flows', [], [{ n: 0 }])
    // «Choose for yourself»: a section, a condition on its field, and a number of the owner's own
    const choose = async (label, option, on = p) => { await on.getByLabel(label, { exact: true }).click(); await on.getByRole('option', { name: option, exact: true }).click() }
    await p.goto(w.base + '/admin/integrations/whatsapp/flows', { waitUntil: 'networkidle' }); await p.getByTestId('recipe-custom').click(); await p.getByTestId('flow-name').fill('المخزون قليل'); await choose('القسم', 'المنتجات والمخزون'); await choose('ما الذي يحدث؟', 'تحققت الشروط')
    await p.getByTestId('custom-add-rule').click(); await choose('الحقل', 'الكمية المتوفرة'); await choose('المقارنة', 'أقل من أو يساوي'); await p.getByTestId('custom-value-0').fill('٥'); await p.getByTestId('custom-number-0').fill('91234567'); await p.getByTestId('flow-body').fill('بقي من {اسم_المنتج} عدد {الكمية_المتوفرة} فقط.')
    await p.getByTestId('flow-preview-text').getByText('بقي من مثال عدد 5 فقط.').waitFor(); await shot(p, 'flows-custom'); await p.getByTestId('flow-publish').click(); await p.getByTestId('flow-list').getByText('المنتجات والمخزون · تحققت الشروط').waitFor()
    assert.deepEqual(await w.q(of), [{ status: 'published', event: 'custom', conditions: { source: 'products', trigger: 'becomes', rules: [{ field: 'quantity', op: 'lte', value: 5 }], to: 'numbers', numbers: ['96891234567'] } }])
    const tel = await w.browserOf('admin_a', { view: 'telephone', lang: 'en' }), r = await tel.newPage(); await r.goto(w.base + '/admin/integrations/whatsapp/flows', { waitUntil: 'networkidle' }); await r.getByTestId('flow-edit').click(); await r.getByTestId('custom-rule-0').waitFor(); assert.ok((await r.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 1, 'the builder scrolls sideways'); if (S) await r.screenshot({ path: `${S}/act-flows-custom-telephone.png`, fullPage: true }); await tel.close()
    await p.goto(w.base + '/admin/integrations/whatsapp-business', { waitUntil: 'networkidle' }); await p.getByTestId('both-places').waitFor(); await shot(p, 'both-places'); assert.deepEqual(bad.filter((b) => !b.startsWith('302')), []); await ctx.close()
  })
})

describe('a merchant signs up from the website', () => {
  // Last in the file: it writes the plan and the add-ons that the platform sells
  test('on a telephone: told what the trial is, in by himself, every service open to him; the day after the last, a closed account', async () => {
    await w.sells(); const v = await w.browserOf(null, { view: 'telephone' }), p = await v.newPage(), bad = w.listen(p), next = () => p.getByRole('button', { name: 'متابعة' }).tap()
    await p.goto(w.base + '/register', { waitUntil: 'networkidle' }); await p.locator('#name').fill('سالم'); await p.locator('input[type=tel]').fill('91112223'); await next()
    await p.getByRole('radio').first().tap(); await next(); await p.locator('#shop').fill('ورد سالم'); await next(); await p.getByRole('radio').first().tap(); await next(); await next()
    await p.locator('#email').fill('door@poc.test'); await p.locator('#password').fill('test-only-1'); await p.getByText('تجربة مجانية لمدة 14 يومًا لكل خدمات أبعاد').waitFor(); await shot(p, 'signup-last-step')
    await p.getByRole('button', { name: 'ابدأ إدارة متجرك' }).tap(); await p.waitForURL((u) => u.pathname.startsWith('/admin')); await p.waitForLoadState('networkidle'); await shot(p, 'signup-home')
    for (const [url, n] of [['/admin/subscription/addons', 'services'], ['/admin/integrations', 'integrations'], ['/admin/integrations/instagram', 'instagram'], ['/pos', 'till']]) { const r = await p.goto(w.base + url, { waitUntil: 'networkidle' }); assert.equal(r.status(), 200, url); await shot(p, 'signup-' + n); assert.ok((await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 1, url + ' scrolls sideways') }
    assert.deepEqual(bad, []); await w.q("update businesses set ends_at = (now() at time zone 'Asia/Muscat')::date - 1 where name = 'ورد سالم'")
    await p.goto(w.base + '/admin/products', { waitUntil: 'networkidle' }); assert.notEqual(new URL(p.url()).pathname, '/admin/products'); await shot(p, 'signup-closed')
    await p.getByRole('button', { name: 'تسجيل الخروج' }).tap(); await p.waitForURL((u) => ['/', '/login'].includes(u.pathname)); await p.goto(w.base + '/register', { waitUntil: 'networkidle' }); await p.getByText('سبق أن فُتحت تجربة مجانية من هذا الجهاز').waitFor(); await shot(p, 'signup-twice')
    await p.goto(w.base + '/login', { waitUntil: 'networkidle' }); await p.fill('input[type=email], input[name=email]', 'door@poc.test'); await p.fill('input[type=password]', 'test-only-1'); await p.click('button[type=submit]'); await p.getByText('انتهت تجربتك المجانية وأُغلق الحساب').first().waitFor(); await shot(p, 'login-closed'); await v.close()
  })
})
