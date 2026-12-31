# صفحة الروابط: الجداولُ والإطلاقُ والرجوع

**رُكّب على الخادم بكلمة المالك: الجداولُ الثلاثة فارغةً، ورقعةُ النسخ الليليّ في Laravel (الخطوتان 2 و3، 2026-12-30)، ولا شيءَ غيرهما. ولا سطرَ يُشغَّل بلا كلمته.** تمّ على الفرع: الأساسُ (الدفعة 1)، والصفحةُ العامّة ‎/l/{handle}‎ (الدفعة 2)، والمحرّر (الدفعة 3)، والبدايةُ والنشرُ والإيقافُ والنسخُ السابقة (الدفعة 4)، وتحضيرُ التركيب (الخطوة 0، 2026-12-30). والمفتاحُ مغلق، والفرعُ لم يُدمج.

## الإطلاق بكلمة المالك في 2026-12-31: لكلّ المتاجر، بلا متجر تجربة

الخادمُ على Node وحده (`live.sh`). فالخطواتُ من 4 إلى 7 أدناه صارت أداةً واحدة: `launch.sh install` ثمّ `open`، والإغلاقُ الفوريّ `close`، والرجوعُ `back`. وما تحت هذا كُتب قبل ذلك، ويبقى لما فيه من أسباب.
- `install`: نسخةٌ احتياطيّةٌ تُفكّ وتُطابَق، ثمّ `live.sh check` و`go` (250 كما هو)، والمتاجرُ تعمل. وما لا يجيب بعده يُرجَع وحدَه. والميزةُ مغلقة.
- `open`: يتحقّق أنّ nginx يسلّم عنوانَ كلّ زائرٍ وأنّ في السجلّ عناوينَ كثيرة، ثمّ يكتب `BIO_OPEN=true`. لا تُنشر صفحةُ أحد: كلُّ تاجرٍ ينشر صفحتَه.
- وقبل `install` و`open` يُفحص الخادمُ كلُّه (الأبوابُ الأربعة، وصاحبٌ واحدٌ لكلّ عمل، والقراءات، ولا استعادةَ تنتظر، ولا حزمَ تُبدَّل، ولا خروجَ PHP يجري): ما سقط منها واحدٌ يوقفه. ويأخذ قفلَ باب GitHub نفسَه، وهو قفلُ `php-exit.sh` أيضًا.
- `back` يرفع صلاحيّتي الصفحة من قوائم الموظّفين المحفوظة (الحزمةُ السابقةُ تردّهما) ويحفظها، و`open` التالي يعيدها كما كانت. وما غيّره صاحبُ المتجر بينهما لا يُمسّ.
- الجداولُ معه في `db/`: يسجّلها `live.sh`، فيعيدها `resume` إن استُعيدت نسخةٌ أقدمُ منها.

## الدفعةُ الخامسة: من الفرع إلى متجر التجربة

**تمّت الخطوات 0 إلى 3 (2026-12-30). والخطوة 4 موقوفةٌ بكلمة المالك (2026-12-30):** لا دمجَ ولا تركيبَ قبل حلّ الذاكرة والنسخ الاحتياطيّ، والميزةُ مغلقةٌ على التجّار حتى يعتمد تفعيلَها.

**ما يُفتح به البابُ إلى الخطوة 4، كلُّه معًا:**
1. **الذاكرة:** إصلاحُها في الفرع (`install.sh room`، الإيداع `a3af36bc1`) رُكّب على الخادم بيد المالك، وتركيبٌ حقيقيٌّ واحدٌ مضى به.
2. **النسخ:** نسخةٌ كاملةٌ على جهاز المالك أكّد وجودَها، وصباحٌ بعد رقعة الخطوة 3 ونسخُ الليل فيه كلُّها صُنعت.
3. **الطلب 533 (خروجُ Laravel) ليس في وسط مرحلة:** إمّا قبل تحويله وإمّا بعد أن ثبت، لا بينهما. والطلب 532 (المالية) لا يُمسّ هنا.
4. الفرعُ حُدّث، وفحوصُه جرت، والحزمةُ بُنيت فوق المركَّب يومَها. ما بُني قبل ذلك يُرمى.

والباقي ينتظر كلمةَ المالك. كلُّ خطوةٍ لها كلمةُ المالك وحدها، ولا تبدأ خطوةٌ قبل أن يُقرأ جوابُ التي قبلها. ما يُكتب في الخادم يكتبه المالك، بأمرٍ واحدٍ تعطيه الجلسةُ في وقته.

