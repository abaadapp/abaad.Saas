// The main button of the page can be read in every design, whatever colour the merchant gives it: computed in a real
// browser, the colour of its words against what is painted behind them. Where no browser is installed it says so.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { test } from 'node:test'
import { chromium as path, world } from './kit.mjs'

const load = () => { try { return createRequire(import.meta.url)('playwright').chromium } catch { return null } }
const browser = load()
const w = await world({ connections: 5, settings: { BIO_BUSINESSES: '1' } }), a = await w.as('admin_a'), ok = { headers: { Accept: 'application/json' }, status: 200 }
await w.q("update businesses set phone = '90000001' where id = 1")
const { DESIGNS } = await (async () => { await import(createRequire(resolve(import.meta.dirname, '../server/package.json')).resolve('@poppinss/ts-exec')); return import(resolve(import.meta.dirname, '../server/app/bio/designs.js')) })()

const ratio = () => {
  const rgb = (s) => { const n = s.match(/[\d.]+/g).map(Number); return s.startsWith('color(') ? [n[0] * 255, n[1] * 255, n[2] * 255, n[3] ?? 1] : [n[0], n[1], n[2], n[3] ?? 1] }
  const light = ([r, g, b]) => [r, g, b].map((v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0)
  const row = [...document.querySelectorAll('a.row')].find((x) => x.href.includes('wa.me'))
  let at = row, behind
  for (; at; at = at.parentElement) { const c = rgb(getComputedStyle(at).backgroundColor); if (c[3] > 0.9) { behind = c; break } }
  const [x, y] = [light(rgb(getComputedStyle(row.querySelector('.text')).color)), light(behind ?? [255, 255, 255])]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

test('every design, its own colour, a very light one and a very dark one', { skip: browser ? false : 'playwright is not installed here' }, async () => {
  await a.post('/admin/bio', { handle: 'read-me', kind: 'shop' }, ok)
  const chrome = await browser.launch({ executablePath: path() || undefined }), page = await chrome.newPage(), weak = []
  let number = 0
  try {
    for (const d of DESIGNS) {
      const draft = (await a.get(`/admin/bio/template?kind=shop&design=${d.key}`, { status: 200 })).json.draft
      if (!draft.blocks.some((b) => b.type === 'whatsapp')) draft.blocks.push({ id: 'wa', type: 'whatsapp', hidden: false, data: { text: 'اطلب', number: '96890000001', message: '' } })
      for (const [name, look] of [['own', {}], ['light accent', { accent: '#fff3b0' }], ['dark accent', { accent: '#0b140f' }], ['soft, light', { button: 'soft', accent: '#fff3b0' }], ['outline, light button', { button: 'line', btn: '#fff3b0' }], ['outline, dark button', { button: 'line', btn: '#101018' }]]) {
        const pid = (await w.one('select id from bio_pages where business_id = 1')).id
        const v = await w.one('insert into bio_versions (bio_page_id, business_id, number, payload, published_at, created_at, updated_at) values ($1, 1, $2, $3, now(), now(), now()) returning id', [pid, ++number, JSON.stringify({ ...draft, look: { ...draft.look, ...look } })])
        await w.q('update bio_pages set published_version_id = $2 where id = $1', [pid, v.id]); await w.calm()
        const html = await (await fetch(w.base + '/l/read-me')).text()
        await page.setContent(html.replace(/@font-face\{[^}]*\}/g, ''))
        await page.emulateMedia({ reducedMotion: 'reduce' })
        const r = await page.evaluate(ratio)
        if (r < 4.5) weak.push(`${d.key} (${name}): ${r.toFixed(2)}`)
      }
    }
  } finally { await chrome.close() }
  assert.deepEqual(weak, [])
})

// A screen asks for an address by its name: a name the server does not hand to the browser is a button that does nothing.
// Read from where the list is made, not from a drawn page: a clean checkout has no built screens
test('every route of the page is in the list the browser is given', () => {
  const read = (path) => readFileSync(resolve(import.meta.dirname, '..', path), 'utf8')
  const names = [...read('server/start/routes_bio.ts').matchAll(/'(admin\.bio\.[a-z]+)'/g)].map((m) => m[1])
  assert.ok(names.length > 10)
  const given = JSON.parse(read('t4/data/ziggy.json')).routes, known = new Set(JSON.parse(read('manifest/routes.json')).routes.map((r) => r.name))
  assert.deepEqual(names.filter((n) => !given[n] || !known.has(n)), [])
})
