# PROGRESS C6 — فواتير العملاء والعروض والمشاريع والتسليم والتحصيل وروابط الدفع

1. **Updated:** 2026-12-24 10:25 UTC · head: آخر إيداع على `migration/c6-invoices` · عملٌ فعليّ ≈ 8 ساعات. **متوقّفٌ بأمر المالك حتّى تكليفٍ جديد.**

2. **Done (verified)** — أمام Laravel الحيّ؛ كلُّ الأعداد من تشغيلٍ فعليّ:

   | ماذا | الإثبات |
   |---|---|
   | **أولويّةُ المالك — رابطُ Paymob المدفوع يُسجَّل مرّةً واحدة بالضبط، في الشكل المدموج** — **على `migration/integration` نفسِها كما هي (`e5f285093`، الجولة 5، بلا أيّ طبقةٍ منّي):** ‏499 سيناريو كتابة، 0 فرق. الإيداعات `83e230c1e` و`ad23f4bd5` و`4f2553ade`. ‏21 سيناريو `paymob/مرّة`، 0 فرق في كلّ جدول؛ وفي كلٍّ حكمٌ مطلق على القاعدتين: تحصيلٌ واحد، تخصيصٌ واحد، قيدٌ واحد متوازن، والمبلغُ بالبيسة. (أ) متتابعان ×2 و×5 (ب) في اللحظة نفسها ×2 و×6 (ج) بعد سدادٍ نقديّ كاملٍ وجزئيّ ومعه في اللحظة نفسها، وبعد رابطٍ آخر، وبعد إلغاء الرابط أو انتهائه، وبعد إلغاء التحصيل بيد (د) الدفاترُ مقفلة: ‏422 مطابق (و302 بلا Accept) بلا أثر، ثمّ تُفتح فيُسجَّل مرّةً. **لم يُسجّل Laravel مرّتين في أيّ حالة.** والجسمُ الفارغ أو المعطوب (3): ‏400 وسطرُ خطأ ولا كتابة | `node c6/writes.mjs paymob/` |
   | **وما كشفه ذلك:** متجرٌ مفعَّلٌ له واتساب (حالُ الإنتاج) كان إشعارُه يُردّ 501 فلا يُسجَّل المال. نُقل القرار (`handlePaidLink`، `handlePreparation`): صفُّ الرسالة وصفُّ `jobs` بحمولته حرفًا، مرّةً واحدة، **بلا إرسال** | ‏20 سيناريو `paymob/واتساب` و`pay/واتساب` |
   | **وفاتورةُ طلب واتساب الآليّ** كانت آخرَ ما يُردّ 501 على إشعار Paymob: يُسجَّل مالُها ويُختم الطلبُ ويُجاب زبونُه مرّةً واحدة (`WhatsAppOrders::prepared` من C16، بعد التثبيت وتحرير الاتّصال) — `4f2553ade`، بعد الجولة 5 | ‏12 سيناريو «طلبٌ آليّ»، 0 فرق، وبمجمّعٍ من اتّصالٍ واحد؛ والبديلُ محلّيّ |
   | **كلُّ مسارات القسم مسجَّلةٌ بمعالجها: 68 اسمًا** (66 في `c6/routes.md`، ومعها مسارا إعداد Paymob). لا مسارَ لي بلا معالج | `node c6/map.mjs --check` |
   | الكتابات: 509 سيناريو (499 وعشرةٌ بعد الجولة 5)، 0 فرق — على شجرة integration `e5f285093` ومعها آخرُ شيفرتي | الردّ، والجلسة بعد كلّ خطوة، وكلُّ جدولٍ وعمود، وLiveStamp، وما طُلب من Paymob وMeta (بديلان محلّيّان)؛ منها متزامنةٌ لكلّ قفل |
   | الصفحاتُ والأبواب: 2,920 مقارنة، 0 فرق (20 فاعلًا × لغتان) | `c6/pages.mjs` و`c6/ACCESS-MATRIX.md` |
   | صفحةُ الفاتورة ونموذجُ الإنشاء والإشعاران والسند في 21 موقفًا: 380 مقارنة، 0 فرق — وHTML الورقة بايتًا ببايت | `c6/papers.mjs` |
   | سجلُّ عمليات البيع: ثلاثُ شاشات وملفّا CSV وXLSX: ‏556 مقارنة، 0 فرق | `c6/register.mjs` |
   | زرُّ «إرسال عبر واتساب»: صفٌّ ومهمّةٌ مرّةً واحدة بقفل `cache_locks`، والمفتاحُ مُشغَّلًا ومطفأً؛ لا إرسال | 15 سيناريو `wa/` |
   | أوراقُ القسم PDF مربوطةٌ بمُصيّر C15 عبر `c6/hooks.py`: ‏212 طلبًا (4 فاعلين)، 0 فرق في الحالة والنوع والاسم والسجلّ، ولا 501 | `c6/pdfs.mjs` |
   | الصفحاتُ العامّة ‎/q /pi /sign /r‎ لزائرٍ بلا جلسة: 46 سيناريو، 0 فرق — الكعكاتُ بعد فكّها وصفُّ الجلسة نصًّا وكلُّ جدول والكاش والترويسات | `c6/public.mjs` (مشغّل C10) |
   | **إشعارُ Paymob لدفع طلب المتجر الإلكترونيّ** (فوق `PaidIntents` من C9): 23 سيناريو، 0 فرق، وفي الشكل المدموج أيضًا — الطلبُ والمخزونُ والقيدان والكوبون؛ والإشعاران معًا طلبٌ واحد؛ والعطبُ ثمّ الإعادة | `c6/store_intents.mjs` (عالمُ C9) |
   | الدوالّ المنقولة بيد: 28,346 متّجهًا من PHP، 0 فرق | `c6/vectors.mjs` |
   | الطفرات | ‏401 في `mutants.mjs`: قُتلت كلُّها، على ثلاث نسخٍ وعلى مراحل (أُعيد ما نجا بعد إصلاح سببه: روابطُ البذر كانت تحجب حرّاس الإلغاء). السجلّ 71 والعامّة 22 والمتجر 23: لا ناجية. والمولَّدة (عيّنةٌ في ثلاثة أقسام): 105، قُتلت 100 ونجت 5 — `InvoiceLineDetails.parents` ‏(2) و`prepLines` و`CustomerPayments.record` و`CustomerInvoices.issue`: مكافئةٌ أو يحرسها فحصٌ ثانٍ |
   | طلبٌ واحد لا يحجز اتّصالين: الكتاباتُ كلُّها بمجمّعٍ من اتّصالٍ واحد لم يعلّق منها شيء | `ABAAD_DB_POOL=1` |

   **كيف نُقل الباقي:** 23 فعلًا (حفظُ الفاتورة وصفحاتُها وتعديلُها ومرفقاتُها وتجهيزُها والصفحاتُ العامّة) مولَّدةٌ من مصدر Laravel بمولّد C15 إلى `server/app/invoices/generated/` فوق جسرٍ مكتوبٍ بيد (`render/`، نحو 600 سطر). ‏`bash c6/generate.sh --check` يفشل إن خالف المودَعُ المصدر.

   **`run-all.sh`** على هذا الفرع، على دفعتين (أُعيد تشغيلُ الجهاز بينهما). نجح: t4 ‏(71) وt4b ‏(85) وt4c ‏(28) وt2 وt3 وt3b وt3d وt5-0 وt5a وt5b ‏(2,160) وauto-fn وauto-scn. وأخفق ثلاثة:
   - **t3c:** ‏4 فحوصٍ تشترط 501 لما صار منقولًا (§7).
   - **t5lang:** البناءُ يتوقّف على 7 أخطاء أنواعٍ في ملفّات C4/C14 وC8 وC9 دخلت بدمج C1 وC15 (§7)؛ ولا خطأ في ملفّاتي.
   - **auto-get:** ‏1,006 فروق في 25 مسارًا من 100. ما فحصتُه: صفحةُ 409 للتصدير بطولٍ واحد عند الطرفين (فيها منفذُ كلّ خادم، وإصلاحُ الأداة `3f653002c` على integration لا هنا)؛ وبايتاتُ PDF (Chromium محلَّ mPDF)؛ و`/admin/dashboard` ‏501 لأنّ صفحةَ C10 غيرُ مربوطةٍ على هذا الفرع. ومساراتي فيها خمسة: تصديرُ السجلّ الثلاثة وPDF الفاتورة والسند، من النوعين الأوّلين.

