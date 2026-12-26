// C3 — تعريفُ المجدول في Node = مجدولُ Laravel: (1) كلُّ مدخلٍ حقلًا حقلًا وبترتيبه (2) ما يحلّ في كلّ دقيقةٍ من 400 يوم (فيها 29 فبراير ورأسُ سنة) (3) قفلُ التداخل نفسُه يراه الطرفان
//   [--days N] (الافتراضيّ 400) [--full] (dueEvents الحقيقيّة عند كلّ دقيقة)    لا يُشغَّل أمرٌ ولا يبدأ مجدول
import { spawn, execFileSync } from 'node:child_process'
import { createInterface } from 'node:readline'
import { resolve } from 'node:path'
import { q, db, POC } from '../t2/lib.mjs'
const { SCHEDULE, dueAt, parseCron, cronDue, mutexName, withoutOverlapping } = await import(resolve(POC, 'server/app/console/schedule.js')); const { DateTime, APP_TZ } = await import(resolve(POC, 'server/app/console/clock.js')); const { acquireLock } = await import(resolve(POC, 'server/app/console/laravel_queue.js'))
const arg = process.argv.indexOf('--days'); const DAYS = arg > 0 ? Number(process.argv[arg + 1]) : 400; const JOBS = 4
let bad = 0, n = 0; const ok = (name, c, info = '') => { n++; if (!c && ++bad <= 25) console.log(`FAIL  [c3-schedule] ${name} ${info}`) }
const oracle = resolve(import.meta.dirname, 'schedule-oracle.php'); const php = (...a) => execFileSync('php', [oracle, ...a], { encoding: 'utf8' })
const L = JSON.parse(php('--events'))
// ‎onOneServer‎ (#486) على كلّ سطرٍ في Laravel؛ وNode يطالب بالصفّ نفسِه لكلّ أمرٍ بلا استثناء (runOwned ⇒ claimRun)، تفحصه two-owners
ok('number of entries', L.length === SCHEDULE.length, `${L.length} ≠ ${SCHEDULE.length}`)
L.forEach((l, i) => { const e = SCHEDULE[i]; if (!e) return
  for (const [k, a, b] of [['command', l.command, e.command], ['cron', l.cron, e.cron], ['timezone', l.tz || APP_TZ, APP_TZ], ['overlap', l.overlap, e.overlap], ['background', l.background, e.background ?? false], ['has a when condition', l.when, e.when !== undefined], ['mutex', l.mutex, mutexName(e)], ['one server', l.server, true], ['environments', l.env.length, 0], ['sub-minute', l.repeat, null]]) ok(`#${i} ${l.command}: ${k}`, a === b, `laravel=${a} node=${b}`) })

// ── التقويم ──
const FROM = DateTime.fromISO('2027-12-20T00:00', { zone: APP_TZ }); const per = Math.ceil((DAYS * 1440) / JOBS); let fired = 0; const seen = new Set()
await Promise.all([...Array(JOBS).keys()].map(async (j) => {
  let t = FROM.plus({ minutes: j * per }); const p = spawn('php', [oracle, '--from=' + t.toFormat('yyyy-MM-dd HH:mm'), '--minutes=' + per, ...(process.argv.includes('--full') ? ['--full'] : [])], { stdio: ['ignore', 'pipe', 'inherit'] }); let lines = 0
  for await (const line of createInterface({ input: p.stdout })) {
    const node = dueAt(t).map((e) => SCHEDULE.indexOf(e)); const want = `${t.toFormat('yyyy-MM-dd HH:mm')} ${node.join(',')}`
    ok(want.slice(0, 16), line === want, `laravel=${line.slice(17)} node=${node}`); lines++; fired += node.length; node.forEach((i) => seen.add(i)); t = t.plus({ minutes: 1 })
  }
  ok('shard ' + j + ' complete', lines === per, `${lines}/${per}`)
}))
ok('every entry fired at least once', seen.size === SCHEDULE.length, `${seen.size}`)