| | الخطوة | يراه التجّار؟ | الرجوع |
|---|---|---|---|
| 0 | تحديثُ الفرع وفحوصُه | لا | لا شيء |
| 1 | نسخةٌ احتياطيّة | لا | لا شيء |
| 2 | الجداول | لا | `back.sql` |
| 3 | النسخُ الليليّ في Laravel | لا | `patch -R` |
| 4 | الدمجُ وتركيبُ الكود | دقيقةٌ أو دقيقتان على Laravel | `install.sh back` |
| 5 | عنوانُ الزبون في nginx | لا | لا يُفتح المفتاح |
| 6 | متجرُ التجربة | متجرُ التجربة وحدَه | حذفُ سطر |
| 7 | الجميع | نعم | حذفُ سطر |

**لماذا هذا الترتيب.** الكودُ يسمّي الجداولَ في النسخ والاستعادة من شاشة كلّ متجر: لو سبقها لتعطّلا على الجميع. والجداولُ وحدَها لا تضرّ الكودَ القائم. وLaravel يتخطّى جدولًا لا وجود له، فلا تُرى نتيجةُ رقعته إلّا بعدها. والمفتاحُ آخرًا.

### 0. قبل يوم التركيب
1. يُحدَّث الفرعُ من `migration/integration`، وتجري اختباراتُ Node والواجهة كاملة.
2. يُجرَّب `up.sql` ثمّ `back.sql` من جديدٍ على قاعدةٍ معزولةٍ بشكل `tests/world/schema.sql` في ذلك اليوم.
3. تُبنى الحزمةُ بيد الجلسة **قبل الدمج**: من رأس هذا الفرع بعد تحديثه من `migration/integration` فوق المركَّب، بـ`deploy/github/package.sh` نفسِها بعد رفع سطر «the shape of the database changed» في نسخةٍ خارج المستودع. ذلك السطرُ يردّ هذا التركيبَ عمدًا حتى تُركَّب الجداول. وتحتاج ملفَّين من الخادم يرسلهما المالك: `/opt/abaad-node/SOURCE_COMMIT` و`/opt/abaad-node/SHA256SUMS` (أسماءُ ملفّاتٍ وبصماتُها، بلا سرّ).
4. يُختار المتجر، ويُختار وقتٌ هادئ. وتُوقف الجلساتُ الأخرى عن النشر من الدمج (4) إلى آخر الخطوة 4.

**جُرّب في 2026-12-30 على قاعدةٍ معزولةٍ وبياناتٍ تجريبيّة:** `up.sql` و`back.sql` على شكل ذلك اليوم (الرجوعُ يعيد القاعدةَ مطابقةً، ويقف على صفحة تاجر، وقفلٌ مشغولٌ يُفشله بلا أثر)؛ والرقعةُ على Laravel نفسِه وPostgreSQL (نسخةُ الليل واستعادتُها، ونسخةٌ قديمة، ومتجرٌ بلا صفحة، ونزعُها يعيد الملفَّين بايتًا ببايت)؛ ونسخةُ Laravel تُستعاد على Node.

### 1. النسخةُ الاحتياطيّة
من نافذة الخادم، للنظام كلِّه، وكلُّها تبقى على الخادم مشفّرة ولا يُنزَّل منها شيء (كلمةُ المالك، 2026-12-30): القاعدةُ بكلّ متاجرها، ثمّ صورُ المتاجر ومرفقاتُها وملفُّ الإعداد، ثمّ مستنداتُ المنصّة. وكلُّ واحدةٍ تُفكّ في الذاكرة وتُطابَق:
```bash
abaad-backup create && abaad-backup verify latest --decrypt && abaad-backup files && abaad-backup files-test latest && abaad-backup docs && abaad-backup docs-test latest && echo "ALL-BACKED-UP" ; abaad-backup list | tail -3
```
**يُقبل:** `ALL-BACKED-UP`، ونسخةُ القاعدة بتاريخ الدقيقة. وإلّا وقف كلُّ شيء هنا. و`files` تُبقي أحدثَ أربعٍ وتحذف ما قبلها.

