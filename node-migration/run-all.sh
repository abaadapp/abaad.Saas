#!/bin/bash
# يعيد تشغيل كلّ اختبارات المسار بالترتيب على الخوادم المعزولة ويطبع سطرًا لكلّ اختبار. يخرج بـ1 إن خالف أيّ اختبار المتوقَّع.
#   bash node-migration/servers.sh start && bash node-migration/run-all.sh
#
# وضعان لمالك الجلسة (T4_SESSION_OWNER):
#   shared  — AdonisJS شريكٌ في الجلسة: به كُتب T4 وT4B. المتوقَّع T4 = 71/73 (الاثنان تغييرا T4B المقصودان) وT4B = 83/83.
#   laravel — الوضع النهائيّ المعتمد (T4C): Laravel وحده يُنشئ الجلسة ويهدمها. به T4C وT2 وT3 وما بعدها.
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/env.sh" || exit 1
cd "$POC" && mkdir -p results
fail=0
# سجلّ كلّ حزمة يُحفظ بمجلّدٍ مختوم بالوقت ولا يُكتب فوقه (ضاع سجلّ فشلٍ سابق لأنّ إعادة التشغيل كتبت فوقه): results/runs/<الوقت>/
ARCH="results/runs/$(date +%Y%m%d-%H%M%S)"; mkdir -p "$ARCH"
# step <الاسم> <عدد النجاح المتوقَّع أو -> <الأمر…> : «-» = يكفي خروج الأمر بصفر
step() {
  local name="$1" want="$2"; shift 2
  "$@" > "results/$name.log" 2>&1; local code=$?
  [ -f results/adonis-serve.log ] && cp results/adonis-serve.log "results/$name-adonis-serve.log" 2>/dev/null
  cp "results/$name.log" "$ARCH/" 2>/dev/null; for f in results/$name-*; do [ -f "$f" ] && cp "$f" "$ARCH/"; done
  local got; got=$(grep -c '^PASS' "results/$name.log")
  if [ "$want" = "-" ]; then
    if [ $code -eq 0 ]; then echo "PASS  $name"; else echo "FAIL  $name  (results/$name.log)"; fail=1; fi
  elif [ "$got" = "$want" ]; then echo "PASS  $name  ($got كما المتوقَّع)"
  else echo "FAIL  $name  (نجح $got والمتوقَّع $want — results/$name.log)"; fail=1; fi
}

# شرط مسبق (سبب فشل T4C على CI، مثبَت بإعادة الإنتاج): Node يقرأ قاموس الإنجليزيّة لأيّ صفحة إنجليزيّة. كان t5/data/en.json مولَّدًا غير مُودَع
# (يولِّده t5-0 بعد T4C فيردّ Node 500 على جهاز نظيف). صار القاموس جزءًا من البناء: server/scripts/prepare-lang.mjs يجهّز server/lang/en.json
# من lang/en.json ويفشل بوضوح إن غاب. والثوابت t5/data/constants.json تولّدها t5/oracle.php. نجهّز الاثنين قبل أيّ خطوة.
(cd server && node scripts/prepare-lang.mjs) || { echo "FAIL  prereq  (server/scripts/prepare-lang.mjs)"; exit 1; }
php t5/oracle.php > /dev/null 2>&1 && [ -s t5/data/constants.json ] || { echo "FAIL  prereq  (t5/oracle.php لم يولِّد t5/data/constants.json)"; exit 1; }
T4_SESSION_OWNER=shared bash "$POC/servers.sh" restart-node > /dev/null
step t4   71 node t4/run.mjs
step t4b  85 node t4b/run.mjs

T4_SESSION_OWNER=laravel bash "$POC/servers.sh" restart-node > /dev/null
step t4c  28 node t4c/run.mjs merge
step t2   -  node t2/run.mjs
step t3   -  bash t3/run.sh t3-run
[ -f t3b/run.sh ] && step t3b - bash t3b/run.sh t3b-run
[ -f t3c/run.sh ] && step t3c - bash t3c/run.sh t3c-run
[ -f t3d/run.sh ] && step t3d - bash t3d/run.sh t3d-run
[ -f t5/run0.sh ] && step t5-0 - bash t5/run0.sh
[ -f t5a/run.sh ] && step t5a - bash t5a/run.sh t5a-run
[ -f t5b/run.sh ] && step t5b - bash t5b/run.sh t5b-run
[ -f t5/lang_build.mjs ] && step t5lang - node t5/lang_build.mjs
[ -f t11/run.sh ] && step t11 - bash t11/run.sh t11-run   # T11: واتساب/webhooks/إنستقرام/الصندوق — المتوقَّع: كلّ المجموعات خضراء (الخطوة تُنهي بإعادة الخادمين إلى الوضع الافتراضيّ)
exit $fail
