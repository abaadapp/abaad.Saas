# خروجُ PHP وLaravel من أبعاد: التدقيقُ، والمراحل، والرجوع

الحالُ في 30 ديسمبر 2026. **لا مرحلةَ هنا تبدأ بلا كلمة المالك**، ولكلٍّ كلمتُها. الفرع: `migration/laravel-exit`.

## 1. ما بقي معتمدًا على PHP أو Laravel
| أين | ما هو | بديلُه في هذا الفرع |
|---|---|---|
| تركيبُ كلّ حزمة (`server/next/install.sh`) | يخدم Laravel الجميعَ دقيقةً أو دقيقتين، ثمّ يعود Node | `deploy/live/live.sh go`: الجديدةُ تقوم على المنفذ الثاني وnginx ينتقل إليها |
| الرجوعُ والسقوط (`full.sh back`، `nginx/return.sh`، `background-return`) | إلى Laravel | إلى حزمة Node السابقة: `live.sh back`، و`rescue` وحدَها بعد ستّ سقطات |
| الحارس (`guard.sh`) | يوقف Node فيخدم Laravel | `live.sh watch` بالحدود نفسها (60MB، وحملُ 6): يُراح العاملُ ثمّ تُعاد الشاشات |
| الإقلاع | الشاشاتُ لا تبدأ مع الخادم | `abaad-web@` و`abaad-worker` و`abaad-watch` تبدأ معه |
| المواعيد | 5 أوامر (6 سطور) من 36 يشغّلها cron بـ`artisan` | `ABAAD_NODE_SCHEDULE=all`: عند Node كلُّها إلّا `purge:check` (حذفُ المتاجر نهائيًّا مطفأٌ بقرار المالك) |
| أسئلةُ أدوات النشر (`tools/laravel.php`) | المهامُّ الجارية وملكيّةُ المواعيد | سؤالُ القاعدة مباشرةً |
| شكلُ القاعدة (`artisan migrate`) | الترحيلات | `db/` في الحزمة بيد المالك: معاملةٌ واحدة، وتُقرأ الحقائقُ قبلها وبعدها، ويُمتنع الرجوعُ إن كان سيخالف ما كُتب |
| استعادةُ القاعدة (`abaad-backup restore`) | توقف Laravel بـ`artisan down` **ولا توقف Node** | `live.sh pause` و`resume` |
| إصدارُ كتالوج الكاشير | وقتُ `bootstrap/cache/config.php` | رقمُ إيداع الحزمة (`ABAAD_RELEASE`) |

**خللٌ قائمٌ اليوم حتّى التحويل:** لا تُشغَّل `abaad-backup restore` وNode يخدم. الاستعادةُ توقف Laravel وطابورَه وحدهما، فيبقى Node يكتب أثناء تبديل القاعدة.

### ليس من PHP، ويقرؤه Node من مجلّد Laravel: **لا يُحذف**
`/var/www/abaad/.env` (مفتاحُ التشفير والقاعدة) · `/var/www/abaad/storage` (صورُ المتاجر وملفّاتُها) · `/var/www/abaad/public` عدا `index.php`. وقاعدةُ البيانات كلُّها، ومنها `migrations` و`jobs` و`failed_jobs` و`cache` و`cache_locks` و`sessions`: يستعملها Node. و`sessions` فيها دخولُ الناس الآن.

### خارج أبعاد
لوحةُ «مهامي» (`/Saad`) تعمل بـPHP 8.4 على الخادم نفسِه. حذفُ PHP يوقفها: قرارُ المالك يسبقه.

## 2. المراحل
| | العمل | الأمرُ على الخادم | الرجوع |
|---|---|---|---|
| 0 | نسخةٌ كاملةٌ مشفّرةٌ على جهاز المالك، ويؤكّد وجودَها | `deploy/mac-backup` من جهازه | — |
| 1 | كودُ الفرع يُركَّب بالطريق المعتاد، ثمّ أدواتُه: لا يتبدّل بها من يخدم | دمجٌ في `node-production`، ثمّ `setup.sh update` | الحزمةُ السابقة |
| 2 | التحويلُ إلى النشر بـNode وحده | `live.sh cutover-check` ثمّ `live.sh cutover` | `live.sh uncut` |
| 3 | تركيبٌ حقيقيٌّ واحدٌ ورجوعٌ منه بالطريقة الجديدة، ومواعيدُ أوّل الشهر عند Node | الباب المعتاد، ثمّ `live.sh back` | نفسُه |
| 4 | PHP يتوقّف ويبقى مركَّبًا، أسبوعًا | `systemctl disable --now php8.4-fpm` | `systemctl enable --now php8.4-fpm` ثمّ `live.sh uncut` |
| 5 | كودُ Laravel ينتقل من مكانه (لا يُحذف)، أسبوعًا | §3 | يُعاد المجلّد |
| 6 | حذفُ حُزَم PHP وما نُقل من الخادم | §3 | نسخةُ جهاز المالك (§4) |
| 7 | حذفُ PHP من المستودع | §5 | `git revert` |

