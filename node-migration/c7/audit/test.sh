#!/bin/bash
# يختبر الاستعلام على نسخةٍ من قاعدة الفتحة الاصطناعيّة: سليمةٌ لا تُخرج شيئًا، وكلُّ عطبٍ يُزرع يُسمّى، والتشغيلُ بمعاملةٍ للقراءة فقط.   bash node-migration/c7/audit/test.sh
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)/env.sh" || exit 1
D="${ABAAD_POC_DB}_audit"; Q="$POC/c7/audit/payroll-runs-vs-entries.sql"; fail=0
bash "$POC/servers.sh" stop-keep-db > /dev/null
psql -d postgres -qAtc "drop database if exists $D with (force)" -c "create database $D template $ABAAD_POC_DB"; bash "$POC/servers.sh" start > /dev/null
p() { psql -d "$D" -XqAt -v ON_ERROR_STOP=1 "$@"; }; audit() { PGOPTIONS='-c default_transaction_read_only=on -c statement_timeout=30000' psql -d "$D" -XqAt -v ON_ERROR_STOP=1 -f "$Q"; }
found() { audit | sed -n '/===== 2/,$p' | grep '|' ; }
p -c "update businesses set is_demo = false" > /dev/null
sums() { p -c "select md5(string_agg(t::text, '' order by t.id)) from payroll_runs t" -c "select md5(string_agg(t::text, '' order by t.id)) from payroll_lines t" -c "select md5(string_agg(t::text, '' order by t.id)) from journal_lines t"; }
before=$(sums); clean=$(found); [ -z "$clean" ] && echo "PASS سليمة: لا صفوف" || { echo "FAIL السليمةُ أخرجت: $clean"; fail=1; }
[ "$before" = "$(sums)" ] && echo "PASS لم يتبدّل صفّ" || { echo "FAIL تبدّل صفّ"; fail=1; }
R=$(p -c "select id from payroll_runs where business_id = 1 and status <> 'مسودة' order by id desc limit 1"); DR=$(p -c "select id from payroll_runs where business_id = 1 and status = 'مسودة' limit 1")
A="(select id from journal_entries where sourceable_type = 'App\\Models\\PayrollRun' and sourceable_id = $R and source = 'رواتب')"
plant() { # الاسمُ المنتظر، والعطب
  local want=$1; shift; p -c "create table keep_r as table payroll_runs" -c "create table keep_l as table payroll_lines" -c "create table keep_e as table journal_entries" -c "create table keep_j as table journal_lines" > /dev/null
  p -c "set session_replication_role = replica" "$@" > /dev/null; got=$(found)
  if grep -q "$want" <<< "$got"; then echo "PASS $want"; else echo "FAIL $want ⇐ ${got:-لا شيء}"; fail=1; fi
  p -c "set session_replication_role = replica" -c "truncate payroll_runs, payroll_lines, journal_entries, journal_lines cascade" > /dev/null 2>&1 || true
  p -c "set session_replication_role = replica" -c "insert into payroll_runs table keep_r" -c "insert into payroll_lines table keep_l" -c "insert into journal_entries table keep_e" -c "insert into journal_lines table keep_j" -c "drop table keep_r, keep_l, keep_e, keep_j" > /dev/null
}
late="insert into payroll_lines (payroll_run_id, user_id, employee_name, basic, allowances, overtime, deductions, net, paid, paid_amount, created_at, updated_at) select id, (select id from users where email = 'admin_a@poc.test'), 'x', 77, 0, 0, 0, 77, false, 0, approved_at + interval '1 second', now() from payroll_runs where id = $R"
plant 'سطرٌ أُضيف بعد الاعتماد' -c "$late" -c "update payroll_runs set net = net + 77, gross = gross + 77 where id = $R"
plant 'المستحقُّ في القيد غيرُ صافي المسيرة' -c "$late" -c "update payroll_runs set net = net + 77, gross = gross + 77 where id = $R"
plant 'المستحقُّ في القيد غيرُ صافي السطور' -c "delete from payroll_lines where id = (select id from payroll_lines where payroll_run_id = $R and net > 0 order by id limit 1)"
plant 'صافي المسيرة غيرُ مجموع سطورها' -c "update payroll_runs set net = net + 0.001 where id = $R"
plant 'سطرٌ صافيه غيرُ أجزائه' -c "update payroll_lines set basic = basic + 66.668 where payroll_run_id = $R"
plant 'مصروفُ القيد غيرُ مستحقّ السطور' -c "update payroll_lines set basic = basic + 1, deductions = deductions + 1 where payroll_run_id = $R"
plant 'قيدٌ بلا مسيرة' -c "delete from payroll_runs where id = $R" -c "delete from payroll_lines where payroll_run_id = $R"
plant 'معتمدةٌ بلا قيد استحقاق' -c "delete from journal_lines where journal_entry_id = $A" -c "delete from journal_entries where id = $A"
plant 'أكثرُ من قيد استحقاق' -c "insert into journal_entries (id, business_id, number, entry_date, description, source, sourceable_type, sourceable_id, posted, created_at, updated_at) select 99999999, business_id, 'JV-X', entry_date, 'x', source, sourceable_type, sourceable_id, true, now(), now() from journal_entries where id = $A"
plant 'قيدٌ غيرُ متوازن' -c "update journal_lines set debit = debit + 0.001 where id = (select min(id) from journal_lines where journal_entry_id = $A and debit > 0)"
plant 'معكوسٌ أو غيرُ مرحَّل' -c "update journal_entries set reversed_at = now() where id = $A"
plant 'مسودةٌ لها قيد' -c "update payroll_runs set status = 'مسودة' where id = $R"
plant 'المصروفُ في القيود غيرُ المدفوع في السطور' -c "update payroll_lines set paid = false, paid_amount = 0 where payroll_run_id = $R"
PGOPTIONS='-c default_transaction_read_only=on' psql -d "$D" -XqAt -c "update payroll_runs set net = net" 2>&1 | grep -q 'read-only' && echo "PASS الكتابةُ مرفوضةٌ في الجلسة نفسها" || { echo "FAIL الجلسةُ تكتب"; fail=1; }
source <(sed -n '/^measure_check_sql/,/^}/p' "$POC/../ops/backup/abaad-backup"); die() { echo "FAIL measure يرفضه: $*"; exit 1; }; TEST_MODE=1; (measure_check_sql "$Q") && echo "PASS يقبله فحصُ abaad-backup measure" || fail=1
psql -d postgres -qAtc "drop database if exists $D with (force)"; echo "$([ $fail = 0 ] && echo ok || echo FAIL) audit"; exit $fail
