# ABAAD — the console views (sourced by run-more.sh: same cluster, same helpers). Every merchant read live, counts only,
# "verified" only from what a restore-test read back, files compared with the archive listing, the read-only SSH entry.
psql -X -q -d abaadtest <<'SQL'
alter table businesses add column status text default 'active', add column is_demo bool default false, add column created_at timestamp default (now() at time zone 'Asia/Muscat') - interval '30 days', add column logo text;
create table if not exists branches (id serial primary key, business_id int, name text);
create table if not exists customers (id serial primary key, business_id int, name text, phone text);
alter table products add column image text;
alter table expenses add column attachment text;
insert into branches (business_id, name) values (1, 'main'), (1, 'second'), (2, 'main');
insert into customers (business_id, name, phone) values (1, 'Customer Secret Name', '99887766');
update businesses set logo = 'logos/b1.png' where id = 1;
update products set image = 'products/p1.jpg' where business_id = 1;
update products set image = '../../../etc/passwd' where business_id = 2;
update expenses set attachment = 'expenses/1/e.pdf' where business_id = 1;
SQL
mkdir -p "$W/app/storage/app/public/products" "$W/app/storage/app/public/logos" "$W/app/storage/app/private/expenses/1" "$W/app/storage/app/public/website/1"
printf 'img' > "$W/app/storage/app/public/products/p1.jpg"; printf 'logo' > "$W/app/storage/app/public/logos/b1.png"
printf 'pdf' > "$W/app/storage/app/private/expenses/1/e.pdf"; printf 'site' > "$W/app/storage/app/public/website/1/index.html"
lo() { Q abaadtest "select count(*) from orders where business_id=$1"; }

out="$(T merchants 2>&1)"; rc=$?
check "C01 merchants: every merchant read live, with its branches and orders (counts match the database)" \
    bash -c "[ $rc -eq 0 ] && grep -Eq '^1 +[0-9-]+ +$(lo 1) .* active  synthetic A$' <<< '$out' && grep -Eq '^2 .*synthetic B$' <<< '$out' && grep -Eq '^1 +[0-9-]+ +[0-9]+ +[0-9]+ +[0-9]+ +[0-9]+ +2 +4 +(yes|NO) ' <<< '$out'"
check "C02 no customer data is ever shown (name/phone of a customer)" bash -c "! grep -q 'Customer Secret Name\|99887766' <<< '$out'"
Q abaadtest "insert into businesses (name, created_at) values ('synthetic C new', now() at time zone 'Asia/Muscat')" >/dev/null
out="$(T merchants 2>&1)"
check "C03 a merchant who joins appears by itself, marked NOT verified until a restore-test reads it back" bash -c "grep -Eq '^3 .* NO .*synthetic C new$' <<< '$out'"
out="$(T merchant 3 2>&1)"; rc=$?
check "C04 merchant 3: newest backup made BEFORE it joined, not verified — both said as warnings" \
    bash -c "[ $rc -eq 0 ] && grep -q 'made BEFORE the merchant joined' <<< '$out' && grep -q 'NOT verified yet' <<< '$out' && grep -q 'WARNING' <<< '$out'"
sleep 1; T create >/dev/null 2>&1; T restore-test latest >/dev/null 2>&1
out="$(T merchant 3 2>&1)"
check "C05 after a backup and a restore-test that contain it: VERIFIED, with the counts read from the restored copy" \
    bash -c "grep -q 'made after the merchant joined' <<< '$out' && grep -q 'VERIFIED in abaad-' <<< '$out'"
out="$(T merchant 1 2>&1)"
check "C06 merchant 1: its files are found by folder (id) and by its records' paths; a path escaping storage is ignored" \
    bash -c "grep -q 'files:           4 files' <<< '$out' && grep -q 'orders=$(lo 1)' <<< '$out'"
check "C06b …and no files backup lists them yet → a warning" bash -c "grep -q 'WARNING' <<< '$out'"
T files >/dev/null 2>&1
out="$(T merchant 1 2>&1)"
check "C07 after a files backup: its listing holds all 4 of the merchant's files, no warning" \
    bash -c "grep -q 'lists 4 of these 4 files' <<< '$out' && grep -q 'warnings:        none' <<< '$out'"
