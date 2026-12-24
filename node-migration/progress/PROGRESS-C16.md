# PROGRESS C16

> **إصلاحُ الجسم الخام (أولويّةُ المالك): `394dbb340`** — إيداعٌ مستقلّ. `t11_raw_body_middleware` يمسّ `/webhooks/whatsapp*` و`/webhooks/instagram*` وحدها؛ كلُّ إشعارٍ آخر (Paymob) يصل معالجَه محلَّلًا كما هو. `node t11/raw_body.mjs` يُقلع النواةَ الحقيقيّة: 46 من 57 فحصًا تفشل قبله، و0 بعده. **لم أُشغّل سيناريوهات C6 نفسَها فوقه** (فرعُها غيرُ مدموجٍ هنا): يُعاد `c6 paymob/` عند الدمج.

1. **Updated:** «قيد القياس» · الرأس: آخرُ إيداعٍ على الفرع · بدأتُ من `46dbcbd36` (t11-whatsapp، وفيه base-2 وnodejs) ومعه `c9-website` لمولّده · عملٌ فعليّ ≈ «قيد القياس» ساعة.

2. **Done (verified)** — العدّادُ الصارم من 69: «قيد القياس» التفصيلُ مسارًا مسارًا في `c16/routes.md` (مولَّدٌ من المانيفست والسيناريوهات، و`--check` يفشل إن قدُم).

   | ماذا | الإثبات |
   |---|---|
   | الكتابات: إشعاراتُ Meta وإنستقرام، الصندوق، الأتمتة، الربطُ بأنواعه، الفوترة، الحزم، رابطُ العميل، الطلبُ الآليّ | «قيد القياس» سيناريو، 0 فرق: الردُّ ونوعُه، صفُّ الجلسة، كلُّ جدولٍ وعمود، الذاكرةُ والأقفال، LiveStamp، ملفّاتُ القرص، وكلُّ نداءٍ خارجيّ (على بديل 127.0.0.1) |
   | صفحاتُ القراءة | 1088 طلبًا (14 فاعلًا × لغتان × HTML/XHR، وأحوالُ الربط والفوترة)، 0 فرق |
   | المهامُّ الأربع | 56 سيناريو أمام عامل Laravel الحقيقيّ (`queue:work --once`)، منها الإعادةُ والفشلُ الأخير وردُّ الحصّة |
   | إشعاراتُ الطلب والتجهيز والفاتورة والدفع (`WhatsAppAutomation`) خدمةً | 56 سيناريو: القرارُ والصفُّ وحمولةُ المهمّة |
   | التزامن | 14 سباقًا على ستّة عمّال PHP ثمّ على Node |
   | حزمةُ L-T11 على الشيفرة الجديدة | T11 637 فحصًا و T11W 653، 0 فشل؛ ولم تعد تقبل 501 في أيّ حالة. مجموعةُ E (185) تعمل على مسار C4 |
   | لا نداءَ يخرج | `c16/guard.mjs` 64 فحصًا: كلُّ مضيفٍ غير 127.0.0.1 يُحوَّل إلى البديل، والحارسُ خلفه يرفضه، ولا بابَ شبكةٍ آخر في شيفرة القسم |
   | الطفرات | «قيد القياس» |

   أرقامُ L-T11 الموروثة أُعيدت على حاويةٍ جديدة وتكرّرت كلُّها (637، 653، 81)؛ لم تتكرّر المدّة: T11 دقيقتان و14 ثانية لا 61 دقيقة. وتعليلُ e02 وn03 تحقّقتُ منه في الشيفرة: `CheckAbility` يفحص قسم employees قبل المتحكّم، و`WhatsAppController:296` يرفض قبل `mayOwn` (301).

3. **In progress / Next:** «قيد القياس»

4. **Not complete / debt:**
   - `POST /admin/whatsapp-inbox/{chat}/order/resend-link` **مطابقٌ ولا أعدّه مكتملًا**: يبلغ `WhatsAppOrderCheckout::issue` الذي يُصدر فاتورةً وقيدَ يوميّة (§7-1). ومثلُه مهمّةُ `IssueWhatsAppOrderPayment`.
   - ملفُّ الفاتورة في رسالة «وصلت دفعتُك»: HTML الورقة مولَّد، والبايتاتُ `%PDF-` حتى يُوصل محرّكُ C15 (`native/pdf.ts › setEngine`). كلُّ ما عدا البايتات مقارَن.
   - المهامُّ لا يناديها شيءٌ في التشغيل: الطابورُ عند Laravel طوال التحويل.
   - أوامرُ الجدولة (`whatsapp:run-campaigns`، `whatsapp:adopt-numbers`، `instagram:*`) لم تُنقل: ليست في 69.
   - صفحاتُ 500 لزائر HTML: الحالةُ وحدها مقارَنة (المرجعُ يعرض صفحةَ تنقيح)؛ والصفحةُ نفسُها في `t12/error_page`.
   - الخصائصُ المشتركة في `auto/known-gaps.json` مستثناةٌ كما هي عند الجميع، وجرسُ اللوحة منها.
   - `server/app/t11/gen/runtime` نسخةٌ عن مكتبة C9 مزيدة: يوحّدها C13.
   - ملفّاتُ L-T11 المكتوبة بيد لم تُحذف: `routes.ts` يستوردها حتى يُطبَّق §8.

