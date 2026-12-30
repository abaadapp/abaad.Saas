#!/bin/bash
# يُخرج كلَّ ما هو PHP من نسخةِ عملٍ مؤقّتة على GitHub، ليُبنى ويُختبر ما بقي. لا يعمل على جهازِ أحد.   bash strip.sh
set -euo pipefail
[ "${GITHUB_ACTIONS:-}" = true ] || { echo "only on a throwaway GitHub machine"; exit 1; }
cd "$(git rev-parse --show-toplevel)"; git ls-files | grep -E '\.php$|^composer\.|^artisan$|^phpunit' > /tmp/php.list; xargs -d '\n' git rm -q -f < /tmp/php.list; echo "$(wc -l < /tmp/php.list) files of PHP are out; $(git ls-files | wc -l) stay"
[ -z "$(git ls-files | grep -E '\.php$')" ]
