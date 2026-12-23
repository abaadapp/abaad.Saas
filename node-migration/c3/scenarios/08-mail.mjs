// أوامرُ البريد: ما يُرسل ولمن وبأيّ متن (يُلتقط قبل الخروج في الجانبين — لا رسالةَ حقيقيّة)
const LOW = 'alerts:low-stock', SMART = 'alerts:smart', MON = 'reports:email', SUB = 'subscriptions:notify'
const mailbox = async (h, ...ids) => { for (const id of ids.length ? ids : [1, 2]) await h.q('update businesses set email=$2 where id=$1', [id, `shop${id}@poc.test`]) }
const order = async (h, o = {}, items = [{ name: 'ورد', quantity: 1 }]) => { const n = (await h.q('select count(*)::int n from orders'))[0].n; const r = await h.ins('orders', { business_id: 1, number: 'M-' + n, status: 'مكتمل', total: '10.000', is_held: false, ordered_at: '2026-02-10 10:00:00', ...o }); for (const i of items) await h.ins('order_items', { order_id: r.id, ...i }); return r }
const t = (cmd, name, setup, mails, extra = {}) => ({ name: `${cmd}/${name}`, now: '2026-03-15 08:00:00', writes: false, run: [[cmd]], setup, mails, ...extra })
const product = (h, o) => h.ins('products', { business_id: 1, name: 'صنف <b> & "س"', price: 1, cost: 1, quantity: 2, alert_qty: 5, tracks_stock: true, ...o })
const ends = (h, id, at, o = {}) => h.q('update businesses set ends_at=$2, email=$3, phone=$4, status=$5 where id=$1', [id, at, o.email === undefined ? `s${id}@poc.test` : o.email, o.phone ?? null, o.status ?? 'نشط'])
const NOW = '2026-03-15 07:30:00'
const sub = (name, setup, mails, extra = {}) => ({ name: `${SUB}/${name}`, now: NOW, writes: false, run: [[SUB]], setup: async (h) => { await h.q('update businesses set ends_at=null'); await setup(h) }, mails, ...extra })
export default [
  t(LOW, 'nothing', (h) => mailbox(h), 0),
  t(LOW, 'typical', async (h) => { await mailbox(h); await product(h, {}); await product(h, { quantity: 0, name: "ا'ب" }); await product(h, { quantity: -3 }); await product(h, { quantity: 5 }); await product(h, { tracks_stock: false }); await product(h, { deleted_at: '2026-01-01' }); await product(h, { business_id: 2, quantity: 4 }) }, 2),
  t(LOW, 'arabic-with-platform-sender', async (h) => { await mailbox(h, 1); await product(h, {}); await h.setting(null, 'from_address', ' team@poc.test '); await h.setting(null, 'from_name', 'أبعاد') }, 1, { locale: 'ar' }),
  t(LOW, 'muted-and-no-mailbox', async (h) => { await mailbox(h, 1); await product(h, {}); await product(h, { business_id: 2 }); await h.setting(1, 'notify_smart_alerts', '0') }, 0),
  t(LOW, 'explicitly-on', async (h) => { await mailbox(h, 1); await product(h, {}); await h.setting(1, 'notify_smart_alerts', '1') }, 1),

  t(SMART, 'nothing', (h) => mailbox(h), 0),
  t(SMART, 'drop-and-absent-customers', async (h) => { await mailbox(h, 1); await order(h, { total: '30.000' }); await order(h, { total: '10.000', ordered_at: '2026-03-01 00:00:00' }); await order(h, { total: '90.000', status: 'ملغي', ordered_at: '2026-03-02' }); await order(h, { total: '90.000', is_held: true, ordered_at: '2026-03-02' }); for (let i = 0; i < 5; i++) { const c = await h.customer(1, { name: 'عميل ' + i, ...(i === 1 ? { deleted_at: '2026-01-01' } : {}) }); await order(h, { customer_id: c.id, ordered_at: i === 0 ? '2026-01-14 08:00:00' : '2026-01-14 07:59:59', total: 0 }) } }, 1),
  t(SMART, 'arabic-fraction', async (h) => { await mailbox(h, 1); await order(h, { total: '30.000' }); await order(h, { total: '29.000', ordered_at: '2026-03-31 23:59:59' }) }, 1, { locale: 'ar' }),
  t(SMART, 'growth-says-nothing', async (h) => { await mailbox(h, 1); await order(h, { total: '30.000' }); await order(h, { total: '30.001', ordered_at: '2026-03-14' }) }, 0),
  t(SMART, 'on-the-31st', async (h) => { await mailbox(h, 1); await order(h, { ordered_at: '2026-02-28 23:59:59' }); await order(h, { ordered_at: '2026-01-31 23:59:59', total: '99.000' }) }, 1, { now: '2026-03-31 08:30:00' }),
  t(SMART, 'muted', async (h) => { await mailbox(h, 1); await order(h, {}); await h.setting(1, 'notify_smart_alerts', '0') }, 0),

  t(MON, 'nothing', (h) => mailbox(h), 0, { now: '2026-03-01 07:00:00' }),
  t(MON, 'typical', async (h) => { await mailbox(h); await order(h, { total: '1234.567' }, [{ name: 'ورد', quantity: 3 }, { name: 'شوكولاتة', quantity: 5 }]); await order(h, { ordered_at: '2026-02-28 23:59:59' }, [{ name: 'ورد', quantity: 4 }]); await order(h, { ordered_at: '2026-03-01 00:00:00' }); await order(h, { ordered_at: '2026-01-31 23:59:59' }); await order(h, { status: 'ملغي' }); await order(h, { is_held: true }); await order(h, { business_id: 2, total: 0 }, []) }, 2, { now: '2026-03-01 07:00:00' }),
  ...Array.from({ length: 12 }, (_, i) => t(MON, 'month-name-' + (i + 1), async (h) => { await mailbox(h, 1); await order(h, { ordered_at: `2026-${String(i + 1).padStart(2, '0')}-15 10:00:00` }) }, 1, { now: `${i === 11 ? 2027 : 2026}-${String(((i + 1) % 12) + 1).padStart(2, '0')}-01 07:00:00`, locale: i % 2 ? 'ar' : 'en' })),
  t(MON, 'named-month', async (h) => { await mailbox(h, 1); await order(h, {}) }, 1, { run: [[MON, '--month=2026-02'], [MON, '--month=2025-12']] }),
  t(MON, 'named-month-asked-on-the-31st', async (h) => { await mailbox(h, 1); await order(h, {}); await order(h, { ordered_at: '2026-03-05', total: '7.000' }) }, 1, { now: '2026-03-31 07:00:00', run: [[MON, '--month=2026-02']] }),
  ...[['USD', '2', 'before', '12.345'], ['AED', null, 'after', '1000.5'], ['OMR', '0', null, '10'], ['omr ', '9', null, '3.1'], ['x', '', 'before', '5'], ['KWD', '1', null, '0.25'], ['SAR', '2', null, '7.999']].map(([code, decimals, pos, total]) => t(MON, `money-${code.trim()}-${decimals}-${pos}`, async (h) => { await mailbox(h, 1); await h.setting(1, 'currency', code); if (decimals !== null) await h.setting(1, 'decimals', decimals); if (pos) await h.setting(1, 'symbol_pos', pos); await order(h, { total }); await order(h, { total: '0.001' }); await order(h, { total: 0 }) }, 1, { now: '2026-03-01 07:00:00' })),
  t(MON, 'base-currency-row', async (h) => { await mailbox(h); await h.ins('currencies', { business_id: 1, code: 'QAR', name: 'ريال', symbol: 'ر.ق', rate: 1, is_base: true }); await h.ins('currencies', { business_id: 2, code: 'JPY', name: 'ين', symbol: '', rate: 1, is_base: true }); await order(h, {}); await order(h, { business_id: 2 }) }, 2, { now: '2026-03-01 07:00:00', locale: 'ar' }),

  sub('nothing', async (h) => { await ends(h, 1, '2026-06-01') }, 0),
  sub('before', async (h) => { for (const [i, d] of [[1, '2026-03-29'], [2, '2026-03-22'], [3, '2026-03-16'], [4, '2026-03-28'], [5, '2026-03-17']]) await ends(h, i, d) }, 3),
  sub('today-and-grace', async (h) => { for (const [i, d] of [[1, '2026-03-15'], [2, '2026-03-14'], [3, '2026-03-08'], [4, '2026-03-09'], [5, '2026-03-13']]) await ends(h, i, d) }, 2), // إنذارُ «بقي 7 أيّام» من المهلة لا يقع أبدًا بمهلة 7: أوّلُ يومٍ بعد الانتهاء يُعدّ 6 (LARAVEL-DIFFERENCES C3-7)
  sub('grace-of-eight-does-say-seven', async (h) => { await h.setting(null, 'grace_days', '8'); await ends(h, 1, '2026-03-14') }, 1),
  sub('locked-today-only', async (h) => { for (const [i, d] of [[1, '2026-03-07'], [2, '2026-03-06'], [3, '2026-01-01']]) await ends(h, i, d) }, 1),
  sub('last-minute-of-the-day', async (h) => { await ends(h, 1, '2026-03-15'); await ends(h, 2, '2026-03-07') }, 2, { now: '2026-03-15 23:59:59' }),
  sub('grace-days-setting', async (h) => { await h.setting(null, 'grace_days', '3'); for (const [i, d] of [[1, '2026-03-11'], [2, '2026-03-13'], [3, '2026-03-10']]) await ends(h, i, d) }, 2),
  sub('no-grace', async (h) => { await h.setting(null, 'grace_days', '0'); await ends(h, 1, '2026-03-14'); await ends(h, 2, '2026-03-15') }, 2),
  sub('auto-suspend-off', async (h) => { await h.setting(null, 'auto_suspend', '0'); await ends(h, 1, '2026-03-07'); await ends(h, 2, '2026-03-09') }, 1),
  sub('self-signup-never-paid', async (h) => { await h.q(`update businesses set registration_source='self_signup'`); await ends(h, 1, '2026-03-14'); await ends(h, 2, '2026-03-14'); await h.ins('invoices', { business_id: 2, status: 'مدفوعة', kind: 'اشتراك', number: 'I1' }); await ends(h, 3, '2026-03-14'); await h.ins('invoices', { business_id: 3, status: 'غير مدفوعة', kind: 'اشتراك', number: 'I2' }); await h.q('update businesses set is_demo=true where id=4'); await ends(h, 4, '2026-03-14') }, 2),
  sub('disabled-shops', async (h) => { await ends(h, 1, '2026-03-16', { status: 'معطل' }); await ends(h, 2, '2026-03-16', { status: 'معطّل' }); await ends(h, 3, '2026-03-16', { status: 'منتهي' }) }, 1),
  sub('phones', async (h) => { let i = 1; for (const phone of ['+968 9000 1234', '٩٠٠٠٥٦٧٨', '00971501234567', '12', 'abc']) await ends(h, i++, '2026-03-16', { phone, email: phone === '12' ? null : undefined }); await h.q('update businesses set is_demo=true where id=3') }, 4),
  sub('contact', async (h) => { await ends(h, 1, '2026-03-16'); await h.setting(null, 'company', 'أبعاد & شركاه'); await h.setting(null, 'official_email', 'a@poc.test'); await h.setting(null, 'phone', '+968 7114 1624') }, 1, { locale: 'ar' }),
  sub('contact-phone-only', async (h) => { await ends(h, 1, '2026-03-16'); await h.setting(null, 'phone', '71141624') }, 1),
  sub('one-mail-fails', async (h) => { await ends(h, 1, '2026-03-16'); await ends(h, 2, '2026-03-16') }, 2, { env: { C3_MAIL_FAIL: 's1@' } }),
  sub('dry', async (h) => { await ends(h, 1, '2026-03-16', { phone: '90001234' }); await ends(h, 2, '2026-03-14', { email: null, phone: '1' }) }, 0, { run: [[SUB, '--dry']] }),
]
