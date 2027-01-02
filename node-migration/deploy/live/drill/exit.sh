# يقرؤه vm.sh بعد التحويل: خروجُ PHP وكودِ Laravel بالسكربت الذي يشغّله المالك نفسِه (php-exit.sh)، والبيعُ جارٍ. ثمّ عودتُهما، حتى يخدم Laravel وحده.
step() { local t="$1"; shift; in_ "$@" > $V/step 2>&1; local r=$?; ok $r "$t" $V/step; [ $r != 0 ] || cut -c1-220 $V/step | tail -${LINES_:-14} | sed 's/^/      /'; return $r; }
# بابُ التركيب يُردّ إن قلّت الذاكرةُ لحظتَها، ولا يتبدّل شيء: يُعاد الطلبُ كما يعيده صاحبُه. وما رُدّ لغيرها يسقط
insist() { local i; for i in 1 2 3 4 5 6; do in_ install "$1" > $V/step 2>&1 && { ok 0 "it is installed (asked $i times)" $V/step; return; }; [ "$(grep -c '^STOP' $V/step)" = 1 ] && grep '^STOP  memory available' $V/step | sed 's/^/      /' || break; sleep 15; done; ok 1 "it is installed" $V/step; }
quiet_shop() { sleep 3; echo "      faults seen by the shop: $(faults "$t")"; [ "$(faults "$t")" = 0 ]; ok $? "no request of the shop failed" $F; }
papers() { "$B/runtime/node" --no-warnings $V/pdf.mjs "$(in_ orders)"; ok $? "an invoice, a receipt, a tax invoice and the list of all orders"; }
# نسخةُ الماك بأداتها، من خارج الآلة: تنسخ وتشفّر وتستعيد هنا
printf '#!/bin/bash\nfor a; do l=$a; done; case " $* " in *" -fN "* | *" -O exit "*) exit 0 ;; esac; n=; [ "$1" != -n ] || n=-n\nexec ssh $n %s drill@127.0.0.1 "sudo bash -c $(printf %%q "$l")"\n' "${O[*]}" > $V/mac-ssh; chmod 755 $V/mac-ssh
mac() { printf 'yes\ndrill-password-only\ndrill-password-only\n' | SSH_BIN=$V/mac-ssh PGBIN=/usr/lib/postgresql/16/bin ABAAD_BACKUP_DEST=$V/mac ABAAD_MIN_MB=100 bash "$R/node-migration/deploy/mac-backup/abaad-mac-backup.sh" run > $V/step 2>&1; ok $? "the copy on the owner's machine: $1" $V/step; grep -E '^(OK|BAD|LOOK|      Node|BACKUP-OK)' $V/step | cut -c1-200 | sed 's/^/      /'; grep -q 'القفلُ المشترك بيد النسخ' $V/step && grep -q '^BACKUP-OK' $V/step && ! grep -q '^BAD' $V/step && [ -n "$(grep 'حزمُ PHP المحفوظة للرجوع' $V/step)" ]; ok $? "it holds what runs now, and the way back"; rm -rf "${V:?}/mac"; }
in_ free; echo "── as the server is now: PHP 8.3 and 8.4 are installed, and at rest ──"
step "PHP is at rest, both of them" aswas; step "the real tools of backup" tools; step "a real backup" tool create; step "an image of a product" image
if [ "$PART" = final ]; then
  # النسخةُ تُؤخذ قبل نقل الكود، كما أُخذت على جهاز المالك
  final() { local w="$1" pw="${3:-drill-password-only}"; printf '%s\n%s\n' "$pw" "${2:-}" | ABAAD_REPO="${REPO_:-$R}" SSH_BIN=$V/mac-ssh bash "$R/node-migration/deploy/live/php-final.sh" "$w" "$V/mac/$(ls $V/mac)" > $V/step 2>&1; }
  no() { local t="$1" say="$2"; shift 2; final "$@"; local r=$?; [ $r != 0 ] && grep -qE "$say" $V/step && ! grep -q '^FINAL' $V/step && [ "$(in_ kept sum)" = "$K0" ]; ok $? "$t: refused, and nothing is deleted" $V/step; grep -E '^(STOP|      (differs|not in))' $V/step | head -4 | cut -c1-200 | sed 's/^/      /'; }
  step "the packages are kept" exit keep; in_ prepare one; insist one; step "and back: there is a package before" back
  copy() { printf 'yes\ndrill-password-only\ndrill-password-only\n' | SSH_BIN=$V/mac-ssh PGBIN=/usr/lib/postgresql/16/bin ABAAD_BACKUP_DEST="$1" ABAAD_MIN_MB=100 bash "$R/node-migration/deploy/mac-backup/abaad-mac-backup.sh" run > $V/step 2>&1 && grep -q '^BACKUP-OK' $V/step && ! grep -q '^BAD' $V/step; }
  copy $V/mac; ok $? "the copy on the owner's machine, before the code moves" $V/step
  K0=$(in_ kept sum); no "PHP and the code are still in their places" 'STOP  PHP and Laravel are out already' delete DELETE
  step "a real backup" tool create; step "the code goes to the kept folder" exit code; step "the packages are taken out" exit packages; step "a history, as on the server" kept git; K0=$(in_ kept sum)
  echo "── what must stop it ──"
  no "a wrong password" 'STOP  the password is wrong' delete DELETE not-the-password
  in_ kept change; K0=$(in_ kept sum); no "one kept file differs from the copy" 'differs: code/var/www/abaad/app/Models/User.php' delete DELETE; in_ kept unchange
  in_ kept add; K0=$(in_ kept sum); no "a kept file is not in the copy" 'not in the copy: code/var/www/abaad/app/only-here.php' delete DELETE; in_ kept unadd
  in_ kept unpushed; K0=$(in_ kept sum); no "a commit is not on GitHub" 'STOP  its history is on GitHub \(commits not pushed: 1' delete DELETE; in_ kept pushed
  K0=$(in_ kept sum); REPO_=/tmp/nowhere no "GitHub does not answer: what it alone knows is not taken as pushed" 'STOP  its history is on GitHub \(commits not pushed: 1' delete DELETE
  in_ kept name; K0=$(in_ kept sum); no "a live setting names the folder" 'STOP  no live setting names it' delete DELETE; in_ kept unname
  in_ kept hold; ok $? "an install holds the lock, until it is told to end"; no "an install is running" 'STOP  an install is running' delete DELETE; in_ kept unhold; ok $? "it ended"
  final delete no; [ $? != 0 ] && grep -q '^FINAL-READY' $V/step && grep -q '^STOP  nothing was deleted' $V/step && [ "$(in_ kept sum)" = "$K0" ]; ok $? "the owner does not type the word: nothing is deleted" $V/step
  echo "── and then ──"
  t=$(mark); final check; [ $? = 0 ] && grep -q '^FINAL-READY' $V/step && [ "$(in_ kept sum)" = "$K0" ]; ok $? "the check alone: all of it is in the copy, and nothing is touched" $V/step; cut -c1-200 $V/step | sed 's/^/      /'
  final delete DELETE; [ $? = 0 ] && grep -q '^FINAL-OK' $V/step; ok $? "it is deleted" $V/step; tail -9 $V/step | cut -c1-200 | sed 's/^/      /'; step "the folder is gone; .env, storage and public are" kept gone
  step "an image of a product" image; papers; step "one owner for each" one 5; quiet_shop; count "nothing lost and nothing twice"; final delete DELETE; grep -q '^NOTHING-KEPT' $V/step; ok $? "a second time: there is nothing to delete" $V/step
  copy $V/mac2; r=$?; [ $r = 0 ] && grep -q 'لا Laravel ولا PHP على الخادم' $V/step; ok $? "the owner's next copy, after the deletion, is sound" $V/step; grep -E '^(OK|LOOK|      )' $V/step | cut -c1-200 | sed 's/^/      /'; rm -rf "${V:?}/mac2"
  step "the machine is quiet" calm; LINES_=30 step "the daily health check passes without it" day ready
  in_ prepare two; insist two; step "a package is installed without it, and back" back; step "a backup" tool create
  echo "$([ $bad = 0 ] && echo PASS || echo FAIL)  $n checks, $bad failed, $((SECONDS - T0))s"; return; fi
