<?php

use App\Support\GoogleBusiness;
use App\Support\ScheduleOwnership;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// قلبُ الاشتراكات المنتهية إلى «منتهي» أول كل يوم — قبل أن يفتح أحد لوحته
Schedule::command('subscriptions:expire')->dailyAt('00:10')->withoutOverlapping();

// ‏‏رموزُ إنستقرام تُجدَّد قبل انتهاء أيّامها الستّين، والإشعاراتُ الخام بعد ثلاثين يومًا تُحذف
Schedule::command('instagram:refresh-tokens')->dailyAt('04:30')->withoutOverlapping();

// ‏‏وحملاتُ واتساب دفعةً كلَّ دقيقة — في الخلفيّة فلا تؤخّر الجدول، وبلا حملةٍ تُرسل أو تُنتظر لا تُشغَّل
Schedule::command('whatsapp:run-campaigns')->everyMinute()->withoutOverlapping(10)->runInBackground()
    ->when(fn () => \App\Support\WhatsAppCampaigns::waiting());

// ‏‏وقوالبُ العروض التي تنتظر مراجعة Meta — يُسأل عنها كلَّ ساعة، وإشعارُها يسبق إن وصل
Schedule::command('whatsapp:run-campaigns --templates')->hourlyAt(40)->withoutOverlapping()->runInBackground()
    ->when(fn () => \App\Support\WhatsAppCampaigns::templatesWaiting());

// ‏‏ورقمُ متجرٍ رُبط حديثًا يُفحص حتى يجهز فيصير رقمَ إرساله — وبلا رقمٍ ينتظر لا تُشغَّل
Schedule::command('whatsapp:adopt-numbers')->everyMinute()->withoutOverlapping(10)->runInBackground()
    ->when(fn () => \App\Support\WhatsAppSender::waiting());

// ‏‏وما اعتُمد يُفحص كلَّ ساعة — قراءةٌ عند Meta لا غير، فإن تعطّل قيل لصاحبه وللفريق
Schedule::command('whatsapp:adopt-numbers --watch')->hourlyAt(25)->withoutOverlapping()->runInBackground()
    ->when(fn () => \App\Support\WhatsAppSender::watching());

// ‏‏وما بقي من تعليقات إنستقرام ورسائله بلا ردّ (عاملٌ توقّف، أو حدُّ ساعةٍ امتلأ) — يُلتقط كلَّ خمس دقائق
Schedule::command('instagram:answer-pending')->everyFiveMinutes()->withoutOverlapping()
    ->when(fn () => \App\Support\InstagramPlatform::mode() !== \App\Support\InstagramPlatform::OFF);

// روابطُ الدفع المنتهية تُوسَم كلَّ ساعة — والشاشةُ توسمها عند فتحها أيضًا
Schedule::command('payment-links:expire')->hourly()->withoutOverlapping();

// وفاتورةٌ دُفعت عبر رابطٍ موثَّق ولم تظهر مهمّةُ تجهيزها (سقطت بعد ثبات المال) — تُعاد
Schedule::command('customer-invoices:reconcile-preparations')->everyTenMinutes()->withoutOverlapping();

// ونقاطُ ولاءٍ لرابطٍ دُفع وسقط حسمُها بعد ثبات المال — تُعاد، وما سُدّد قبل الميزة لا يُمسّ
Schedule::command('customer-invoices:reconcile-loyalty')->everyTenMinutes()->withoutOverlapping();

// نسخ احتياطي تلقائي يومي لكل المتاجر (الساعة 02:00)
Schedule::command('backup:run')->dailyAt('02:00')->withoutOverlapping();

