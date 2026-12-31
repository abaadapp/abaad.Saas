# يقرؤه vm.sh بعد التحويل: «صفحتي» الثانية فوق الأولى، بأمر المالك نفسِه، وصفحاتٌ منشورةٌ من قبل، والبيعُ جارٍ
. <(sed -n '/^b_()/,/^quiet_shop/p' "$HERE/bio.sh"); sed -n "/^cat > \$V\/bio.mjs <<'I'\$/,/^I\$/p" "$HERE/bio.sh" | sed '1d;$d' > $V/bio.mjs; look() { "$B/runtime/node" --no-warnings $V/bio.mjs "$1"; }
cat > $V/page.mjs <<'I'
import { readFileSync } from 'node:fs'
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'; const B = 'https://app.abaadapp.om', J = { 'content-type': 'application/json', accept: 'application/json' }, what = process.argv[2]
let bad = 0; const is = (n, v, w) => { const ok = [w].flat().includes(v); console.log(`${ok ? 'ok ' : 'NOT'} ${n}: ${String(v).slice(0, 160)}`); if (!ok) bad = 1 }
class P { j = {}; async go(p, o = {}) { const r = await fetch(B + p, { redirect: 'manual', ...o, headers: { cookie: Object.entries(this.j).map(([k, v]) => k + '=' + v).join('; '), 'x-xsrf-token': decodeURIComponent(this.j['XSRF-TOKEN'] ?? ''), ...o.headers } }); for (const x of r.headers.getSetCookie()) { const [k, ...v] = x.split(';')[0].split('='); this.j[k] = v.join('=') } r.t = await r.text(); return r } send(m, p, b) { return this.go(p, { method: m, headers: J, body: JSON.stringify(b) }) } }
const a = new P(), any = new P(); await a.go('/login'); await a.send('POST', '/login', { email: 'admin_a@poc.test', password: 'test-only' })
const props = async () => { const r = await a.go('/admin/bio'), m = /<script[^>]*data-page="app"[^>]*>([^]*?)<\/script>/.exec(r.t); return JSON.parse(m[1]).props }, pub = async (q = '') => any.go('/l/drill-a' + q, { headers: { 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1' } })
const customers = (r, more = []) => { is('its customers open it', r.status, 200); for (const x of ['wa.me/', ...more]) is('it has ' + x, r.t.includes(x), true) }
// صاحبُ المتجر يضع زرّ واتساب في صفحته بالمحرّر الأوّل، قبل أيّ تحديث
if (what === 'number') { const p = (await props()).page, d = p.draft; d.blocks.push({ id: 'drillwa', type: 'whatsapp', hidden: false, data: { text: 'اطلب', number: '90000009', message: 'السلام' } }); const s = await a.send('PUT', '/admin/bio/draft', { draft: d, revision: p.revision }); is('it saves', s.status, 200); is('it publishes', (await a.send('POST', '/admin/bio/publish', { revision: JSON.parse(s.t).page.revision })).status, 200) }
if (what === 'old') customers(await pub())
if (what === 'edit') {
  const p = (await props()).page, d = p.draft; d.blocks.push({ id: 'drilltext', type: 'text', hidden: false, data: { title: 'نص من الجديد', body: 'سطر', align: 'start' } }, { id: 'drillvideo', type: 'video', hidden: false, data: { title: 'فيديو', url: 'https://youtu.be/x' } }); d.header.name_en = 'Drill House'; d.page.both = true; d.look.layout = 'quiet'
  const s = await a.send('PUT', '/admin/bio/draft', { draft: d, revision: p.revision }); is('it saves', s.status, 200); const q = await a.send('POST', '/admin/bio/publish', { revision: JSON.parse(s.t).page.revision }); is('it publishes', q.status, 200)
  customers(await pub(), ['نص من الجديد', 'https://youtu.be/x', 'ping=']); is('in English', (await pub('?lang=en')).t.includes('Drill House'), true)
  const r = await pub(), ping = /ping="([^"]+)"/.exec(r.t)[1].replaceAll('&amp;', '&'); is('a press is counted', (await fetch(new URL(ping, B), { method: 'POST', headers: { 'content-type': 'text/ping', 'user-agent': 'Mozilla/5.0 (iPhone)' }, body: 'PING' })).status, 204); is('an invented one is not', (await fetch(new URL(ping.replace(/\d+$/, '987654321'), B), { method: 'POST', headers: { 'content-type': 'text/ping', 'user-agent': 'Mozilla/5.0 (iPhone)' }, body: 'PING' })).status, [204, 404])
}
if (what === 'after-back') { const r = await pub(); customers(r, []); is('what is unknown is not drawn', r.t.includes('نص من الجديد'), false); const p = (await props()).page; is('saving is refused, so nothing is lost', (await a.send('PUT', '/admin/bio/draft', { draft: p.draft, revision: p.revision })).status, 422) }
if (what === 'again') { customers(await pub(), ['نص من الجديد']); const p = (await props()).page; is('his work is whole', p.draft.blocks.some((b) => b.id === 'drilltext') && p.draft.header.name_en === 'Drill House', true) }
process.exit(bad)
I
page() { "$B/runtime/node" --no-warnings $V/page.mjs "$1"; }
echo "── as the server is now: My page is open, and a shop has published ──"
step "swap, as the server has" b_ swap; step "the tables" b_ tables; step "the owner's backup tool" in_ tools; step "opened, as it is there" b_ open1; step "a page of today" look first; step "a shop has a button of WhatsApp in it" page number; step "it opens" page old; b_ grant > /dev/null; step "no PHP on it, as the server since today" in_ nophp; step "one owner for each, without it" in_ one 5
echo "── what must stop it ──"
i0=$(b_ installed); step "a failed job: refused" not b_ u-failed; step "a file that is not the tested one: refused" not b_ u-spoiled; [ "$(b_ installed)" = "$i0" ]; ok $? "nothing was changed"; step "asked by its short name" b_ u-relative
echo "── the update, from 300 MB (the server has 350 to 390) ──"
in_ leave 300; s=$(in_ now); t=$(mark); LINES_=40 step "the owner's command: both releases" b_ u-install || { in_ logs | tail -60 | cut -c1-300; exit 1; }; in_ low "$s"; quiet_shop; in_ one 5; ok $? "one owner for each"; step "the page published before opens" page old; [ "$(b_ hole)" = t ]; ok $? "the table of visits is there"; step "a shop writes with the new one" page edit
echo "── everything at once ──"
b_ seed > /dev/null; b_ shops > $V/shops.json; s=$(in_ now); t=$(mark); LINES_=30 step "the cashier does not wait for the pages" "$B/runtime/node" --no-warnings "$HERE/mix.mjs" $V/shops.json 40; in_ low "$s"; ok $? "nothing was killed for memory"; quiet_shop; sleep 65; r=$(b_ visits); echo "      visits written: $r"; [ "${r%% *}" -gt 500 ]; ok $? "the visits are counted"; [ "$(sed 's/.* in \([0-9]*\) rows/\1/' <<< "$r")" -lt 400 ]; ok $? "in few rows"; in_ free; step "the readings after it" b_ readings
echo "── the way back ──"
d=$(b_ draft); s=$(in_ now); t=$(mark); step "the release between" b_ u-back; in_ low "$s"; quiet_shop; step "the page opens for its customers, and cannot be written over" page after-back; [ "$(b_ draft)" = "$d" ]; ok $? "what the shop wrote is untouched"
echo "── again ──"
t=$(mark); step "installed again" b_ u-install; step "the shop finds its work" page again; quiet_shop; in_ free; sleep 60; step "the readings" b_ readings; in_ sizes; count "all of it: nothing lost and nothing twice"
echo "$([ $bad = 0 ] && echo PASS || echo FAIL)  $n checks, $bad failed, $((SECONDS - T0))s"
