#!/bin/bash
# C14 — محادثاتُ المنصّة أمام Laravel الحيّ، وواتساب والمساعدُ بديلٌ على 127.0.0.1. يخرج بـ1 عند أيّ فرق.   bash c14/conversations/run.sh [--mutants]
# يكتب الخطّافاتُ في laravel-ref (‎.env‎ وAppServiceProvider)، فيُشغَّل في نسخة اختبار، وc13/suite.sh يعيدهما.
set -u
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)/env.sh" || exit 1
cd "$POC"; mkdir -p c14/results
python3 c4/hooks.py; python3 c9/hooks.py; python3 c16/hooks.py; python3 c14/conversations/hooks.py
bash servers.sh stop-keep-db > /dev/null; bash c16/up.sh start | tail -1
if node c14/conversations/run.mjs --quiet > c14/results/conversations.log 2>&1; then tail -1 c14/results/conversations.log; else grep -A6 '^FAIL' c14/results/conversations.log | cut -c1-600 | head -80; exit 1; fi
if [[ " $* " == *" --mutants "* ]]; then bash c14/conversations/mutate.sh > c14/results/conversations-mutants.log 2>&1; c=$?; tail -1 c14/results/conversations-mutants.log; exit $c; fi