if [ "$PART" = day ]; then
  echo "── the owner's command, from end to end, while a shop sells ──"
  step "the packages are kept" exit keep; in_ snap before > /dev/null; in_ prepare one; insist one; step "and back: there is a package before" back; step "the machine is quiet" calm
  LINES_=40 step "it is ready: read, not touched" day ready; in_ snap a > /dev/null; step "nothing differs" samesnap before a
  in_ paused on; in_ day go 1 > $V/step 2>&1; [ $? != 0 ] && grep -q '^STOP  deploys are paused by someone else' $V/step; ok $? "somebody else holds the deploys: it does not begin" $V/step; in_ paused is; ok $? "and what he wrote stays"; in_ paused off; step "the machine is quiet" calm
  t=$(mark); (sleep 25; in_ paused is; echo $? > $V/held) & LINES_=70 step "ready, a backup, the code, the packages, a watch" day go 1; wait %+ 2> /dev/null; grep -q '^EXIT-OK' $V/step && grep -q '^WATCH-OK' $V/step; ok $? "it says so" $V/step; [ "$(cat $V/held)" = 0 ]; ok $? "no deploy could enter meanwhile"; ! in_ paused is; ok $? "and they may again after it"
  step "nothing of PHP or Laravel is left; .env, storage and public are" gone; quiet_shop; papers; count "nothing lost and nothing twice"
  step "all of it comes back" exit undo; in_ snap after > /dev/null; step "nothing differs" samesnap before after; step "one owner for each" one 5
  echo "── a fault after it: all of it comes back, and nobody asks for it ──"
  step "the machine is quiet" calm; LINES_=30 step "the site stops answering while it is watched" sick exit-day.sh 'three times in a row'; in_ snap w > /dev/null; step "nothing differs" samesnap before w; step "one owner for each" one 5
  step "the machine is quiet" calm; LINES_=30 step "the site does not answer after the packages: the code comes back too" sick php-exit.sh 'not as it should be: PHP comes back'; in_ snap p > /dev/null; step "nothing differs" samesnap before p; step "one owner for each" one 5; step "an image of a product" image
  echo "$([ $bad = 0 ] && echo PASS || echo FAIL)  $n checks, $bad failed, $((SECONDS - T0))s"; return; fi
