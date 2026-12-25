// الإيقاف: SIGTERM في أثناء طلبٍ بطيء — يُجاب الطلبُ كاملًا، ثمّ تنتهي العمليّةُ ومتصفّحُها في ثوانٍ.
//   node c13/stop.mjs <pid> <عنوان الخادم> [كعكة]
const [pid, at, cookie] = process.argv.slice(2), alive = () => { try { process.kill(+pid, 0); return true } catch { return false } }
const asked = fetch(at + '/login', { headers: cookie ? { cookie } : {} }).then(async (r) => [r.status, (await r.text()).length]).catch((e) => ['dead', e.cause?.code])
await new Promise((r) => setTimeout(r, 15)); process.kill(+pid, 'SIGTERM'); const t = Date.now(), got = await asked
while (alive() && Date.now() - t < 30000) await new Promise((r) => setTimeout(r, 100))
const ok = got[0] === 200 && got[1] > 1000 && !alive(); console.log(`${ok ? 'PASS' : 'FAIL'}  الإيقاف: الطلبُ الجاري ${got.join(' ')}، وانتهت العمليّة ${alive() ? 'لا' : 'بعد ' + (Date.now() - t) + 'ms'}`); process.exit(ok ? 0 : 1)
