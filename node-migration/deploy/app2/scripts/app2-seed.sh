#!/bin/bash
# البذرة الاصطناعيّة الموحّدة لـapp2 + الثوابت التي يقرؤها AdonisJS (تُولَّد من شيفرة Laravel نفسها).
# تُشغَّل بمستخدم abaad-app2 بعد `php artisan migrate`، ويُعاد تشغيلها بأمان (كلّ بذرة تتخطّى ما اكتمل).
#   app2-seed.sh <مجلّد نسخة Laravel> <مجلّد الحزمة harness>
# كلّ البيانات اصطناعيّة: متاجر بحالاتها (نشط، منتهٍ، معطّل، ضمن المهلة)، مستخدم لكلّ دور، فروع، أصناف،
# عملاء، كوبونات، ولاء، بيع آجل. لا بيانات تجّار ولا بريد حقيقيّ (نطاق poc.test).
# boot.php يرفض أيّ قاعدة غير معزولة: يلزم APP_ENV=staging وقاعدة abaad_app2 وكعكة abaad-app2-session.
set -euo pipefail
export ABAAD_LARAVEL_DIR="${1:?laravel dir}"
H="${2:?harness dir}"
cd "$H"
mkdir -p secrets && chmod 700 secrets
# كلمة مرور مستخدمي التجربة تُولَّد هنا مرّةً واحدة ولا تُطبع: cat secrets/test-user-password.txt لمن يملك الملفّ
[ -s secrets/test-user-password.txt ] || (umask 077; openssl rand -hex 12 > secrets/test-user-password.txt)
touch -d '1 second ago' secrets/.seed-start
for s in t4/seed.php t4/oracle.php t2/seed.php t2/oracle.php t3/seed.php t3/oracle.php t3b/seed.php t3b/oracle.php t3c/seed.php t3c/oracle.php t3d/seed.php t3d/oracle.php t5/oracle.php; do
  [ -f "$s" ] || continue
  php "$s" > /dev/null || { echo "FAILED: $s"; exit 1; }
  echo "ok  $s"
done
for d in t2 t3 t3b t3c t4 t5; do [ -f "$d/data/constants.json" ] || { echo "MISSING: $d/data/constants.json"; exit 1; }; done
# خريطةُ المسارات كتبها t4/oracle.php الآن من شيفرة Laravel المثبَّتة؛ والأقدمُ من بدء هذا التشغيل باقيةٌ من شيفرةٍ سابقة
[ -s t4/data/ziggy.json ] && [ t4/data/ziggy.json -nt secrets/.seed-start ] || { echo "MISSING or old: t4/data/ziggy.json"; exit 1; }
# قاموس الإنجليزيّة ليس من مخرجات البذر: يأتي مع البناء (build/lang/en.json، scripts/prepare-lang.mjs) — يفشل إقلاع Node بوضوح إن غاب
echo "seeded. دخول التجربة: admin_a@poc.test … (كلمة المرور في $H/secrets/test-user-password.txt)"
