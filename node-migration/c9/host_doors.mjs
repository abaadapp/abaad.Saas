// C13 — ثلاثةُ أبوابٍ على المضيف كانت لا تُبلَغ إلّا برفض: رفعُ كرت الهديّة على عنوان المتجر وعلى نطاق التاجر، وجزءُ خريطة نطاقه.
//   STOREFRONT_CUSTOM_DOMAINS=true node c9/host_doors.mjs      (يناديه c9/custom_domains.sh)
import { readdirSync, readFileSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
import { L, N, POC } from '../auto/lib.mjs'
import { differ, raw } from './front.mjs'
import { q, state, world } from './world.mjs'
const SUB = 'shop-b.abaadapp.om', OWN = 'shop-b.example.org', png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
// المتجر 2 كما في c9/scenarios_checkout.mjs ‏(shop2): كرتُ المتجر 5 صنفٌ من رفّه فلا يُرفع له ملفّ
const CARD = ["update businesses set storefront_theme = 'ribbon', site_slug = 'shop-b' where id = 2", "insert into settings (business_id, key, value) values (2, 'store_on', '1'), (2, 'store_gift_card', '1'), (2, 'store_gift_card_price', '1.250') on conflict do nothing", 'update products set published = true, active = true where business_id = 2']
const DOMAIN = [`delete from website_domains where business_id = 2`, `insert into website_domains (business_id, hostname, normalized_hostname, type, status, is_primary, verified_at, created_at, updated_at) values (2, '${OWN}', '${OWN}', 'custom', 'active', true, now(), now(), now())`]
const form = (bytes, type, name, more = { 'Sec-Fetch-Site': 'same-origin' }) => { const b = 'c13host', head = `--${b}\r\nContent-Disposition: form-data; name="file"; filename="${name}"\r\nContent-Type: ${type}\r\n\r\n`; return { method: 'POST', path: '/gift-card', headers: { 'Accept': 'application/json', 'Content-Type': `multipart/form-data; boundary=${b}`, ...more }, body: Buffer.concat([Buffer.from(head), bytes, Buffer.from(`\r\n--${b}--\r\n`)]) } }
const DIR = resolve(POC, 'laravel-ref/storage/app/private/gift-cards/pending'), files = () => { try { return new Set(readdirSync(DIR)) } catch { return new Set() } }
/** اسمُ الملفّ أربعون حرفًا عشوائيًّا، والرمزُ معمًّى: يُسوّى شكلُهما، ويبقى ما عداهما حرفًا */
const calm = (r) => { try { const j = JSON.parse(r.body.toString()); if (typeof j.token === 'string') j.token = `«رمز ${/^eyJ/.test(j.token) ? 'معمًّى' : j.token.length}»`; return { ...r, body: Buffer.from(JSON.stringify(j)) } } catch { return r } }
let n = 0, bad = 0, good = {}
await world([], async () => {
  for (const [host, sql] of [[SUB, CARD], [OWN, [...CARD, ...DOMAIN]]]) for (const [name, step] of [['صورة', form(png, 'image/png', 'my card.png')], ['بلا رمز', form(png, 'image/png', 'a.png', {})], ['بلا رمزٍ وله جلسة', { ...form(png, 'image/png', 'a.png', {}), visited: true }], ['ليس صورة', form(Buffer.from('<?php echo 1;'), 'image/png', 'a.png')], ...(host === OWN ? [1, 2, 0].map((p) => [`خريطة ${p}`, { path: `/sitemap-${p}.xml` }]) : [])]) {
    const got = []
    for (const base of [L, N]) {
      await state.restoreBaseline(); for (const x of sql) await q(x); await q("delete from cache where key like '%throttle%' or key ~ '[0-9a-f]{40}'")
      const { visited, ...ask } = step, seen = visited ? (await raw(base, { host, path: '/' })).headers['set-cookie'].map((c) => c.split(';')[0]).join('; ') : null; if (seen) ask.headers = { ...ask.headers, Cookie: seen }
      const was = files(), r = await raw(base, { host, ...ask }), born = [...files()].filter((f) => !was.has(f))
      got.push({ r: calm(r), wrote: born.map((f) => { const b = readFileSync(resolve(DIR, f)); rmSync(resolve(DIR, f)); return `${f.replace(/^\w{40}/, '«40»')} ${b.toString('base64')}` }).join() })
    }
    const d = differ(got[0].r, got[1].r); if (got[0].wrote !== got[1].wrote) d.push(`الملفّ L «${got[0].wrote}» N «${got[1].wrote}»`)
    if (name === 'صورة' && !(got[0].r.status === 200 && got[0].wrote)) d.push(`لم يُقَس رفعٌ ناجح: ${got[0].r.status} ${got[0].r.body.toString().slice(0, 200)}`)
    n++; good[got[0].r.status] = (good[got[0].r.status] ?? 0) + 1; if (d.length) { bad++; console.log(`✗ ${host} ${name}: ${d.join(' ; ').slice(0, 900)}`) }
  }
  await state.restoreBaseline()
})
console.log(`${bad ? 'FAIL' : 'PASS'}  [c9] أبوابُ المضيف — ${n} مقارنة، ${bad} مختلفة · ${JSON.stringify(good)}`); process.exit(bad ? 1 : 0)