### 2. الجداول
`up.sql` معاملةٌ واحدة، قفلُها 3 ثوانٍ، باسم صاحب الجداول (كما تفعل `install.sh`)، من نسخةٍ على الخادم طوبقت بصمتُها:
```bash
cd / && O=$(runuser -u postgres -- psql -XAt -d abaad -c "select tableowner from pg_tables where schemaname='public' and tablename='businesses'") && { printf 'set role "%s";\n' "$O"; cat /root/abaad-bio/up.sql; } | runuser -u postgres -- psql -X -d abaad -v ON_ERROR_STOP=1 -f -
```
**يُقبل:** `COMMIT`، ثمّ ثلاثةُ جداول فارغة، وصاحبُها صاحبُ `businesses`. ثمّ دقيقةٌ من عمل المتاجر بلا 5xx.
- `lock timeout`: لم يتغيّر شيء، ويُعاد. و`ALREADY`: مركَّبةٌ من قبل.
- **الرجوع:** الأمرُ نفسُه بـ`back.sql`. يقف وحدَه إن كان فيها صفحةٌ لتاجر. وبعد الخطوة 4 لا يُشغَّل قبل أن يعود الكود.

### 3. النسخُ الليليّ في Laravel
`backup:run` يعمل من Laravel المجمَّد بقائمته هو. `laravel-backup.patch` يزيد الجداولَ الثلاثة فيها (`app/Support/TenantTables.php`)، ويجعل استعادةَ نسخةٍ خلت منها لا تمحو الصفحة (`app/Http/Controllers/BackupController.php`)، بلا كودٍ آخر. **تعديلٌ على Laravel، له كلمتُه وحدَه.**
```bash
cd /var/www/abaad && curl -fsSL -o /root/abaad-bio/laravel-backup.patch https://raw.githubusercontent.com/abaadapp/abaad.saas/e25b16b56c8a3dae9963a9f860ab390e929f0538/node-migration/deploy/bio/laravel-backup.patch && echo "97ae5ee580faf6d50f50885ac779211f3ed6398fd68c2e34ce3a310020ed834b  /root/abaad-bio/laravel-backup.patch" | sha256sum -c && patch -N -p1 --fuzz=0 --dry-run < /root/abaad-bio/laravel-backup.patch && { [ -e /root/abaad-bio/TenantTables.before.php ] || cp -p app/Support/TenantTables.php /root/abaad-bio/TenantTables.before.php; } && { [ -e /root/abaad-bio/BackupController.before.php ] || cp -p app/Http/Controllers/BackupController.php /root/abaad-bio/BackupController.before.php; } && patch -N -p1 --fuzz=0 < /root/abaad-bio/laravel-backup.patch && php -l app/Support/TenantTables.php && php -l app/Http/Controllers/BackupController.php && systemctl reload php8.4-fpm && runuser -u www-data -- php artisan backup:run --business=<متجر العرض> --force && runuser -u www-data -- php -r 'require "vendor/autoload.php"; $a = require "bootstrap/app.php"; $a->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap(); $l = App\Support\BackupService::latest(<متجر العرض>); $d = App\Support\BackupService::readFile($l["path"]); foreach (["bio_pages", "bio_versions", "bio_handles"] as $t) { if (!isset($d[$t])) { echo "MISSING $t\n"; exit(1); } echo "$t in the backup: ".count($d[$t])."\n"; }' && echo NIGHT-BACKUP-OK
curl -s -o /dev/null -m 20 -w 'site %{http_code}\n' https://app.abaadapp.om/login; bash /opt/abaad-node/full.sh show | grep -E '^screens|ONE OWNER'
```
**يُقبل:** `NIGHT-BACKUP-OK`: نسخةُ متجر العرض صُنعت وفيها الجداولُ الثلاثة. ثمّ صباحَ الغد: نسخُ الليل كلُّها صُنعت.
- **الرجوع** (يطابق الملفَّين بما كانا قبلها):
```bash
cd /var/www/abaad && patch -R -p1 --fuzz=0 --dry-run < /root/abaad-bio/laravel-backup.patch && patch -R -p1 --fuzz=0 < /root/abaad-bio/laravel-backup.patch && cmp app/Support/TenantTables.php /root/abaad-bio/TenantTables.before.php && cmp app/Http/Controllers/BackupController.php /root/abaad-bio/BackupController.before.php && systemctl reload php8.4-fpm && echo BACK-AS-IT-WAS
```
- **يُمحى** إن نُشر `main` من جديد: يُعاد وضعُه. ويُركَّب بعد الخطوة 2 ليُرى المفتاحُ في النسخة. وبلا الجداول لا يضرّ: Laravel يتخطّى جدولًا غير موجود (جُرّب).

