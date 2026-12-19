# تجهيز app2.abaadapp.om على الخادم الحاليّ — خطّة تنفيذ

**الحالة: ملفّات جاهزة، لم يُطبَّق شيء.** لا DNS، لا Nginx، لا مستخدم، لا قاعدة، لا خدمة أُنشئت على الخادم. كلّ مرحلة أدناه تنتظر موافقة المالك، وينفّذ المالك أوامر root بنفسه (root محجوب عن Claude).

## بوّابة قبل أيّ تنفيذ: كفاية الموارد

المقروء حتى الآن (حساب القراءة `abaad-ops`، 2026-12-19): معالج واحد، 961MB ذاكرة منها 423MB متاحة، الحمل 0.03، القرص 15GB حرّة.
**غير مقروء:** Swap، ذاكرة PostgreSQL وPHP-FPM، إعداد الأحواض، سجلّ OOM. يُقرأ بسكربت القراءة فقط `abaad-deploy-checks/app2-readonly-resources-2026-12-19.sh` (يشغّله المالك).

سقف app2 مجتمعًا بالحدود المكتوبة هنا: Node ≤ 220MB + PHP ≤ 240MB = **460MB كحدٍّ أقصى نظريّ**، والمتوقَّع فعليًّا 250–300MB. يُقبل التنفيذ إن أظهر السكربت:
- Swap موجود (≥ 1GB)، و
- لا OOM في آخر 30 يومًا، و
- الذاكرة المتاحة في وقت الاختبار ≥ 380MB (`app2ctl start` يرفض دونها آليًّا).

إن لم تتحقّق: **يتوقّف التنفيذ**. الحلول بلا تكلفة: تشغيل طرفٍ واحد في كلّ مرّة (Laravel المعزول أو AdonisJS)، أو خفض الحدود (Node 160MB، عامل PHP واحد)، أو إضافة ملفّ swap على القرص الحاليّ (تعديل خادم يحتاج موافقة). لا شراء ولا ترقية.

## ما يضمن أولويّة الإنتاج

| الضمان | أين |
|---|---|
| حدود ذاكرة ومعالج صارمة، وأولويّة CPU/IO دنيا، وأوّل من يُقتل عند ضيق الذاكرة | `systemd/*.service` (`MemoryMax`، `CPUQuota=40%`، `CPUWeight=20`، `OOMScoreAdjust=900`) |
| لا يعمل عند الإقلاع؛ يُشغَّل عند الحاجة ويتوقّف وحده بعد 4 ساعات | `abaad-app2.target` غير مفعَّل + `RuntimeMaxSec=4h` |
| يتوقّف قبل النسخة الليليّة وتمرين الاستعادة | `abaad-app2-stop.timer` (22:30 UTC) |
| يرفض التشغيل إن ضاقت الذاكرة | `scripts/app2ctl` |
| PHP-FPM بعمليّة رئيسيّة مستقلّة: لا إعادة تحميل لـphp-fpm الإنتاج ولا مشاركة opcache | `systemd/abaad-app2-php.service` + `php/php-fpm.conf` |
| حدّ 6 اتّصالات ومهلة 15ث للاستعلام على دور القاعدة | `sql/create-app2-database.sql` |
| لا بناء على الخادم | سير `app2 Build` في GitHub Actions |
| لا وصول لملفّات الإنتاج ونسخه | `InaccessiblePaths=/var/www/abaad /var/backups/abaad /root` |
| لا اتّصال خارج الجهاز من خدمتَي app2 (فلا واتساب ولا دفع ولا بريد حتى لو أخطأ الإعداد) | `IPAddressDeny=any` + `IPAddressAllow=localhost` |

## العزل

