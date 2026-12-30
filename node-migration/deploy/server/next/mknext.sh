#!/bin/bash
# الفرقُ بين حزمتين مبنيّتين: الملفّاتُ الجديدةُ والمتبدّلةُ وبصمتُها، وما لم يعد فيها، وبصمةُ الحزمة كلِّها.   bash mknext.sh <مجلّدُ السابقة> <مجلّدُ الجديدة> <الاسم> <مجلّدُ الخرج> [مجلّدُ ما يُزاد على القاعدة]
set -euo pipefail
H="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; A=$1; B=$2; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; U="$T/$3"; mkdir -p "$U/files" "$4"
sort "$A/SHA256SUMS" > "$T/a"; sort "$B/SHA256SUMS" > "$T/b"; comm -13 "$T/a" "$T/b" | cut -c67- | sort > "$T/new"
comm -23 <(cut -c67- "$T/a" | sort) <(cut -c67- "$T/b" | sort) > "$U/gone"; comm -13 "$T/a" "$T/b" > "$U/new.sums"
tar -C "$B" -cf - -T "$T/new" | tar -C "$U/files" -xf -; LC_ALL=C sort "$B/SHA256SUMS" | sha256sum | cut -c1-64 > "$U/all.sum"; cp "$A/SOURCE_COMMIT" "$U/FROM"; cp "$H/install.sh" "$U/"
if [ -n "${5:-}" ]; then mkdir "$U/db"; cp "$5"/{up.sql,back.sql,facts.sql,may_return.sql,laravel-return.patch} "$U/db/"; fi
tar --owner=0 --group=0 --sort=name --mtime='2026-12-29 12:00Z' -C "$T" -cJf "$4/$3.txz" "$3"; echo "$(wc -l < "$T/new") files, $(wc -l < "$U/gone") gone"; (cd "$4" && sha256sum "$3.txz")
