# يقرؤه vm.sh بعد التحويل: أوّلُ شهرٍ يمرّ على Node وحده، ثمّ استعادةٌ كاملة. لا ساعةَ تُمسّ غيرُ ساعة الآلة الافتراضيّة.
# العاملُ الحيُّ نفسُه لا يُعاد بدؤه: تُقدَّم الساعةُ إلى ما قبل كلّ موعدٍ بـ75 ثانية (يفوته ما بينهما، ويُسمّيه «missed»)، ومنتصفُ الليل يمرّ بلا قفز
step() { local t="$1"; shift; in_ "$@" > $V/step 2>&1; local r=$?; ok $r "$t" $V/step; [ $r != 0 ] || cut -c1-260 $V/step | sed 's/^/      /'; return $r; }
at() { TZ=Asia/Muscat date -d "$1" +%s; }
echo "── PHP and Laravel's code leave the machine ──"
in_ free; step "no php on this machine, and none of Laravel's code" nophp; step "the real tools of backup and their hour" tools; step "one owner for each" one 60
touch /tmp/load.stop; wait $LOAD; ok $? "until here: nothing lost and nothing twice" /tmp/load.result
N1=$(TZ=Asia/Muscat date -d "$(TZ=Asia/Muscat date +%Y-%m-01) +1 month" +%F); LAST=$(date -u -d "$N1 -1 day" +%F); OLDM=${LAST%-*}; echo "      the month that opens: $N1"
step "a shop whose subscription ends that night, another a day later, and a salary" seed "$LAST" "$N1"
echo "── the last minutes of the month, midnight, and the first of the new one: no jump ──"
in_ clock $(($(at "$LAST 23:54") - 15)); W0=$(in_ epoch); s=$(in_ now); t=$(mark); sell quiet; ok $? "a shop sells through the night" $V/load
for _ in $(seq 70); do [ "$(in_ epoch)" -ge "$(at "$N1 00:01:20")" ] && break; sleep 10; done
echo "── the hours of the first day ──"
for h in 00:10 01:30 02:00 02:30 03:00 03:30 03:40 04:30 05:00 05:30 06:00 06:10 06:20 06:30 07:00 07:30 08:00 08:30 09:00; do
  x=$(at "$N1 $h"); [ $((x - 75)) -le "$(in_ epoch)" ] || in_ clock $((x - 75)) > /dev/null; for _ in $(seq 40); do [ "$(in_ epoch)" -ge $((x + 6)) ] && break; sleep 3; done