3. **تكليفُ المالك 2026-12-24 — تمّ، ثمّ توقّفٌ حتّى تكليفٍ جديد:**

   | البند | الحال |
   |---|---|
   | إصلاحُ ج٦-١ وج٦-٩ في Laravel | فرعُ **`work/c6-hide-db-errors-and-gateway-secrets`** من main ‏`aa9ac6794`. **لم يُدمج ولم يُنشر، ولا طلبَ دمج.** ‏12 اختبارًا جديدًا على SQLite وPostgreSQL، عشرةٌ منها تسقط على main قبل الإصلاح. وحزمةُ main كاملةً على SQLite: ‏14,575 اختبارًا، أخفق اثنان لسببٍ في بيئة الاختبار (صورٌ بـGD يسقط كذلك على main الأصليّة، وفحصُ `git` في نسخةٍ مستودعُها فارغ). وعلى PostgreSQL كلُّ ملفٍّ يمسّ المتحكّمات المعدَّلة (314 ملفًّا): لا إخفاقَ من الإصلاح. تسعةٌ سقطت حين تشارك أربعةُ عمّالٍ مجلّدَ `storage` واحدًا، وتنجح وحدها (68 من 68) وعلى main الأصليّة سواءً. **ولم يكتمل** على PostgreSQL هنا اختباران ثقيلان (`test_random_months…` و`EveryMerchantWriteStaysInsideItsShopTest`)؛ ونجحا على SQLite، وتشغّلهما CI عند طلب الدمج. |
   | نقلُهما إلى Node | فرعُ **`migration/c6-security-port`** فوق هذا الفرع ومعه إصلاحُ Laravel، مقارَنًا بـLaravel **المُصلَح**. ‏510 سيناريو كتابة، 0 فرق، وثلاثُ طفراتٍ قُتلت. **لا يُدمج قبل أن يدخل إصلاحُ Laravel إلى main**، وإلّا خالف Node مرجعَه. والترتيبُ في §7 |
   | ج٦-٨ | اقتراحٌ ينتظر قرارَ المالك والمحاسب: **`c6/PROPOSAL-C6-8.md`**. لا شيفرةَ ولا تغييرَ سياسة |
   | `4f2553ade` مع C13 | بندُ التسليم في §7، والدمجُ مجرَّبٌ مسبقًا على integration ‏`7d833d460` |
   | تعديلُ الفاتورة واستبدالُها | موثّقٌ في **`c6/UNPROVEN-EDIT-REPLACE.md`**: ما ثبت، وما لم يثبت، وكيف يُثبت |

