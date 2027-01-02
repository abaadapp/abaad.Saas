#!/bin/bash
# التمرينُ في آلةٍ بمواصفات الخادم: معالجٌ واحد، و1GB (يظهر منها نحو 961MB)، بلا swap. والتاجرُ يبيع من خارجها، فلا يأخذ من ذاكرتها. وإعادةُ التشغيل فيها حقيقيّة.
#   bash vm.sh <المستودع، وفيه vendor> <حزمةٌ مبنيّة> [memory | turn | exit | day | final]     turn: أوّلُ الشهر والاستعادةُ بلا PHP (turn.sh)، وexit: خروجُ PHP وعودتُه بسكربت المالك (exit.sh)
set -uo pipefail
[ "${GITHUB_ACTIONS:-}" = true ] && [ -e /dev/kvm ] || { echo "only on a throwaway GitHub machine with KVM"; exit 1; }
R="$1"; B="$2"; PART="${3:-memory}"; HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; V=/tmp/vm; F=/tmp/load.log; bad=0; n=0; T0=$SECONDS; mkdir -p $V; : > $F; cd /tmp
ok() { n=$((n + 1)); if [ "$1" = 0 ]; then echo "PASS  [$((SECONDS - T0))s] $2"; else bad=$((bad + 1)); echo "FAIL  [$((SECONDS - T0))s] $2"; [ -z "${3:-}" ] || tail -25 "$3"; fi; }
O=(-i $V/key -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o LogLevel=ERROR -o ConnectTimeout=5 -o ServerAliveInterval=15 -p 2222); vm() { ssh "${O[@]}" drill@127.0.0.1 "$@"; }; in_() { vm "sudo bash /home/drill/repo/node-migration/deploy/live/drill/vm-inside.sh $(printf '%q ' "$@")"; }
mark() { date -u +%H:%M:%S.%3N; }; faults() { awk -v s="$1" '$1>=s && /FAULT/' $F | wc -l; }
site() { curl -sk -o /dev/null -m 5 -w '%{http_code}' "https://app.abaadapp.om$1"; }
up() { for _ in $(seq 90); do vm true 2> /dev/null && return 0; sleep 2; done; return 1; }
start() { sudo qemu-system-x86_64 -enable-kvm -cpu host -smp "$1" -m "$2" -drive file=$V/disk.qcow2,if=virtio,cache=unsafe -drive file=$V/seed.img,if=virtio,format=raw -nic user,model=virtio-net-pci,hostfwd=tcp:127.0.0.1:2222-:22,hostfwd=tcp:127.0.0.1:443-:443 -display none -serial file:$V/serial.log -daemonize -pidfile $V/pid; }
tunnel() { ssh "${O[@]}" -f -N -o ExitOnForwardFailure=yes -L 127.0.0.1:5432:127.0.0.1:5432 -R 127.0.0.1:2525:127.0.0.1:2525 drill@127.0.0.1; }
sell() { [ "${1:-}" = quiet ] && touch /tmp/load.quiet || rm -f /tmp/load.quiet; rm -f /tmp/load.stop /tmp/load.ready /tmp/load.result; "$B/runtime/node" "$HERE/load.mjs" "$B" $F > $V/load 2>&1 & LOAD=$!; for _ in $(seq 60); do [ -e /tmp/load.ready ] && return 0; sleep 1; done; cat $V/load; return 1; }
count() { touch /tmp/load.stop; wait $LOAD; ok $? "$1" /tmp/load.result; tr -d '\n' < /tmp/load.result; echo; }
trap 'r=$?; [ $r = 0 ] || in_ logs; exit $r' EXIT

