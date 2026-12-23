// فحصُ نطاقات التجّار — DNS بديلٌ محلّيّ في الجانبين (لا سؤالَ شبكة)
const DC = 'domains:check'
const dom = (h, host, o = {}) => h.ins('website_domains', { business_id: 1, hostname: host, normalized_hostname: host.toLowerCase(), type: 'custom', status: 'pending', ...o })
const t = (name, dns, setup, extra = {}) => ({ name: `${DC}/${name}`, now: '2026-03-01 05:00:00', run: [[DC], [DC]], setup, ...extra, env: { C3_DNS: JSON.stringify(dns), ...(extra.bareDomain ? {} : { STOREFRONT_DOMAIN: 'abaadapp.om' }), ...extra.env } })
const st = (want) => (d) => { const got = (d.website_domains?.updated ?? []).map((u) => u.after.status).join(); return got === want ? null : `expected ${want}, got ${got}` }
const V = '2026-01-01 10:00:00'
export default [
  t('nothing', {}, async () => {}, { writes: false }),
  t('platform-domain-is-left', {}, (h) => dom(h, 'a.abaadapp.om', { type: 'platform', status: 'active' }), { writes: false }),
  t('active-by-cname-any-case', { 'shop.example.com': ['Connect.AbaadApp.om.'] }, (h) => dom(h, 'Shop.Example.com'), { expect: st('active') }),
  t('active-by-ip', { 'example.com': ['10.0.0.9'], 'b.com': ['10.0.0.8'] }, async (h) => { await dom(h, 'example.com'); await dom(h, 'b.com', { business_id: 2 }) }, { env: { STOREFRONT_CONNECT_IP: '10.0.0.9' }, expect: st('active,failed') }),
  t('ip-not-configured', { 'example.com': [''] }, (h) => dom(h, 'example.com'), { expect: st('failed') }),
  t('waiting-unreadable-elsewhere-ar', { 'b.com': null, 'c.com': ['other.host'] }, async (h) => { await dom(h, 'a.com'); await dom(h, 'b.com', { business_id: 2 }); await dom(h, 'c.com', { business_id: 3 }) }, { locale: 'ar', expect: st('verifying,verifying,failed') }),
  t('was-active-and-moved', { 'a.com': ['other.host'] }, (h) => dom(h, 'a.com', { status: 'active', verified_at: V, is_primary: true }), { env: { STOREFRONT_CUSTOM_DOMAINS: 'true' }, expect: st('failed') }),
  t('verified-day-is-kept', { 'a.com': ['connect.abaadapp.om'] }, (h) => dom(h, 'a.com', { status: 'active', verified_at: V }), { env: { STOREFRONT_CUSTOM_DOMAINS: '1' } }),
  t('custom-domains-off-keeps-secondary', { 'a.com': ['connect.abaadapp.om'] }, (h) => dom(h, 'a.com', { is_primary: true }), { env: { STOREFRONT_CUSTOM_DOMAINS: 'false' } }),
  t('own-connect-host-and-long-name', { ['x'.repeat(40) + '.com']: ['Edge.Example.net'] }, (h) => dom(h, 'x'.repeat(40) + '.com'), { env: { STOREFRONT_CONNECT: 'edge.example.NET' }, expect: st('active') }),
  t('two-custom-in-one-shop', { 'a.com': ['connect.abaadapp.om'], 'b.com': ['zz'] }, async (h) => { await dom(h, 'b.com'); await dom(h, 'a.com') }, { env: { STOREFRONT_CUSTOM_DOMAINS: '1' } }),
  t('defaults-of-the-connect-host', { 'a.com': ['connect.abaadapp.om'] }, (h) => dom(h, 'a.com'), { env: { STOREFRONT_DOMAIN: '' } }),
  t('default-connect-host-without-any-setting', { 'a.com': ['connect.abaadapp.om'] }, (h) => dom(h, 'a.com'), { bareDomain: true, expect: st('active') }),
  t('primary-is-the-shops-own-custom-domain', { 'a.com': ['connect.abaadapp.om'] }, async (h) => { await dom(h, 'p.abaadapp.om', { type: 'platform', status: 'active', is_primary: true }); await dom(h, 'z.com', { business_id: 2, status: 'active', is_primary: true }); await dom(h, 'a.com') }, { env: { STOREFRONT_CUSTOM_DOMAINS: '1' }, run: [[DC]] }),
  t('one-breaks-the-rest-go-on', { 'a.com': 'throw', 'b.com': ['connect.abaadapp.om'] }, async (h) => { await dom(h, 'a.com'); await dom(h, 'b.com', { business_id: 2 }) }, { expect: (d, o) => (o[0].code === 1 ? st('active')(d) : 'exit 1') }),
  t('more-than-a-thousand', { 'last.com': ['connect.abaadapp.om'] }, async (h) => { await h.q(`insert into website_domains (business_id, hostname, normalized_hostname, type, status, created_at, updated_at) select 1, 'h'||g, 'h'||g, 'platform', 'active', '2026-01-01', '2026-01-01' from generate_series(1, 1000) g`); await dom(h, 'last.com') }, { run: [[DC]], expect: st('active') }),
]