echo "── what is to go: read, not touched ──"
LINES_=90 step "the plan is read" exit plan; cp $V/step $V/plan; grep -qE '^OK    only these [0-9]+ are taken out' $V/plan; ok $? "nothing but PHP would be taken out"; grep -q '^php8.3-cli ' $V/plan && grep -q '^php8.4-cli ' $V/plan; ok $? "both are in it"
step "the packages are not taken before the code is away" refuse packages 'the code is away'
t=$(mark); s=$(in_ now); step "the packages are kept, whole" exit keep; step "all that may change is written down" snap before
vm "sudo bash -c 'mkdir -p /root/abaad-node-deploy; touch /root/abaad-node-deploy/lock; nohup flock /root/abaad-node-deploy/lock sleep 25 > /dev/null 2>&1 &'"; sleep 1; printf 'yes\ndrill-password-only\ndrill-password-only\n' | SSH_BIN=$V/mac-ssh PGBIN=/usr/lib/postgresql/16/bin ABAAD_BACKUP_DEST=$V/mac ABAAD_MIN_MB=100 bash "$R/node-migration/deploy/mac-backup/abaad-mac-backup.sh" run > $V/step 2>&1; [ $? != 0 ] && grep -q 'another work is running' $V/step; ok $? "an install is running: the copy waits its turn, and copies nothing" $V/step; rm -rf "${V:?}/mac"; sleep 25
mac "with PHP and the code in their places"; vm "sudo flock -n /root/abaad-node-deploy/lock true"; ok $? "the shared lock is free after it"
echo "── the code of Laravel ──"
step "the site does not answer after it: the code goes back alone" broken code /var/www/abaad/artisan; step "as it was" snap a; step "nothing differs" samesnap before a
step "the code goes to the kept folder" exit code; step "an image of a product" image; step "one owner for each" one 5; quiet_shop
echo "── the packages ──"
step "not before there is a package to go back to" refuse packages 'there is a package before'
in_ prepare one; ok $? "a package is made"; insist one; step "and back" back
step "a package of others that needs PHP" other; step "so nothing is taken out" refuse packages 'only the packages of PHP'; step "it goes" otherout
step "the site does not answer after it: PHP comes back alone" broken packages /usr/bin/php8.4
step "the packages are taken out" exit packages; LINES_=4 step "nothing of PHP or Laravel is left; .env, storage and public are" gone; in_ low "$s"; quiet_shop
echo "── Abaad without them ──"
papers; step "an image of a product" image; step "a backup" tool create; step "it opens, and matches its manifest" tool verify latest --decrypt; step "the machine is quiet enough for the tool (it asks for a load under 0.7)" calm; step "it restores into a database apart" tool restore-test latest
mac "without PHP, and the code in the kept folder"
w=$(in_ epoch); sleep 75; in_ ran "$w" > $V/ran; grep -qP '\tran\t0' $V/ran && ! awk -F'\t' '$3=="error"||($4!=""&&$4!="0")' $V/ran | grep .; ok $? "the schedule works" $V/ran; quiet_shop
count "until here: nothing lost and nothing twice"
echo "── the machine starts again, truly ──"
pkill -f 'ssh .*2525:127.0.0.1:2525'; a=$(date +%s); vm sudo systemctl reboot 2> /dev/null; sleep 5; for _ in $(seq 300); do [ "$(site /health)" = 200 ] && break; sleep 0.5; done; [ "$(site /health)" = 200 ]; ok $? "the site answers $(($(date +%s) - a))s after the order to restart"
up; step "one owner for each, and nobody touched it" one 60; LINES_=4 step "nothing of PHP is there" gone; in_ watch
# بعد ساعةِ عملٍ متواصلٍ يبقى هنا نحو 247MB (لا swap في هذه الآلة) فيردّ بابُ التركيب، والحدُّ 250 لا يُنزل. فيُجرَّب التركيبُ بلا PHP بعد الإقلاع
in_ prepare two; ok $? "another package is made, without PHP"; insist two; step "and back" back; step "one owner for each" one 5; tunnel; MIN_SALES=10 sell quiet; ok $? "the shop sells again" $V/load; papers; in_ sizes
echo "── PHP and the code come back ──"
t=$(mark); step "the way back" exit undo; step "all that was written down is read again" snap after; step "nothing differs: packages, versions, settings, code" samesnap before after; [ "$(vm systemctl is-active php8.4-fpm)" != active ]; ok $? "PHP is at rest, as it was"; step "one owner for each" one 5; quiet_shop
echo "── and the oldest ways back work again ──"
t=$(mark); step "PHP starts, and Laravel answers its command" phpon; step "the old way, with Laravel's schedule" uncut; quiet_shop; count "nothing lost and nothing twice"
step "Laravel alone serves" laravel
echo "$([ $bad = 0 ] && echo PASS || echo FAIL)  $n checks, $bad failed, $((SECONDS - T0))s"