5. **Measured speed:** 54 مسارًا ومهامُّها وخدماتُها (22 ألف سطرٍ مولَّد) في ≈ «قيد القياس» ساعة، نصفُها في أدوات المقارنة وما كشفته الطفرات. الكتاباتُ كلُّها ≈ 3 دقائق على ثلاثة مسارات، والصفحاتُ دقيقتان، والطفراتُ ≈ 30 دقيقة.

6. **Findings in Laravel** (`docs/LARAVEL-DIFFERENCES.md › C16`؛ لا ثغرةَ ولا فرقَ مال):
   (أ) ردّان معًا من نافذة ربط Meta: أحدُهما 500 في 10 من 25 تشغيلًا على Laravel وحده (`WhatsAppOnboarding::save` يفحص ثمّ يُنشئ بلا قفل؛ الفهرسُ الفريد يحمي البيانات). (ب) حدُّ 50 أتمتة يُتجاوز في سباق. (ج) `hub_*[]` و`q[]` و`c[]` تردّ 500. (د) رقمُ مسارٍ فوق int يردّ 500.

7. **Needs from others / questions for the coordinator:**
   1. **المال:** C16.md يقول «إن احتاج مسارٌ قيدًا فقف وأبلغ». الطلبُ الآليّ يُصدر فاتورةَ عميلٍ وقيدَها من `IssueWhatsAppOrderPayment` ومن `order/resend-link`. الشيفرةُ مولَّدةٌ من `CustomerInvoices`/`Books` وصفوفُها طابقت Laravel (القيدُ وسطراه والفاتورةُ وبنودُها)، ولم أعدّها. أتُعتمد كما هي، أم تُستبدل بخدمة C3/C6؟
   2. **C4:** `refusal()` في `settings/http.ts` لا يعرف `Permissions::routeAction` (مساراتُ الصندوق يحرسها فعلٌ لا قسم) فغلّفتُها عندي (`entering`). و`c4/hooks.py` لم يعد يطابق سطر `/admin/branches/:id` بعد أن زيد عليه `.where`.
   3. **C9:** `planned` لا يفحص إلّا أوّل `may:` (عندي `allowed`)؛ و`tooMany` بلا `Cache-Control: no-cache, private` ولا يعمّر وميضَ الجلسة (عندي `limited`).
   4. **الجميع:** ردودُ Inertia تخرج `application/json; charset=utf-8` وLaravel بلا charset، والتحويلُ بلا نوع. `auto/lib.mjs` يقصّ charset فلا يُرى. أصلحتُه لمساراتي (`typedAs` في `t11/gen/controller.ts`)، والأصحُّ أن يكون في السلسلة المشتركة.
   5. **من يستعمل runner مشابهًا:** جلسةُ فاعلٍ لا يُعرف معرّفُه كانت تُقارَن `null` بـ`null` فتمرّ. كشفته الطفرات عندي؛ يُفحص `jar.id` في c9/c4.

8. **Hooks needed in shared files** (يطبّقها `c16/hooks.py` في نسخة الاختبار):
   - `server/start/routes.ts`: حذفُ أسطر `T11*` كلِّها (الاستيرادُ والمسارات، ومنها `/admin/employees/whatsapp-inbox`)، وسطرَي `/admin/branches`؛ وإضافةُ `import './routes_c16.js'` بعد c4 وc9.
   - بعدها تُحذف: `server/app/controllers/t11*_controller.ts` و`server/app/t11/{inbox,webhook,entitlements,php,throttle}.ts` و`t11/mutate.mjs`. ويبقى `middleware/t11_raw_body_middleware.ts`.
   - `run-all.sh`: خطوةُ `bash c16/run.sh` (≈ 9 دقائق) بعد `bash c16/up.sh start`، وإبقاءُ خطوات t11.
   - بيئةُ المرجع: `META_GRAPH_URL` و`INSTAGRAM_UNIFIED_GRAPH_URL` على البديل، `C9_HTTP_STUB`، `QUEUE_CONNECTION=database`، قيمُ `META_WHATSAPP_*` الاصطناعيّة، `WHATSAPP_GUIDED_ORDERS_BUSINESSES=5,2`.

9. **Ported services** (كلُّها مولَّدةٌ في `server/app/t11/gen/generated/classes/`؛ تُنادى بـ`call(صنف، دالّة، وسائط)` من `gen/jobs.ts`):
   `WhatsAppAutomation::{handle, handleInvoice, handlePaidLink, handlePreparation}` (لِـC5 وC6 وC8 والمجدول) · `Jobs\\{SendWhatsAppMessage, AnswerInstagramEvent, RequestWhatsAppCoexistenceSync, IssueWhatsAppOrderPayment}` معالِجاتٍ لعامل C3 (`HANDLERS`) · `WhatsAppInbox`، `WhatsAppOrders`/`OrderFlow`/`OrderCheckout`، `ChannelAutomations`، `InstagramAutomations`، `WhatsAppOnboarding`/`OwnApp`/`LinkCheck`/`BillingLock`/`Sender`، `WhatsAppTemplates`، `WhatsAppQuota`، `MetaWhatsAppClient`، `CrmWhatsApp`، `SupportWhatsApp`.