/*
 * أرشيفُ الشهر المنقضي لكلّ متجر — أوّلَ كلّ شهر، الساعة 03:00.
 *
 * ═══ ولمَ بعد النسخة لا قبلها ═══
 *
 * النسخةُ التقنيّة أهمُّ من الأرشيف: تلك يعود بها المتجر بعد عطب، وهذا
 * ملفُّ قراءةٍ يُعاد توليدُه بضغطة. فلا يُزاحمها أرشيفٌ على القرص ولا على
 * القاعدة في ساعتها.
 *
 * وبينهما ساعةٌ لا دقائق: `backup:run` على مئة متجرٍ تأخذ وقتَها، والأرشيفُ
 * يقرأ الجداول نفسَها.
 *
 * ═══ ولا يبني شيئًا هنا ═══
 *
 * الأمرُ يضع صفًّا ويدفع وظيفةً لكلّ متجر ثمّ يخرج، والبناءُ في الطابور.
 * فمتجرٌ ضخمٌ لا يُعطّل المجدولَ ساعةً ولا يؤخّر ما بعده.
 *
 * و`withoutOverlapping` تحرس الطلبَ نفسَه؛ وتكرارَ الأرشيف يحرسه فهرسٌ
 * فريد في القاعدة — انظر `Archives::request`.
 */
// مسودّةُ مسيرة الشهر لمن طلبها (مفتاح `payroll_auto_draft` مطفأ افتراضًا) — أوّلَ الشهر 06:00، بعد الأرشيف والنسخ
Schedule::command('payroll:open-drafts')->monthlyOn(1, '06:00')->withoutOverlapping();

// مستحقُّ رواتب الموظفين في مصروفات الشهر (غير مدفوع، بلا قيد) — يوميًّا: يلحق من أُضيف أو غيّر راتبه، وإعادتُه بلا أثر
Schedule::command('payroll:accrue-expenses')->dailyAt('06:20')->withoutOverlapping();

// وحصصُ المصروف المدفوع مقدّمًا التي حلّت تُحرَّر إلى مصروفها (مفتاح `expense_prepaid`) — أوّلَ الشهر 05:30
Schedule::command('expenses:release-prepaid')->monthlyOn(1, '05:30')->withoutOverlapping();

Schedule::command('archive:monthly')->monthlyOn(1, '03:00')->withoutOverlapping();

/*
 * والأسبوعيُّ الاثنين الرابعة — بعد الشهريّ بساعة.
 *
 * الأسبوعُ من الاثنين إلى الأحد، فأوّلُ لحظةٍ يصحّ فيها أرشيفُه فجرُ
 * الاثنين التالي. والرابعةُ لأنّ ما قبلها مشغول (نسخةٌ في الثانية، وتنظيفٌ
 * في الثانية والنصف، وشهريٌّ في الثالثة) — ويقع الشهريُّ يومَ اثنين مرّةً
 * كلَّ سبعة أشهر تقريبًا، فلو تشاركا الساعةَ لتزاحما على القرص والطابور.
 */
Schedule::command('archive:weekly')->weeklyOn(1, '04:00')->withoutOverlapping();

/*
 * محو ما انقضت مهلته في سلّة المحذوفات (02:30) — بعد النسخ الاحتياطي لا
 * قبله: المحو لا رجعة فيه، وأقرب نسخةٍ إليه يجب أن تكون قد التقطت الصفوف
 * قبل ذهابها. نصف ساعةٍ تكفي لأكبر متجرٍ عندنا بمراحل.
 */
Schedule::command('trash:purge')->dailyAt('02:30')->withoutOverlapping();

/*
 * كنسُ ما لا يُقرأ بعد اليوم (03:30 و03:40) — بعد النسخ الاحتياطيّ لا قبله.
 *
 * المهامُّ الفاشلة تبقى ثلاثين يومًا — مدّةَ السجلّات نفسِها (`LOG_DAILY_DAYS`)
 * — ثمّ تُمحى: فشلٌ لم يُنظر فيه شهرًا لن يُعاد تشغيلُه، وجدولٌ يحمل كلَّ فشلٍ
 * منذ أوّل يوم يكبر بلا سقف. وصفوفُ الكاش المنتهية تُكنس كلَّ ليلة
 * (`CachePruneExpired`). والجلساتُ المنتهية يكنسها الإطارُ نفسُه
 * (`session.lottery`) فلا سطرَ لها هنا.
 */
