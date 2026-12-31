# دليل النشر — Abad POS

## ما دام Node يخدم المتاجر: نشر Laravel موقوف

الدمج في `main` يحفظ الكود ولا ينشره. ثلاث طبقات:

| الطبقة | ما تمنعه |
|---|---|
| تعطيل «Deploy Main» من صفحة Actions (زرّ Disable workflow، بيد المالك) | كل تشغيل، ومنه تشغيله من فرع قديم يحمل نسخة سابقة من الملف |
| `deploy-main.yml` | التلقائي واليدوي بلا المتغيّر `LARAVEL_DEPLOY=on`. واليدوي أيضًا بلا عبارته أو من غير `main` |
| `scripts/deploy.sh` | النشر على الخادم وNode يملك الطابور أو الشاشات. يسري بعد أول نشر يحمله إلى الخادم |

**الرجوع الطارئ لا يمرّ من هنا ولا يتأثر:** `bash /opt/abaad-node/full.sh back` على الخادم، بكود Laravel الموجود عليه.

**لنشر Laravel بعد الرجوع:** يتأكد المالك أن `full.sh show` يقول إن الشاشات والطابور عند Laravel، وأن شجرة الكود على الخادم
نظيفة (`git status` في `/var/www/abaad`): عُدّلت فيها ملفات خارج git لأجل الرجوع، فتُحسم قبل أي نشر، ومعها ما أضافته حزمة Node إلى جدول `migrations`. ثم يفعّل «Deploy Main» ويضع `LARAVEL_DEPLOY=on`، ثم يشغّله من `main`. وقبل العودة إلى Node يحذف المتغيّر ويعطّله.

## ⚠️ الخطوة الأهم: تفعيل المجدول (cron)

النظام فيه **4 مهام مجدولة** مكتوبة في [`routes/console.php`](routes/console.php)، لكنها **لا تعمل من نفسها**.
لارافيل يحتاج سطرًا واحدًا في cron يوقظ المجدول كل دقيقة، وبدونه تبقى المهام الأربع **معطّلة بصمت** — بلا رسالة خطأ، وبلا أي مؤشر في الواجهة.

### السطر المطلوب

أضِفه لجدول cron على الخادم (`crontab -e`):

```cron
* * * * * cd /path/to/abadpos && php artisan schedule:run >> /dev/null 2>&1
```

استبدل `/path/to/abadpos` بالمسار الفعلي للمشروع على الخادم.

> السطر يعمل **كل دقيقة**، ولارافيل هو من يقرّر أي مهمة حان وقتها. هذا هو السلوك الصحيح — لا تحاول جدولة كل مهمة في cron بنفسك.

### تأكّد أنه يعمل

```bash
php artisan schedule:list   # عرض المهام ومواعيدها القادمة
php artisan schedule:run    # تشغيل يدوي لما حان وقته الآن
```

---

## المهام المجدولة الأربع

| المهمة | الأمر | الموعد |
|---|---|---|
| نسخ احتياطي لكل المتاجر | `backup:run` | يوميًا 02:00 |
| تنبيه انخفاض المخزون | `alerts:low-stock` | يوميًا 08:00 |
| تنبيهات ذكية | `alerts:smart` | يوميًا 08:30 |
| تقرير الأداء الشهري | `reports:email` | أول كل شهر 07:00 |

المهام التي ترسل بريدًا تحتاج إعدادات `MAIL_*` صحيحة في `.env`، وإلا فشلت بصمت أيضًا.

---

## النسخ الاحتياطي

### أين تُحفَظ

```
storage/app/private/backups/YYYY-MM-DD/abadpos-backup-{business_id}-{timestamp}.json
```

### تشغيل يدوي

```bash
php artisan backup:run                 # كل المتاجر
php artisan backup:run --business=1    # متجر واحد
```

صاحب النشاط يقدر كذلك ينزّل نسخة متجره من **الإعدادات ← النسخ الاحتياطي**.

### ماذا تشمل النسخة (v2)

الفروع · العملات · المورّدون · أنواع المصروفات · الموظفون · التصنيفات · المنتجات · العملاء ·
الطلبات وأصنافها · أوامر الشراء وأصنافها · الكوبونات · المصروفات · المعاملات · حركات المخزون ·
الورديات · سجل النشاط · الإعدادات

### ما لا تشمله — وهذا مقصود

- **الاشتراكات والفواتير والباقات**: سجلات فوترة على مستوى المنصة. لو أمكن للمتجر استعادتها، لأمكنه إرجاع اشتراك منتهٍ أو تعديل فواتيره.
- **كلمات المرور ورموز التذكّر**: الملف يُنزَّل على جهاز المستخدم وقد يُرسل بالبريد. كتابة بصمات كلمات المرور فيه تعني أن تسريبه = تسريب حسابات.
- **الملفات المرفوعة** (شعارات، مرفقات المصروفات في `storage/app/public`): النسخة بيانات JSON فقط. **انسخ مجلد `storage/app/public` منفصلًا.**

### سلوك الاستعادة

- تعمل داخل *transaction* — لو فشلت في المنتصف تُلغى بالكامل ولا تترك بيانات نصف مستعادة.
- تحذف بيانات المتجر الحالية ثم تدرج بيانات الملف، بترتيب يراعي المفاتيح الأجنبية.
- **الموظفون استثناء**: يُحدَّثون ولا يُحذفون، **وحساب من ينفّذ الاستعادة لا يُمسّ إطلاقًا** — وإلا لحذف صاحب النشاط حسابه أثناء الاستعادة وخرج من النظام.
- الموظف الجديد يُنشأ بكلمة مرور عشوائية وتلزمه إعادة تعيين.

### ⚠️ النسخ تتراكم بلا حذف تلقائي

لا يوجد حاليًا تنظيف للنسخ القديمة — مجلد `backups/` ينمو يوميًا إلى ما لا نهاية.
إلى أن تُضاف مهمة تنظيف، أضِف حذفًا دوريًا للنسخ الأقدم من 30 يومًا:

```cron
0 3 * * * find /path/to/abadpos/storage/app/private/backups -type d -mtime +30 -exec rm -rf {} +
```

> **الأهم:** النسخ محفوظة على **نفس الخادم**. لو تعطّل القرص، ضاعت البيانات والنسخ معًا.
> انقلها دوريًا إلى تخزين خارجي (S3 أو خادم آخر) حتى تكون نسخة احتياطية حقيقية.

---

## قائمة تحقق قبل النشر

**افحص آليًا بدل المراجعة بالعين:**

```bash
php artisan abaad:preflight
```

يقرأ الحالة الفعلية — لا يفترض — ويخرج بـ`1` عند أي مانع، فيصلح لخط نشر آلي.
يفحص: بيئة الإنتاج، `APP_DEBUG`، `APP_KEY`، نطاق `https`، كوكي جلسة آمن،
غياب مسار الدخول التجريبي، كلمات المرور الافتراضية، وجود المتجر التجريبي،
بناء الأصول، رابط التخزين، والذاكرة المؤقتة.

### الخطوات

```bash
cp .env.production.example .env      # ثم املأ القيم المُعلَّمة (حرج)
php artisan key:generate
composer install --no-dev --optimize-autoloader
npm ci && npm run build
php artisan migrate --force --seed   # البذرة تُنشئ أول حسابين من SEED_*
php artisan storage:link
php artisan abaad:test-store --drop  # إن كنت جرّبت المتجر التجريبي
php artisan config:cache && php artisan route:cache && php artisan view:cache
php artisan abaad:preflight          # يجب أن يخرج ✓ جاهز للإطلاق
```

### ما لا يفحصه preflight — تحقّق منه بنفسك

- [ ] سطر cron مضاف ومُتحقَّق منه بـ `schedule:list`
- [ ] `APP_TIMEZONE` مضبوط **قبل** إدخال أي بيانات حقيقية — القيمة الافتراضية
      `UTC`، وتغييرها لاحقًا يُزيح قراءة كل الأوقات المحفوظة سابقًا
