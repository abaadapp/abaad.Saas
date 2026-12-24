// C2 — سباقُ t3d حتميًّا على الخادمين الحيّين: الطلبُ الثاني يقرأ الفاتورة، يقف على البنود، يُثبَّت التصحيحُ الأوّل، ثمّ يكمل. المطلوب: التصحيحان يقعان.
//   node c2/t3d_race.mjs     (قاعدةٌ مبذورة ببذور C2، تُكتب فيها فواتير)   يخرج 0 متى قُبل الثاني في النظامين
import { spawn, execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { L, N, q, db, jarOf } from '../auto/lib.mjs'
const PHPF = resolve(import.meta.dirname, 't3d_race.php'), jar = await jarOf('admin_a'); let bad = 0
for (const [name, base] of [['Laravel', L], ['Node', N]]) for (let round = 1; round <= 3; round++) {
  const o = JSON.parse(execFileSync('php', [PHPF, 'sell'], { encoding: 'utf8' })), hold = spawn('php', [PHPF, 'hold', o.number, String(o.items[0])]); let said = '', err = ''; hold.stderr.on('data', (x) => (err += x))
  await new Promise((ok) => hold.stdout.on('data', (x) => { said += x; if (said.includes('held')) ok() })); const done = new Promise((ok) => hold.on('close', ok))
  const r = await fetch(`${base}/admin/orders/${o.number}/items/${o.items[1]}`, { method: 'PUT', redirect: 'manual', headers: { Cookie: jar.ck(), Accept: 'text/html', 'Content-Type': 'application/json', Referer: L + '/admin/orders', 'X-XSRF-TOKEN': decodeURIComponent(jar.c['XSRF-TOKEN']) }, body: JSON.stringify({ quantity: 4, reason: 'التصحيحُ الثاني' }) }); await done
  const got = (await q('select id::int, quantity::int n from order_items where id = any($1) order by id', [o.items])).map((x) => x.n), ok = said.includes('ok') && got[0] === 5 && got[1] === 4; if (!ok) bad++
  const books = (await q("select coalesce(sum(l.debit) - sum(l.credit), 0)::float d from journal_lines l join journal_entries e on e.id = l.journal_entry_id where e.business_id = 1 and e.posted"))[0].d
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name} #${round} ${o.number}: ${r.status}، الكمّيّتان ${got} (المطلوب 5,4)، الميزان ${books} ${said.includes('ok') ? '' : said.trim() + ' ' + err.slice(0, 200)}`)
}
await db.end(); process.exit(bad ? 1 : 0)
