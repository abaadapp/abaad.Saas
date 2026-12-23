# PROGRESS C4

1. **Updated:** 2026-12-23 14:30 UTC · head: انظر آخر إيداع · عملٌ فعليّ ≈ 45 دقيقة.

2. **Done (verified)** — `bash node-migration/c4/run.sh`، كلُّ الفروق 0:

   | ماذا | الإثبات |
   |---|---|
   | `Permissions` كاملًا، `User::allows/may`، `BoutiqueAccess`، `Roles` | 80,000 + 24,000 مقارنة على مستخدمين عشوائيّين، وأسماء كلّ المسارات 3,063، والتسميات باللغتين 60 |
   | `PlanFeatures`، `PlanLimits`، وما يقرآنه من `Agreement`/`Entitlements`/`PricingPolicy`/`WhatsAppFeature` | 600 متجر عشوائيّ مكتوب في القاعدة: 4,208 |
   | طفرات هذه الخدمات (آليّة من شجرة الصياغة) | 268: قُتلت 248 ثمّ سُدّت الثغرات العشرون؛ إعادة العدّ عند إغلاق الدفعة |
   | 31 مسارًا مسجَّلًا: الفروع (6)، الموظّفون (9)، الوظائف (3)، حفظ الإعدادات، القوالب والهويّة والغلاف (4)، التنبيهات المخصّصة (3)، سجلّ النشاط، الملفّ الشخصيّ (2)، اللغة (2) | ≈ 250 سيناريو كتابة (الردّ، صفّ الجلسة كلّه، كلّ جدولٍ وعمود، LiveStamp)؛ صفحات القراءة 1,920 طلبًا × 23 فاعلًا |
   | الصلاحيات: مسار × فاعل | `c4/ACCESS-MATRIX.md`: 598 قرارًا متطابقًا |

3. **In progress:** طفرات المسارات (≈ 115 حارسًا، `c4/mutants.mjs`). **Next:** الأجهزة والملحقات، المحذوفات، بوّابة العملاء، ثمّ صفحة الإعدادات نفسها.

4. **Not complete / debt** (كلُّ 501 قابل للوصول):
   - إضافةُ موظّفٍ أو تعديلُه أو تعطيلُه حين يتبعه مصروفُ راتبٍ متوقَّع (`PayrollAccruals::syncEmployee`: راتبٌ > 0 والمرآة مشغَّلة، وهي الافتراض) ⇒ 501 قبل أيّ كتابة. **المسارات الثلاثة `admin.employees.store/update/toggle` ليست مكتملة لهذا السبب.**
   - حذفُ فرعٍ أُبطل صندوقُه وفي طابوره ورقٌ ينتظر (`PrintJobs::release`).
   - رفعُ صورة الملفّ الشخصيّ وغلاف الأوراق (تصغير GD)، وإزالةُ غلافٍ محفوظ (قرص Laravel).
   - الخصائص المشتركة المستثناة في `auto/known-gaps.json` (context، notifications…) تبقى مستثناة في صفحات القسم.

5. **Measured speed:** تُحسب عند إغلاق الدفعة.

6. **Findings in Laravel:** ج٤-١ إلى ج٤-٤ في `docs/LARAVEL-DIFFERENCES.md`. لا ثغرةَ صلاحياتٍ حتى الآن.

7. **Needs from others / questions:**
   - **LiveStamp (يمسّ كلّ مسارات الكتابة عند الجميع):** Laravel يبدّل ختم المتجر في جدول `cache` بعد كلّ كتابة فتُحدَّث الشاشات المفتوحة. لا مسارَ كتابةٍ في Node يفعل ذلك سوى مسارات C4 (`stampLive` في `settings/activity.ts`). `cache` مستثنى في `db_noise` فلا يظهر الفرق في المشغّل العامّ.
   - **T4 `branchUpdate`:** نقلي (`settings/branches.ts`) يخالفه في موضعين هو فيهما الأصحّ: تحديثُ `users.branch` يكتب `updated_at` ويستثني المحذوفين. أقترح حذف نسخة T4 (السطران في §8).
   - **C1:** `generated/profile_controller.ts` ← `update2('platform-new-email')` ثُبّت فيها معرّف المستخدم `"1"` في `unique:users,email,"1",id`؛ لم أستعملها. و`admin_template_controller.update/preview` قُيّمت على نوعٍ واحد بلا `show_*` و`paper` و`strip`.
   - **PayrollAccruals:** C3 نقل `syncMonth` في `console/support/payroll.ts`. أأستعمله لموظّفٍ واحد (لا قيدَ فيه ولا صرف) أم يبقى لـL-T5B؟ يفتح مسارات الموظّفين الثلاثة.

8. **Hooks needed in shared files** (`c4/hooks.py` يطبّقها في نسخة الاختبار):
   - `server/start/routes.ts`: أضف `import './routes_c4.js'`، واحذف سطرَي `router.get('/admin/branches', …)` و`router.put('/admin/branches/:id', …)` من T4.
   - `server/package.json`: أضف `bcryptjs@^3` (تجزئة كلمة المرور؛ نقيّة JS بلا بناء).
   - `run-all.sh`: خطوة `c4` ← `bash c4/run.sh`.