- [ ] صلاحيات الكتابة على `storage/` و `bootstrap/cache`
- [ ] نسخ `storage/app/public` ضمن خطة النسخ الاحتياطي
- [ ] نقل النسخ إلى تخزين خارج الخادم
- [ ] شهادة TLS فعّالة وإعادة توجيه http → https على مستوى الخادم

---

## نسخةٌ مشفّرة للقاعدة قبل كلّ نشر

قرارُ المالك (2026-12-10)، يحلّ محلّ قرار 2026-10-31: قبل أن يلمس `deploy.sh` شيئًا يطلب
`sudo -n /usr/local/sbin/abaad-backup pre-deploy` — نسخةٌ مشفّرة على الخادم (`/var/backups/abaad`)،
وإن فشلت وقف النشر، فيه هجرةٌ أم لا. قاعدةُ sudo لهذا الأمر وحده بوسيطه (`deploy/abaad-deploy.sudoers`)،
والأداةُ ملكُ root في `/usr/local/sbin` ولا تقرأ بيئةَ مستدعيها. وحسابُ النشر لا يقرأ النسخَ ولا
مفاتيحها، ولا يستطيع الاستعادة: الاستعادةُ قرارُ المالك من Terminal الخادم بحساب root
(`ops/backup/README.md`). واسمُ النسخة في `ROLLBACK.txt`. والنسخُ المستقلّ لكلّ متجر (`backup:run`،
أعلاه) باقٍ كما هو، والنسخُ القديمة في `/root/pre-deploy` لا تُمسّ هنا.

**الأداةُ وقاعدتُها تُثبَّتان قبل دمج أيّ نشرٍ يحمل هذه الخطوة** — وإلّا رفض sudo الأمرَ فوقف كلُّ نشر.

**ما بقي كما هو:** CI على كلّ طلب، وMain Gate، وDeploy Main. وفي السكربت: السحب، والاعتماديات،
والبناء جانبًا، والهجرات، والذاكرة، وإعادة تحميل PHP، وpreflight، وفحص الصحّة، والوسم. وأوّلُ
خطأٍ يوقف ما بعده.

**الهجراتُ في سجلّ «Deploy Main»:** اسمُ كلّ هجرةٍ جرت وحالُها (`DONE` أو `FAIL`)، ثمّ تنبيه:
«جرت بعد نسخةٍ مشفّرة (اسمُها)». أو «لا هجرةَ جديدة». والخرجُ كاملًا على الخادم في
`/root/pre-deploy/migrate-<الوقت>.log`، لا يقرؤه غيرُ root. فالسجلّ عامّ، وخطأُ القاعدة في هجرةٍ
سقطت قد يحمل بياناتِ زبون، فلا يُطبع فيه.

**نجاحُ CI لا يضمن سلامة الهجرة.** CI تُثبت أنّ الهجرة تجري على قاعدة اختبار، لا أنّها آمنة على
بيانات الإنتاج. فكلُّ طلبٍ فيه هجرة يُقرأ قبل الدمج:

- هل تحذف جدولًا أو عمودًا، أو تُعيد تسميته، أو تحوّل بيانات قائمة؟ هذه لا رجوعَ لها بلا نسخة.
- هل تضيف قيدًا (`NOT NULL`، `UNIQUE`، مفتاحًا أجنبيًّا) قد ترفضه صفوفٌ قائمة؟ تسقط على الإنتاج
  وتنجح على CI.
- هل تقفل جدولًا كبيرًا مدّةً طويلة؟

**حدود الرجوع بالكود وحده:**

| الحالة | ما يحدث |
|---|---|
| نشرٌ بلا هجرة | الرجوعُ بالكود يكفي، إلّا ما كتبه الكودُ الجديد بعد النشر فيبقى |
| هجرةٌ تضيف (جدولًا، أو عمودًا يقبل الفراغ أو له افتراض) | تبقى بعد الرجوع، والكودُ القديم يتجاهلها. و`rollback-code.sh` يرفض حتى تُسمّى في `ALLOW_MIGRATIONS` |
| هجرةٌ سقطت | تُعكس هي وحدها إن جرت في معاملة (PostgreSQL)، وما قبلها من هجرات النشر نفسه يبقى. والنشرُ يتوقّف قبل إعادة تحميل PHP، فالموقعُ على كوده القديم |
| هجرةٌ تحذف أو تُعيد تسمية أو تحوّل بيانات | لا يُرجعها شيء. يُصلَح أثرُها بهجرةٍ جديدة أو بيد |
| ما كتبه الكودُ الجديد بعد النشر | يبقى بعد الرجوع، ويقرؤه الكودُ القديم |

**الانتقال: أوّلُ نشرٍ بعد الدمج يجري بالسكربت القديم.** `deploy.sh` ينسخ نفسَه إلى `/tmp` قبل أن
يسحب، فالنشرُ الذي يحمل هذا التعديل يجري بنسخة الخادم القديمة، ويأخذ `pg_dump` أخيرًا. ولتجنّبه،
وكلُّ خطوةٍ بموافقة المالك:

1. تعطيلُ «Deploy Main» **قبل الدمج**: Actions ← Deploy Main ← Disable workflow. ولا دمجَ آخر
   إلى main حتى الخطوة 5.
2. دمجُ الطلب. تجري CI وMain Gate، ولا نشر. ويُتحقَّق أنّ النشر لم يبدأ:
   `gh run list --workflow "Deploy Main" --limit 3`.
3. على الخادم، قبل السحب، يُتحقَّق أنّ ما سيُسحب هو هذا الطلب وحده:

   ```bash
   cd /var/www/abaad
   sudo -u www-data git status --porcelain                # فارغ، وإلّا توقّف
   sudo -u www-data git fetch --quiet origin main
   sudo -u www-data git log --oneline HEAD..origin/main   # دمجُ هذا الطلب وإيداعاتُه وحدها
   sudo -u www-data git diff --name-only HEAD origin/main # الملفّاتُ الأربعة وحدها
   ```

   والملفّاتُ الأربعة: `DEPLOYMENT.md`، و`scripts/deploy.sh`، و`tests/Feature/ADeployMigratesWithoutADumpTest.php`،
   و`tests/Feature/BankReconciliationTest.php`. وأيُّ ملفٍّ أو إيداعٍ غيرُها يوقف الانتقال. ثمّ
   سحبُ الكود وحده: `sudo -u www-data git -C /var/www/abaad pull --ff-only origin main`. لا يحتاج
   بناءً ولا إعادةَ تحميل، لأنّ التعديل سكربتٌ ووثيقة واختباران، لا كودُ تطبيق.
4. تفعيلُ «Deploy Main»، ثمّ تشغيلُه يدويًّا (Run workflow) مرّةً. يجري السكربتُ الجديد: لا نسخة،
   و«لا هجرةَ جديدة»، ثمّ البناءُ والذاكرة والصحّة والوسم كالمعتاد.
5. يعود الدمجُ إلى main، وكلُّ نشرٍ تلقائيٍّ بعدها يجري بلا نسخة.

---

## النشرُ بأقلِّ صلاحية — بحساب abaad-deploy لا root

كان النشرُ يجري بحساب **root** في شجرةٍ يملكها **www-data**: يُشغّل git وتطبيقَ Laravel
في ملفّاتٍ يكتبها www-data، فمن يملك ملفًّا فيها — أو يخترق الموقعَ — يوجّه أمرَ root.
صار لكلِّ عملٍ هويّتُه، ولا يَصِل www-data إلى root عبر النشر:

| الحساب | يملك | يُشغّل في النشر |
|---|---|---|
| **root** | لا شيء من الشجرة | لا شيء — غيرَ إعادة تحميل php-fpm عبر sudo |
| **abaad-deploy** | شجرةَ الكود و`.git` وvendor وpublic، وسجلَّ `/var/log/abaad-deploy`، ومخابئَه في بيته | git وcomposer وnpm وتبديلَ الأصول والوسم — مباشرةً، بلا sudo |
| **www-data** | `storage/` و`bootstrap/cache/` وحدهما | كلَّ أوامر `php artisan` (الهجرات والذاكرة وpreflight) — عبر sudo |