Schedule::command('queue:prune-failed', ['--hours=720'])->dailyAt('03:30')->withoutOverlapping();
Schedule::command('cache:prune-expired')->dailyAt('03:40')->withoutOverlapping();

/*
 * إنذار الاشتراك (07:30) — قبل `subscriptions:expire` بيومٍ في المعنى لا في
 * الساعة: الإنذار يُرسل ما دام المتجر يعمل، فلو تأخّر عن قلب الحالة لوصل
 * الخبر بعد وقوعه.
 */
Schedule::command('subscriptions:notify')->dailyAt('07:30')->withoutOverlapping();

/*
 * إعادةُ فحص نطاقات التجّار (05:00) — حالُ النطاق تتبع DNS لا الذاكرة.
 * نطاقٌ قيل عنه «متصل» ثمّ زال سجلُّه يبقى «متصلًا» في اللوحة إلى الأبد
 * إن لم يسأل أحد. انظر `DomainsCheck`.
 */
Schedule::command('domains:check')->dailyAt('05:00')->withoutOverlapping();

/*
 * تذكيرُ سداد فواتير العملاء (09:00) — بعد فتح المحلّات لا قبلها.
 *
 * ورسالةٌ واحدة لكلّ فاتورةٍ وحدث: فاتورةٌ تأخّرت شهرًا لا تُرسل ثلاثين
 * تذكيرًا. ومن أراد الإلحاح يضغط الزرّ بيده.
 */
Schedule::command('invoices:remind')->dailyAt('09:00')->withoutOverlapping();

/*
 * حالُ القوالب عند ميتا — كلّ ساعة.
 *
 * الاعتمادُ يتبدّل مرّةً في عمر القالب، لكنّ **متى** يتبدّل لا نعرفه: ميتا
 * تراجع متى شاءت. وقالبٌ اعتُمد قبل ساعةٍ وشاشتُنا تقول «قيد المراجعة» يجعل
 * التاجر ينتظر ما تمّ؛ وقالبٌ أُوقف وشاشتُنا تقول «معتمَد» يجعله يظنّ رسائله
 * تخرج وهي تُردّ. فساعةٌ أضيقُ ما يُحتمل بلا أن يُثقل على ميتا.
 */
Schedule::command('whatsapp:sync-templates')->hourly()->withoutOverlapping();

// وقالبُ تنبيه طلبات الموقع على خطّ المبيعات — حسابٌ غيرُ حساب الإشعارات
Schedule::command('crm:sync-website-lead-alert')->hourly()->withoutOverlapping();

/*
 * فوترةُ وصلات تطبيقات التجّار كما رُوجعت؟ — قراءةٌ يوميّة عند ميتا.
 *
 * دليلٌ رُوجع ثمّ نقضته ميتا (شُورك الحسابُ مع أبعاد، أو غابت وسيلةُ الدفع،
 * أو تبدّلت) يُوقف الإرسال حتى يُراجَع جديد. قراءاتٌ لا غير.
 */
Schedule::command('whatsapp:own-billing')->dailyAt('06:30')->withoutOverlapping();

/*
 * تقييماتُ Google لكلّ متجرٍ ربط ملفَّه — كلّ ساعة.
 *
 * بلا هذا لا يصل الجرسَ تقييمٌ منخفض إلّا إن ضغط التاجر «سحب التقييمات»: أي حين
 * يكون قد عرف. وقراءةٌ لا غير — الردُّ لا يخرج إلّا بقرار التاجر من شاشته.
 */
Schedule::command('google:sync-reviews')->hourlyAt(25)->withoutOverlapping()->runInBackground()
    ->when(fn () => GoogleBusiness::configured());

// تنبيه انخفاض المخزون بالبريد يوميًا (الساعة 08:00)
Schedule::command('alerts:low-stock')->dailyAt('08:00')->withoutOverlapping();

