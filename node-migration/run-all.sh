#!/bin/bash
# يعيد تشغيل كلّ اختبارات المسار بالترتيب على الخوادم المعزولة ويطبع سطرًا لكلّ اختبار. يخرج بـ1 إن خالف أيّ اختبار المتوقَّع.
#   bash node-migration/servers.sh start && bash node-migration/run-all.sh                 (المستوى «دفعة»: كلّ الخطوات مرّةً واحدة — عند إغلاق دفعة)
#   bash node-migration/run-all.sh --targeted t5a auto-fn     (المستوى «مستهدف»: الخطوات المسمّاة وحدها — أثناء التطوير)
#   خطوات المستوى الأساس ط0 الجديدة: auto-fn (أوراكل الدوالّ) · auto-scn (سيناريوهات الكتابة العامّة) · auto-get (مقارنة GET الآليّة) · manifest (تحقّق أدلّة الحالة)
#
# وضعان لمالك الجلسة (T4_SESSION_OWNER):
#   shared  — AdonisJS شريكٌ في الجلسة: به كُتب T4 وT4B. المتوقَّع T4 = 71/73 (الاثنان تغييرا T4B المقصودان) وT4B = 83/83.
#   laravel — الوضع النهائيّ المعتمد (T4C): Laravel وحده يُنشئ الجلسة ويهدمها. به T4C وT2 وT3 وما بعدها.
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/env.sh" || exit 1
cd "$POC" && mkdir -p results
fail=0
# --targeted <خطوة…>: يشغّل المسمّاة وحدها ويتخطّى البقيّة؛ بلا خيارٍ تعمل كلّ الخطوات (مستوى الدفعة). النتائج المتوقَّعة لا تتغيّر في أيّ مستوى.
TARGETED=""; if [ "$1" = "--targeted" ]; then shift; TARGETED=" $* "; [ "$TARGETED" = "  " ] && { echo "usage: run-all.sh --targeted <step…>"; exit 2; }; fi
wanted() { [ -z "$TARGETED" ] || [[ "$TARGETED" == *" $1 "* ]]; }
# هل أيّ خطوةٍ من القائمة المعطاة مطلوبة؟ (لإعادة تشغيل Node بوضع الجلسة المناسب مرّةً واحدة)
any_wanted() { for s in "$@"; do wanted "$s" && return 0; done; return 1; }
# سجلّ كلّ حزمة يُحفظ بمجلّدٍ مختوم بالوقت ولا يُكتب فوقه (ضاع سجلّ فشلٍ سابق لأنّ إعادة التشغيل كتبت فوقه): results/runs/<الوقت>/
ARCH="results/runs/$(date +%Y%m%d-%H%M%S)"; mkdir -p "$ARCH"
# step <الاسم> <عدد النجاح المتوقَّع أو -> <الأمر…> : «-» = يكفي خروج الأمر بصفر
step() {
  local name="$1" want="$2"; shift 2
  wanted "$name" || return 0
  # ط0: شريحة أدلّة هذه الخطوة من سجلّ Node (بالأسطر قبل/بعد) تُدخَل في manifest/status.json بنتيجتها
  local EV="results/evidence/node-hits.jsonl"; mkdir -p results/evidence; touch "$EV"; local ev0; ev0=$(wc -l < "$EV")
  local out0; out0=$(wc -l < "$ABAAD_OUTBOUND_LOG")
  local t0=$SECONDS; "$@" > "results/$name.log" 2>&1; local code=$?; echo "$name $((SECONDS - t0)) $code" >> "$ARCH/wall.txt"   # C13: زمن كلّ خطوة
  [ -f results/adonis-serve.log ] && cp results/adonis-serve.log "results/$name-adonis-serve.log" 2>/dev/null
  cp "results/$name.log" "$ARCH/" 2>/dev/null; for f in results/$name-*; do [ -f "$f" ] && cp "$f" "$ARCH/"; done
  local got; got=$(grep -c '^PASS' "results/$name.log")
  if [ "$want" = "-" ]; then
    if [ $code -eq 0 ]; then echo "PASS  $name"; else echo "FAIL  $name  (results/$name.log)"; fail=1; fi
  elif [ "$got" = "$want" ]; then echo "PASS  $name  ($got كما المتوقَّع)"
  else echo "FAIL  $name  (نجح $got والمتوقَّع $want — results/$name.log)"; fail=1; fi
  # محاولةُ اتّصالٍ بمضيفٍ خارجيّ تُسقط الخطوة ولو نجحت فحوصُها (رُفضت محلّيًّا ولم يخرج شيء)
  local out=""; if [ "$(wc -l < "$ABAAD_OUTBOUND_LOG")" != "$out0" ]; then out=$(tail -n +$((out0 + 1)) "$ABAAD_OUTBOUND_LOG" | sed -E 's/.*"target":"([^"]*)".*/\1/' | sort | uniq -c | tr -s ' ' | tr '\n' ';'); echo "FAIL  $name  outbound attempt refused:$out"; fail=1; fi
  tail -n +$((ev0 + 1)) "$EV" > "results/evidence/$name.jsonl"
  local okflag=0; if [ "$want" = "-" ]; then [ $code -eq 0 ] && okflag=1; else [ "$got" = "$want" ] && okflag=1; fi; [ -n "$out" ] && okflag=0
  if [ "$got" = "0" ]; then got=$(grep -ohE '^[0-9]+ checks' "results/$name.log" | awk '{s+=$1} END{print s+0}'); [ "$got" = "0" ] && got=$(grep -cE '^(PASS|✓|CAUGHT)' "results/$name.log"); fi
  node manifest/ingest.mjs "$name" "$okflag" "$got" "results/evidence/$name.jsonl" "$(basename "$ARCH")" > /dev/null 2>&1 || echo "WARN manifest ingest failed for $name"
}

