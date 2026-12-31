# يقرؤه vm.sh بعد التحويل: صفحةُ الروابط تُركَّب وتُفتح وتُغلق وتُرجَع بأمر المالك نفسِه، والبيعُ جارٍ
b_() { vm "sudo ADDR=${ADDR:-10} bash /home/drill/repo/node-migration/deploy/live/drill/bio-inside.sh $(printf '%q ' "$@")"; }
step() { local t="$1"; shift; "$@" > $V/step 2>&1; local r=$?; ok $r "$t"; cut -c1-200 $V/step | tail -${LINES_:-16} | sed 's/^/      /'; return $r; }
not() { ! "$@"; }
quiet_shop() { sleep 3; echo "      faults seen by the shop: $(faults "$t")"; [ "$(faults "$t")" = 0 ]; ok $? "no request of the shop failed" $F; }
cat > $V/bio.mjs <<'I'
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'; const B = 'https://app.abaadapp.om', J = { 'content-type': 'application/json', accept: 'application/json' }
class P { j = {}; async go(p, o = {}) { const r = await fetch(B + p, { redirect: 'manual', ...o, headers: { cookie: Object.entries(this.j).map(([k, v]) => k + '=' + v).join('; '), 'x-xsrf-token': decodeURIComponent(this.j['XSRF-TOKEN'] ?? ''), ...o.headers } }); for (const x of r.headers.getSetCookie()) { const [k, ...v] = x.split(';')[0].split('='); this.j[k] = v.join('=') } r.t = await r.text(); return r } send(m, p, b) { return this.go(p, { method: m, headers: J, body: JSON.stringify(b) }) } }
const as = async (n) => { const p = new P(); await p.go('/login'); const r = await p.send('POST', '/login', { email: n + '@poc.test', password: 'test-only' }); if (r.status >= 400) throw new Error(n + ' ' + r.status); return p }
const a = await as('admin_a'), b = await as('admin_b'), any = new P(), what = process.argv[2]; let bad = 0; const is = (n, v, w) => { const ok = [w].flat().includes(v); console.log(`${ok ? 'ok ' : 'NOT'} ${n}: ${v}`); if (!ok) bad = 1 }
const props = (r) => { const m = /data-page="([^"]*)"/.exec(r.t) ?? /<script[^>]*data-page[^>]*>([^<]*)</.exec(r.t); return m ? JSON.parse(m[1].replaceAll('&quot;', '"').replaceAll('&#039;', "'").replaceAll('&amp;', '&')).props : null }
if (what === 'closed') { is('the editor, shop A', (await a.go('/admin/bio')).status, [302, 403, 404]); is('the editor, shop B', (await b.go('/admin/bio')).status, [302, 403, 404]); is('a link', (await any.go('/l/drill-a')).status, 404) }
if (what === 'first') {
  is('the editor, shop A', (await a.go('/admin/bio')).status, 200); is('the editor, shop B', (await b.go('/admin/bio')).status, 200); is('nothing is published by itself', (await any.go('/l/drill-a')).status, 404)
  const r = await a.send('POST', '/admin/bio', { handle: 'drill-a', kind: 'shop' }); is('shop A begins', r.status, 200); is('begun, and still not seen by customers', (await any.go('/l/drill-a')).status, 404)
  const rev = JSON.parse(r.t).page.revision, p = await a.send('POST', '/admin/bio/publish', { revision: rev }); is('shop A publishes, itself', p.status, 200); const l = await any.go('/l/drill-a'); is('its customers open it', l.status, 200); is('it is a page of its own', /<html/i.test(l.t) && l.t.length > 2000, true); is('shop B has none', (await any.go('/l/drill-b')).status, 404)
}
if (what === 'open') { is('the page of shop A', (await any.go('/l/drill-a')).status, 200); is('the editor, shop A', (await a.go('/admin/bio')).status, 200) }
process.exit(bad)
I
look() { "$B/runtime/node" --no-warnings $V/bio.mjs "$1"; }
echo "── as the server is now: the three tables are there and empty ──"
step "swap, as the server has" b_ swap; step "the tables" b_ tables; step "the owner's backup tool" in_ tools; e0=$(b_ env); i0=$(b_ installed)
step "another sum is refused" not b_ wrong; step "a restore that waits: refused" not b_ pending; step "PHP is being removed: refused" not b_ removing; step "another work holds the server: refused" not b_ locked; step "a reading that says LOOK: refused" not b_ failedjob
[ "$(b_ installed)" = "$i0" ]; ok $? "and nothing was changed"
echo "── the install, from 300 MB (the server had 313 to 385) ──"
in_ leave 300; s=$(in_ now); t=$(mark); step "the owner's command" b_ install || { in_ logs | tail -60 | cut -c1-300; exit 1; }; in_ low "$s"; ok $? "read"; quiet_shop; in_ one 5; ok $? "one owner for each"; [ "$(b_ installed)" != "$i0" ]; ok $? "the new package serves"
step "closed for everyone after it" look closed; step "the tables are written down for a restore" b_ db; [ "$(b_ env)" = "$e0" ]; ok $? "the settings are as they were"
echo "── opened ──"
t=$(mark); step "one address for all visitors: it does not open" not b_ open; step "still closed" look closed; step "opened for every shop" b_ open1; step "every shop has it, and each publishes its own" look first; quiet_shop
echo "── closed at once, and opened again ──"
t=$(mark); step "closed" b_ close; step "nobody has it" look closed; [ "$(b_ env)" = "$e0" ]; ok $? "the settings are as they were"; step "opened again" b_ open1; step "what the shop wrote is there" look open; quiet_shop
echo "── everything at once: a cashier in every shop, the screens, and the customers of the pages ──"
b_ seed > /dev/null; b_ shops > $V/shops.json; s=$(in_ now); t=$(mark); in_ leave 300; LINES_=30 step "the cashier does not wait for the pages" "$B/runtime/node" --no-warnings "$HERE/mix.mjs" $V/shops.json 40; in_ low "$s"; ok $? "nothing was killed for memory"; quiet_shop; in_ free; step "the readings after it" b_ readings
echo "── the way back ──"
b_ grant > /dev/null; s=$(in_ now); t=$(mark); step "the package before" b_ back; in_ low "$s"; [ "$(b_ installed)" = "$i0" ]; ok $? "it is the one before"; step "the page is gone from the screens" look closed; r=$(b_ granted); echo "      $r"; [ "$(tr -d ' ' <<< "$r")" = '["pos","dashboard"]' ]; ok $? "the two permissions of the page are out of the saved list, and the rest is as it was"; r=$(b_ rows); echo "      $r"; [[ "$r" =~ ^[4-9]" pages, " ]]; ok $? "and what the shops wrote is kept"; quiet_shop; in_ one 5; ok $? "one owner for each"
echo "── under 250 MB ──"
in_ leave 215; step "refused, three times asked" not b_ install; [ "$(b_ installed)" = "$i0" ]; ok $? "nothing was changed"; in_ free
echo "── again, and it stays ──"
in_ leave 300; t=$(mark); step "installed" b_ install; step "opened" b_ open1; step "the page of the shop is back" look open; r=$(b_ granted); echo "      $r"; [ "$(tr -d ' ' <<< "$r")" = '["pos","bio","dashboard","bio.configure"]' ]; ok $? "and the list of permissions is as it was before the way back"; quiet_shop; in_ free; sleep 60; step "the readings" b_ readings; step "PHP was not touched" b_ php; in_ sizes
count "all of it: nothing lost and nothing twice"
echo "$([ $bad = 0 ] && echo PASS || echo FAIL)  $n checks, $bad failed, $((SECONDS - T0))s"