/*
 * المراقبةُ اليوميّة لصحّة الصناديق وطابعاتها (`pos:printing-watch`) — مطفأة.
 *
 * لا تعمل إلّا بـ`POS_PRINTING_AUDIT_ENABLED=true`، وذاك بموافقة مالك المنصّة.
 * والتدقيقُ اليدويّ (`pos:printing-audit`) لا يُجدوَل أبدًا.
 *
 * تقرأ القاعدةَ في معاملة READ ONLY، وتكتب سطرًا في السجلّ حين يتغيّر ما ثبت،
 * وبصمتَها في ملفّ. ولا `withoutOverlapping`: قفلُه صفٌّ في `cache_locks` على
 * القاعدة، وقراءةٌ يوميّةٌ تأخذ ثوانيَ لا تتزاحم — ولو تزاحمت لقرأت مرّتين.
 */
Schedule::command('pos:printing-watch')->dailyAt('06:20')
    ->when(fn () => (bool) config('pos.daily_printing_audit'));

// تقرير الأداء الشهري بالبريد (أول كل شهر 07:00)
Schedule::command('reports:email')->monthlyOn(1, '07:00')->withoutOverlapping();

// تنبيهات ذكية فورية بالبريد (تراجع مبيعات/منتجات راكدة/عملاء متعثرون) يوميًا 08:30
Schedule::command('alerts:smart')->dailyAt('08:30')->withoutOverlapping();

// ملخّص الأداء اليومي بالبريد لصاحب النشاط نهاية كل يوم (23:55)
Schedule::command('report:daily-summary')->dailyAt('23:55')->withoutOverlapping();

/*
 * استدراكُ ما لم يصل دفترَ الأستاذ من المبيعات — كلَّ ليلةٍ قبل النسخ.
 *
 * البيعُ يُرحَّل مع وقوعه، وترحيلُه لا يُسقط بيعةً وقعت: إن أخفق `Ledger::post`
 * — حسابٌ أُغلق، أو صار له فرعٌ فلم يعد يقبل قيدًا — تمضي البيعةُ ويُقيَّد
 * الإخفاقُ في السجلّ. وذلك هو الصواب: الصندوقُ لا يتوقّف والزبونُ واقف.
 *
 * لكنّ الاستدراك كان بيد من يفتح سطر أوامر الخادم — ولا يفتحه صاحبُ المتجر.
 * فتبقى بيعاتُه خارج الدفتر إلى الأبد، وميزانُ المراجعة متوازنٌ لأنّ ما لم
 * يُكتب لا يُخلّ به. وأمرُ استدراكٍ لا يُنادى ليس استدراكًا.
 *
 * ولا يُضاعف شيئًا: `Books::recordSale` تفحص وجود القيد قبل أن تكتب، والأمرُ
 * يتخطّى المتاجر المرحَّلة ملخَّصًا شهريًّا ما لم يُجبَر.
 */
Schedule::command('finance:post-missing-sales')->dailyAt('01:30')->withoutOverlapping();

/*
 * دفعاتُ الموقع المقبوضة بلا طلب لعطبٍ في القاعدة (كلَّ خمس دقائق) — يُعاد إنشاءُ طلبها.
 *
 * Paymob لا تعيد إشعارًا رُدّ عليه بنجاح، وإنشاءُ الطلب بعد تثبيت الدفعة قد يسقط بجمودٍ أو
 * انقطاع. فيُعاد في نصف الساعة الأولى ما سقط لعطبٍ لا لقرارٍ تجاريّ (`PaidIntents::retryable`).
 */
Schedule::command('store:fulfil-paid-intents')->everyFiveMinutes()->withoutOverlapping();