**قاعدتا sudo، لا ثالثةَ لهما** (`deploy/abaad-deploy.sudoers`):

```
abaad-deploy ALL=(www-data) NOPASSWD: ABAAD_ARTISAN      # اثنا عشرَ أمرَ artisan بأعيانها
abaad-deploy ALL=(root)     NOPASSWD: ABAAD_FPM_RELOAD   # /usr/bin/systemctl reload php8.4-fpm
```

- **الأولى** تبيح أوامرَ Laravel الاثني عشرَ التي يحتاجها النشرُ والرجوع، بوسائطها المثبّتة، بحساب
  www-data: `migrate --force`، و`config:cache` و`route:cache` و`view:cache` و`package:discover`
  و`queue:restart` (كلٌّ بـ`--quiet`)، و`abaad:preflight`، و`queue:pause`/`queue:resume` لطابورَي
  `whatsapp` و`default` بأسمائهما (يقف الطابورُ قبل تبديل الكود ويُطلق بعد إعادة العامل)، و`abaad:deploy-state`
  بلا وسائط — قراءةٌ وحدها: أتجري مهمّةٌ على الطابورين؟ وأيُّ هجرةٍ على القرص لم تجرِ؟
  **وتحديثُ هذا الملفّ على الخادم خطوةٌ يدويّة** (`visudo -cf` ثمّ `install` كما في الانتقال):
  قبلها يردّ sudo الإيقافَ، فيقول النشرُ «لم يُوقف الطابور» ويمضي كما كان — لا يسقط. لا `artisan *`، فلا tinker ولا
  `db:wipe` ولا `migrate:fresh` ولا أيُّ أمرٍ آخر. والقائمةُ في الملفّ نفسِه، وحارسٌ يمنع أن
  يضيف السكربتُ أمرًا ليس فيها. والانتقالُ إلى www-data نزولٌ لا صعود: www-data هويّةُ
  التطبيق، وأدنى من حساب النشر الذي يملك الكود — فلا حدَّ أمنيًّا يُكسَر.
- **الثانية** أمرٌ واحدٌ بوسائطَ مثبّتة، لا `systemctl` عامٌّ. ولا shell بصلاحية root، ولا
  قاعدةَ لـwww-data إطلاقًا.

وحساب النشر يملك الشجرة، فلا `sudo` حول git ولا `safe.directory` (كانت تتراكم في إعداد
git لدى root سطرًا كلَّ نشر، وتجعله يثق بشجرة غيره). و`composer` يجري بـ`--no-scripts`
ثمّ `package:discover` بحساب www-data، فلا يشغّل حسابُ النشر التطبيقَ ولا يكتب ذاكرتَه.

### أثناء النشر: قفلٌ، والمهامّ المجدولة، والطابور

`deploy.sh` و`rollback-code.sh` يفعلان بالترتيب، قبل أن يتبدّل الكود:

1. **قفل** `flock` على `/var/log/abaad-deploy/deploy.lock`: نشرٌ أو رجوعٌ ثانٍ ينتظره خمسَ ثوانٍ
   ثمّ يخرج بخطأ «يجري الآن» ولا يلمس شيئًا. قفلُ النواة يُفلت وحده إن مات السكربت. والثواني
   الخمس لأنّ التطبيقَ يسأل القفلَ لحظةً بقفلٍ مشترك (أيجري نشر؟) — فلا يردّ نشرًا وافق سؤالَه. (و«Deploy Main» يصفّ نشراته
   أصلًا: `concurrency: deploy-production`.)
2. **المهامّ المجدولة** تقف بملفّ `/var/www/abaad/.deploy-hold` يكتبه حسابُ النشر، فيتخطّى
   التطبيقُ (`App\Support\DeployHold`) كلَّ مهمّةٍ حان وقتها ويسجّل اسمها. بلا sudo ولا تعديلٍ
   لـcron. وقبل السحب يُكتب فيه `phase: swapping`، ويُحذف بعد الهجرات والذاكرة وإعادة تحميل PHP.
   **وعند السقوط** يُحذف فقط إن لم يتغيّر الكودُ على القرص ولم تبقَ هجرةٌ معلّقة ولم يرث النشرُ إيقافًا
   تركه نشرٌ لم يكتمل؛ وإلّا بقي حتى يكتمل نشرٌ أو رجوع، ويُعلَن تحذيرًا. **ولا يُطلقه الوقتُ وحده:**
   ملفُّ `swapping` لا يُطلقه وقتٌ ولا سؤال؛ وملفٌّ بلا `swapping` أقدمُ من نصف ساعة (تركه نشرٌ قُتل
   قبل السحب) يسأل عنه التطبيق كما كان. **مهمّةٌ يوميّةٌ حان وقتُها أثناء النشر تُتخطّى يومَها** — اسمُها
   في `storage/logs` («Scheduled task skipped: a deploy…»)، وتُشغَّل يدويًّا إن لزم.
3. **الطابور والمهامّ الجارية** — بعد تركيب الصلاحيات الجديدة (الأوامرُ الخمسة: إيقافُ الطابورين
   وإطلاقُهما وسؤالُ الحال) ووحدةِ العامل `abaad-queue.service`:
   - يُسأل التطبيقُ (`abaad:deploy-state`) قبل أيّ لمسة: إن لم يُجب، أو لم يُعرف أموقوفٌ الطابور،
     **وقف النشرُ قبل أن يلمس شيئًا** — لا انتظارٌ ثابتٌ ثمّ مُضيّ.
   - `queue:pause` للطابورين، ثمّ **يُنتظر حتى لا تجري مهمّةُ طابورٍ ولا مهمّةٌ مجدولة** — كلَّ ثانيتين
     حتى `QUEUE_IDLE_TIMEOUT` (عشرُ دقائق). وحدُّ كلّ مهمّةٍ مهلتُها هي (ساعةٌ للأرشيف والمحو)، وحجزٌ
     لا عاملَ حيًّا بدأ قبله تركه عاملٌ مات. فإن بقي شيءٌ يجري بعد المهلة **وقف النشرُ قبل أن يلمس
     الكود**، ولم تُقطع المهمّة، وأُطلق الطابور، وسُمّيت.
   - بعد الذاكرة: `queue:restart`، ثمّ يُسأل systemd (`systemctl show`، بلا sudo) حتى يخرج العاملُ
     القديم ويثبت عاملٌ جديدٌ ستَّ ثوانٍ (حتى `QUEUE_WORKER_TIMEOUT`، دقيقتان) — ثمّ `queue:resume`.
     وإن سقطت الإعادة أو لم يثبت عاملٌ جديد **بقي الطابورُ موقوفًا** وسقط النشرُ بخطواتٍ آمنة.
   - **وعند السقوط** يُطلق الطابورُ بالقاعدة نفسِها التي تُطلق المهامّ المجدولة؛ وإلّا بقي موقوفًا عمدًا:
     العاملُ الحيّ على كودٍ غيرِ الذي على القرص.
   - وبعد أن رأى نشرٌ الصلاحياتِ كاملةً مرّةً (`/var/log/abaad-deploy/RULES_VERIFIED`) **لا يمضي نشرٌ
     ولا رجوعٌ بدونها**.
   - **وقبل تركيبها:** لا يُوقف الطابور (يُعاد العاملُ في آخر النشر ويُقال أعاد أم لا)، و**يُرفض كلُّ نشرٍ
     فيه هجرة** قبل السحب.
4. **الانقطاع:** إلغاءُ «Deploy Main» أو انقطاعُ SSH أو قتلٌ لطيف يمرّ بالسقوط نفسِه. وقتلٌ عنيف (KILL)
   يترك `DEPLOY-RUNNING` باسم الخطوة، فيقوله النشرُ التالي تحذيرًا ويُكمل.

**تركيبُ الصلاحيات على الخادم** (بموافقة المالك المنفصلة، بعد دمج الطلب الذي يحملها ونشره):