4. **Not complete / debt:**
   - **501 مسمّى يُبلَغ، قبل أيّ كتابة أو بإعادتها كلِّها — فهذه جزئيّة لا مكتملة:** (1) رابطا الدفع ما لم يُضبط `ABAAD_PAYMOB_BASE` (عمدًا، كي لا يُنشأ رابطٌ حقيقيّ). (2) طابورٌ غير `database` لمتجرٍ جاهزةٍ وصلتُه. (3) شعارُ الفاتورة إن غابت الحزمة `sharp`.
   - **تعديلُ الفاتورة واستبدالُها:** الشاشةُ والمعاينةُ والرفضُ مطابقة. ومسارُ النجاح مولَّدٌ **ولم يُثبت**: سياستُه غيرُ متاحةٍ في main فلا يُبلَغ. وكذلك قطعُ البوتيك على الفاتورة.
   - الخصائص المشتركة في `auto/known-gaps.json` تبقى مستثناة.
   - نصُّ خطأ القاعدة (ج٦-١) يختلف عمدًا؛ وبايتاتُ PDF الموقَّع من محرّك C15.
   - شجرةٌ مولَّدةٌ ثانية (2.6 م.ب) إلى جانب شجرة C15 حتّى تُضمّ جذوري إليها (§7).

5. **Measured speed:** أوّلُ 36 مسارًا نُقلت بيدٍ بنحو 11 مسارًا في الساعة؛ والـ32 الباقية بالمولّد في نحو أربع ساعات بإثباتها.

