// C11 — اليومُ يومُ مسقط لا يومُ UTC: متّجهاتُ التواريخ على الجانبين بساعةٍ مثبَّتة قبل منتصف ليل مسقط بدقيقةٍ وبعده بدقيقة.   node c11/clock.mjs   (يحتاج libfaketime)
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
const POC = resolve(import.meta.dirname, '..'), LIB = [process.env.C11_FAKETIME, '/usr/lib/x86_64-linux-gnu/faketime/libfaketime.so.1', '/usr/lib/faketime/libfaketime.so.1'].find((f) => f && existsSync(f))
if (!LIB) { console.log('FAIL  [c11] الساعة: لا libfaketime (apt-get install libfaketime، أو C11_FAKETIME=<مسارها>)'); process.exit(1) }
const lines = (f) => readFileSync(resolve(POC, 'c11/results/vectors', f), 'utf8').trimEnd().split('\n').map((l) => JSON.parse(l))
let failed = 0
for (const [at, tomorrow] of [['2026-12-23 19:59:00', '2026-12-24 00:00:00'], ['2026-12-23 20:01:00', '2026-12-25 00:00:00'], ['2026-12-31 20:01:00', '2027-01-02 00:00:00']]) {
  const env = { ...process.env, TZ: 'UTC', FAKETIME: at, FAKETIME_DONT_FAKE_MONOTONIC: '1', LD_PRELOAD: LIB, C11_CLOCK: '1' }
  const r = spawnSync(process.execPath, [resolve(POC, 'c11/vectors.mjs'), 'columnDate', 'parseDate', 'fingerprint'], { env, encoding: 'utf8', timeout: 90000 })
  // المرجعُ نفسُه رأى الساعةَ المثبَّتة: وإلّا طابق الجانبان يومًا آخر
  const said = r.status === 0 && lines('columnDate.out')[lines('columnDate.in').indexOf('tomorrow')], ok = said === tomorrow
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${at} UTC: «tomorrow» ⇒ ${said}${ok ? '' : `، المنتظَر ${tomorrow}\n${r.stdout}${r.stderr}`}`)
}
console.log(`${failed ? 'FAIL' : 'PASS'}  [c11] الساعة — ثلاثُ لحظات، ${failed} مختلفة`)
process.exit(failed ? 1 : 0)