```bash
cd /var/www/abaad
sudo cp -a /etc/sudoers.d/abaad-deploy /root/abaad-deploy.sudoers.before   # للرجوع
sudo install -m 440 -o root -g root deploy/abaad-deploy.sudoers /root/abaad-deploy.sudoers.new
sudo visudo -cf /root/abaad-deploy.sudoers.new                              # الصياغة
diff /root/abaad-deploy.sudoers.before /root/abaad-deploy.sudoers.new       # خمسةُ أوامر: الطابورُ الأربعة وسؤالُ الحال (وتعليق)
sudo install -m 440 -o root -g root /root/abaad-deploy.sudoers.new /etc/sudoers.d/abaad-deploy
sudo visudo -c                                                              # المجموع
sudo -l -U abaad-deploy                                                     # القاعدتان، والاثنا عشرَ أمرًا
```

**والرجوعُ عنه:** `sudo install -m 440 -o root -g root /root/abaad-deploy.sudoers.before /etc/sudoers.d/abaad-deploy && sudo visudo -c && sudo rm -f /var/log/abaad-deploy/RULES_VERIFIED`.
حذفُ `RULES_VERIFIED` جزءٌ من الرجوع: بدونه يرفض النشرُ التالي المضيَّ بصلاحياتٍ نقصت. فيعود كما كان قبل
التركيب: لا إيقافَ للطابور ولا انتظارَ للمهامّ الجارية، ولا هجرة، والقفلُ والمهامّ المجدولة تقف على كلّ حال.

### إن سقط النشر — ما يُرى، وما يُفعل

- **ما يُرى:** تسقط وظيفةُ «Deploy Main» (يصل بريدُ GitHub إلى صاحب الطلب)، وفي **ملخّص التشغيل**
  «حال الخادم بعد السقوط»: أين سقط، والكودُ على القرص وما كان، والويبُ على أيّ كود، والهجراتُ التي
  جرت والتي لم تجرِ (من القاعدة)، والطابورُ والمهامّ المجدولة، ثمّ الخطواتُ الآمنة. ونسختُها على
  الخادم: `/var/log/abaad-deploy/DEPLOY-FAILED.txt` — يبقى حتى يكتمل نشرٌ أو رجوع، فيُنقل إلى
  `DEPLOY-FAILED.resolved-*.txt` ولا يُحذف.
- **ما يُفعل، بالترتيب:**
  1. اقرأ السبب في سجلّ الخطوة «النشر»، وخرجَ الهجرات كاملًا على الخادم (`migrate-*.log`، لصاحبه وحده).
  2. **سببٌ عابر** (قفلٌ لم يُتَح، شبكة، مهمّةٌ طالت): أعِد تشغيلَ Deploy Main — يُكمل الهجراتِ من
     حيث وقفت، ويُطلق الطابورَ والمهامّ المجدولة في آخره.
  3. **غيرُ ذلك:** أرجِع الكودَ وحده (`scripts/rollback-code.sh <commit قبل النشر>`، في ROLLBACK.txt) —
     يرفض إن جرت في هذا النشر هجرة. والقاعدةُ لا تُستعاد. ثمّ أرجِع main نفسَه (Revert PR).
  4. **الطابورُ موقوف** (نادر: تعذّر إطلاقُه): بحساب النشر —
     `sudo -n -u www-data /usr/bin/php /var/www/abaad/artisan queue:resume whatsapp` ثمّ `default`.
  5. **المهامّ المجدولة** تبقى موقوفةً ما دام كودٌ ينتظر هجراتٍ لم تجرِ — لا يُطلقها الوقت. تُطلق
     بنشرٍ يكتمل أو برجوع. ولا يُحذف `.deploy-hold` باليد والهجراتُ معلّقة.

**فحصٌ يُثبت الفصل:** `scripts/audit-deploy-permissions.sh` (قرائيٌّ، بـsudo على الخادم)
يتحقّق أنّ www-data لا يكتب الكودَ ولا السكربتات ولا ملفّات git، وأنّه يكتب `storage`
وحدها، وأنّ قواعد sudo قاعدتان، وأنّ مفتاح GitHub على حساب النشر لا على root.

### الانتقال إلى حساب النشر — مجرَّب، ولم يُنفَّذ

السكربتُ الجديد يرفض أن يجري بحساب root. ومفتاحُ GitHub اليوم على authorized_keys الخاصّ
بـroot بأمرٍ مقيّد. فأيُّ نشرٍ تلقائيٍّ بعد الدمج — وهو يتّصل بـroot ويشغّل السكربتَ الجديد —
سيُرفض. لذا الانتقال بنمط #203 نفسه: **Deploy Main معطَّل، وسحبٌ يدويّ، وتشغيلٌ واحد**.

وكلُّ خطوةٍ بموافقة المالك:

1. **تعطيلُ «Deploy Main»** قبل الدمج، ولا دمجَ آخر إلى main حتى الخطوة 8.
2. **إنشاءُ الحساب** على الخادم (بلا دخولٍ بكلمة مرور، وبصدفةٍ ليقبل الأمرَ المقيّد):
   ```bash
   sudo useradd --system --create-home --shell /bin/bash abaad-deploy
   sudo install -d -m 700 -o abaad-deploy -g abaad-deploy /var/log/abaad-deploy
   ```
3. **الدمجُ، ثمّ سحبُ رأسِ هذا الطلب وحده، ثمّ قواعدُ sudo.** ملفُّ القواعد يأتي مع هذا الطلب،
   فلا يكون على الخادم قبل سحبه. يُدمج الطلب و«Deploy Main» معطّل، **بـMerge commit لا Squash**،
   فيبقى رأسُه سلفًا لـmain. ثمّ يُسحب رأسُه هو — لا main — بحساب www-data الذي ما زال يملك الشجرة
   (لا بـroot: ملفّاتُ root في `.git` تكسر السحب):
   ```bash
   cd /var/www/abaad
   sudo -u www-data git status --porcelain                              # فارغ، وإلّا توقّف
   sudo -u www-data git fetch --quiet origin refs/pull/205/head
   sudo -u www-data git rev-parse --short FETCH_HEAD                    # = رأسُ الطلب المختبَر
   sudo -u www-data git diff --stat HEAD FETCH_HEAD                     # scripts/ deploy/ tests/ .github/ والوثيقة وحدها
   sudo -u www-data git merge --ff-only --quiet FETCH_HEAD
   ```
   لماذا لا `pull origin main`: قد يدخل main كودُ تطبيقٍ بعد تعطيل Deploy Main — دخله #204 فعلًا —
   وسحبُه بلا composer ولا بناءٍ ولا ذاكرة يخلط الجديدَ بالقديم: opcache يُبقي ما حمّل، لكنّ ملفًّا
   لم يُحمَّل بعدُ وقالبَ Blade تغيّر يُقرآن جديدَين فوق كودٍ قديم. أمّا رأسُ الطلب فلا يغيّر كودَ
   التطبيق، فلا أثرَ يُرى. وما في main غيرُه يصل كاملًا مع أوّل نشرٍ في الخطوة 8 (`pull` هناك تقديمٌ
   سريعٌ من هذا الرأس).

   ثمّ القواعد: تُنسخ أوّلًا إلى ملفٍّ يملكه root، فيُفحص ويُركَّب هو — لا مصدرٌ يكتبه www-data
   حتى الخطوة 5 فيتغيّر بين الفحص والتركيب:
   ```bash
   sudo install -m 440 -o root -g root /var/www/abaad/deploy/abaad-deploy.sudoers /root/abaad-deploy.sudoers.new
   sudo sha256sum /root/abaad-deploy.sudoers.new                       # = بصمةُ الملفّ في الطلب
   sudo visudo -cf /root/abaad-deploy.sudoers.new                      # يتحقّق من الصياغة
   sudo install -m 440 -o root -g root /root/abaad-deploy.sudoers.new /etc/sudoers.d/abaad-deploy
   sudo visudo -c                                                       # يتحقّق من المجموع
   ```
