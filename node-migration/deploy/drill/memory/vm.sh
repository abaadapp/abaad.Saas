#!/bin/bash
# التركيبُ والرجوعُ كاملين كما هما على الخادم اليوم (server/next/install.sh من باب GitHub، وLaravel يخدم بينهما)، في آلةٍ بمواصفاته: معالجٌ واحد،
# و1GB (يظهر منها نحو 961MB)، وswap ‏2GB، وUbuntu 24.04. وتاجرٌ يبيع من خارجها طوال الوقت. ثمّ النسخُ والاستعادة، وNode على ما استُعيد.
#   bash vm.sh <المستودع، وفيه vendor> <حزمةٌ مبنيّة>
set -uo pipefail
[ "${GITHUB_ACTIONS:-}" = true ] && [ -e /dev/kvm ] || { echo "only on a throwaway GitHub machine with KVM"; exit 1; }
R="$1"; B="$2"; HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; V=/tmp/vm; F=/tmp/load.log; bad=0; n=0; T0=$SECONDS; mkdir -p $V; : > $F; cd /tmp
ok() { n=$((n + 1)); if [ "$1" = 0 ]; then echo "PASS  [$((SECONDS - T0))s] $2"; else bad=$((bad + 1)); echo "FAIL  [$((SECONDS - T0))s] $2"; [ -z "${3:-}" ] || tail -25 "$3"; fi; }
O=(-i $V/key -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o LogLevel=ERROR -o ConnectTimeout=5 -o ServerAliveInterval=15 -p 2222); vm() { ssh "${O[@]}" drill@127.0.0.1 "$@"; }; in_() { vm sudo bash /home/drill/repo/node-migration/deploy/drill/memory/inside.sh "$@"; }
mark() { date -u +%H:%M:%S.%3N; }; faults() { awk -v s="$1" '$1>=s && /FAULT/' $F | wc -l; }
up() { for _ in $(seq 90); do vm true 2> /dev/null && return 0; sleep 2; done; return 1; }
start() { sudo qemu-system-x86_64 -enable-kvm -cpu host -smp "$1" -m "$2" -drive file=$V/disk.qcow2,if=virtio,cache=unsafe -drive file=$V/seed.img,if=virtio,format=raw -nic user,model=virtio-net-pci,hostfwd=tcp:127.0.0.1:2222-:22,hostfwd=tcp:127.0.0.1:443-:443 -display none -serial file:$V/serial.log -daemonize -pidfile $V/pid; }
tunnel() { ssh "${O[@]}" -f -N -o ExitOnForwardFailure=yes -L 127.0.0.1:5432:127.0.0.1:5432 -R 127.0.0.1:2525:127.0.0.1:2525 drill@127.0.0.1; }
sell() { touch /tmp/load.quiet; rm -f /tmp/load.stop /tmp/load.ready /tmp/load.result; "$B/runtime/node" "$R/node-migration/deploy/live/drill/load.mjs" "$B" $F > $V/load 2>&1 & LOAD=$!; for _ in $(seq 60); do [ -e /tmp/load.ready ] && return 0; sleep 1; done; cat $V/load; return 1; }
count() { touch /tmp/load.stop; wait $LOAD; ok $? "$1" /tmp/load.result; tr -d '\n' < /tmp/load.result; echo; }
step() { local w="$1"; shift; in_ "$@" > $V/step 2>&1; local r=$?; sed 's/^/      /' $V/step; ok $r "$w"; return $r; }
trap 'r=$?; [ $r = 0 ] || in_ logs; exit $r' EXIT

echo "── the machine ──"
C=https://cloud-images.ubuntu.com/noble/current; curl -fsSL --retry 3 $C/noble-server-cloudimg-amd64.img -o $V/noble-server-cloudimg-amd64.img; (cd $V && curl -fsSL $C/SHA256SUMS | grep ' \*noble-server-cloudimg-amd64.img$' | sha256sum -c --quiet) || exit 1
qemu-img create -q -f qcow2 -b $V/noble-server-cloudimg-amd64.img -F qcow2 $V/disk.qcow2 25G; ssh-keygen -q -t ed25519 -N '' -f $V/key
printf '#cloud-config\nhostname: drill\nusers:\n  - name: drill\n    sudo: ALL=(ALL) NOPASSWD:ALL\n    shell: /bin/bash\n    ssh_authorized_keys: ["%s"]\nwrite_files:\n  - path: /etc/abaad-drill-vm\n    content: "yes"\n' "$(cat $V/key.pub)" > $V/user; cloud-localds $V/seed.img $V/user
start 4 6144; up || { tail -30 $V/serial.log; exit 1; }; vm 'cloud-init status --wait > /dev/null; mkdir -p repo pack'
rsync -a -e "ssh ${O[*]}" --exclude /node_modules --exclude /node-migration/server/node_modules --exclude /pack.tar.zst "$R/" drill@127.0.0.1:repo/ & x=$!; rsync -a -e "ssh ${O[*]}" "$B/" drill@127.0.0.1:pack/ & y=$!
vm 'sudo systemctl disable --now apt-daily.timer apt-daily-upgrade.timer unattended-upgrades > /dev/null 2>&1; sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile > /dev/null && echo "/swapfile none swap sw 0 0" | sudo tee -a /etc/fstab > /dev/null; { sudo add-apt-repository -y ppa:ondrej/php && sudo DEBIAN_FRONTEND=noninteractive apt-get -o DPkg::Lock::Timeout=300 install -y -qq nginx postgresql-16 php8.4-{cli,fpm,pgsql,mbstring,intl,bcmath,gd,zip,xml,curl} libasound2t64 libatk-bridge2.0-0t64 libatk1.0-0t64 libatspi2.0-0t64 libgbm1 libnspr4 libnss3 libxcomposite1 libxdamage1 libxfixes3 libxkbcommon0 libxrandr2 zstd; } > apt.log 2>&1 || { tail -20 apt.log; exit 1; }' || exit 1
wait $x && wait $y || exit 1; vm sudo systemctl poweroff 2> /dev/null; for _ in $(seq 60); do sudo kill -0 "$(sudo cat $V/pid 2> /dev/null)" 2> /dev/null || break; sleep 1; done
start 1 1024; up || exit 1; vm 'uname -r; nproc; free -m'; m=$(vm "awk '/^MemTotal/{print int(\$2/1024)}' /proc/meminfo"); s=$(vm "awk '/^SwapTotal/{print int(\$2/1024)}' /proc/meminfo"); [ "$m" -ge 930 ] && [ "$m" -le 985 ] && [ "$s" -ge 2000 ]; ok $? "one processor, $m MB and $s MB of swap, as the server (961 and 2047)"
in_ ready > $V/ready 2>&1; ok $? "as production is today, inside it" $V/ready; [ $bad = 0 ] || exit 1; in_ sizes
sudo mkdir -p /var/www/abaad; vm cat env | sudo tee /var/www/abaad/.env > /dev/null; sudo chmod 644 /var/www/abaad/.env; vm cat job.json > /tmp/job.json; echo '127.0.0.1 app.abaadapp.om' | sudo tee -a /etc/hosts > /dev/null; tunnel; in_ watch; sell; ok $? "a shop sells from outside"; [ -e /tmp/load.ready ] || exit 1