### 4. الدمجُ والتركيب
1. الحزمةُ من رأس الفرع، ثمّ `bash install.sh check` ← READY. لا يغيّر شيئًا، ولا يوقف أحدًا: ما يمنع التركيب (كالذاكرة: 250 ميجابايت) يُعرف قبل الدمج لا بعده.
2. بكلمة المالك: `bash node-migration/merge.sh` من هذا الفرع إلى `migration/integration`. لا يركّب شيئًا، ويوقف النشرَ من `migration/integration` حتى آخر هذه الخطوة. والجداولُ وحدَها (الخطوة 2) لا توقفه. وإن دخل غيرُه بين البناء والدمج بُنيت من جديد.
3. بكلمةٍ أخرى، وفورًا: `bash install.sh go` ← INSTALLED-OK. المتاجرُ على Laravel دقيقةً أو دقيقتين.
4. بكلمةٍ ثالثة: طلبٌ يدمج ما رُكّب في `node-production`. لا يركّب شيئًا (NOTHING-CHANGED)، وبلاه يُردّ كلُّ نشرٍ بعده: الفرعُ بلا الجداول والمركَّبُ بها. وبه يعود النشرُ للجميع.

**يُقبل:** «صفحة الروابط» لا تظهر لأحد، و`/l/anything` تردّ 404، ونسخةٌ احتياطيّةٌ من شاشة متجر العرض تُصنع وتُستعاد، وبيعةٌ تجري، والسجلُّ بلا 5xx.
- **الرجوع:** `bash install.sh back`. الجداولُ تبقى بلا ضرر. ثمّ يُرجَع الدمجُ في الفرع بـ`git revert` إن طال، ليعود النشرُ الآليّ.

**إن سبق التحويلُ إلى Node وحده (533):** لا `install.sh`، بل `live.sh check <الحزمة>` ثمّ `live.sh go <الحزمة>`، والرجوعُ `live.sh back`: بلا دقيقةٍ على Laravel. ورقعةُ الخطوة 3 لم يعد يقرؤها أحد: النسخُ الليليُّ لـNode، وقائمتُه فيها الجداول.

**والجداولُ تُسجَّل عند أداته قبل هذه الخطوة،** سبق التحويلُ أو لحق: `resume` بعد استعادة نسخةٍ أقدمَ من الجداول يعيد إلى القاعدة ما سُجّل وحدَه، وبلا هذا يعمل الكودُ على قاعدةٍ بلا جداوله. هما `up.sql` و`done.sql` في مجلّد `20261230000000-bio`، تحت `/usr/local/lib/abaad-node/db/` قبل التحويل، و`/opt/abaad/db/` بعده.

### 5. عنوانُ الزبون في nginx
الحدُّ (1500 فتحةٍ في الدقيقة) لكلّ عنوان. فلو رأى Node عنوانًا واحدًا للجميع لأُغلقت الصفحةُ على الكلّ في يوم زحام. يُتحقّق والمفتاحُ مغلق:
```bash
grep -Hn "X-Forwarded-For\|proxy_pass" /etc/nginx/abaad/abaad-*-proxy.conf; nginx -T 2>/dev/null | grep -n "real_ip\|set_real_ip_from"; tail -n 2000 /var/log/nginx/access.log | awk '{print $1}' | sort | uniq -c | sort -rn | head
```
**يُقبل:** السطرُ `proxy_set_header X-Forwarded-For $remote_addr;`، وعناوينُ السجلّ كثيرةٌ مختلفة. ويفتح المالكُ الموقعَ من جواله على بيانات الجوال ويجد في السجلّ عنوانَ جواله (كما يعرضه أيُّ موقعٍ لمعرفة العنوان)، لا عنوانًا واحدًا يتكرّر للجميع.
- عنوانٌ واحدٌ للجميع يعني وسيطًا أمام nginx (CDN): **لا يُفتح المفتاح** حتى يُضبط `set_real_ip_from`، وهو تعديلُ nginx بكلمته وحدَها.