4. **نسخةٌ نصّيّة** من ملفّ مفاتيح root ومن sudoers قبل تغييرهما (نسخُ إعدادٍ لا قاعدةِ بيانات):
   ```bash
   sudo cp -a /root/.ssh/authorized_keys /root/.ssh/authorized_keys.pre-split
   ```
5. **نقلُ ملكيّة الشجرة** إلى حساب النشر، **دون أن تُمسَّ** storage وbootstrap/cache لحظةً
   واحدة — فيبقى www-data يكتب فيهما طوال العمليّة، ولا تنقطع جلساتٌ ولا سجلّ، ولا يتوقّف
   الموقع. (لا `chown -R` على الكلّ ثمّ ردّ: ذاك يترك نافذةً يملك فيها حسابُ النشر storage
   فيعجز www-data عن الكتابة. بل يُستثنيان بـprune من البداية):
   ```bash
   # قبل النقل: ما لا يقرؤه «الآخرون» يعجز عنه www-data بعده. المتوقّع: .env وحده (يُعالَج تحت).
   # وأيُّ سطرٍ غيرُه يُوقف الخطوة حتى يُقرَّر.
   sudo find /var/www/abaad -xdev \
       \( -path /var/www/abaad/storage -o -path /var/www/abaad/bootstrap/cache \) -prune -o \
       \( -type f ! -perm -o+r -o -type d ! -perm -o+rx \) -printf '%m %u:%g %p\n'
   # ثمّ النقل:
   sudo find /var/www/abaad -xdev \
       \( -path /var/www/abaad/storage -o -path /var/www/abaad/bootstrap/cache \) -prune -o \
       -print0 | sudo xargs -0 chown -h abaad-deploy:abaad-deploy
   sudo chgrp www-data /var/www/abaad/.env && sudo chmod 640 /var/www/abaad/.env
   ```
   القراءةُ لا تنقطع: نقلُ الملكيّة لا يغيّر صلاحيّاتِ القراءة (644/755، والفحصُ أعلاه يُثبتها)، فphp-fpm (www-data)
   يقرأ الكودَ طوال الوقت. وopcache يُبقي الكودَ القديمَ في الذاكرة حتى reload، فلا أثرَ
   يُرى أصلًا قبل التشغيل في الخطوة 8.
6. **نقلُ مفتاح GitHub** من authorized_keys الخاصّ بـroot إلى الخاصّ بحساب النشر، بأمرِه
   المقيّد، مع إبقائه على root مؤقّتًا حتى تنجح الخطوة 8:
   ```bash
   sudo install -d -m 700 -o abaad-deploy -g abaad-deploy /home/abaad-deploy/.ssh
   # السطرُ نفسُه بأمرِه المقيّد، يُنسخ إلى /home/abaad-deploy/.ssh/authorized_keys
   sudo chown abaad-deploy:abaad-deploy /home/abaad-deploy/.ssh/authorized_keys
   sudo chmod 600 /home/abaad-deploy/.ssh/authorized_keys
   ```
7. **تبديلُ وجهة Deploy Main** إلى `abaad-deploy@` — وهو تغييرُ سطرٍ في `deploy-main.yml`،
   يأتي مع هذا الطلب، فلا خطوةَ يدويّة هنا.
8. **فحصٌ ثمّ تشغيل:**
   ```bash
   sudo bash /var/www/abaad/scripts/audit-deploy-permissions.sh        # كلُّه ✓
   ```
   ثمّ تفعيلُ «Deploy Main» وتشغيلُه يدويًّا مرّةً. يتّصل بحساب النشر، ويرفض السكربتُ root،
   ويجري كلُّ شيءٍ بحسابه.
9. **بعد النجاح:** حذفُ مفتاح GitHub من authorized_keys الخاصّ بـroot، وحذفُ أسطر
   `safe.directory` من إعداد git لدى root، ورفعُ التجميد.

### الرجوعُ إن تعثّر الانتقال — بأوامر root وحدها، لا بالسكربت الجديد

الموقعُ لا يتوقّف لو تعثّر شيء: php-fpm يُقدّم الكودَ المُحمَّل في opcache بصرف النظر عن
مالكِ الملفّات، والتشغيلُ اليدويّ (الخطوة 8) إن فشل في منتصفه فتبديلُ الأصول ذرّيٌّ
والهجراتُ تقف قبل reload — فيبقى الموقعُ على ما كان. والرجوعُ لا يحتاج `deploy.sh` الجديد
ولا الاتّصالَ بحساب النشر؛ كلُّه أوامرُ root مباشرة، ومفتاحُ المالك على root لم يُمسّ فالوصولُ قائم:

```bash
# ١) إعادةُ ملكيّة الشجرة إلى www-data (النموذج القديم)
sudo chown -R www-data:www-data /var/www/abaad
# ٢) إعادةُ مفتاح GitHub إلى root من النسخة، وحذفُ ملفّ sudoers
sudo cp -a /root/.ssh/authorized_keys.pre-split /root/.ssh/authorized_keys
sudo rm -f /etc/sudoers.d/abaad-deploy
```

ثمّ إرجاعُ `deploy-main.yml` إلى `root@` (Revert PR) — ويبقى «Deploy Main» معطّلًا حتى
يُرجَع. والقاعدةُ لا تُمسّ في أيّ خطوة، لا في الانتقال ولا في الرجوع.

وإن نجح الانتقالُ ثمّ ساء نشرٌ لاحق، فذاك رجوعُ كودٍ عاديّ بـ`rollback-code.sh` (القسم أدناه)،
لا رجوعُ الانتقال.

**ما لا يتغيّر:** CI وMain Gate وفحصُ الصحّة والهجراتُ بلا نسخة، و`backup:run` لكلّ متجر،
والنسخُ القديمة في `/root/pre-deploy`، ومفتاحُ المالك ومفتاحُ سعد على root.

---

### النشرُ التلقائيّ — قرارُ المالك (2026-12-09): بلا توقيع

**القرار:** لا نشرَ موقَّع، ولا مفتاحَ توقيع، ولا خطوةَ يدويّة لكلّ نشر. الطريقُ واحدٌ وتلقائيّ:

```
دمجٌ إلى main → Main Gate (إثباتُ الشجرة) → Deploy Main (workflow_run)
  → ssh abaad-deploy@الخادم "<البصمة>"  (command= مقيَّد)  → scripts/deploy.sh ينشر تلك البصمة
```

بوّابةُ التوقيع (`deploy/abaad-deploy-gate.sh` و`install-gate.sh` و`sign-approval.sh`، و`deploy/APPROVAL.md`)
تبقى في المستودع **غيرَ مستعملة ولا مركّبة**، ولا يُطلب تركيبُها.

**ما يحرسه اليوم:**