echo "── the machine ──"
C=https://cloud-images.ubuntu.com/noble/current; curl -fsSL --retry 3 $C/noble-server-cloudimg-amd64.img -o $V/noble-server-cloudimg-amd64.img; (cd $V && curl -fsSL $C/SHA256SUMS | grep ' \*noble-server-cloudimg-amd64.img$' | sha256sum -c --quiet) || exit 1
qemu-img create -q -f qcow2 -b $V/noble-server-cloudimg-amd64.img -F qcow2 $V/disk.qcow2 25G; ssh-keygen -q -t ed25519 -N '' -f $V/key
printf '#cloud-config\nhostname: drill\nusers:\n  - name: drill\n    sudo: ALL=(ALL) NOPASSWD:ALL\n    shell: /bin/bash\n    ssh_authorized_keys: ["%s"]\nwrite_files:\n  - path: /etc/abaad-drill-vm\n    content: "yes"\n' "$(cat $V/key.pub)" > $V/user; cloud-localds $V/seed.img $V/user
# تُجهَّز واسعةً، ثمّ تُقلع ضيّقة
start 4 6144; up || { tail -30 $V/serial.log; exit 1; }; vm 'cloud-init status --wait > /dev/null; mkdir -p repo pack'
rsync -a -e "ssh ${O[*]}" --exclude /node_modules --exclude /node-migration/server/node_modules --exclude /pack.tar.zst "$R/" drill@127.0.0.1:repo/ & x=$!; rsync -a -e "ssh ${O[*]}" "$B/" drill@127.0.0.1:pack/ & y=$!
vm 'sudo systemctl disable --now apt-daily.timer apt-daily-upgrade.timer unattended-upgrades > /dev/null 2>&1; { sudo add-apt-repository -y ppa:ondrej/php && sudo DEBIAN_FRONTEND=noninteractive apt-get -o DPkg::Lock::Timeout=300 install -y -qq nginx postgresql-16 php8.4-{cli,fpm,pgsql,mbstring,intl,bcmath,gd,zip,xml,curl} '"$([[ "$PART" =~ ^(exit|day|final)$ ]] && echo php8.3-{bcmath,cli,curl,fpm,gd,intl,mbstring,mysql,opcache,readline,sqlite3,xml,zip})"' libasound2t64 libatk-bridge2.0-0t64 libatk1.0-0t64 libatspi2.0-0t64 libgbm1 libnspr4 libnss3 libxcomposite1 libxdamage1 libxfixes3 libxkbcommon0 libxrandr2 zstd; } > apt.log 2>&1 || { tail -20 apt.log; exit 1; }' || exit 1
wait $x && wait $y || exit 1; vm sudo systemctl poweroff 2> /dev/null; for _ in $(seq 60); do sudo kill -0 "$(sudo cat $V/pid 2> /dev/null)" 2> /dev/null || break; sleep 1; done
start 1 1024; up || exit 1; vm 'nproc; free -m'; m=$(vm "awk '/^MemTotal/{print int(\$2/1024)}' /proc/meminfo"); [ "$m" -ge 930 ] && [ "$m" -le 985 ]; ok $? "one processor and $m MB, as the server (961)"
in_ ready > $V/ready 2>&1; ok $? "as production is today, inside it" $V/ready; [ $bad = 0 ] || exit 1; in_ sizes
sudo mkdir -p /var/www/abaad; vm cat env | sudo tee /var/www/abaad/.env > /dev/null; sudo chmod 644 /var/www/abaad/.env; vm cat job.json > /tmp/job.json; echo '127.0.0.1 app.abaadapp.om' | sudo tee -a /etc/hosts > /dev/null; tunnel; in_ watch; MIN_SALES=$([ "$PART" = memory ] && echo 100 || echo 10) sell quiet; ok $? "a shop sells from outside"; [ -e /tmp/load.ready ] || exit 1

