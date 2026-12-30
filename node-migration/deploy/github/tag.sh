#!/bin/bash
# رقمُ الإصدار التالي على الإيداع الذي رُكّب. وإيداعٌ موسومٌ من قبل لا يُوسم ثانية.   bash tag.sh <إيداع>
set -euo pipefail
S=$1; git fetch --tags --quiet
t=$(git tag --points-at "$S" | grep -E '^v6\.[0-9]+$' | head -1 || true); [ -z "$t" ] || { echo "tagged already: $t"; exit 0; }
# نشرٌ آخرُ قد يأخذ الرقمَ بيننا: يُعاد بالتالي
for _ in 1 2 3; do
  l=$(git tag -l 'v6.*' | sed -E 's/^v6\.//' | grep -E '^[0-9]+$' | sort -n | tail -1 || true); t="v6.$((${l:-0} + 1))"
  git -c user.name='github-actions[bot]' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' tag -a "$t" "$S" -m "Node: installed $(date -u '+%F %H:%M') UTC"
  git push -q origin "refs/tags/$t" && { echo "TAGGED $t ${S:0:9}"; [ -z "${GITHUB_STEP_SUMMARY:-}" ] || echo "### $t" >> "$GITHUB_STEP_SUMMARY"; exit 0; }
  git tag -d "$t" > /dev/null; git fetch --tags --quiet
done; echo "::error::no tag was written"; exit 1