### 6. متجرُ التجربة
السطرُ في ملفّ البيئة الذي يقرؤه Node (`ABAAD_LARAVEL_ENV` في `/opt/abaad-node/config/node.env`، وبعد التحويل إلى Node وحده `data/laravel-ref/.env` في الحزمة الحيّة). والأمرُ يعرف الحالين. يُقرأ مع كلّ طلب، فلا إعادةَ تشغيل. يُكتب رقمُ المتجر مكان الصفر في السطر الأوّل. لا يُطبع من الملفّ إلّا أسماءُ إعدادات الصفحة، بلا قيمها:
<!-- bio:on -->
```bash
V=0; K=BIO_BUSINESSES; (
set -euo pipefail; umask 077
[ "$K=$V" = BIO_OPEN=true ] || [[ "$K=$V" =~ ^BIO_BUSINESSES=[1-9][0-9]*$ ]] || { echo "STOP: write the number of the shop in V"; exit 1; }
E=/opt/abaad/current/data/laravel-ref/.env; [ -L /opt/abaad/current ] || E=$(sed -n 's/^ABAAD_LARAVEL_ENV=//p' /opt/abaad-node/config/node.env); F=$(readlink -f "$E"); [ -s "$F" ] || { echo "STOP: the env file was not found"; exit 1; }
if grep -qE "^[[:space:]]*(export[[:space:]]+)?$K[[:space:]]*=" "$F"; then echo "STOP: $K is there already, nothing was written"; exit 1; fi
S=/root/env.before-$K; [ ! -e "$S" ] || { echo "STOP: $S is there from before: read it or move it first"; exit 1; }
cp -p "$F" "$S"; chmod 600 "$S"
N=; [ -z "$(tail -c1 "$F")" ] || N=$'\n'
printf '%s%s=%s\n' "$N" "$K" "$V" >> "$F"
cmp -s <(head -c "$(stat -c %s "$S")" "$F") "$S" && [ "$(grep -c "^$K=$V\$" "$F")" = 1 ] && [ "$(grep -cE '^[A-Za-z_][A-Za-z0-9_]*=' "$F")" = "$(( $(grep -cE '^[A-Za-z_][A-Za-z0-9_]*=' "$S") + 1 ))" ] || { cat "$S" > "$F"; rm -f "$S"; echo "STOP: not as expected, the file was put back"; exit 1; }
echo "WRITTEN. The settings of the page, names only:"; grep -oE '^BIO_[A-Z_]+' "$F" )
```
**يُقبل:** `WRITTEN` ثمّ `BIO_BUSINESSES` وحدَه. وكلُّ `STOP` يعني أنّ الملفَّ كما كان.

قبله: الخطوةُ 3 مضت عليها ليلةٌ ونسخةُ المتجر فيها الجداول، والرقمُ رقمُ المتجر المقصود: `runuser -u postgres -- psql -XAt -d abaad -c "select id, name from businesses where id = <الرقم>"`.

**يُقبل**، من حساب صاحب المتجر ثمّ من جواله: البندُ في القائمة له وحدَه؛ شاشةُ البداية بمنتجاته هو؛ نشرٌ؛ الرابطُ يفتح من آيفون وأندرويد ومن داخل إنستغرام؛ الرمزُ يُقرأ بكاميرا الجوال من الشاشة ومن ورقةٍ مطبوعة؛ «اطلب» يفتح واتساب بالنصّ الصحيح؛ سعرٌ يتبدّل فيظهر؛ إيقافٌ وتشغيل؛ والمديرُ صاحبُ القائمة اليدويّة ما زال يعيّن مديرًا.
ثمّ أسبوعٌ: الذاكرةُ والمعالجُ والسجلُّ كلَّ يوم، ونسخةُ الليل.

**الرجوع فورًا:** يحذف ذلك السطرَ وحدَه، ولا يعيد الملفَّ القديم، فلا يضيع إعدادٌ تبدّل بعده:
<!-- bio:off -->
```bash
K=BIO_BUSINESSES; (
set -euo pipefail; umask 077
E=/opt/abaad/current/data/laravel-ref/.env; [ -L /opt/abaad/current ] || E=$(sed -n 's/^ABAAD_LARAVEL_ENV=//p' /opt/abaad-node/config/node.env); F=$(readlink -f "$E"); [ -s "$F" ] || { echo "STOP: the env file was not found"; exit 1; }
grep -q "^$K=" "$F" || { echo "STOP: $K is not there, nothing was changed"; exit 1; }
T=$(mktemp); trap 'rm -f "$T"' EXIT; grep -v "^$K=" "$F" > "$T"
sed -i "/^$K=/d" "$F"; cmp -s "$T" "$F" || { echo "STOP: not as expected. The file from before is /root/env.before-$K"; exit 1; }
rm -f "/root/env.before-$K"; echo "REMOVED. What is left of the page, names only:"; grep -oE '^BIO_[A-Z_]+' "$F" || echo "(nothing: closed for everyone)" )
```
**يُقبل:** `REMOVED` ثمّ `(nothing: closed for everyone)`، والبندُ يغيب من القائمة، والرابطُ يردّ 404. البياناتُ باقية، وإعادةُ السطر تعيدها كما كانت. وإن كان الرابطُ في بايو المتجر يُخبَر صاحبُه أوّلًا.