| الخطر | الحارس |
|---|---|
| يُنشر ما لم تثبته البوّابة (دمجٌ بين الفحص والسحب) | Deploy Main يُرسل `workflow_run.head_sha` بعد عنوان SSH. و`deploy.sh` يقرؤه من `SSH_ORIGINAL_COMMAND`: ٤٠ خانةً ستّ‌عشريّةً صغيرةً لا غير، وإلّا رفض **قبل أيّ قفلٍ أو git** (لا eval). ثمّ: على main، وإلى الأمام وحده، و`merge --ff-only` إليه، وHEAD بعده هو هو. وخطوةُ «رأسُ main هو ما فحصته CI؟» باقيةٌ كما هي، والوسمُ لا يُوضع إلّا وما قال الخادمُ إنّه نشره هو ما أُرسل |
| اليدويّ (`workflow_dispatch`) ينشر رأسًا لم يُثبَت | يُرسل رأسَ main بعد أن يقرأ **كلَّ** تشغيلات فحص «شجرة main هي ما اجتاز CI الطلب» عليه (`filter=all`): لا تشغيلَ أو أيُّ تشغيلٍ غيرِ ناجح = لا نشر |
| طلبٌ جرى CI عليه ثمّ دخل main طلبٌ آخر قبله | البوّابةُ ترفض المزيجَ فيُدمج الطلبُ **ولا يُنشر**، واليدويُّ يرفضه أيضًا ولو خضّرتها إعادةٌ بعد ذلك. فقبل دمج كلّ طلب: **يُحدَّث فرعُه من main ويُنتظر CI على المزيج**. وإن وقع: طلبٌ تالٍ محدَّثٌ من main يحمل إثباتَه وينشر ما قبله معه (وقع في #496، 2026-12-26: جرى CI عليه قبل دخول #495) |
| ردَّ GitHub بخطأٍ (502) أثناء الدمج | **يُقرأ رأسُ main قبل أيّ إعادة:** قد يكون الإيداعُ دخل والطلبُ ما زال «مفتوحًا»، ولا بوّابةَ ولا نشر. فلا يُدفع إلى main بيد؛ طلبٌ تالٍ محدَّثٌ من main يحمل إثباتَه وينشر ما قبله معه (وقع في #501، 2026-12-26) |
| خطّافٌ أو إعدادٌ زرعه نشرٌ سابق في `.git` | `deploy.sh` و`rollback-code.sh` يرفضان بعد القفل وقبل أيّ git آخر: خطّافٌ غيرُ ‎.sample، `info/attributes`، `commondir`، `config.worktree`، روابطُ مكانَ hooks/info/config، أو مفتاحٌ في `.git/config` خارج مفاتيح النسخة العاديّة (`core.*` الستّة، `remote.origin.url/fetch`، `branch.main.remote/merge`) |
| `~/.gitconfig` أو `/etc/gitconfig` أو خطّافٌ أو fsmonitor | `GIT_CONFIG_GLOBAL=/dev/null`، `GIT_CONFIG_NOSYSTEM=1`، و`core.hooksPath=/dev/null` و`core.fsmonitor=false` بالبيئة — يرثها كلُّ git تحت النشر والرجوع |
| إضافاتُ composer وسكربتاتُ تثبيت npm و`~/.npmrc` | `composer install … --no-scripts --no-plugins`، `npm ci --ignore-scripts`، `npm_config_userconfig=/dev/null` (و`.npmrc` المشروع فيه `ignore-scripts=true` أصلًا) |
| الرجوعُ عبر هجرة | `rollback-code.sh` وحواجزُه (`deploy/rollback-barriers.txt`) كما هي |

**الانتقال:** `command=` يشغّل `deploy.sh` **الذي على الخادم** — نسخةَ الإصدار السابق. فأوّلُ نشرٍ بعد دمج هذا
يجري بالسكربت القديم: يتجاهل البصمةَ المرسَلة ويسحب رأسَ main، وتحرسه خطوةُ المقارنة كما اليوم. ومن النشر الثاني
يُثبَّت على البصمة وتسري الحمايات. **فيُدمج هذا الطلبُ وحده، ولا دمجَ بعده حتى ينتهي نشرُه:** حينها يكون الرأسُ هو البصمةَ المرسلة،
فيُنشر ما فُحص. وإن تقدّم main في تلك الثواني نشر السكربتُ القديم الرأسَ الأحدث، ثمّ سقطت خطوةُ «قراءة ما يعمل على الخادم»
بخطأٍ صريح («نشر غيرَ ما أُرسل»)، فلا يُوسَم. وهذا الرأسُ بلغ الخادمَ قبل أن تُثبته بوّابتُه. (فُحص الإنتاجُ قراءةً 2026-12-09: `.git/config` ثمانيةُ مفاتيح كلُّها مقبولة،
ولا خطّاف، ولا `~/.gitconfig` ولا `~/.npmrc` ولا `/etc/gitconfig` — فلا يُرفض النشرُ الثاني.)

**إن رفض النشرُ `.git`:** لا تُصلحه بالسكربت. ادخل بـroot، واقرأ ما وُجد، واحذفه (خطّافًا أو مفتاحًا)، ثمّ
أعِد تشغيل Deploy Main. ومفتاحٌ غريبٌ في `.git/config` يُعامل كاختراقٍ محتمل: من وضعه؟

**ما يبقى (يُعرف ولا يُخفى):**
1. `deploy.sh` نفسُه يجري من شجرةٍ يملكها حسابُ النشر: كودٌ خبيثٌ من نشرٍ سابقٍ قد يغيّره، فيجري في النشر التالي.
   الفحوصُ أعلاه داخلَه — لا تحرس نفسَها. يسدّه المدخلُ الثابت أدناه.
2. `~/.ssh/authorized_keys` يملكه حسابُ النشر: يستطيع كودٌ يجري به أن يزيل `command=`. يسدّه المدخلُ نفسُه.
3. ما يدخل main بعد المراجعة وCI يُنشر تلقائيًّا — هذا هو القرار؛ والحارسُ مراجعةُ الطلب وCI وMain Gate.
4. سرّا `DEPLOY_SSH_KEY` و`DEPLOY_KNOWN_HOSTS` في GitHub: من يملك المستودعَ إداريًّا يملك النشر.
5. ثغراتُ الجهاز من #345 (مفتاحُ root بلا عبارة مرور، ومفتاحا root الآخران، وتوكن `gh` الإداريّ) خارجَ هذا.

#### المدخلُ الثابت بيد root — خطوةٌ واحدةٌ على الخادم، بموافقة المالك **المنفصلة**

**ليس شرطًا لعمل النشر التلقائيّ**، ولا ينفّذه أيُّ طلب. يسدّ الخطرين ١ و٢ أعلاه بلا أيّ خطوةٍ لكلّ نشر.

`deploy/abaad-deploy-entry.sh` يُركَّب مرّةً في `/usr/local/sbin/abaad-deploy-entry` (root:root 0755)، ويصير هو `command=`
في ملفّ مفاتيح يملكه root. وهو يجري بحساب النشر، ويفعل بالترتيب:
1. ينظّف البيئة (`env -i`).
2. يقبل البصمة ٤٠ خانة لا غير.
3. يفحص `.git` قبل الجلب.
4. يجلب main بمواصفةٍ صريحة، ويتحقّق أنّ البصمة عليه.
5. يقرأ `scripts/deploy.sh` **من ذلك الإيداع**، ويعيد حساب بصمة كلّ كائنٍ في الطريق إليه: الإيداع ← الشجرة ← scripts ← الملفّ. فكائنٌ عُبث به في `.git` يُرفض.
6. يشغّله نصًّا (`bash -c`) لا ملفًّا.

فتغييرُ `deploy.sh` يمرّ بالطلب وCI كأيّ كود، والمدخلُ نفسُه لا يكاد يتغيّر. والرجوعُ محلّيٌّ بيد root وحده:
`sudo -u abaad-deploy -H /usr/local/sbin/abaad-deploy-entry rollback <إيداع>`، ويُقرأ فيه `rollback-code.sh` من رأس main
بالتحقّق نفسه. ولا يُرجَع عبر SSH: `command=` لا يمرّر وسائط.

**مقارنةً بنسخةٍ مثبَّتةٍ ببصمة sha256 (البديل الأوّل):**

| | نسخةُ deploy.sh المثبَّتة | المدخلُ الثابت |
|---|---|---|
| تغييرُ deploy.sh | يحتاج root لإعادة التثبيت كلَّ مرّة | يسري بالدمج وحده |
| ما يُشغَّل | نسخةٌ قديمةٌ حتى يُحدّثها root | deploy.sh من الإيداع المنشور نفسه |
| كائنٌ عُبث به في .git | لا يعنيها | يُرفض |

**ما لا يحرسه:** عمليّةٌ حيّةٌ تجري بحساب النشر نفسه، لا ملفٌّ مزروع، تملك ما يملكه المدخل. ويبقى الكودُ نفسُه مملوكًا لحساب النشر.

الإجراءُ النهائيّ (جُرِّب كما هو، حرفًا بحرف، في بيئةٍ معزولة على إيداع الإنتاج 80cd17b9). قبله: جلستا root مفتوحتان،
وكونسولُ DigitalOcean جاهز.

**١ — الفحوص (قراءةٌ فقط).** كلُّ سطرٍ يطبع GO أو NO-GO، وأيُّ NO-GO يعني: لا تبدأ.

```bash
# ١ — فحوص قبل البدء (قراءة فقط). كلُّ سطر يطبع GO أو NO-GO
sshd -t && echo "GO  sshd -t سليم" || echo "NO-GO sshd -t"
perl -MDigest::SHA=sha1_hex -e 'sha1_hex("x") eq "11f6ad8ec52a2984abaafd7c3b516503785c2072" or exit 1' && echo "GO  Digest::SHA" || echo "NO-GO Digest::SHA"
[ "$(grep -c '^command="' ~abaad-deploy/.ssh/authorized_keys)" = 1 ] && [ "$(grep -vc '^\s*$' ~abaad-deploy/.ssh/authorized_keys)" = 1 ] && echo "GO  سطرُ مفتاحٍ واحد مقيَّد بـcommand=" || echo "NO-GO authorized_keys ليس سطرًا واحدًا مقيَّدًا"
[ ! -e ~abaad-deploy/.ssh/authorized_keys2 ] && echo "GO  لا authorized_keys2" || echo "NO-GO authorized_keys2 موجود"
[ ! -e /usr/local/sbin/abaad-deploy-entry ] && [ ! -e /etc/ssh/authorized_keys ] && [ ! -e /etc/ssh/sshd_config.d/99-abaad-deploy-entry.conf ] && echo "GO  لا تركيبَ سابق" || echo "NO-GO أثرُ تركيبٍ سابق"
[ "$(stat -c %U:%a /usr/local/sbin)" = root:755 ] && echo "GO  /usr/local/sbin لـroot" || echo "NO-GO /usr/local/sbin"
[ ! -e /var/log/abaad-deploy/DEPLOY-FAILED.txt ] && ! pgrep -u abaad-deploy -f 'deploy.sh|rollback-code.sh' > /dev/null && echo "GO  لا نشرَ جارٍ ولا سقوطَ معلَّق" || echo "NO-GO نشرٌ جارٍ أو DEPLOY-FAILED.txt"
curl -fsS -o /dev/null --resolve app.abaadapp.om:443:127.0.0.1 https://app.abaadapp.om/health && echo "GO  الموقع 200" || echo "NO-GO الموقع"
```

**٢ — التركيب.** يجري في bash فرعيّ، فإن سقط سطرٌ توقّف وبقيت الجلسة. وملفُّ المدخل يُنزَّل من GitHub بإيداع الدمج،
ويُطابَق ببصمته. ولا يُشغَّل git بحساب root في شجرةٍ يملكها حسابُ النشر.

```bash
# ٢ — التركيب. يُلصق كما هو: يجري في bash فرعيّ، فإن سقط سطرٌ توقّف هو وبقيت جلستُك مفتوحة
bash -euo pipefail <<'INSTALL'
MERGE_SHA=80cd17b9fad9041d2e3e4b8b85c061a345725887
ENTRY_SHA256=6922b55973555184516a0be0845c43df3e7f37f92bdd34c4ba9cf8585a81d357
umask 022
# نسخٌ للتراجع — في /root، وتُحذف بعد أسبوعٍ سليم
cp -a ~abaad-deploy/.ssh/authorized_keys /root/abaad-deploy.authorized_keys.before
sshd -T -C user=root,host=x,addr=127.0.0.1 > /root/sshd-root.before
# المدخلُ من GitHub بإيداع الدمج، وبصمتُه تُطابَق — لا git بحساب root في شجرةٍ يملكها حسابُ النشر
curl -fsSL "https://raw.githubusercontent.com/abaadapp/abaad.Saas/${MERGE_SHA}/deploy/abaad-deploy-entry.sh" -o /root/abaad-deploy-entry.new
echo "${ENTRY_SHA256}  /root/abaad-deploy-entry.new" | sha256sum -c -
install -o root -g root -m 0755 /root/abaad-deploy-entry.new /usr/local/sbin/abaad-deploy-entry
rm -f /root/abaad-deploy-entry.new
# مفتاحُ CI نفسُه، في ملفٍّ يملكه root، و command= يشير إلى المدخل (بقيّةُ قيود السطر كما هي)
install -d -o root -g root -m 0755 /etc/ssh/authorized_keys
sed -E 's#^command="[^"]*"#command="/usr/local/sbin/abaad-deploy-entry"#' /root/abaad-deploy.authorized_keys.before > /etc/ssh/authorized_keys/abaad-deploy
chown root:root /etc/ssh/authorized_keys/abaad-deploy
chmod 0644 /etc/ssh/authorized_keys/abaad-deploy
grep -q '^command="/usr/local/sbin/abaad-deploy-entry"' /etc/ssh/authorized_keys/abaad-deploy
# 99-: آخرُ ما يُقرأ، فلا تمتدّ الكتلةُ إلى إعدادات cloud-init
printf 'Match User abaad-deploy\n    AuthorizedKeysFile /etc/ssh/authorized_keys/%%u\n    PermitUserRC no\n' > /etc/ssh/sshd_config.d/99-abaad-deploy-entry.conf
usermod -s /bin/sh abaad-deploy
sshd -t
systemctl reload ssh
sshd -T -C user=root,host=x,addr=127.0.0.1 | diff -q /root/sshd-root.before - > /dev/null || { echo "✗ تغيّر إعدادُ root في sshd — نفّذ التراجع (٤) الآن"; exit 1; }
echo "✓ إعدادُ root في sshd لم يتغيّر"
# (grep بلا -q: يقرأ الخرجَ كلَّه، فلا يُسقط pipefail الأنبوبَ بـSIGPIPE)
sshd -T -C user=abaad-deploy,host=x,addr=127.0.0.1 | grep -x 'authorizedkeysfile /etc/ssh/authorized_keys/%u' > /dev/null || { echo "✗ abaad-deploy لا يقرأ ملفَّ root — نفّذ التراجع (٤) الآن"; exit 1; }
echo "✓ abaad-deploy يقرأ ملفَّ root وحده"
echo "تمّ التركيب — لا تُغلق هذه الجلسة قبل الخطوة ٣"
INSTALL
```

**٣ — التحقّق (أيُّ سقوطٍ فيه = No-Go، والتراجعُ فورًا):**
- دخولُ root جديدٌ من جهازٍ آخر ينجح، قبل إغلاق أيّ جلسة.
- Deploy Main يدويًّا ينجح، وسجلُّه يبدأ بسطر «المدخل: scripts/deploy.sh من …».
- الموقعُ يردّ 200.

**٤ — التراجع (بحساب root).** يُعيد ملفَّ مفاتيح بيت حساب النشر من النسخة **قبل** إعادة التحميل، لأنّ حسابَ النشر يكتبه.

```bash
# ٤ — التراجع الكامل (root). يُعيد الطريقَ الحاليّ كما كان
bash -euo pipefail <<'UNDO'
# ملفُّ المفاتيح في بيت حساب النشر يعود معتمَدًا — وحسابُ النشر يكتبه، فيُعاد من النسخة أوّلًا
if [ -f /root/abaad-deploy.authorized_keys.before ] && ! cmp -s ~abaad-deploy/.ssh/authorized_keys /root/abaad-deploy.authorized_keys.before; then
    install -o abaad-deploy -g abaad-deploy -m 0600 /root/abaad-deploy.authorized_keys.before ~abaad-deploy/.ssh/authorized_keys
    echo "! authorized_keys كان قد تغيّر — أُعيد من النسخة"
fi
rm -f ~abaad-deploy/.ssh/authorized_keys2
rm -f /etc/ssh/sshd_config.d/99-abaad-deploy-entry.conf
usermod -s /bin/bash abaad-deploy
sshd -t
systemctl reload ssh
rm -f /etc/ssh/authorized_keys/abaad-deploy /usr/local/sbin/abaad-deploy-entry
rmdir /etc/ssh/authorized_keys 2> /dev/null || true
sshd -T -C user=abaad-deploy,host=x,addr=127.0.0.1 | grep -i '^authorizedkeysfile'
echo "تمّ التراجع — الطريقُ الحاليّ (command= إلى scripts/deploy.sh) هو المعتمَد"
UNDO
```

جُرِّب في بيئةٍ معزولة: التركيب، والنشر، والرجوع، وتجاهلُ authorized_keys الذي يكتبه حسابُ النشر، وتجاهلُ deploy.sh المعدَّل
في الشجرة، ورفضُ كائنٍ عُبث به، وبقاءُ جلسة root، والتراجع، وسقوطُ إعداد sshd يكشفه `sshd -t` قبل إعادة التحميل (2026-12-09، على 80cd17b9: 34 PASS و0 FAIL).

## الرجوع بعد نشرٍ سيّئ — الكود وحده

كلُّ ما جرى بعد النشر في القاعدة: طلباتٌ، ودفعاتُ Paymob، وقيودٌ، وحركاتُ مخزون،
ومستحقّاتُ بوتيك. فالرجوعُ **رجوعُ كود**، والقاعدةُ لا تُمسّ. ولا نسخةَ للقاعدة قبل النشر، فهو
لا يستعيد ما غيّرته الهجرات (انظر الحدود أعلاه).

يُشغَّل بحساب abaad-deploy (يملك الشجرة)، لا بـsudo. فإن دخلتَ بـroot فبدِّل أوّلًا:
`sudo -u abaad-deploy -H bash …`.

```bash
cat /var/log/abaad-deploy/ROLLBACK.txt                              # «commit قبل النشر»
DRY_RUN=1 bash /var/www/abaad/scripts/rollback-code.sh <commit>     # يفحص ويقول ما سيفعل
bash /var/www/abaad/scripts/rollback-code.sh <commit>              # يُرجع الكود ويبني الواجهة والذاكرة
```

ثمّ **أرجِع main نفسَه** (Revert PR → CI → دمج): النشرُ التالي يسحب main كما هو،
فيُعيد ما رجعتَ عنه إن لم يُرجَع هناك. و«Deploy Main» اليدويّ ينشر رأسَ main (بعد أن يتحقّق أنّ
Main Gate أثبتته)، لا إيداعًا أقدم — و`deploy.sh` يرفض بصمةً أقدمَ ممّا على الخادم.

**`rollback-code.sh` يرفض** حين تكون بين الحاليّ والهدف هجرة: الكودُ القديم على
شكلٍ جديد قد لا يعمل. ذاك قرارٌ يُدرس — لا `migrate:rollback` في عجلة.

**لا تفعل أبدًا:**

- `pg_restore -c -d abaad …` أو أيّ استعادةٍ فوق القاعدة الحيّة: تمحو كلَّ ما بِيع بعد
  النسخة، وتُعيد عدّادات الفواتير فتتكرّر أرقامُها، ويبقى مالٌ حُصِّل بلا طلب.
  النسخةُ تُفتح في قاعدةٍ **منفصلة** للمقارنة، وما يلزم يُصلح بصفوفٍ معدودة.
- `php artisan migrate:rollback` أو `migrate:fresh` أو `db:wipe` على الإنتاج.
- `git reset` على الخادم دون بناء الواجهة والذاكرة بعده: `public/build` ليس في git،
  والـopcache لا يقرأ الملفّات حتى يُعاد تحميل php-fpm.

---

## إعادةُ تحميل php-fpm بلا قطع الطلب الجاري

`deploy.sh` و`rollback-code.sh` يعيدان تحميل php-fpm بـ`systemctl reload`. والمقبسُ
يبقى مفتوحًا عندها، فالطلبُ الجديد ينتظر ولا يُرفض. أمّا الطلبُ الجاري فمصيرُه
بيد `process_control_timeout`:

| القيمة | الطلبُ الجاري لحظةَ إعادة التحميل |
|---|---|
| `0` (الافتراضيّ) | يُقطع فورًا: nginx يردّ 502، ويكتب `recv() failed (104: Connection reset by peer)` |
| `10s` (الإنتاج منذ 2026-11-04) | يُكمل حتّى عشر ثوانٍ، ويُقطع إن تجاوزها |

**ولماذا عُدّل:** في 14 يومًا حتّى 2026-11-04 كانت 74 إعادةَ تحميل، قُطع فيها طلبان
(`GET`) — وهما كلُّ ما في السجلّات من 502، ولا 503 ولا 504. وآخرُهما `/admin/dashboard`
مع نشر v6.575. والآليّةُ نفسُها قد تقطع طلبَ حفظٍ في منتصفه، وإن لم يقع ذلك.

### الإعداد يعيش على الخادم لا في المستودع

النشرُ لا يحمله، فالخادمُ الجديد يحتاجه بيدٍ. في `/etc/php/8.4/fpm/php-fpm.conf`،
داخل `[global]`:

```ini
process_control_timeout = 10s
```

ثمّ الفحص فإعادة التحميل، في وقتٍ هادئ:

```bash
sudo php-fpm8.4 -t
sudo systemctl reload php8.4-fpm
```

**وإعادةُ التحميل التي تفعّله تعمل بالقيمة القديمة**: قد تقطع طلبًا جاريًا مرّةً
أخيرة، ويسري الإعدادُ ممّا بعدها. ولا تُستعمل `restart`.

### لماذا عشر ثوانٍ

أطولُ طلب PHP في سجلّات التوقيت يوم التعديل 3.7 ثانية (نحو يوم ونصف من الحركة)،
وnginx ينتظر 60 ثانية (الافتراضيّ)، وفحصا ما بعد النشر يسمحان بـ15 و30 ثانية.
والعمليّاتُ القديمة تنتهي قبل أن تبدأ الجديدة، فلا تتضاعف الذاكرة.

والثمن: إن كان طلبٌ بطيء جاريًا تنتظر الطلباتُ الجديدة حتّى ينتهي، عشرَ ثوانٍ
في أسوأ الأحوال. وما تجاوز العشر يُقطع كما كان.

### الرجوع

نسخةُ الأصل على الخادم، بصلاحيّاتها:

```bash
sudo cp -a /etc/php/8.4/fpm/php-fpm.conf.bak-20261104-before-process-control-timeout /etc/php/8.4/fpm/php-fpm.conf
sudo php-fpm8.4 -t
sudo systemctl reload php8.4-fpm
```

### المراقبة بعد كلّ نشر

منعُ 502 نهائيًّا غيرُ مضمون: الإعدادُ لم يُختبر بعدُ على طلبٍ حقيقيّ جارٍ لحظةَ نشرٍ
على الإنتاج. والعلامةُ التي تُفحص:

```bash
sudo grep -E 'recv\(\) failed|connect\(\) .*failed|upstream timed out' /var/log/nginx/error.log | tail
sudo awk '$9 ~ /^50[234]$/' /var/log/nginx/access.log | tail
```

فإن ظهر 502 في ثانية إعادة التحميل: أكان الطلبُ أطولَ من عشر ثوانٍ؟ فهذا المتوقَّع.
وإلّا فالإعدادُ لم يسرِ، ويُفحص بـ`sudo php-fpm8.4 -tt 2>&1 | grep process_control_timeout`.

---

## المتجر التجريبي

متجر واحد ببيانات وهمية كاملة (منتجات، عملاء، طلبات، فواتير، موظفون) لتجربة
اللوحات الثلاث دون تلويث بيانات عميل:

```bash
php artisan abaad:test-store          # إنشاء (أو إعادة إنشاء نظيفة)
php artisan abaad:test-store --drop   # حذفه وكل صفوفه — قبل الإطلاق
```

الحذف يمرّ على كل جدول فيه عمود `business_id` بدل قائمة يدوية، فلا يتخلّف جدول
جديد ويترك بيانات تجريبية معلّقة في نظام حيّ. و`preflight` يرفض الإطلاق ما دام
المتجر موجودًا.