LST="$(ls -1 "$W"/out/files/*.list | sort | tail -1)"
check "C07b the listing beside the archive: paths only, root-only (600)" bash -c "grep -qx 'storage/app/public/products/p1.jpg' '$LST' && [ \"\$(stat -c %a '$LST' 2>/dev/null || stat -f %Lp '$LST')\" = 600 ]"
printf 'new' > "$W/app/storage/app/private/expenses/1/new.pdf"
out="$(T merchant 1 2>&1)"
check "C08 a file added after the files backup: 4 of 5, and a warning says the weekly backup will add it" \
    bash -c "grep -q 'lists 4 of these 5 files' <<< '$out' && grep -q 'newer than the last files backup' <<< '$out'"
out="$(T merchant '1;x' 2>&1)"; rc=$?
check "C09 merchant takes digits only" bash -c "[ $rc -ne 0 ] && grep -q 'digits only' <<< '$out'"
out="$(T merchant 999 2>&1)"; rc=$?
check "C09b an unknown id is said so" bash -c "[ $rc -ne 0 ] && grep -q 'no merchant with id 999' <<< '$out'"
ok_views=1; for v in server keys storage offsite security "log 5" help list; do T $v >/dev/null 2>&1 || { ok_views=0; echo "   view failed: $v"; }; done
check "C10 the read-only views all answer: server keys storage offsite security log help list" test "$ok_views" = 1
out="$(T keys 2>&1)"
check "C11 keys: shows fingerprints, never key material" bash -c "grep -q 'database backups:' <<< '$out' && ! grep -q 'PRIVATE KEY' <<< '$out'"
out="$(T menu </dev/null 2>&1)"; rc=$?
check "C12 the menu needs a terminal" bash -c "[ $rc -ne 0 ] && grep -q 'needs a terminal' <<< '$out'"
if command -v script >/dev/null 2>&1; then
    if [ "$(uname)" != Darwin ]; then out="$( (sleep 1; printf '2\n\n0\n') | script -qec "bash '$TOOL' menu" /dev/null 2>&1)"
    else out="$( (sleep 1; printf '2\n\n0\n') | script -q /dev/null bash "$TOOL" menu 2>&1)"; fi
    check "C13 the menu at a real terminal: choice 2 shows every merchant, 0 leaves" bash -c "grep -q 'MERCHANTS in abaadtest' <<< \"\$1\"" _ "$out"
else ok "C13 (no script(1) here — skipped)"; fi
n0="$(count)"; out="$( (sleep 1; printf '5\nno\n0\n') | { if [ "$(uname)" != Darwin ]; then script -qec "bash '$TOOL' menu" /dev/null; else script -q /dev/null bash "$TOOL" menu; fi; } 2>&1)"
check "C14 a backup from the menu needs the typed word: a wrong word makes nothing" bash -c "[ $(count) -eq $n0 ]"
# the read-only SSH entry: only the views, only digits
okw=1
for c in "status" "merchant 12" "log 50" "verify all" "" ; do r="$(SSH_ORIGINAL_COMMAND="$c" ABAAD_OPS_SHELL_TEST=1 bash "$ROOT/ops/backup/abaad-ops-shell" 2>&1)"; grep -q '^RUN ' <<< "$r" || { okw=0; echo "   not allowed: [$c]"; }; done
for c in "restore latest" "create" "prune" "restore-test latest" "merchant 1;id" "merchant" "merchant 1 2" "log 1 2" "verify all --decrypt" "files-extract latest" 'status$(id)' "STATUS" "rollback-restore" "resume" "recover"; do
    r="$(SSH_ORIGINAL_COMMAND="$c" ABAAD_OPS_SHELL_TEST=1 bash "$ROOT/ops/backup/abaad-ops-shell" 2>&1)"; grep -q '^refused' <<< "$r" || { okw=0; echo "   NOT refused: [$c]"; }
done
check "C15 abaad-ops-shell: the read-only views pass, everything else (restore, create, prune, decrypt, odd characters) is refused" test "$okw" = 1