echo "── the owner's one command, on the tools the server has today ──"
step "another key is refused; the new tools, back to the old, and the new again" tools; step "one owner for each" one 5
echo "── the making of room, by itself, from what the server had (232 MB) ──"
in_ leave 232; s=$(in_ now); t=$(mark); step "room is made, the screens answer, and the background is the same one and works" room; sleep 75; in_ low "$s"; step "75 s after it the background still runs its schedule and sends its letters" works "$s"; echo "      faults seen by the shop: $(faults "$t")"; [ "$(faults "$t")" = 0 ]; ok $? "no request failed" $F; in_ sizes
echo "── a whole install through the door, from 232 MB, with its real backup ──"
step "a package is made" pack one; in_ leave 232; s=$(in_ now); t=$(mark); step "it is installed" install one; in_ low "$s"; ok $? "nothing was killed for memory"; sleep 5; echo "      faults seen by the shop: $(faults "$t")"; step "one owner for each" one 10; sleep 70; step "the background works after it" works "$s"; step "three quiet minutes, the memory minute by minute" calm; step "the readings, asked once" readings
echo "── and the whole way back, from 232 MB ──"
in_ leave 232; s=$(in_ now); t=$(mark); step "back to the package before" back one; in_ low "$s"; ok $? "nothing was killed for memory"; sleep 5; echo "      faults seen by the shop: $(faults "$t")"; step "one owner for each" one 10; sleep 70; step "the background works after it" works "$s"
echo "── on the edge ──"
step "another package" pack edge; in_ leave 90; s=$(in_ now); t=$(mark); step "installed whole, or refused before anything is touched" edge edge; in_ low "$s"; ok $? "nothing was killed for memory"; echo "      faults seen by the shop: $(faults "$t")"; step "Node serves, one owner for each" one 10; in_ free; sleep 70; step "the background works after it" works "$s"
echo "── enough before the change, and too little while Laravel serves ──"
step "another package" pack squeezed; in_ leave 232; s=$(in_ now); t=$(mark); step "Node is refused, asked again, and comes back with the new package" squeeze squeezed; in_ low "$s"; ok $? "nothing was killed for memory"; echo "      faults seen by the shop: $(faults "$t")"; step "Node serves, one owner for each" one 10; sleep 70; step "the background works after it" works "$s"
echo "── room that cannot be made: the 250 are asked for as they are ──"
step "another package" pack two; in_ leave 200; in_ noswap; s=$(in_ now); step "refused, and what serves goes on" refused two; in_ low "$s"; ok $? "nothing was killed for memory"; step "one owner for each" one 5
echo "── one at a time ──"
in_ free; step "a backup asked for during an install waits for it, and a restore is refused" beside two; step "one owner for each" one 10
step "and during a backup: no making of room, and the way back waits" duringbackup two; step "one owner for each" one 10
count "all of it: nothing lost and nothing twice"

echo "── the backup, whole, and Node on what it restores ──"
step "a backup made while Node serves opens and matches its manifest" backup; echo "      tables with data, opened with the owner's own key alone: $(in_ opens)"; step "it restores into a database apart, and the books are sound" restoretest; step "the daily run" daily; st=$(in_ stamp)
step "a restore of production is refused while Node serves" restorerefused "$st"
MIN_SALES=5 sell; sleep 20; count "the shop went on selling after that backup"
step "everything to Laravel first" fullback; step "the restore of production" restore "$st"; step "between it and its resume nothing is moved" pending; step "resume" resume
step "every table has the rows it had when the backup was made" samerows; step "Node serves again, on the restored database" fullgo; step "one owner for each" one 10; MIN_SALES=20 sell; ok $? "the shop sells on it"; s=$(in_ now); sleep 75; step "and its background works" works "$s"; count "on the restored database: nothing lost and nothing twice"; in_ sizes
echo "$([ $bad = 0 ] && echo PASS || echo FAIL)  $n checks, $bad failed, $((SECONDS - T0))s"; exit $((bad > 0))
