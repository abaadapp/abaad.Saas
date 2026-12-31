# ABAAD — the platform's documents backup (sourced by run-more.sh: same cluster, same helpers, the server key installed).
# The daily pair (database + documents), its consistency check against the references the database holds, restore of both
# halves, a missing file, a damaged archive, an encryption failure, a full disk, symlinks, locks and the retention.
# Everything here is synthetic: dummy tables, dummy PDFs, a dummy key.

export DOCS_STATUS="$W/log/docs.status"
export COPYFILE_DISABLE=1   # macOS only (local runs): BSD tar must not add its "._" attribute entries; GNU tar on the server has none
h256() { shasum -a 256 "$1" | cut -d' ' -f1; }
docs_n() { ls -1 "$W"/out/docs/abaad-docs-*.tar.enc 2>/dev/null | wc -l | tr -d ' '; }
docs_new() { ls -1 "$W"/out/docs/abaad-docs-*.tar.enc 2>/dev/null | sort | tail -1; }
docs_parts() { ls -1 "$W"/out/docs/*.part 2>/dev/null | wc -l | tr -d ' '; }
P="$W/app/storage/app/private"
rm -f "$W/state/restore.state"; rm -rf "$W/state/lock" "$W/out/files/.lock"

# ── fixtures: the documents the code writes, and the rows that name them ─────────────────────────────────────
mkdir -p "$P/platform-files/1" "$P/documents/1" "$P/documents/2" "$P/signup-requests/R1" "$P/platform-attachments/b1" "$W/app/storage/app/public/platform"
printf '%%PDF original invoice INV-P-0001' > "$P/platform-files/1/final_invoice-aaaa.pdf"
printf '%%PDF full subscription file'      > "$P/platform-files/1/subscription_file-bbbb.pdf"
printf '%%PDF signed agreement AB-1'       > "$P/documents/1/signed-agr.pdf"
printf 'PNG signature of the owner'        > "$P/documents/1/signature-agr.png"
printf '%%PDF signed addendum AB-2'        > "$P/documents/2/signed-add.pdf"
printf 'PNG signature on the addendum'     > "$P/documents/2/signature-add.png"
printf '%%PDF preliminary document QT-1'   > "$P/signup-requests/R1/QT-P-0001-r1.pdf"
printf 'JPG payment proof'                 > "$P/platform-attachments/b1/proof.jpg"
printf 'PNG platform logo'                 > "$W/app/storage/app/public/platform/logo.png"
psql -X -q -d abaadtest <<SQL
set role appuser;
create table invoices (id serial primary key, business_id int, number text, agreement_document_id int);
create table platform_documents (id serial primary key, kind text, parent_document_id int, invoice_id int, pdf_path text, pdf_hash text, signature_path text);
create table platform_attachments (id serial primary key, business_id int, kind text, path text, sha256 text);
create table signup_request_documents (id serial primary key, pdf_path text, pdf_sha256 text);
create table platform_invoice_sends (id serial primary key, business_id int, invoice_id int, kind text, status text);
insert into invoices (business_id, number, agreement_document_id) values (1, 'INV-P-0001', 1);
insert into platform_documents (kind, parent_document_id, invoice_id, pdf_path, pdf_hash, signature_path) values
  ('agreement', null, 1, 'documents/1/signed-agr.pdf', '$(h256 "$P/documents/1/signed-agr.pdf")', 'documents/1/signature-agr.png'),
  ('addendum', 1, 1, 'documents/2/signed-add.pdf', '$(h256 "$P/documents/2/signed-add.pdf")', 'documents/2/signature-add.png'),
  ('agreement', null, null, null, null, null);
insert into platform_attachments (business_id, kind, path, sha256) values
  (1, 'final_invoice', 'platform-files/1/final_invoice-aaaa.pdf', '$(h256 "$P/platform-files/1/final_invoice-aaaa.pdf")'),
  (1, 'subscription_file', 'platform-files/1/subscription_file-bbbb.pdf', '$(h256 "$P/platform-files/1/subscription_file-bbbb.pdf")'),
  (1, null, 'platform-attachments/b1/proof.jpg', null);
insert into signup_request_documents (pdf_path, pdf_sha256) values ('signup-requests/R1/QT-P-0001-r1.pdf', '$(h256 "$P/signup-requests/R1/QT-P-0001-r1.pdf")'), (null, null);
insert into platform_invoice_sends (business_id, invoice_id, kind, status) values (1, 1, 'invoice', 'sent'), (1, 1, 'link', 'failed');
SQL
# what must come back from a restore: the links between invoice, agreement and addendum, the recorded hashes, the send log
docfp() { Q abaadtest "select md5(coalesce((select string_agg(id||':'||coalesce(agreement_document_id::text,''), ',' order by id) from invoices),'') || '|' || coalesce((select string_agg(id||':'||coalesce(kind,'')||':'||coalesce(parent_document_id::text,'')||':'||coalesce(invoice_id::text,'')||':'||coalesce(pdf_hash,'')||':'||coalesce(signature_path,''), ',' order by id) from platform_documents),'') || '|' || coalesce((select string_agg(id||':'||path||':'||coalesce(sha256,''), ',' order by id) from platform_attachments),'') || '|' || coalesce((select string_agg(id||':'||invoice_id||':'||kind||':'||status, ',' order by id) from platform_invoice_sends),''))"; }

# ── the daily pair, end to end (the script cron runs, with the real tool) ────────────────────────────────────
printf '#!/bin/bash\nexec bash "%s" "$@"\n' "$TOOL" > "$W/tool-x"; chmod 700 "$W/tool-x"
mkdir -p "$W/pub2"
DD=(env BACKUP_SCRIPT="$ROOT/ops/backup/abaad-backup.sh" STATUS="$W/log/daily.status" PUBLIC_STATUS="$W/pub2/backup.status" APP_RUN_AS=- TOOL="$W/tool-x")
sleep 1; out="$("${DD[@]}" bash "$ROOT/ops/backup/abaad-backup-daily.sh" 2>&1)"; rc=$?
DBN="$(basename "$(newest)")"; DF="$(docs_new)"; DB_="${DF%.tar.enc}"
check "D01 the daily run makes the pair: a database backup, then the documents archive, both OK" \
    bash -c "[ $rc -eq 0 ] && grep -q '^OK $DBN ' '$W/log/daily.status' && grep -q '^OK abaad-docs-.* pair=$DBN ' '$DOCS_STATUS' && [ -s '$DF' ] && [ -s '$DB_.key.cms' ]"
check "D02 the manifest ties the two: the database backup's name, its sha256, when the references were read; 8 references, all present" \
    bash -c "grep -qx 'pair_db=$DBN' '$DB_.manifest' && grep -qx 'pair_db_sha256=$(head -1 "$W/out/$DBN.sha256" | cut -d' ' -f1)' '$DB_.manifest' && grep -q '^refs_read_utc=20' '$DB_.manifest' && grep -qx 'refs=8' '$DB_.manifest' && grep -qx 'missing=0' '$DB_.manifest' && grep -qx 'consistency=ok' '$DB_.manifest' && grep -qx 'files=9' '$DB_.manifest' && grep -qx 'refs_source=database-backup' '$DB_.manifest' && grep -q ' match=snapshot ' '$DOCS_STATUS'"
check "D03 nothing in clear: not in the archive, not in the work area, no part left; read back and decrypted with the server key" \
    bash -c "! grep -aq 'original invoice' '$DF' && [ -z \"\$(ls -A '$W/ram')\" ] && [ $(docs_parts) -eq 0 ] && grep -qx 'verified=decrypted' '$DB_.manifest' && [ ! -e '$W/out/docs/.lock' ]"
check "D04 the log has one line for the pair with both names; the app's status copy has the DOCS line" \
    bash -c "grep -q 'DAILY PAIR COMPLETE db=$DBN docs=OK abaad-docs-' '$W/log/backup.log' && grep -q '^DOCS OK abaad-docs-' '$W/pub2/backup.status' && grep -q '^LAST_OK ' '$W/pub2/backup.status'"
out="$(T status 2>&1)"
check "D05 status: the documents line, the pair COMPLETE and matched against the backup itself; the final proof is named apart" bash -c "grep -q 'docs backup: *OK abaad-docs-' <<< '$out' && grep -q 'daily pair: *COMPLETE.*matched against the references inside that backup' <<< '$out' && grep -q 'pair proven by:' <<< '$out'"
out="$(T docs-test latest 2>&1)"; rc=$?
check "D06 docs-test: decrypts in a stream, every file matches its recorded hash" bash -c "[ $rc -eq 0 ] && grep -q 'every one of its 9 files matches' <<< '$out' && [ -z \"\$(ls -A '$W/ram')\" ]"

# ── restore of both halves: the database, then the documents, compared hash by hash ─────────────────────────
out="$(T restore-test latest 2>&1)"; rc=$?
check "D07 restore-test compares the RESTORED database's references with the paired archive: consistent" \
    bash -c "[ $rc -eq 0 ] && grep -q 'docs_pair=consistent docs_refs=8 docs_archive=decrypted' '$W/log/test.status'"
fp0="$(docfp)"; st="${DBN#abaad-}"; st="${st%.dump.cms}"
Q abaadtest "delete from platform_invoice_sends; update invoices set agreement_document_id = null; update platform_documents set parent_document_id = null, pdf_hash = 'x'; delete from platform_attachments where id = 1" >/dev/null
rm -f "$W/log/events"
out="$(CONFIRM="RESTORE abaadtest FROM $st" T restore "$st" 2>&1)"; rc=$?
check "D08 the database restored: invoice↔agreement↔addendum links, the recorded hashes and the send log are back as they were" \
    bash -c "[ $rc -eq 0 ] && [ '$(docfp)' = '$fp0' ]"
out="$(T docs 2>&1)"; rc=$?
check "D08b no documents backup while a restore is not finished" bash -c "[ $rc -ne 0 ] && grep -q 'restore is not finished' <<< '$out'"
printf 'OK abaad-docs-kept 1 files=1 refs=1 verified=decrypted pair=%s 2026-01-01 00:00:00\n' "$DBN" > "$DOCS_STATUS"
CONFIRM="RESUME abaadtest" T resume >/dev/null 2>&1
for d in $(psql -X -At -d postgres -c "select datname from pg_database where datname like 'abaadtest_pre_restore_%'"); do dropdb "$d"; done
out="$(T docs-extract latest 2>&1)"; rc=$?; DEST="$(ls -d "$W"/out/docs-restore-* | tail -1)"
okh=1
while IFS='|' read -r path want; do
    [ -f "$DEST/storage/app/private/$path" ] || { okh=0; echo "   not restored: $path"; continue; }
    [ -z "$want" ] || [ "$(h256 "$DEST/storage/app/private/$path")" = "$want" ] || { okh=0; echo "   hash differs: $path"; }
done < <(Q abaadtest "select path, coalesce(sha256,'') from platform_attachments union all select pdf_path, coalesce(pdf_hash,'') from platform_documents where pdf_path is not null union all select signature_path, '' from platform_documents where signature_path is not null union all select pdf_path, coalesce(pdf_sha256,'') from signup_request_documents where pdf_path is not null")
check "D09 the documents restored into a NEW directory: every file the restored database names is there, with the hash the database recorded" \
    bash -c "[ $rc -eq 0 ] && [ $okh -eq 1 ] && cmp -s '$DEST/storage/app/private/documents/1/signature-agr.png' '$P/documents/1/signature-agr.png' && cmp -s '$DEST/storage/app/public/platform/logo.png' '$W/app/storage/app/public/platform/logo.png' && [ \"\$(stat -c %a '$DEST' 2>/dev/null || stat -f %Lp '$DEST')\" = 700 ]"
rm -rf "$DEST"

# ── a document created while the backup runs / after the references were read: an extra file, never a gap ──
printf '%%PDF issued during the backup' > "$P/platform-files/1/final_invoice-late.pdf"
sleep 1; out="$(T docs "$DBN" 2>&1)"; rc=$?
check "D10 a file the database does not name yet is simply in the archive: still consistent (10 files, 8 references)" \
    bash -c "[ $rc -eq 0 ] && grep -q 'files=10 refs=8' '$DOCS_STATUS'"

# ── a missing file, a changed file ───────────────────────────────────────────────────────────────────────────
n0="$(docs_n)"; mv "$P/documents/2/signed-add.pdf" "$W/held.pdf"
sleep 1; out="$(T docs "$DBN" 2>&1)"; rc=$?; DF2="$(docs_new)"
check "D11 a file the database names is gone: INCONSISTENT (exit 3), named in .problems; the archive is kept and the earlier ones untouched" \
    bash -c "[ $rc -eq 3 ] && grep -q '^INCONSISTENT .* missing=1 hash_mismatch=0' '$DOCS_STATUS' && grep -q 'MISSING.*documents/2/signed-add.pdf' '${DF2%.tar.enc}.problems' && [ $(docs_n) -eq $(( n0 + 1 )) ] && [ -s '$DF' ] && grep -qx 'consistency=INCONSISTENT' '${DF2%.tar.enc}.manifest'"
out="$(T status 2>&1)"; rc=$?; chk="$(T check 2>&1)"
check "D12 …then status is a problem, the pair INCOMPLETE, and check raises the alert" \
    bash -c "[ $rc -ne 0 ] && grep -q 'daily pair: *INCOMPLETE' <<< '$out' && grep -q 'documents backup is not OK: INCONSISTENT' <<< '$chk'"
mv "$W/held.pdf" "$P/documents/2/signed-add.pdf"
cp "$P/documents/1/signed-agr.pdf" "$W/held.pdf"; printf 'tampered' >> "$P/documents/1/signed-agr.pdf"
sleep 1; out="$(T docs "$DBN" 2>&1)"; rc=$?; DF2="$(docs_new)"
check "D13 a signed agreement whose bytes no longer match the hash the database recorded: HASH-MISMATCH" \
    bash -c "[ $rc -eq 3 ] && grep -q 'missing=0 hash_mismatch=1' '$DOCS_STATUS' && grep -q 'HASH-MISMATCH.*documents/1/signed-agr.pdf' '${DF2%.tar.enc}.problems'"
cp "$W/held.pdf" "$P/documents/1/signed-agr.pdf"; rm -f "$W/held.pdf"
Q abaadtest "insert into platform_attachments (business_id, path) values (1, '../../.env'), (1, '/etc/passwd')" >/dev/null
sleep 1; T create >/dev/null 2>&1; DBX="$(basename "$(newest)")"
sleep 1; out="$(T docs "$DBX" 2>&1)"; rc=$?; DF2="$(docs_new)"
check "D14 a reference that tries to leave the documents (.. or an absolute path) is never followed: counted and named as unsafe" \
    bash -c "[ $rc -eq 3 ] && [ \$(grep -c '^UNSAFE-PATH' '${DF2%.tar.enc}.problems') -eq 2 ]"
Q abaadtest "delete from platform_attachments where path like '..%' or path like '/%'" >/dev/null
# the daily run when the documents half fails: the database line stays OK, the pair is NOT complete, exit 1
mv "$P/signup-requests/R1/QT-P-0001-r1.pdf" "$W/held.pdf"
sleep 1; out="$("${DD[@]}" bash "$ROOT/ops/backup/abaad-backup-daily.sh" 2>&1)"; rc=$?; DBN2="$(basename "$(newest)")"
check "D15 the daily run with a document missing: the database backup OK, the pair INCOMPLETE (exit 1, the log, the app's copy)" \
    bash -c "[ $rc -ne 0 ] && grep -q '^OK $DBN2 ' '$W/log/daily.status' && grep -q 'PAIR INCOMPLETE' <<< '$out' && grep -q 'DAILY PAIR INCOMPLETE db=$DBN2' '$W/log/backup.log' && grep -q '^DOCS INCONSISTENT' '$W/pub2/backup.status'"
mv "$W/held.pdf" "$P/signup-requests/R1/QT-P-0001-r1.pdf"
sleep 1; T docs "$DBN2" >/dev/null 2>&1; GOODDOC="$(docs_new)"

# ── a damaged archive ────────────────────────────────────────────────────────────────────────────────────────
cp "$GOODDOC" "$W/doc.bak"; printf '\x00' | dd of="$GOODDOC" bs=1 seek=40 conv=notrunc 2>/dev/null
out="$(T docs-test latest 2>&1)"; rc=$?
check "D16 a damaged documents archive is refused (checksum)" bash -c "[ $rc -ne 0 ] && grep -q 'does not match its .sha256' <<< '$out'"
cp "${GOODDOC%.tar.enc}.sha256" "$W/sha.bak"
printf '%s  %s\n%s  %s\n' "$(h256 "$GOODDOC")" "$(basename "$GOODDOC")" "$(h256 "${GOODDOC%.tar.enc}.key.cms")" "$(basename "${GOODDOC%.tar.enc}").key.cms" > "${GOODDOC%.tar.enc}.sha256"
out="$(T docs-test latest 2>&1)"; rc=$?
check "D17 …and one whose checksum file was rewritten to match the damage is still refused (the decrypted bytes, the manifest)" \
    bash -c "[ $rc -ne 0 ] && grep -q 'does not match its manifest' <<< '$out'"
cp "$W/doc.bak" "$GOODDOC"; cp "$W/sha.bak" "${GOODDOC%.tar.enc}.sha256"; rm -f "$W/doc.bak" "$W/sha.bak"
sed -i.x '1s/^[0-9a-f]\{8\}/00000000/' "${GOODDOC%.tar.enc}.list"
out="$(T docs-test latest 2>&1)"; rc=$?
check "D18 a listing that no longer matches the archive's members is refused" bash -c "[ $rc -ne 0 ] && grep -q 'do not match its listing' <<< '$out'"
mv "${GOODDOC%.tar.enc}.list.x" "${GOODDOC%.tar.enc}.list"

# ── between the database backup and the documents archive: created, deleted, changed ────────────────────────
# The references come from the database BACKUP (DBN2), never from the live database a moment later.
st2="${DBN2#abaad-}"; st2="${st2%.dump.cms}"
printf '%%PDF issued after the dump' > "$P/platform-files/1/final_invoice-after.pdf"
Q abaadtest "insert into platform_attachments (business_id, kind, path, sha256) values (1, 'final_invoice', 'platform-files/1/final_invoice-after.pdf', '$(h256 "$P/platform-files/1/final_invoice-after.pdf")')" >/dev/null
nf="$(find "$P/platform-files" "$P/documents" "$P/signup-requests" "$P/platform-attachments" "$W/app/storage/app/public/platform" -type f | wc -l | tr -d ' ')"
sleep 1; out="$(T docs "$DBN2" 2>&1)"; rc=$?
check "E01 a document CREATED after the database backup: in the archive as an extra file; the references are still the backup's 8, not the live 9" \
    bash -c "[ $rc -eq 0 ] && grep -q ' files=$nf refs=8 match=snapshot ' '$DOCS_STATUS' && grep -q 'final_invoice-after.pdf' '$(docs_new | sed 's/tar.enc$/list/')'"
Q abaadtest "delete from platform_attachments where path like '%final_invoice-after.pdf'" >/dev/null; rm -f "$P/platform-files/1/final_invoice-after.pdf"
mv "$P/platform-attachments/b1/proof.jpg" "$W/held.jpg"; Q abaadtest "delete from platform_attachments where path = 'platform-attachments/b1/proof.jpg'" >/dev/null
sleep 1; out="$(T docs "$DBN2" 2>&1)"; rc=$?
check "E02 a document DELETED after the database backup (row and file): the backup still names it, so the pair is INCONSISTENT — the live database would have said nothing" \
    bash -c "[ $rc -eq 3 ] && grep -q '^INCONSISTENT .* missing=1 hash_mismatch=0 refs=8 match=snapshot ' '$DOCS_STATUS' && grep -q 'MISSING.*platform-attachments/b1/proof.jpg' '$(docs_new | sed 's/tar.enc$/problems/')'"
sleep 1; out="$(FAIL_AT=docsnokey T docs "$DBN2" 2>&1)"; rc=$?
check "E03 without a key that opens the backup the references come from the live database: the same gap goes unseen, so the result is marked UNPROVEN, never matched" \
    bash -c "[ $rc -eq 0 ] && grep -q ' refs=7 match=live-unproven ' '$DOCS_STATUS' && grep -q 'match is NOT proven' <<< '$out' && grep -qx 'refs_source=live-database' '$(docs_new | sed 's/tar.enc$/manifest/')'"
out="$(T status 2>&1)"
check "E03b …and status says ARCHIVED ONLY, not matched" bash -c "grep -q 'ARCHIVED ONLY: match NOT proven' <<< '$out'"
mv "$W/held.jpg" "$P/platform-attachments/b1/proof.jpg"; Q abaadtest "insert into platform_attachments (business_id, path) values (1, 'platform-attachments/b1/proof.jpg')" >/dev/null
cp "$P/documents/1/signed-agr.pdf" "$W/held.pdf"; printf '%%PDF signed agreement AB-1 re-issued' > "$P/documents/1/signed-agr.pdf"
Q abaadtest "update platform_documents set pdf_hash = '$(h256 "$P/documents/1/signed-agr.pdf")' where id = 1" >/dev/null
sleep 1; out="$(T docs "$DBN2" 2>&1)"; rc=$?
check "E04 a document CHANGED after the database backup (file and its recorded hash): the backup holds the old hash, so HASH-MISMATCH" \
    bash -c "[ $rc -eq 3 ] && grep -q ' missing=0 hash_mismatch=1 ' '$DOCS_STATUS'"
cp "$W/held.pdf" "$P/documents/1/signed-agr.pdf"; rm -f "$W/held.pdf"
Q abaadtest "update platform_documents set pdf_hash = '$(h256 "$P/documents/1/signed-agr.pdf")' where id = 1" >/dev/null
# the first digit always becomes ANOTHER one: writing "f" over it left one checksum in sixteen as it was, and the test failed for nothing
cp "$W/out/$DBN2.sha256" "$W/dbsha.bak"; other=f; [ "$(head -c1 "$W/dbsha.bak")" != f ] || other=0; sed -i.x "1s/^./$other/" "$W/out/$DBN2.sha256"; rm -f "$W/out/$DBN2.sha256.x"
n0="$(docs_n)"; out="$(T docs "$DBN2" 2>&1)"; rc=$?
check "E05 a database backup that does not match its own sha256 is never paired with" bash -c "[ $rc -ne 0 ] && grep -q 'not pairing with a damaged backup' <<< '$out' && [ $(docs_n) -eq $n0 ]"
cp "$W/dbsha.bak" "$W/out/$DBN2.sha256"; rm -f "$W/dbsha.bak"
sleep 1; T docs "$DBN2" >/dev/null 2>&1; GOODDOC="$(docs_new)"; GB="${GOODDOC%.tar.enc}"

# ── the periodic restore-test proves the REAL archive, not its listing ──────────────────────────────────────
out="$(T restore-test "$st2" 2>&1)"; rc=$?
check "E06 restore-test: the database restored, then its documents archive decrypted and re-hashed, then compared — consistent" \
    bash -c "[ $rc -eq 0 ] && grep -q 'docs_pair=consistent docs_refs=8 docs_archive=decrypted' '$W/log/test.status' && [ -z \"\$(ls -A '$W/ram')\" ]"
out="$(T status 2>&1)"
check "E06b status names the final proof: the restore-test of that backup" bash -c "grep -q 'pair proven by: *restore-test of $DBN2 → docs_pair=consistent' <<< '$out'"
mv "$GOODDOC" "$W/gone.enc"
out="$(T restore-test "$st2" 2>&1)"; rc=$?; chk="$(T check 2>&1)"
check "E07 the archive is gone and its listing is still there: archive-missing, and an alert — a sound listing proves nothing" \
    bash -c "grep -q 'docs_pair=archive-missing' '$W/log/test.status' && [ -s '$GB.list' ] && grep -q 'could not prove the documents archive.*docs_pair=archive-missing' <<< '$chk'"
mv "$W/gone.enc" "$GOODDOC"
cp "$GOODDOC" "$W/doc.bak"; printf '\x00' | dd of="$GOODDOC" bs=1 seek=40 conv=notrunc 2>/dev/null
out="$(T restore-test "$st2" 2>&1)"
check "E08 the archive is damaged, its listing intact: archive-damaged" bash -c "grep -q 'docs_pair=archive-damaged' '$W/log/test.status'"
cp "$GB.sha256" "$W/sha.bak"
printf '%s  %s\n%s  %s\n' "$(h256 "$GOODDOC")" "$(basename "$GOODDOC")" "$(h256 "$GB.key.cms")" "$(basename "$GB").key.cms" > "$GB.sha256"
out="$(T restore-test "$st2" 2>&1)"
check "E08b …even when its checksum file was rewritten to match the damage (the decrypted bytes decide)" bash -c "grep -q 'docs_pair=archive-damaged' '$W/log/test.status'"
cp "$W/doc.bak" "$GOODDOC"; cp "$W/sha.bak" "$GB.sha256"; rm -f "$W/doc.bak" "$W/sha.bak"
cp "$GB.manifest" "$W/man.bak"; sed -i.x 's/^pair_db_sha256=.*/pair_db_sha256=0000/' "$GB.manifest"; rm -f "$GB.manifest.x"
out="$(T restore-test "$st2" 2>&1)"
check "E09 an archive recorded for another file of the same name (the sha256 differs) is never taken as the pair" bash -c "grep -q 'docs_pair=wrong-database' '$W/log/test.status'"
cp "$W/man.bak" "$GB.manifest"; rm -f "$W/man.bak"
mkdir "$W/docs-away"; for m in $(grep -lx "pair_db=$DBN2" "$W"/out/docs/abaad-docs-*.manifest); do mv "${m%.manifest}".* "$W/docs-away/"; done
out="$(T restore-test "$st2" 2>&1)"
check "E10 every file of the recorded archive is gone: still archive-missing (the log remembers it was made), not 'none'" bash -c "grep -q 'docs_pair=archive-missing' '$W/log/test.status'"
mv "$W"/docs-away/* "$W/out/docs/"; rmdir "$W/docs-away"
out="$(T restore-test "$st2" 2>&1)"; rc=$?
check "E11 put back: consistent again, and no alert left from the documents" bash -c "[ $rc -eq 0 ] && grep -q 'docs_pair=consistent' '$W/log/test.status' && ! bash '$TOOL' check 2>&1 | grep -q 'could not prove'"

# ── failures: encryption, the disk, a half-written archive — the good ones stay, nothing in clear, the status says FAIL ──
n0="$(docs_n)"; good_sha="$(h256 "$GOODDOC")"
sleep 1; out="$(FAIL_AT=docskey T docs "$DBN2" 2>&1)"; rc=$?
check "D19 the key cannot be encrypted: FAIL, no archive and no part written, the good archive untouched, the lock released" \
    bash -c "[ $rc -ne 0 ] && grep -q '^FAIL docs ' '$DOCS_STATUS' && [ $(docs_n) -eq $n0 ] && [ $(docs_parts) -eq 0 ] && [ '$(h256 "$GOODDOC")' = '$good_sha' ] && [ ! -e '$W/out/docs/.lock' ] && [ -z \"\$(ls -A '$W/ram')\" ]"
sleep 1; out="$(OWNER_CERT="$W/keys/no-such-cert.pem" T docs "$DBN2" 2>&1)"; rc=$?
check "D20 no certificate to encrypt for: refused before anything is written" bash -c "[ $rc -ne 0 ] && grep -q 'no owner certificate' <<< '$out' && [ $(docs_n) -eq $n0 ] && [ $(docs_parts) -eq 0 ]"
sleep 1; out="$(MIN_FREE_MB=999999999 T docs "$DBN2" 2>&1)"; rc=$?
check "D21 not enough free disk: refused before writing, the good archives all still there" \
    bash -c "[ $rc -ne 0 ] && grep -q 'not enough free disk' <<< '$out' && [ $(docs_n) -eq $n0 ] && [ $(docs_parts) -eq 0 ] && grep -q '^FAIL ' '$DOCS_STATUS'"
sleep 1; out="$(FAIL_AT=docswrite T docs "$DBN2" 2>&1)"; rc=$?
check "D22 the write stops half-way (a full disk): the half-written parts are removed, never renamed into an archive; the good ones stay" \
    bash -c "[ $rc -ne 0 ] && [ $(docs_n) -eq $n0 ] && [ $(docs_parts) -eq 0 ] && [ '$(h256 "$GOODDOC")' = '$good_sha' ]"
out="$(T docs abaad-20000101-000000.dump.cms 2>&1)"; rc=$?
check "D23 a pair that does not exist is refused (and so is anything that is not a backup's file name)" \
    bash -c "[ $rc -ne 0 ] && grep -q 'no complete database backup named' <<< '$out' && ! bash '$TOOL' docs '../../etc/passwd' >/dev/null 2>&1 && [ $(docs_n) -eq $n0 ]"

# ── symlinks and paths ───────────────────────────────────────────────────────────────────────────────────────
printf 'precious' > "$W/precious"
mv "$P/platform-attachments" "$W/pa.real"; ln -s "$W/precious-dir" "$P/platform-attachments"; mkdir -p "$W/precious-dir"; printf 'outside' > "$W/precious-dir/secret.txt"
sleep 1; out="$(T docs "$DBN2" 2>&1)"; rc=$?
check "D24 a document folder replaced by a symlink is refused: nothing outside the application is ever read" \
    bash -c "[ $rc -ne 0 ] && grep -q 'not a plain directory' <<< '$out' && [ $(docs_n) -eq $n0 ]"
rm -f "$P/platform-attachments"; mv "$W/pa.real" "$P/platform-attachments"; rm -rf "$W/precious-dir"
ln -s "$W/precious" "$P/platform-attachments/b1/planted.pdf"
sleep 1; out="$(T docs "$DBN2" 2>&1)"; rc=$?; DF2="$(docs_new)"
T docs-extract latest >/dev/null 2>&1; DEST="$(ls -d "$W"/out/docs-restore-* | tail -1)"
check "D25 a symlink planted INSIDE a folder is stored as a link, never followed: its target's bytes are not in the archive" \
    bash -c "[ $rc -eq 0 ] && grep -qx 'not_files=1' '${DF2%.tar.enc}.manifest' && grep -q '^-.*planted.pdf' '${DF2%.tar.enc}.list' && [ -L '$DEST/storage/app/private/platform-attachments/b1/planted.pdf' ] && ! grep -rq precious '$DEST' 2>/dev/null"
rm -rf "$DEST"; rm -f "$P/platform-attachments/b1/planted.pdf" "$W/precious"

# ── one at a time ────────────────────────────────────────────────────────────────────────────────────────────
n0="$(docs_n)"; cp "$DOCS_STATUS" "$W/ds.bak"
mkdir -p "$W/out/docs/.lock"; sleep 30 & SLEEPER=$!; echo "$SLEEPER" > "$W/out/docs/.lock/pid"
out="$(T docs "$DBN2" 2>&1)"; rc=$?
check "D26 a second documents backup while one runs is refused, and does not overwrite the running one's status" \
    bash -c "[ $rc -ne 0 ] && grep -q 'another documents backup is running' <<< '$out' && [ $(docs_n) -eq $n0 ] && cmp -s '$DOCS_STATUS' '$W/ds.bak' && [ -d '$W/out/docs/.lock' ]"
kill "$SLEEPER" 2>/dev/null; wait "$SLEEPER" 2>/dev/null
sleep 1; out="$(T docs "$DBN2" 2>&1)"; rc=$?
check "D27 a lock left by a dead process is taken over" bash -c "[ $rc -eq 0 ] && [ $(docs_n) -eq $(( n0 + 1 )) ] && [ ! -e '$W/out/docs/.lock' ]"
mkdir -p "$W/out/files/.lock"
out="$(T docs "$DBN2" 2>&1)"; rc=$?
check "D28 not beside the weekly files backup" bash -c "[ $rc -ne 0 ] && grep -q 'weekly files backup is running' <<< '$out'"
rmdir "$W/out/files/.lock"
mkdir -p "$W/state/lock"; sleep 30 & SLEEPER=$!; echo "$SLEEPER" > "$W/state/lock/pid"; echo "restore-test $(date)" > "$W/state/lock/what"
out="$(T docs "$DBN2" 2>&1)"; rc=$?
check "D29 not beside a restore or a restore-test" bash -c "[ $rc -ne 0 ] && grep -q 'another abaad-backup is running' <<< '$out'"
kill "$SLEEPER" 2>/dev/null; wait "$SLEEPER" 2>/dev/null; rm -rf "$W/state/lock"; rm -f "$W/ds.bak"

# ── retention: shown first, deleting only with the owner's switch, and only documents archives ──────────────
sleep 1; T docs "$DBN2" >/dev/null 2>&1
mkold() {  # $1 = stamp, $2 = consistency
    local b="$W/out/docs/abaad-docs-$1"; printf 'old-%s' "$1" > "$b.tar.enc"; printf 'k' > "$b.key.cms"; : > "$b.list"; : > "$b.problems"
    printf 'file=%s\nconsistency=%s\n' "$(basename "$b").tar.enc" "$2" > "$b.manifest"; printf 'x  %s\n' "$(basename "$b").tar.enc" > "$b.sha256"
}
ago() { date -u -v-"$1"d +%Y%m%d 2>/dev/null || date -u -d "$1 days ago" +%Y%m%d; }
A40="$(ago 40)"; A41="$(ago 41)"; A200="$(ago 200)"; A201="$(ago 201)"; A500="$(ago 500)"
# 200/201 days ago are forced into ONE month (the 5th and the 9th of it), 40/41 likewise
M200="${A200:0:6}"; M40="${A40:0:6}"
mkold "${M200}05-230001" INCONSISTENT; mkold "${M200}09-230001" ok; mkold "${M200}20-230001" ok
mkold "${A500:0:6}03-230001" ok
dbn="$(count)"; fn="$(ls -1 "$W"/out/files/*.tar.enc 2>/dev/null | wc -l | tr -d ' ')"; n0="$(docs_n)"
out="$(T docs-prune 2>&1)"; rc=$?
check "D30 docs-prune shows the plan and deletes NOTHING: the first CONSISTENT archive of an old month is kept (monthly), the rest of that month and anything past 12 months would go" \
    bash -c "[ $rc -eq 0 ] && grep -q 'KEEP  abaad-docs-${M200}09-230001.*(monthly)' <<< '$out' && grep -q 'DELETE  abaad-docs-${M200}05-230001' <<< '$out' && grep -q 'DELETE  abaad-docs-${M200}20-230001' <<< '$out' && grep -q 'DELETE  abaad-docs-${A500:0:6}03-230001' <<< '$out' && grep -q 'NOTHING deleted' <<< '$out' && grep -q 'automatic deletion: OFF' <<< '$out' && [ $(docs_n) -eq $n0 ]"
check "D30b every archive of the last 30 days is kept, the newest one named" bash -c "[ \$(grep -c '(daily)' <<< '$out') -ge 3 ] && grep -q '(newest)' <<< '$out'"
out="$(T docs-prune --apply 2>&1)"; rc=$?
check "D31 --apply without the owner's switch is refused: nothing deleted" bash -c "[ $rc -ne 0 ] && grep -q 'automatic deletion is OFF' <<< '$out' && [ $(docs_n) -eq $n0 ]"
sleep 1; out="$(T docs "$DBN2" 2>&1)"; rc=$?
check "D32 a daily archive with the switch OFF deletes nothing either" bash -c "[ $rc -eq 0 ] && [ $(docs_n) -eq $(( n0 + 1 )) ]"
sleep 1; out="$(DOCS_PRUNE=1 T docs "$DBN2" 2>&1)"; rc=$?
check "D33 with DOCS_PRUNE=1: after a consistent archive, exactly the three go (each with every side file); database backups and the weekly files archives are not touched" \
    bash -c "[ $rc -eq 0 ] && [ $(docs_n) -eq $(( n0 + 2 - 3 )) ] && [ -e '$W/out/docs/abaad-docs-${M200}09-230001.tar.enc' ] && [ ! -e '$W/out/docs/abaad-docs-${M200}05-230001.tar.enc' ] && [ ! -e '$W/out/docs/abaad-docs-${M200}05-230001.manifest' ] && [ ! -e '$W/out/docs/abaad-docs-${A500:0:6}03-230001.key.cms' ] && [ $(count) -eq $dbn ] && [ \$(ls -1 '$W'/out/files/*.tar.enc 2>/dev/null | wc -l) -eq $fn ] && [ \$(grep -c 'DOCS PRUNED' '$W/log/backup.log') -eq 3 ]"
mv "$P/documents/2/signed-add.pdf" "$W/held.pdf"; mkold "${M40}02-230001" ok
sleep 1; out="$(DOCS_PRUNE=1 T docs "$DBN2" 2>&1)"; rc=$?
check "D34 an INCONSISTENT run never prunes: the last consistent archive stays the newest good one" \
    bash -c "[ $rc -eq 3 ] && [ -e '$W/out/docs/abaad-docs-${M40}02-230001.tar.enc' ]"
mv "$W/held.pdf" "$P/documents/2/signed-add.pdf"
out="$(DOCS_PRUNE=1 T docs-prune 2>&1)"
check "D35 the newest CONSISTENT archive is always kept, even behind an inconsistent newest" bash -c "grep -q '(newest-consistent)' <<< '$out' && grep -q '(newest)' <<< '$out'"

# ── the views ────────────────────────────────────────────────────────────────────────────────────────────────
out="$(T storage 2>&1)"
check "D36 storage (a read-only view): the document folders measured (files, bytes), the archives, the retention and its cost" \
    bash -c "grep -q 'documents source: *storage/app/private/platform-files *3 files' <<< '$out' && grep -q 'documents source: *total 10 files' <<< '$out' && grep -q 'documents backups: ' <<< '$out' && grep -q '30 daily + 12 monthly = at most 42 archives' <<< '$out'"
okw=1
for c in "docs" "docs-test latest" "docs-extract latest" "docs-prune" "docs-prune --apply"; do
    r="$(SSH_ORIGINAL_COMMAND="$c" ABAAD_OPS_SHELL_TEST=1 bash "$ROOT/ops/backup/abaad-ops-shell" 2>&1)"; grep -q '^refused' <<< "$r" || { okw=0; echo "   NOT refused: [$c]"; }
done
check "D37 the read-only SSH account gains nothing: no documents command is reachable from it" test "$okw" = 1
sleep 1; T docs "$DBN2" >/dev/null 2>&1
touch -t 202001010000 "$(docs_new)"
out="$(T check 2>&1)"
check "D38 a documents archive older than 26 hours is an alert" bash -c "grep -q 'newest documents backup is more than 26 hours old' <<< '$out'"
printf 'FAIL docs documents-backup-did-not-finish 2026-01-01 00:00:00\n' > "$DOCS_STATUS"
out="$(T check 2>&1)"
check "D39 a failed documents backup is an alert" bash -c "grep -q 'documents backup is not OK: FAIL docs' <<< '$out'"
rm -f "$DOCS_STATUS"; rm -rf "$W/out/docs"
out="$(T check 2>&1)"
check "D40 before the first run (no status, no archive) there is nothing to alert about" bash -c "! grep -q 'documents' <<< '$out'"
