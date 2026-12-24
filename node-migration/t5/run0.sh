#!/bin/bash
# T5-0 — متّجهات التقريب والتكلفة والحالة والتحقّق: PHP (دوالّ Laravel نفسها) ثمّ مطابقة Node. يخرج بـ1 عند أيّ اختلاف.
POC="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source "$POC/env.sh" || exit 1
cd "$POC" || exit 1
php t5/oracle.php > /dev/null || { echo 'oracle failed'; exit 1; }
node t5/vectors.mjs > results/t5-vectors.json; E=$?
tail -1 results/t5-vectors.json
exit $E