cat > $V/pdf.mjs <<'I'
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'; const B = 'https://app.abaadapp.om'; let j = {}; const go = async (p, o = {}) => { const r = await fetch(B + p, { redirect: 'manual', ...o, headers: { cookie: Object.entries(j).map(([k, v]) => k + '=' + v).join('; '), 'x-xsrf-token': decodeURIComponent(j['XSRF-TOKEN'] ?? ''), ...o.headers } }); for (const x of r.headers.getSetCookie()) { const [k, ...v] = x.split(';')[0].split('='); j[k] = v.join('=') } return r }
await go('/login'); await go('/login', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ email: 'admin_a@poc.test', password: 'test-only' }) }); await go('/admin/branch/1/switch'); let bad = 0; const n = encodeURIComponent(process.argv[2])
for (const p of [`orders/${n}/pdf`, `orders/${n}/receipt`, `orders/${n}/tax-invoice`, 'orders/export-pdf?expected_business_id=1']) { const t = Date.now(), r = await go('/admin/' + p), b = Buffer.from(await r.arrayBuffer()), ok = r.status === 200 && b.subarray(0, 5).toString() === '%PDF-'; console.log('     ', p.replace(n, 'N'), r.status, b.length + ' bytes', Date.now() - t + ' ms'); if (!ok) bad = 1 } process.exit(bad)
I
# المتاحُ يتأرجح عشراتِ الميغابايت من نفسه، فالحَكَمُ ما قرأه الفحصُ لحظتَها، ويُطبع. وما رُدّ للذاكرة وحدها يُعاد بضيقٍ أقلّ، وما رُدّ لغيرها يسقط
gate() { grep -hE '(OK|STOP) +memory available' "$1" | tail -1 | sed 's/^/      the check read: /'; }
try_() { local o=$1 i; shift; for i in 0 1 2 3 4 5; do in_ leave $((260 + i * 8)); s=$(in_ now); t=$(mark); in_ "$@" > $o 2>&1 && { gate $o; return 0; }; gate $o; [ "$(grep -c '^STOP' $o)" = 1 ] && grep -q '^STOP  memory available' $o || return 1; done; return 1; }
echo "── the cutover from 260 MB: the server has 336 at rest, and 250 are asked for ──"
try_ $V/cut cutover; r=$?; ok $r "the cutover" $V/cut; [ $r = 0 ] || { in_ logs | tail -40 | cut -c1-300; exit 1; }; in_ low "$s"; sleep 3; echo "      faults seen by the shop: $(faults "$t")"; [ "$(faults "$t")" = 0 ]; ok $? "no request failed" $F
if [ "$PART" != memory ]; then . "$HERE/$([[ "$PART" =~ ^(day|final)$ ]] && echo exit || echo "$PART").sh"; exit $((bad > 0)); fi
echo "── 260 MB: just over what is asked for (250) ──"
in_ prepare one; ok $? "a package is made"; try_ $V/one install one; ok $? "a package is installed" $V/one; in_ low "$s"; sleep 3; echo "      faults seen by the shop: $(faults "$t")"; [ "$(faults "$t")" = 0 ]; ok $? "no request failed" $F; in_ one 5; ok $? "one owner for each"
in_ touched; ok $? "the guard that touches the lock refuses no one"; in_ busy; ok $? "what truly runs still refuses"
in_ leave 252; s=$(in_ now); t=$(mark); in_ back touched; ok $? "and back"; in_ one 5; ok $? "one owner after it"; in_ low "$s"; sleep 3; [ "$(faults "$t")" = 0 ]; ok $? "no request failed" $F
echo "── 190 MB: under what is asked for ──"
in_ prepare two; ok $? "another is made"; in_ leave 190; in_ refused two; ok $? "refused, and what serves goes on"
echo "── papers while it sells without a pause, from 240 MB ──"
in_ leave 240; rm -f /tmp/load.quiet; s=$(in_ now); t=$(mark);
"$B/runtime/node" --no-warnings $V/pdf.mjs "$(in_ orders)"; ok $? "an invoice, a receipt, a tax invoice and the list of all orders"; in_ low "$s"; [ "$(faults "$t")" = 0 ]; ok $? "no request failed" $F
echo "── what is left by itself after a minute of selling without a pause (a package asks for 250) ──"
in_ free; s=$(in_ now); sleep 60; in_ curve "$s"; in_ sizes
echo "── under 60 MB: the guard ──"
t=$(mark); w=active
# الشاشاتُ قد تردّ ذاكرةً بعد الضيق فيعلو المتاحُ عن 60 وحده: فلا ضيقَ يُحرس، ويُضيَّق ثانيةً. ومن بقي عاملًا و60 مكسورةٌ 15 ثانيةً متّصلةً سقط
for i in 1 2 3 4; do s=$(in_ now); in_ squeeze 45; for _ in $(seq 20); do w=$(in_ worker); [ "$w" != active ] && break; sleep 2; done; u=$(in_ under "$s"); echo "      under 60 MB without a break: $u s (time $i), the worker: $w"; [ "$w" = active ] && [ "$u" -lt 15 ] || break; in_ curve "$s"; done; [ "$w" != active ]; ok $? "the worker rests"; [ "$(site /health)" = 200 ]; ok $? "the screens stay"; in_ low "$s"; in_ free; in_ one 120; ok $? "room again: the worker comes back"; in_ guard; echo "      faults seen by the shop: $(faults "$t")"; [ "$(faults "$t")" = 0 ]; ok $? "no request failed" $F
count "all of it: nothing lost and nothing twice"

echo "── PHP stops, and the machine starts again, truly ──"
in_ phpoff; pkill -f 'ssh .*2525:127.0.0.1:2525' ; a=$(date +%s); vm sudo systemctl reboot 2> /dev/null; sleep 5; for _ in $(seq 300); do [ "$(site /health)" = 200 ] && break; sleep 0.5; done; [ "$(site /health)" = 200 ]; ok $? "the site answers $(($(date +%s) - a))s after the order to restart"
up; in_ one 60; ok $? "one owner for each, and nobody touched it" ; in_ boot; [ "$(vm systemctl is-active php8.4-fpm)" != active ]; ok $? "PHP did not start"; in_ watch
tunnel; sell; ok $? "the shop sells again"; s=$(in_ now); sleep 60; in_ low "$s"; count "after the restart: nothing lost and nothing twice"; in_ sizes
echo "$([ $bad = 0 ] && echo PASS || echo FAIL)  $n checks, $bad failed, $((SECONDS - T0))s"; exit $((bad > 0))