# ── read-only menu: under sudo (the abaad-ops account) a backup or a restore-test is never run ──
TT() { if [ "$(uname)" != Darwin ]; then script -qec "$1" /dev/null; else script -q /dev/null bash -c "$1"; fi; }
n0="$(count)"; out="$( (sleep 1; printf '5\n7\n0\n') | TT "SUDO_USER=abaadops bash '$TOOL' menu" 2>&1)"
check "C16 the menu under sudo (read-only account): 'create' and 'restore-test' only print the root command, nothing runs" \
    bash -c "[ $(count) -eq $n0 ] && [ \$(grep -c 'يحتاج root' <<< \"\$1\") -eq 2 ] && grep -q 'قراءة فقط' <<< \"\$1\"" _ "$out"

# ── purge copies: reported, never archived, never touched ───────────────────
mkdir -p "$W/purge/biz9"; printf 'purged-shop-data' > "$W/purge/biz9/x.json"
sleep 1; PURGE_COPIES_DIR="$W/purge" T files >/dev/null 2>&1
LST="$(ls -1 "$W"/out/files/*.list | sort | tail -1)"
check "C17 a purged merchant's copy is NOT in the weekly files backup, and is left as it is" \
    bash -c "! grep -q 'purge\|biz9' '$LST' && [ -f '$W/purge/biz9/x.json' ]"
out="$(PURGE_COPIES_DIR="$W/purge" T security 2>&1)"
check "C17b security reports it (count, not in backups)" bash -c "grep -q '1 files — NOT in the backups' <<< '$out'"

# ── every merchant, present and future, must be proven by a restore-test ───
Q abaadtest "insert into businesses (name, created_at) values ('synthetic D old', (now() at time zone 'Asia/Muscat') - interval '10 days')" >/dev/null
DID="$(Q abaadtest "select max(id) from businesses")"
out="$(T check 2>&1)"; rc=$?
check "C18 check alerts a merchant older than 8 days that the last restore-test did not read back" \
    bash -c "[ $rc -ne 0 ] && grep -q 'merchants not proven by the last restore-test: $DID' <<< '$out'"
sleep 1; T create >/dev/null 2>&1; T restore-test latest >/dev/null 2>&1
out="$(T check 2>&1)"
check "C18b after a restore-test that reads it back, the alert is gone" bash -c "! grep -q 'merchants not proven' <<< '$out'"

# ── a merchant's name cannot write to the owner's terminal ──────────────────
Q abaadtest "update businesses set name = E'evil\\033[2J\\033]0;x\\007name', status = E'act\\033[31mive' where id = $DID" >/dev/null
out="$(T merchants 2>&1; T merchant "$DID" 2>&1)"
check "C19 control characters in a merchant's name or status never reach the terminal" bash -c "! printf '%s' \"\$1\" | grep -q \$'\\033' && ! printf '%s' \"\$1\" | grep -q \$'\\007' && grep -q 'evil' <<< \"\$1\"" _ "$out"

# ── live vs restored: the difference is shown, never taken as proven ────────
sleep 1; T create >/dev/null 2>&1; T restore-test latest >/dev/null 2>&1
out="$(T merchant 1 2>&1)"
check "C20 right after a restore-test: same counts, said as numbers only (no claim that today's content is proven)" bash -c "grep -q 'live vs restored: same counts (numbers only' <<< '$out' && ! grep -q 'everything this merchant has is proven' <<< '$out'"
Q abaadtest "insert into orders (business_id, total) values (1, 5), (1, 6)" >/dev/null
out="$(T merchant 1 2>&1)"; lst="$(T merchants 2>&1)"
check "C20b two orders written after the tested backup: shown as +2, NOT proven, a warning; the list shows Δ-orders +2" \
    bash -c "grep -q 'live vs restored: orders +2 ' <<< '$out' && grep -q 'NET change in counts' <<< '$out' && grep -q 'WARNING: *counts changed since the tested backup (net): orders +2' <<< '$out' && grep -Eq '^1 .* yes +\+2 ' <<< '$lst'"
Q abaadtest "delete from orders where id in (select id from orders where business_id = 1 order by id desc limit 3)" >/dev/null
out="$(T merchant 1 2>&1)"
check "C20c two added and three deleted since the tested backup: the NET change, orders -1 (not 'new orders')" bash -c "grep -q 'live vs restored: orders -1 ' <<< '$out' && grep -q 'added minus deleted' <<< '$out'"