6. **Findings in Laravel** (`docs/LARAVEL-DIFFERENCES.md` § C6):
   - **ماليّ — ج٦-٨:** دفعةُ Paymob مؤكَّدة يرفض الدفترُ قيدَها فلا يبقى لها أثر، ويُجاب Paymob بـ422. تأكّد حيًّا. **وتصحيحٌ لتقديري السابق:** الإعداداتُ تمنع إقفالَ اليوم (`before:today`)، فلا يُبلَغ بالإقفال إلّا بقيمةٍ مستقبليّةٍ قديمة أو كتابةٍ مباشرة؛ أمّا سقوطُ القيد لسببٍ آخر فممكنٌ دائمًا وله النتيجةُ نفسها. الاقتراح: `c6/PROPOSAL-C6-8.md`.
   - **أمنيّ — ج٦-١:** خطأُ القاعدة يُعرض للمستخدم بنصّ SQL وفيه مضيف القاعدة ومنفذها واسمها. تأكّد حيًّا. والسطحُ أوسعُ ممّا كتبتُ: 84 موضعًا في 31 متحكّمًا، وسجلُّ نشاط التاجر (المصروفات)، وجوابُ طلب واتساب للزبون. **أُصلح في الفرع أعلاه.**
   - **أمنيّ — ج٦-٩:** مفاتيحُ Paymob السرّيّة تُكتب مكشوفةً في صفّ الجلسة عند خطأ التحقّق؛ ومثلُها رمزُ واتساب وسرُّ تطبيقه. **أُصلح في الفرع أعلاه.** باقٍ: `SuperAdmin/BusinessController` ‏(132 و138 و175) يستعمل `back()->withInput()` صراحةً، وهذه لا تسأل `dontFlash`، فكلمةُ مرور المالك تُكتب في جلسة مدير المنصّة إن رُفض وضعُ الاشتراك. لم أمسّه: خارج البندين.
   - ج٦-٢ بحثُ المذكّرات لا يصفّي؛ ج٦-٣ مشروعان معًا قد يسقط أحدهما؛ ج٦-٤ `abort(404)` داخل try يصير خطأً فارغًا؛ ج٦-٥ الفاتورة اليدويّة لا تُكتب على فرع؛ ج٦-٦ جوابٌ مضلِّل لإشعارين بمفتاحٍ واحد معًا؛ ج٦-٧ سببُ ردٍّ طويل يُسقط الإشعار بـ500؛ ج٦-١٠ رفعُ مرفقاتٍ بلا ملفّ يردّ 500.