# شرط مسبق (سبب فشل T4C على CI، مثبَت بإعادة الإنتاج): Node يقرأ قاموس الإنجليزيّة لأيّ صفحة إنجليزيّة. كان t5/data/en.json مولَّدًا غير مُودَع
# (يولِّده t5-0 بعد T4C فيردّ Node 500 على جهاز نظيف). صار القاموس جزءًا من البناء: server/scripts/prepare-lang.mjs يجهّز server/lang/en.json
# من lang/en.json ويفشل بوضوح إن غاب. والثوابت t5/data/constants.json تولّدها t5/oracle.php. نجهّز الاثنين قبل أيّ خطوة.
(cd server && node scripts/prepare-lang.mjs) || { echo "FAIL  prereq  (server/scripts/prepare-lang.mjs)"; exit 1; }
php t5/oracle.php > /dev/null 2>&1 && [ -s t5/data/constants.json ] || { echo "FAIL  prereq  (t5/oracle.php لم يولِّد t5/data/constants.json)"; exit 1; }
psql -qAtc 'drop schema if exists fnd_base cascade' >/dev/null 2>&1 # لقطة أدوات ط0 لا تبقى بين الخطوات (t2 يعدّ الجداول بلا مخطّط)
# ABAAD_TEST_DIAGNOSTICS: أبوابُ التشخيص (server/app/core/diagnostics.ts) لخطوات T4 وحدها؛ وما بعدها يُختبر وهي مغلقةٌ كالإنتاج
any_wanted t4 t4b && ABAAD_TEST_DIAGNOSTICS=1 T4_SESSION_OWNER=shared bash "$POC/servers.sh" restart-node > /dev/null
step t4   71 env ABAAD_TEST_DIAGNOSTICS=1 node t4/run.mjs
step t4b  85 env ABAAD_TEST_DIAGNOSTICS=1 node t4b/run.mjs