/*
 * جاهزيّةُ الحذف النهائيّ (06:10) — تُقرأ قبل أن تُطلب، لا حين تُطلب.
 *
 * البوّاباتُ تردُّ المحوَ إن غاب المفتاحُ أو التخزينُ المستقلُّ أو العامل.
 * وذاك جوابٌ صحيحٌ يصل في أسوأ لحظةٍ ممكنة: مديرُ منصّةٍ كتب اسمَ شركةٍ
 * وأقرّ محوَها ثمّ قيل له «لا تخزينَ مهيَّأ». والأسوأُ منه أن يكون المفتاحُ
 * قد تبدّل — أو الدلوُ صار عامًّا — بعد أن نجح الفحصُ مرّةً وطُوي.
 *
 * فيُسأل يوميًّا بلا شركةٍ ولا حذف: يُكتب جسمُ فحصٍ في التخزين ويُقرأ
 * ويُحذف، ويُطلب رابطُه بلا تخويلٍ ليُرى أيُعطى. والسجلُّ يُكتب عند العائق
 * **إن كانت الميزةُ مفتوحة** وحدَها: ميزةٌ مغلقةٌ بلا تخزينٍ ليست عطبًا،
 * وتحذيرٌ يوميٌّ عن حالٍ مقصودةٍ يُعلّم من يقرأ السجلَّ أن يتجاهله.
 */
Schedule::command('purge:check')->dailyAt('06:10')->withoutOverlapping();

/*
 * نسخُ الصور القديمة لكلّ المتاجر بالدور — دفعةٌ صغيرةٌ كلَّ ربع ساعة، مطفأةٌ حتى
 * يُفتح `images.backfill`. والأصولُ لا تُمسّ، وما صُنع لا يُعاد، والخادمُ يُسأل قبل
 * كلّ صورة (`ImagesOptimize`). وفي الخلفيّة: دفعةٌ طالت لا تؤخّر بقيّةَ الجدول.
 */
Schedule::command('images:optimize', ['--apply', '--limit='.(int) config('images.backfill_batch', 10)])
    ->everyFifteenMinutes()->withoutOverlapping()->runInBackground()->when(fn () => (bool) config('images.backfill'));

/*
 * وما رُفع والخادمُ مشغول — حُفظ أصلُه وتنتظر نسخُه (`ImageState::waiting`): جولةٌ قصيرةٌ
 * كلَّ عشر دقائق بالحرّاس أنفسهم، لا تمسّ صورةً قديمة. ولا تبدأ إن لم تنتظر صورة ولم
 * يفت انتظارُ رفع (`ImageState::missed`) — وما فات تستدركه من القرص قبل أن تبدأ.
 */
Schedule::command('images:optimize', ['--backlog', '--limit='.(int) config('images.backlog_batch', 10)])
    ->everyTenMinutes()->withoutOverlapping()->runInBackground()
    ->when(fn () => (bool) config('images.backlog', true) && (\App\Support\ImageState::waiting() !== [] || \App\Support\ImageState::missed() !== null));

/*
 * ═══ ومهمّةٌ واحدةٌ لكلّ موعد — لكلّ ما كُتب أعلاه ═══
 *
 * ‏`withoutOverlapping` يمنع أن يجري تشغيلان **معًا**، ويحرّر قفلَه حين ينتهي أوّلُهما:
 * فتشغيلٌ ثانٍ في الدقيقة نفسها بعده بثانيةٍ يجري كاملًا — بريدٌ مرّتين. و`onOneServer`
 * يكتب صفًّا في `cache_locks` باسم المهمّة ودقيقتها ولا يحرّره: من سبق شغّلها، والآخرُ يتخطّى.
 *
 * ويقع ذلك حين يعمل مجدولان معًا: سطرُ cron مكرّر، أو خادمٌ ثانٍ، أو مجدولُ Node أثناء
 * النقل — وهو يطالب بالصفّ نفسِه (`node-migration/docs/SCHEDULER-CUTOVER-PLAN.md`).
 *
 * في آخر الملفّ قصدًا: يشمل كلَّ سطرٍ فوقه، فمهمّةٌ تُضاف غدًا تُكتب قبله (يحرسه اختبار).
 */
foreach (Schedule::events() as $event) {
    $event->onOneServer();
}

// وما سُمّي في `SCHEDULE_OWNED_BY_NODE` يتركه Laravel لمجدول Node. فارغٌ افتراضًا: لا شيء يتبدّل
ScheduleOwnership::apply(Schedule::events());