7. **Needs from others / questions:**
   - **C13 — تسليمُ الجولة القادمة:** خذوا رأسَ `migration/c6-invoices` (فيه `4f2553ade` و`5578d6e2d` و`8849ab5a8`). ناقصٌ من integration ‏`7d833d460`، وبدونه يُردّ إشعارُ دفع فاتورة طلب واتساب الآليّ بـ501 ولا يُسجَّل مالُها.
     - **التعارضُ المتوقَّع:** `docs/LARAVEL-DIFFERENCES.md` وحده، في موضعين (C8 وC16): خذوا جانبَ integration في كليهما؛ وقسمُ C6 يندمج وحده.
     - **التحقّق:** `export ABAAD_PAYMOB_BASE=http://127.0.0.1:$((ABAAD_NODE_PORT+1000)); bash c6/servers.sh start; node c6/writes.mjs "paymob/طلبٌ آليّ,pay/طلبٌ آليّ,prep/البدءُ"` ⇒ المتوقَّع 13 سيناريو، 0 مختلف. ثمّ `bash c6/run.sh` كاملًا (يشغّل خادميه بنفسه). لا يخرج نداءٌ من الجهاز: Paymob وMeta بديلان محلّيّان.
     - **جرّبتُه:** الدمجُ نفسُه محلّيًّا (لم يُدفع): 13 من 13، وكلُّ الكتابات 509، 0 مختلف. بعده أُضيف في `3d416fc21` سطران في `render/bridge.ts` (عطبُ القاعدة عند رابط الدفع كان 500)، وجُرّبت فوقه `save/` وحدها: 45، 0 مختلف.
   - **نقلُ ج٦-١ وج٦-٩ — الترتيب:** (1) يعتمد المالكُ فرعَ Laravel ويدخل main. (2) تدخل main إلى `migration/nodejs` ثمّ integration، ويُعاد `laravel-ref`. (3) في الجولة نفسِها يُدمج `migration/c6-security-port`. ومعه:
     - **C1:** سطرُ `DONT_FLASH` في `core/validation/http.ts` ملفُّكم، وغيّرتُه في فرع النقل وحده: أقرّوه أو خذوه إلى فرعكم. طفرتُه تُقتل بـ`gateway/خاطئ`.
     - **C15 وC9 وC16 (الأشجارُ المولَّدة):** أعيدوا التوليدَ بعد دخول main؛ يظهر الصنفُ `App\Support\Refusal`. مقابلُه عندي `F.refusal` في `invoices/render/runtime.ts` وسطرٌ في `stubs`: خذوهما، فـ`PDOException` في Node خطأُ `pg` برمزه لا صنفٌ يُسأل عنه.
     - **C4، C5، C7، C8، C11، C14، L-T5B:** كلُّ موضعٍ يردّ نصَّ خطأ القاعدة تحت حقلٍ مطابقةً لـLaravel يُبدَّل بـ`failed(e, t)` من `invoices/kit.ts` (يُقيَّد الخطأ ويُقال «أعد المحاولة»). المواضعُ في Laravel: `git diff aa9ac6794 work/c6-hide-db-errors-and-gateway-secrets -- app`.
   - **الجميع — تعليقُ الخادم:** من يحجز اتّصالًا (`db.connect()`) ثمّ ينادي `request.validate` بقاعدة `exists/unique` أو أيَّ قارئٍ على `db` يحتاج اتّصالًا ثانيًا؛ والمجمّعُ أربعة، فأربعةُ طلباتٍ معًا تعلّق الخادم إلى إعادة تشغيله. وقع عندي وأُصلح (`invoices/kit.ts` ‏`inside`). يُكشف بتشغيل اختباراتكم بـ`ABAAD_DB_POOL=1`.
   - **C15:** (أ) ضمُّ جذور `c6/transpile.php` و`render/runtime.ts` إلى `c15/gen` فتبقى شجرةٌ واحدة. (ب) دُمج فرعُكم (`5efb04568`) وأُعيد توليدُ شجرتي بمولّدكم الجديد. باقٍ في المولّد وأصلحتُه في نسختي: ‏`$e = err` بلا فاصلةٍ منقوطة؛ `R.isA` لا تعرف أصناف استثناءات App؛ معاملٌ مسمّى في نداءٍ مجهول الصاحب؛ `BigInteger::toInt` لا ترمي عند الفيض؛ `looksRelation(null)`. (ج) `F.report` صامتةٌ ما لم يُضبط `C15_REPORT`: خطأٌ يبتلعه `catch` لا يُرى؛ عندي تُكتب دائمًا.
   - **C10:** مفتاحُ `throttle` للزائر في `shell/web.ts`: ‏Laravel يبصم `نطاقُ المسار|العنوان`، ولا نطاقَ لمساراتنا فالمبصومُ `|127.0.0.1`؛ والبابُ يبصم `المضيف|العنوان`، فلكلّ نظامٍ عدّادُه ما داما يعملان معًا. الحدُّ نفسُه صحيح.
   - C7: `PaymentLinks` في `invoices/links.ts` و`paymob_api.ts` و`paymob_webhook.ts` — استوردوه لمسارات `/admin/finance/payment-links*`.
   - T3C (صاحبُ `t3c/run.mjs`): الأسطر 155–156 تشترط 501 لما صار منقولًا؛ تحديثُ التوقّع لكم. و`pay` عندكم جزئيّ؛ نسختي تحلّ محلّه (§8).
   - C4 (ومن نسخ مشغّله): `c4/runner.mjs` يقارن الجلسة بعد آخر خطوةٍ وحدها. أصلحتُه في `c6/runner.mjs`.
   - **C13 (تقرير التكامل):** البندُ 1 أُغلق: `webhooks.paymob` يقرأ الجسمَ من وسيط T11 إن حجبه — 27 من 27 والوسيطُ مركَّب. و`reverse` صار من C7 كما أوصيتم.
   - **C1:** في `generated/admin_customer_invoice_controller.ts` سياقا `creditNote` ‏(`scoped-notes-on` و`scoped-notes-off`) متطابقان؛ والصحيحُ أنّ `on` بلا `prohibited_unless:basis,return` على `order_id` (`CustomerInvoiceController.php` ‏~2030). لا يُبلَغ اليوم: السياسةُ غيرُ متاحة.
   - **ملاحظةٌ على اختبارات Laravel:** بعضُ اختبارات main القائمة يحاول الاتّصال بـ`graph.facebook.com` برموزٍ وهميّة (محاولتان رفضهما وكيلُ البيئة، فلم يخرج شيء). شغّلتُ ما بعدها بوكيلٍ محلّيٍّ ميّت. الأَولى `Http::preventStrayRequests()` في `TestCase`.
   - **C16:** أنادي `WhatsAppOrders::prepared` من شجرتكم بسياقٍ أبنيه في `invoices/guided.ts`، لأنّ `call()` في `jobs.ts` يثبّت لغةَ الأوامر (`en`) وLaravel هنا بلغة الطلب. أضيفوا للّغة معاملًا فأنادي `call` نفسَها. و`handlePaidLink/handlePreparation` عندكم وعندي (`render/announce.ts`): نسختي تكتب داخل معاملة التحصيل، فهي لبابَي المال؛ و`call` عندكم لما سواهما.
   - **C4/C14 وC8 وC9:** بعد دمج C1 وC15 بقي في هذا الفرع أخطاءُ أنواعٍ في ملفّاتكم لا ملفّاتي: `products/{catalog,composition,products}.ts` (أصلحها C14)، `orders/{order_detail,task_details}.ts` (أصلحها C8)، و`website/front/native/pdf.ts` ينادي `pdfEngine` من `pdf/http.js` وقد انتقلت إلى `pdf/draw.js`.
   - **C13:** الجولةُ 5 أعادت تحديثَ C1 وتصديرَي `payments.ts` (أعدتُهما في فرعي `5578d6e2d`). و`c6/run.sh` صار يشغّل خادميه بنفسه (الطابورُ في القاعدة، والبدائلُ المحلّيّة) ويعيد ما ركّبه من عالم C9: يكفي `export ABAAD_PAYMOB_BASE` ثمّ السكربت.
   - **بنودُ الجولة 4 المسندةُ إليّ:** إشعارُ Paymob وحالةُ `sign/` بلا فرقٍ على الجولة 5؛ و`credit_note.ts` يمرّر السياق؛ و`lint.mjs` أُصلح؛ والمولَّدُ من مولّد C15 الحاليّ ومن main ‏v6.747 (`generate.sh --check`). ولا نسخةَ عندي من `Books::recordSale` (ملاحظةُ #472).
   - **للمالك:** القراراتُ الخمسة في `c6/PROPOSAL-C6-8.md`، واعتمادُ فرع الإصلاح الأمنيّ.

8. **Hooks needed in shared files** (`c6/hooks.py` يطبّقها في نسخة الاختبار):
   - `server/start/routes.ts`: أضف `import './routes_c6.js'` و`import './routes_c15.js'` (أوراقُ القسم مسجَّلةٌ هناك بمُصيّرها)، واحذف `router.post('/admin/customer-payments', [T3cController, 'pay'])`.
   - `server/config/bodyparser.ts` ‏`processManually`: ‏`/admin/customer-invoices`، `…/branding`، `…/preview`، `…/:id/attachments`.
   - `server/package.json`: ‏`sharp` (طلبُ C4 نفسُه) لشعار الفاتورة.
   - `run-all.sh`: خطوة `c6`: ‏`export ABAAD_PAYMOB_BASE=http://127.0.0.1:$((ABAAD_NODE_PORT+1000))` ثمّ `bash c6/servers.sh start` ثمّ `bash c6/run.sh`. وبلا المتغيّر يقف السكربت برسالةٍ تقول ما يُصدَّر.
   - بعد كلّ دمجٍ يبدّل main: ‏`bash c6/generate.sh --check` (رسالة 19:10 في الصندوق). ملفّاتُ v6.747 الستّة لا تمسّ هذا القسم.

9. **Ported services** (`server/app/invoices/`):

   - **`CustomerPayments::record` — نسختي هي الباقية** (قرارُ المنسّق). على C5 أن يستورد `record` من `server/app/invoices/payments.ts` محلَّ `pos/support/on_account.ts`: ‏الدالّةُ المصدَّرة اسمُها `collect(a, { customer, amount, method, shares, userId, … })` — تكتب التحصيلَ وتخصيصَه وقيدَه ودخلَه وسجلَّه في معاملة المنادي. للصندوق: ‏`collect(api(x, c), { customer, amount: paidNow, method: order.payment_method, shares: [[invoiceId, paidNow]], userId })`، وللفوترة الشهريّة `shares: []`؛ ثمّ `afterPayment` من `invoices/preparation.ts` بعد تثبيت معاملة البيع (وهو `afterCollected` عندكم). ينادي بها بابُنا وإشعارُ Paymob الآن. ويُحذف `t3c/collect.ts` مع مساره.

   | PHP | TypeScript | الإثبات |
   |---|---|---|
   | `Projects::*`، `DocumentSequence::next` | `projects.ts`، `kit.ts` | سيناريوهات + طفرات |
   | `Quotations::save/mark/convert/delete` | `quotations.ts`، `convert.ts` | سيناريوهات + طفرات |
   | `CustomerInvoices::compute/assertLinesBelong/create/writeItems` (بلا نقاط ولاء) | `lines.ts`، `create.ts` | 12,000 متّجه + سيناريوهات |
   | `InvoiceDeliveries::remaining/create/cancel` | `deliveries.ts` | سيناريوهات + طفرات |
   | `CustomerPayments::record/cancel`، `CollectionRows::record` | `payments.ts` | سيناريوهات + طفرات |
   | `InvoiceLoyalty::rate/eligibleShare/reversePayment` | `loyalty.ts` | سيناريوهات + طفرات |
   | `CustomerInvoicePreparations::afterPayment/afterIssuedPaid/activate` | `preparation.ts` | سيناريوهات + طفرات |
   | `Vat::enabled/rate/inclusive/rateForEach` | `vat.ts` | سيناريوهات + طفرات |
   | `StockLedger::move` بمصدرٍ مسمّى (و`Ledger::reverse` من C7) | `stock.ts`، `ledger.ts` | سيناريوهات + طفرات |
   | `CustomerInvoice::paidTotal/effectiveTotal/outstanding/paymentState` | `figures.ts` | سيناريوهات + طفرات |
   | `Search::fold/words/any` | `pure.ts` | 10,334 متّجهًا |
   | `CustomerInvoices::issue/cancel/creditNote/postEntry`، `Snapshot::capture` | `issue.ts`، `cancel.ts`، `credit_note.ts` | سيناريوهات + طفرات |
   | `spendPoints/returnPoints/returnPointsByAmount` | `points.ts` | سيناريوهات + طفرات |
   | `FinancialCorrections::*` (الإلغاء والإشعار)، `ManualInvoiceAdjustments::*` | `corrections.ts`، `guards.ts` | سيناريوهات + طفرات |
   | `CreditNoteOrders::assertFits/record/link` | `credit_note.ts` | سيناريوهات + طفرات |
   | `CustomerInvoiceList::*`، `Customers::idsByPhone` | `list.ts` | سيناريوهات + طفرات |
   | `PaymentLinks::create/forInvoice/callback/settle/row`، `QuickLink::create`، `PaymobRefunds::record`، `Paymob::verify` | `links.ts`، `paymob_api.ts`، `paymob_webhook.ts` | سيناريوهات + طفرات |
   | `Lists\SalesRegister::*`، `SalesRegisterController` | `sales_register.ts` | 556 مقارنة + 71 طفرة |
   | `Store\PaymobController::callback/settle/why` | `store_intents.ts`، `paymob_notice.ts` | 22 سيناريو + 23 طفرة |
   | `PaymobSettings::*` | `paymob_settings.ts` | سيناريوهات + طفرات |
   | `CustomerInvoiceController` (الحفظ والصفحات والتعديل والتجهيز والمرفقات والهويّة والتذكير)، و`ContractSigningController`، و`ReviewInviteController`، و`PublicPlatformInvoiceController::show`، و`PublicSignupQuoteController::show`، وما تبلغه من خدمات | `generated/` (مولَّد) + `render/`، `pages.ts`، `public.ts` | سيناريوهات + صفحات + طفرات |