done; sleep 40
in_ ran "$W0" > $V/ran; grep -v 'missed' $V/ran | cut -f1-5 | cut -c1-200 | grep -vE 'instagram:answer-pending|reconcile-|fulfil-paid' | sed 's/^/      /'
[ -s $V/ran ] && ! awk -F'\t' '$3=="error"||($4!=""&&$4!="0")' $V/ran | grep .; ok $? "nothing of the schedule failed" $V/ran
[ -z "$(awk -F'\t' '$3=="ran"{print $1 $2}' $V/ran | sort | uniq -d)" ]; ok $? "nothing ran twice for one hour" $V/ran
while read -r d h c; do [ "$(awk -F'\t' -v k="$d $h" -v c="$c" '$1==k && $2==c && $3=="ran" && $4=="0"' $V/ran | wc -l)" = 1 ]; ok $? "$h  $c"; done <<L
$LAST 23:55 report:daily-summary
$N1 00:00 payment-links:expire
$N1 00:10 subscriptions:expire
$N1 01:30 finance:post-missing-sales
$N1 02:00 backup:run
$N1 02:30 trash:purge
$N1 03:00 archive:monthly
$N1 03:30 queue:prune-failed --hours=720
$N1 03:40 cache:prune-expired
$N1 04:30 instagram:refresh-tokens
$N1 05:00 domains:check
$N1 05:30 expenses:release-prepaid
$N1 06:00 payroll:open-drafts
$N1 06:20 payroll:accrue-expenses
$N1 06:20 pos:printing-watch
$N1 06:30 whatsapp:own-billing
$N1 07:00 reports:email
$N1 07:30 subscriptions:notify
$N1 08:00 alerts:low-stock
$N1 08:30 alerts:smart
$N1 09:00 invoices:remind
L
! grep -q 'purge:check' $V/ran; ok $? "purge:check stays off, by the owner's decision"
is() { local g; g=$(in_ sql "$2"); echo "      $g"; [ "$g" = "$3" ]; ok $? "$1 (expected $3)"; }
echo "── what the night wrote ──"
is "the subscription that ended is closed; the one whose last day is today is not" "select string_agg(id || ':' || status, ' ' order by id) from businesses where id in (1, 2, 5)" "1:نشط 2:منتهي 5:نشط"
is "the month that closed is archived for the shop, once, and its file is ready" "select count(*) || ' ' || max(status) || ' ' || max(period_start) || ' ' || max(period_end) from business_archives where business_id = 1 and archive_type = 'monthly'" "1 جاهز $OLDM-01 $LAST"
is "the salary of the new month, once" "select count(*) || ' ' || max(payroll_period) || ' ' || max(amount) from expenses where business_id = 1 and payroll_key is not null" "1 $N1 300.000"
is "no draft of salaries opened by itself: that policy is off for every shop" "select count(*) from payroll_runs" 0
is "sales are on both sides of midnight, each in its own month" "select (count(*) filter (where created_at < '$N1') > 0) || ' ' || (count(*) filter (where created_at >= '$N1') > 0) || ' ' || count(*) filter (where j.d is distinct from o.created_at::date) from orders o left join lateral (select max(entry_date) d from journal_entries where sourceable_id = o.id and sourceable_type = 'App\\Models\\Order') j on true where o.created_at >= '$LAST'" "true true 0"
is "every entry of the books is balanced" "select count(*) from (select journal_entry_id from journal_lines group by 1 having sum(debit) <> sum(credit)) x" 0
step "the daily backup ran at its own hour, by cron" daily "$W0"; in_ low "$s"; sleep 3; echo "      faults seen by the shop: $(faults "$t")"; [ "$(faults "$t")" = 0 ]; ok $? "no request of the shop failed" $F
count "all night: nothing lost and nothing twice"

echo "── a backup, and a whole restore of production, without PHP ──"
step "a backup, by hand" tool create; st=$(in_ stamp); step "it opens, and matches its manifest" tool verify latest --decrypt; step "it restores into a database apart" tool restore-test latest; in_ rows made > /dev/null
MIN_SALES=20 sell; sleep 45; count "the shop goes on selling after it"; in_ rows later > /dev/null
step "the restore" typed "RESTORE abaad FROM $st" "restore $st" '6/6 DONE'; [ "$(site /login)" = 503 ]; ok $? "a page of rest until the owner says so"
step "resume" typed "RESUME abaad" resume 'the site and the queue are on'; step "one owner for each" one 60; in_ rows back > /dev/null; step "every table has what it had when the backup was made" samerows made back
MIN_SALES=20 sell; ok $? "the shop sells on it" $V/load; w=$(in_ epoch); sleep 75; [ -n "$(in_ ran "$w" | grep -P '\tran\t0')" ]; ok $? "and its schedule works"; count "on the restored database: nothing lost and nothing twice"
in_ rows sold > /dev/null; step "a second restore" typed "RESTORE abaad FROM $st" "restore $st" '6/6 DONE'; step "and the way back from it: the database that was there returns" typed "ROLL BACK abaad" rollback-restore 'Done. The site and the queue stay off'; step "resume" typed "RESUME abaad" resume 'the site and the queue are on'; step "one owner for each" one 60; in_ rows undone > /dev/null; step "every table has what it had before the second restore" samerows sold undone
echo "$([ $bad = 0 ] && echo PASS || echo FAIL)  $n checks, $bad failed, $((SECONDS - T0))s"