// ── صيغُ cron التي لا يستعملها الجدولُ اليوم وقد يستعملها غدًا: مقابل مكتبة cron التي يستعملها Laravel ──
const exprs = ['0 0 29 2 *', '15,45 */6 * * 1-5', '0 0 1 * 1', '0 0 13 * 5', '*/7 1-3 * * *', '5-10/2 * 28-31 * *', '0 12 * 1,7 0', '30 4 31 * *', '0 0 * * 7', '59 23 31 12 *', '0 0 */10 * 2']
const at = Array.from({ length: 3000 }, (_, i) => FROM.plus({ minutes: i * 191 }).toFormat('yyyy-MM-dd HH:mm:ss')).concat(Array.from({ length: 400 }, (_, i) => ['00:00', '12:00', '04:30', '23:59'].map((h) => FROM.plus({ days: i }).toFormat('yyyy-MM-dd') + ' ' + h + ':00')).flat(), ['2028-02-29 00:00:00', '2028-12-31 23:59:00', '2028-01-31 04:30:00', '2028-10-13 00:00:00', '2028-05-01 00:00:00'])
const got = JSON.parse(execFileSync('php', ['-r', `require '${POC}/laravel-ref/vendor/autoload.php'; date_default_timezone_set('Asia/Muscat'); [$x,$t]=json_decode(stream_get_contents(STDIN),true); $o=[]; foreach($x as $e){$c=new Cron\\CronExpression($e); $r=''; foreach($t as $m)$r.=$c->isDue($m)?'1':'0'; $o[]=$r;} echo json_encode($o);`], { input: JSON.stringify([exprs, at]), encoding: 'utf8' }))
exprs.forEach((x, i) => { const c = parseCron(x); const mine = at.map((t) => (cronDue(c, DateTime.fromSQL(t, { zone: APP_TZ })) ? '1' : '0')).join(''); ok('cron ' + x, mine === got[i] && got[i].includes('1'), `differs at ${at[[...mine].findIndex((v, k) => v !== got[i][k])]}; hits ${[...got[i]].filter((v) => v === '1').length}`) })
for (const x of ['* * * *', '60 * * * *', '* 24 * * *', '* * 0 * *', '* * * 13 *', '* * * * 8', '5-1 * * * *', 'a * * * *', '*/0 * * * *', '']) { let threw = false; try { parseCron(x) } catch { threw = true } ok('rejects ' + JSON.stringify(x), threw) }

// ── القفل ──
await q('delete from cache_locks'); const e = SCHEDULE.find((x) => x.command === 'finance:post-missing-sales'), i = SCHEDULE.indexOf(e)
let inside = null, ran = 0
ok('node takes a free lock and runs', (await withoutOverlapping(db, e, async () => { ran++; inside = [php(`--mutex=${i}:exists`), php(`--mutex=${i}:take`)] })) === true && ran === 1)
ok('Laravel sees it and is refused', inside?.[0] === 'true' && inside?.[1] === 'false', String(inside))
ok('node frees it', php(`--mutex=${i}:exists`) === 'false'); ok('and Laravel can take it', php(`--mutex=${i}:take`) === 'true')
const left = Number((await q('select expiration from cache_locks'))[0].expiration) - Math.floor(Date.now() / 1000); ok('for a day', Math.abs(left - 86400) < 60, String(left))
ok('node is refused while Laravel holds it', (await withoutOverlapping(db, e, async () => { ran++ })) === false && ran === 1)
await q('update cache_locks set expiration = $1', [Math.floor(Date.now() / 1000) - 1]); ok('an expired lock is taken over', (await withoutOverlapping(db, e, async () => { ran++ })) === true && ran === 2)
let threw = false; try { await withoutOverlapping(db, e, async () => { throw new Error('x') }) } catch { threw = true } ok('a failure frees the lock', threw && (await q('select 1 from cache_locks')).length === 0)
const many = await Promise.all([...Array(8)].map(() => acquireLock(db, 'race', 60))); ok('one of eight wins', many.filter(Boolean).length === 1); await q('delete from cache_locks')
const print = SCHEDULE.find((x) => x.overlap === null); ok('an entry without overlap protection takes no lock', (await withoutOverlapping(db, print, async () => { ran = (await q('select count(*)::int n from cache_locks'))[0].n })) && ran === 0)
await db.end(); console.log(`${n} checks — C3 schedule over ${DAYS} days: ${n - bad} passed, ${bad} failed (${fired} firings compared)`); process.exit(bad ? 1 : 0)