### 7. للجميع
بكلمةٍ جديدةٍ بعد الأسبوع: أمرُ الخطوة 6 نفسُه وأوّلُه `V=true; K=BIO_OPEN; (`. **الرجوع:** أمرُ الرجوع نفسُه وأوّلُه `K=BIO_OPEN; (`، ويبقى متجرُ التجربة بسطره.

## الرجوعُ الكامل، من آخره إلى أوّله
1. حذفُ سطري `BIO_`. 2. `install.sh back`. 3. `patch -R` في Laravel. 4. نسخةٌ احتياطيّة، ثمّ `back.sql` (ومع صفحاتٍ لتجّار: `-v delete_pages=yes`، ولا رجعةَ فيه إلّا من النسخة).

و**`full.sh back` إلى Laravel** في أيّ وقت: الصفحةُ تغيب ما دام يخدم، والبياناتُ تبقى. ونسخةٌ تُستعاد من شاشته: بالرقعة تعيد الصفحةَ إن كانت في النسخة، ولا تمسّها إن خلت منها، وبلا الرقعة لا تمسّها أبدًا.

## ما يُعرف قبل ذلك
- **اسمٌ أخذه متجرٌ آخر بعد النسخة:** Node يعيد الصفحةَ باسمٍ قريب. أمّا Laravel بالرقعة فيردّ الاستعادةَ كلَّها بصفحة خطأ (500)، ولا يتغيّر شيء. نادر: الأسماءُ القديمةُ تبقى لصاحبها.
- **نسخةٌ أُخذت بعد الجداول وقبل أن يُنشئ المتجرُ صفحتَه** تقول «لا صفحة»: استعادتُها تمحوها كما تمحو كلَّ ما أُنشئ بعدها. ونسخةُ الأمان التي تسبق الاستعادة تعيدها.
- **نسخةُ متجرٍ أُخذت قبل الجداول** (أو من Laravel بلا الرقعة) واستُعيدت على Node: لا تمسّ الصفحةَ ولا اسمَها، فلا يضيع رابطٌ مطبوع.
- **التجربةُ على بيانات تجريبيّةٍ وحدَها حتى الآن.** لم يُفتح شيءٌ على الخادم.

## شرطٌ قبل التجربة: المديرُ صاحبُ القائمة اليدويّة

حين يُفتح المفتاحُ يصير `bio` و`bio.configure` ممّا يمنحه دورُ المدير. ومديرٌ حُفظت قائمتُه اليدويّةُ قبل ذلك لا يملكهما، ولا يمنح أحدٌ ما لا يملك: فيُمنع من تعيين مديرٍ آخر ومن تعديل حسابه، وكان يقدر عليهما بالأمس.

**اعتمده المالك في 2026-12-30، ونُفّذ في الدفعة الرابعة (`tests/links-page-managers.test.mjs`):** من حُفظت قائمتُه قبل إطلاق الصفحة وفيها `website.configure` يرث `bio` و`bio.configure`، بآليّة الوراثة القائمة (`INHERITED_FROM_SECTIONS` و`permissions_known`) ممدودةً إلى الأقسام، مع رقمٍ جديدٍ لـ`ACTIONS_VERSION`.
- يكفي الجميع: من يقدر اليوم على تعيين مديرٍ يملك كلَّ ما يمنحه الدور، ومنه `website.configure` حتمًا.
- لا يوسّع أحدًا بلا وجه: من يرثه ينشر موقعَ المتجر أصلًا.
- لا يكتب في القاعدة، وصاحبُ المتجر يسحبه بحفظ القائمة بلا العلامتين.
- قائمةٌ تُحفظ بعد تركيب الكود والمفتاحُ مغلقٌ تُختم برقمٍ قديم: لم يُعرض فيها القسمُ على أحد، فهي من «قبل الإطلاق».

واختبارُه: مديرٌ بقائمةٍ قديمة يعيّن مديرًا بعد فتح المفتاح؛ ومن قائمتُه بلا `website.configure` لا يرث؛ ومن حفظ المالكُ قائمتَه بعد الإطلاق بلا `bio` لا يعود إليه.