**شرطُ الانتقال من 4 إلى 5:** لا خطأَ في مواعيد Node أسبوعًا كاملًا، ومطابقةٌ محاسبيّةٌ أصفار، وجُرّب على Node حقًّا ما لم يُجرَّب بعد: الطباعةُ على طابعة، وردُّ مبلغٍ في Paymob، وحملةُ واتساب.

## 3. ما يُزال من الخادم، وما يبقى
- **ينتقل ثمّ يُحذف من `/var/www/abaad`:** `app bootstrap config database routes resources tests vendor artisan composer.* node_modules`، و`public/index.php`، وكلُّ ما سوى `.env` و`storage` و`public`.
- **الوحداتُ والمواعيد:** `abaad-queue` و`abaad-queue-alert@` و`abaad-node` و`abaad-node-background` و`abaad-node-background-return`، وسطرُ `schedule:run`، وصلاحياتُ `artisan` في sudoers، وإعداداتُ nginx: `app-laravel.conf` و`app-node.conf` و`app-try.conf` و`app-php.conf` وخريطةُ التجربة.
- **`/opt/abaad-node` والحُزَمُ القديمة:** بعد المرحلة 4، فهي طريقُ `uncut`.
- **الحُزَم:** `php8.3-*` و`php8.4-*` و`composer`، بعد قرار `/Saad`.
- **القائمةُ الدقيقةُ** تُكتب من `facts.txt` الذي تخرجه نسخةُ المالك، لا من الظنّ.
- **لا يُحذف جدولٌ ولا عمود.**

## 4. الاستعادة
| ما وقع | الطريق |
|---|---|
| حزمةٌ جديدةٌ فيها عيب | `live.sh back` |
| الطريقةُ الجديدةُ نفسُها فيها عيب، والمراحلُ لم تبلغ 5 | `live.sh uncut` |
| بياناتٌ فسدت | `abaad-backup restore` ثمّ `resume`: يُوقف Node ويعود، وتُزاد على القاعدة إضافاتُها إن كانت النسخةُ أقدمَ منها |
| أُريد Laravel بعد حذفه | من نسخة جهاز المالك: `open`، ثمّ `var/www/abaad` و`etc/php` إلى مكانهما، وحُزَمُ PHP من `facts.txt`. **القاعدةُ لا تُستعاد معها**: ما سُجّل بعد النسخة باقٍ. وشكلُها قد يكون سبق كودَ Laravel ذاك: يُجرَّب على نسخةٍ معزولةٍ أوّلًا |
| ضاع الخادم | خادمٌ جديدٌ، وعليه من النسخة: القاعدةُ (`roles` ثمّ `db-abaad`)، و`/opt`، و`/var/www`، و`/etc`. لم يُجرَّب إقلاعُ خادمٍ كاملٍ منها |

**لا يُشغَّل تطبيقٌ بـ`.env` المستعاد على جهازٍ آخر:** فيه مفاتيحُ Paymob وMeta الحقيقيّة، والطابورُ قد يعيد رسائلَ وصلت.

## 5. المستودع
القائمة: كلُّ `*.php` و`composer.*` و`artisan` و`phpunit.xml`، وسيرُ العمل `ci` و`deploy-main` و`main-gate` و`node-migration`، و`scripts/deploy.sh` و`rollback-code.sh`. ويبقى `resources/js` و`resources/css` و`lang/en.json` و`public` و`storefront` و`mobile` و`ops`: منها تُبنى الشاشات. وسمٌ قبل الحذف (`laravel-last`) يُبقي الكودَ كلَّه في التاريخ.