any_wanted t4c && ABAAD_TEST_DIAGNOSTICS=1 T4_SESSION_OWNER=laravel bash "$POC/servers.sh" restart-node > /dev/null
step t4c  28 env ABAAD_TEST_DIAGNOSTICS=1 node t4c/run.mjs merge
any_wanted t2 t3 t3b t3c t3d t5-0 t5a t5b t5lang t11 t12 c1 c2 c3 c4 c5 c6 c7 c8 c9 c10 c11 c12 c14 c14conv c15 c16 c13hdr c13bytes c13route c13head c13worker c13shared c13pol c13door c13limits c13groups c13domains c13origin c13closed c13profile c13guest c13safety c13lock c13gone c13plan auto-fn auto-scn auto-get auto-files && T4_SESSION_OWNER=laravel bash "$POC/servers.sh" restart-node > /dev/null
step t2   -  node t2/run.mjs
step t3   -  bash t3/run.sh t3-run
[ -f t3b/run.sh ] && step t3b - bash t3b/run.sh t3b-run
[ -f t3c/run.sh ] && step t3c - bash t3c/run.sh t3c-run
[ -f t3d/run.sh ] && step t3d - bash t3d/run.sh t3d-run
[ -f t5/run0.sh ] && step t5-0 - bash t5/run0.sh
[ -f t5a/run.sh ] && step t5a - bash t5a/run.sh t5a-run
# ترتيب إلزاميّ: t5a وt5b ينتهيان بـ`t5/seed.php --clean` عمدًا (لا تبقى أصناف T5 لاختبارات T4)، فبعد run-all كامل لا بذرة t5 في القاعدة؛ قبل أيّ تشغيل منفرد لمجموعات t5b شغّل: php t5/oracle.php && php t5/seed.php && php t3b/oracle.php && php t5b/seed.php && php t5b/oracle.php && php t4/oracle.php
# t12 يعمل على فتحته وحدها (يرفض أيّ قاعدة غير abaad_t12): خارجها يُعلَن التخطّي صراحةً ولا يُحسب نجاحًا ولا فشلًا — شغّله في فتحة t12
if [ -f t12/run.mjs ]; then if [ "${ABAAD_POC_DB:-}" = "abaad_t12" ]; then step t12 - node t12/run.mjs; else echo "SKIP  t12  (يعمل على فتحة t12 فقط؛ لم يُشغَّل هنا)"; fi; fi
[ -f t5b/run.sh ] && step t5b - bash t5b/run.sh t5b-run
[ -f t5/lang_build.mjs ] && step t5lang - node t5/lang_build.mjs
[ -f t11/run.sh ] && step t11 - bash t11/run.sh t11-run   # T11: واتساب/webhooks/إنستقرام/الصندوق — المتوقَّع: كلّ المجموعات خضراء (الخطوة تُنهي بإعادة الخادمين إلى الوضع الافتراضيّ)
# C13: خطوات العمّال (كلٌّ كما طلبها صاحبها في PROGRESS §8؛ ومن لا run.sh له يُشغّل c13/suite.sh فحوصه كما هي)
step c1 - bash c1/run.sh
step c2 - bash c13/suite.sh c2
step c3 - bash c3/run.sh
step c4 - bash c4/run.sh
for w in c5 c6 c7 c8 c9 c10 c11 c12 c14 c14conv c15 c16; do step $w - bash c13/suite.sh $w; done
# ط0: خطوات الأساس المولَّد (تحدَّث أعلاه كلّ أدلّة الحالة قبل التقرير)
KA=""; command -v caffeinate >/dev/null 2>&1 && KA="caffeinate -i"   # سكون الجهاز أوقف auto-get في التشغيل الأوّل
step c13hdr - node c13/headers_check.mjs   # ترويساتُ الأمان ومنعُ التخزين على مسارات الكتابة المرفوضة (419) والصفحة الغائبة
step c13bytes - node c13/header_bytes.mjs   # ترويسةٌ عربيّة أو بسطرٍ جديد لا تُسقط الخادم
step c13route - node c13/no_route.mjs   # عنوانٌ لا يطابق مسارًا: 404 و405 وAllow
step c13head - node c13/head.mjs   # HEAD على كلّ مسار GET
step c13worker - env TS_EXEC_PWD="$POC/server" node --experimental-transform-types --import "$POC/server/node_modules/@poppinss/ts-exec/build/index.js" c13/worker_import.mjs
step c13shared - node c13/shared.mjs   # ما تحمله كلُّ شاشة: كان مستثنًى من كلّ مقارنة
step c13pol - env TS_EXEC_PWD="$POC/server" node --experimental-transform-types --import "$POC/server/node_modules/@poppinss/ts-exec/build/index.js" c13/policy_on.mjs
step c13door - node c13/closed_doors.mjs
step c13limits - bash c13/suite.sh c13limits
step c13groups - node c13/route_groups.mjs
step c13origin - bash c13/suite.sh c13origin   # a browser's same-origin request passes without the token, on every write route
step c13closed - bash c13/suite.sh c13closed
step c13profile - bash c13/server_profile.sh
step c13guest - node --no-warnings c13/guest_return.mjs   # من طلب صفحةً ولم يدخل يعود إليها بعد الدخول
step c13safety - node --no-warnings c13/return_safety.mjs   # ولا تخرجه الوجهةُ من الموقع ولا تفتح له ما ليس له
step c13lock - node c13/production_lock.mjs   # قاعدةُ الإنتاج لا تُفتح إلّا بثلاثة شروطٍ معًا
step c13gone - node --no-warnings c13/db_gone.mjs   # انقطاعُ القاعدة خطأُ قاعدةٍ في الكود المنقول
step c13domains - bash c13/suite.sh c13domains
step c13plan - node c13/plan_gate.mjs   # ميزاتُ الباقة حارسَ وصولٍ على كلّ الأقسام
step auto-fn  - node auto/fn-parity.mjs
# أصنافُ السيناريوهات من بذور t5 وt5b، وخطوتاهما تمحوانها بعدهما
step auto-scn - bash -c 'for f in t5/oracle.php t5/seed.php t3b/oracle.php t5b/seed.php t5b/oracle.php t4/oracle.php; do php $f > /dev/null || exit 1; done; node --import ./c13/net_retry.mjs auto/scenario.mjs'
step auto-get - $KA node --import ./c13/net_retry.mjs auto/get-parity.mjs --full
step auto-files - $KA bash auto/filled.sh
if wanted manifest; then node manifest/report.mjs --verify > results/manifest-verify.log 2>&1 && echo "PASS  manifest  (كلّ حالةٍ فوق «مسجَّل» لها أدلّة)" || { echo "FAIL  manifest  (results/manifest-verify.log)"; fail=1; }; fi
node manifest/names.mjs > results/names.log 2>&1
node manifest/report.mjs --md > results/manifest-report.txt 2>&1
exit $fail