| | الإنتاج | app2 |
|---|---|---|
| المجلّد | `/var/www/abaad` | `/var/www/abaad-app2/{laravel,node,storage}` |
| مستخدم النظام | `www-data` / `abaad-deploy` | `abaad-app2` (بلا sudo، بلا shell) |
| القاعدة والدور | `abaad` | `abaad_app2` / `abaad_app2` محصور بـ`pg_hba` |
| مفاتيح التشفير | الحاليّة | مفتاحان جديدان يُولَّدان على الخادم في `/etc/abaad-app2/*.env` (0600) |
| الجلسات | كعكة الإنتاج وجدوله | كعكة `abaad-app2-session` بلا نطاق مشترك، جدول `sessions` في `abaad_app2` |
| التخزين والسجلّات | الحاليّة | داخل `/var/www/abaad-app2` |
| Nginx | ملفّ `app` — لا يُمسّ | ملفّ جديد `nginx/app2.abaadapp.om.conf` |
| النشر | `main` ← Main Gate ← Deploy Main | حزمة `app2 Build` تُنقل يدويًّا إلى مجلّد app2 فقط |
| سعود ونطاقات التجّار | لا تغيير | لا تُوجَّه إلى app2 |

توافق جلسات Laravel ↔ AdonisJS داخل app2 مُثبَت محلّيًّا بالإعداد نفسه (اسم الكعكة والمفتاح الجديد): T4C 28/28، T4 71/73، T4B 83/83 — `reports/results/app2-session-compat.txt`.

## مراحل التنفيذ (كلٌّ بموافقة مستقلّة)

0. **قراءة الموارد** بالسكربت، وقرار البوّابة أعلاه.
1. **بناء الحزمة:** تشغيل سير `app2 Build` يدويًّا من `migration/nodejs` ⇒ `app2-bundle.tgz` + بصمته. لا يلمس الخادم.
2. **DNS:** سجلّ `A` واحد `app2` ⇒ عنوان الخادم. لا تغيير على `app` ولا غيره.
3. **على الخادم (المالك بـroot):**
   - `useradd --system --shell /usr/sbin/nologin --home /var/www/abaad-app2 abaad-app2`
   - المجلّدات، فكّ الحزمة بعد مطابقة البصمة، `/etc/abaad-app2/` من `env/*.example` مع توليد المفاتيح وكلمة المرور على الخادم.
   - `sql/create-app2-database.sql` ثمّ أسطر `pg_hba` و`systemctl reload postgresql` (reload لا restart).
   - نسخ الوحدات إلى `/etc/systemd/system/`، `systemctl daemon-reload`، تفعيل المؤقّت فقط.
   - `php artisan migrate` ثمّ البذور الاصطناعيّة (`node-migration/t*/seed.php`) على `abaad_app2`.
4. **Nginx:** ملفّ htpasswd بحساب المالك وحده، وضع ملفّ الموقع الجديد، شهادة TLS للنطاق الفرعيّ، `nginx -t` ثمّ `reload`.
5. **التحقّق:** `app2ctl start`؛ الدخول بكلمة المرور؛ `X-Robots-Tag` حاضر؛ `psql -U abaad_app2 -d abaad` مرفوض؛ `preflight` ناجح؛ وعلى الإنتاج: `/health` وزمنه وسجلّ الأخطاء وذاكرته كما كانت. ثمّ `app2ctl stop`.
6. **التراجع الكامل:** `systemctl disable --now abaad-app2-stop.timer abaad-app2.target`، حذف ملفّ Nginx الخاصّ بـapp2 و`reload`، `DROP DATABASE abaad_app2; DROP ROLE abaad_app2;`، حذف أسطر `pg_hba`، حذف المجلّد والمستخدم وسجلّ DNS. لا أثر على `app`.

## متطلّبات تقنيّة لم تُنجز بعد (قبل المرحلة 3)

- AdonisJS يقرأ مفتاح كعكات Laravel من `laravel-ref/.env` المجاور؛ يلزمه قراءة المسار من `ABAAD_LARAVEL_ENV` ليعمل بتخطيط الخادم.
- شريط «نسخة تجريبيّة — بيانات غير حقيقيّة» في الواجهة عبر متغيّر بيئة.
- بذرة اصطناعيّة موحّدة لـapp2 (متاجر بأنواعها ومتجر على نمط إعدادات سعود بلا بياناته).
- تجربة الحزمة كاملةً محلّيًّا من `app2-bundle.tgz` قبل نقلها.

## حدود صادقة

app2 اليوم يعرض النظام كاملًا عبر نسخة Laravel المعزولة، وأربعة مسارات فقط يخدمها AdonisJS (انظر `docs/PARITY-MATRIX.md`). قيمته الآن: تجربة التعايش والجلسات والمسارات المنقولة في بيئة حقيقيّة، ثمّ يتّسع مع كلّ قسم يُنقل.
