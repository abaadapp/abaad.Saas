// C10 — زمنُ الردّ بالميلّي: وسيطُ 15 طلبًا متتابعًا بعد إحماءٍ بثلاثة، بالكعكات نفسها. قياسٌ لا اختبار: ‎node c10/speed.mjs‎
import { L, N } from '../auto/lib.mjs'
import { enter } from './kit.mjs'
import { Client } from './runner.mjs'
import { world } from './world.mjs'
const PATHS = ['/login', '/admin/setup', '/admin/help', '/admin/search?q=' + encodeURIComponent('زبون'), '/admin/live/stamp', '/admin/notifications/feed', '/admin/subscription/addons', '/admin/dashboard']
await world(async () => {
  const jar = new Client()
  for (const s of enter('admin_a')) { const r = await fetch(L + s.path, { method: s.method ?? 'GET', redirect: 'manual', headers: { Cookie: jar.ck(), ...(s.form && { 'X-XSRF-TOKEN': decodeURIComponent(jar.c['XSRF-TOKEN']), 'Content-Type': 'application/x-www-form-urlencoded' }) }, body: s.form && new URLSearchParams(s.form).toString() }); jar.take({ setCookie: r.headers.getSetCookie() }) }
  console.log('| الصفحة | Laravel | Node |\n|---|---|---|')
  for (const p of PATHS) {
    const cell = []
    for (const base of [L, N]) {
      const ms = []
      for (let i = 0; i < 18; i++) { const t = performance.now(), r = await fetch(base + p, { redirect: 'manual', headers: { Cookie: p === '/login' ? '' : jar.ck(), Accept: /stamp|feed/.test(p) ? 'application/json' : 'text/html' } }); await r.arrayBuffer(); if (r.status !== 200) throw new Error(`${base}${p} → ${r.status}`); if (i > 2) ms.push(performance.now() - t) }
      cell.push(Math.round(ms.sort((a, b) => a - b)[7] * 10) / 10)
    }
    console.log(`| \`${decodeURIComponent(p)}\` | ${cell.join(' | ')} |`)
  }
}, ['seed.php', '../c2/seed.php', 'seed-panel.php'])
