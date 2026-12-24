# جرد المجدول والأوامر والطابور (مولَّد)

> يولّده `php c3/inventory.php` من نسخة Laravel المرجعيّة؛ لا يُحرَّر بيد. التصنيف في `c3/classify.json`. نقطة البدء `T11-QUEUE-SCHEDULER-DESIGN.md` (مسار T11) وقد طوبقت بالكود.

**36** مدخلًا مجدولًا (33 أمرًا مختلفًا) · **56** أمرًا · **11** مهمّةً تدخل الطابور.

التصنيف: `external` 8 · `manual` 16 · `pure-db` 13 · `server-ops` 9 · `whatsapp-instagram` 10

- `pure-db`: قاعدةٌ وحدها — يُنقل ويُبرهن.
- `external`: ينادي خارجًا (بريد، HTTP، تخزين) — يُنقل ببديلٍ محلّيّ على 127.0.0.1 أو يُوثَّق.
- `whatsapp-instagram`: لمسار L-T11.
- `server-ops`: نسخٌ أو نشرٌ أو فحصُ خادم — يُوثَّق ولا يُنقل.
- `manual`: يُشغَّل بيدٍ ولا يُجدوَل (أدواتُ استدراكٍ أو قراءة).

## 1) المجدول

لا مدخلَ يستعمل `onOneServer` ولا `environments`. وكلُّ المداخل يحجبها `DeployHold` ما دام نشرٌ يبدّل الكود.

| الأمر | cron | المنطقة | منعُ التداخل (دقيقة) | خلفيّة | when | التصنيف | الأثر |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `subscriptions:expire` | `10 0 * * *` | Asia/Muscat | 1440 | — | — | pure-db | يقلب حالة اشتراك التاجر إلى «منتهي» |
| `instagram:refresh-tokens` | `30 4 * * *` | Asia/Muscat | 1440 | — | — | whatsapp-instagram | — |
| `whatsapp:run-campaigns` | `* * * * *` | Asia/Muscat | 10 | نعم | 1 | whatsapp-instagram | رسائلُ مدفوعة |
| `whatsapp:run-campaigns --templates` | `40 * * * *` | Asia/Muscat | 1440 | نعم | 1 | whatsapp-instagram | رسائلُ مدفوعة |
| `whatsapp:adopt-numbers` | `* * * * *` | Asia/Muscat | 10 | نعم | 1 | whatsapp-instagram | — |
| `whatsapp:adopt-numbers --watch` | `25 * * * *` | Asia/Muscat | 1440 | نعم | 1 | whatsapp-instagram | — |
| `instagram:answer-pending` | `*/5 * * * *` | Asia/Muscat | 1440 | — | 1 | whatsapp-instagram | — |
| `payment-links:expire` | `0 * * * *` | Asia/Muscat | 1440 | — | — | pure-db | حالةُ رابط دفعٍ فقط؛ لا مال |
| `customer-invoices:reconcile-preparations` | `*/10 * * * *` | Asia/Muscat | 1440 | — | — | pure-db | مهامّ تجهيز فواتير مدفوعة؛ لا قيد |
| `customer-invoices:reconcile-loyalty` | `*/10 * * * *` | Asia/Muscat | 1440 | — | — | pure-db | نقاط ولاء (قيمة ماليّة للزبون) |
| `backup:run` | `0 2 * * *` | Asia/Muscat | 1440 | — | — | server-ops | النسخة الاحتياطيّة اليوميّة |
| `payroll:open-drafts` | `0 6 1 * *` | Asia/Muscat | 1440 | — | — | pure-db | مسودّة رواتب بلا قيد؛ السياسةُ غيرُ متاحة اليوم (available=false) فالأمر لا يفتح شيئًا |
| `payroll:accrue-expenses` | `20 6 * * *` | Asia/Muscat | 1440 | — | — | pure-db | مصروف راتب غير مدفوع بلا قيد |
| `expenses:release-prepaid` | `30 5 1 * *` | Asia/Muscat | 1440 | — | — | pure-db | قيدٌ يوميّ في دفتر التاجر |
| `archive:monthly` | `0 3 1 * *` | Asia/Muscat | 1440 | — | — | pure-db | طلبُ نسخة المستندات؛ البناءُ في BuildBusinessArchive |
| `archive:weekly` | `0 4 * * 1` | Asia/Muscat | 1440 | — | — | pure-db | كالشهريّ |
| `trash:purge` | `30 2 * * *` | Asia/Muscat | 1440 | — | — | pure-db | محوٌ لا رجعة فيه لبيانات التاجر |
| `queue:prune-failed --hours=720` | `30 3 * * *` | Asia/Muscat | 1440 | — | — | pure-db | — |
| `cache:prune-expired` | `40 3 * * *` | Asia/Muscat | 1440 | — | — | pure-db | — |
| `subscriptions:notify` | `30 7 * * *` | Asia/Muscat | 1440 | — | — | external | إنذارُ التاجر قبل الإقفال |
| `domains:check` | `0 5 * * *` | Asia/Muscat | 1440 | — | — | external | ظهورُ موقع التاجر |
| `invoices:remind` | `0 9 * * *` | Asia/Muscat | 1440 | — | — | whatsapp-instagram | تذكيرُ سداد لزبائن التاجر |
| `whatsapp:sync-templates` | `0 * * * *` | Asia/Muscat | 1440 | — | — | whatsapp-instagram | — |
| `crm:sync-website-lead-alert` | `0 * * * *` | Asia/Muscat | 1440 | — | — | whatsapp-instagram | — |
| `whatsapp:own-billing` | `30 6 * * *` | Asia/Muscat | 1440 | — | — | whatsapp-instagram | — |
| `google:sync-reviews` | `25 * * * *` | Asia/Muscat | 1440 | نعم | 1 | external | — |
| `alerts:low-stock` | `0 8 * * *` | Asia/Muscat | 1440 | — | — | external | — |
| `pos:printing-watch` | `20 6 * * *` | Asia/Muscat | — | — | 1 | server-ops | مطفأ (POS_PRINTING_AUDIT_ENABLED) |
| `reports:email` | `0 7 1 * *` | Asia/Muscat | 1440 | — | — | external | أرقامُ شهر التاجر |
| `alerts:smart` | `30 8 * * *` | Asia/Muscat | 1440 | — | — | external | — |
| `report:daily-summary` | `55 23 * * *` | Asia/Muscat | 1440 | — | — | external | أرقامُ يوم التاجر |
| `finance:post-missing-sales` | `30 1 * * *` | Asia/Muscat | 1440 | — | — | pure-db | قيودُ بيعٍ وتكلفة ناقصة في الدفتر |
| `store:fulfil-paid-intents` | `*/5 * * * *` | Asia/Muscat | 1440 | — | — | external | يحوّل دفعةً مقبوضة إلى طلب، أو يردّ المال |
| `purge:check` | `10 6 * * *` | Asia/Muscat | 1440 | — | — | server-ops | جاهزيّة الحذف النهائيّ |
| `images:optimize --apply --limit=10` | `*/15 * * * *` | Asia/Muscat | 1440 | نعم | 1 | server-ops | — |
| `images:optimize --backlog --limit=10` | `*/10 * * * *` | Asia/Muscat | 1440 | نعم | 1 | server-ops | — |

## 2) الأوامر

| الأمر | المعاملات والخيارات | أسطر | مجدول | التصنيف | يقرأ ← يكتب | يخرج عن القاعدة | المال/التاجر |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `abaad:deploy-state` | — | 99 | — | server-ops | jobs، migrations | — | يسأله النشر |
| `abaad:preflight` | — | 514 | — | server-ops | إعدادات الخادم والقاعدة | القرص، العمليّات | فحصُ ما قبل الإطلاق |
| `abaad:queue-alert` | unit? | 70 | — | server-ops | users (super_admin) | بريد (يناديه systemd عند سقوط العامل) | — |
| `alerts:low-stock` | — | 72 | نعم | external | businesses، products، settings ← لا شيء | بريد | — |
| `alerts:smart` | — | 48 | نعم | external | Demo::smartAlertsFor ← لا شيء | بريد | — |
| `archive:monthly` | --business=، --month= | 31 | نعم | pure-db | businesses، platform settings ← business_archives، jobs، والمنتهي يُحذف ملفُّه | قرصُ الأرشيف (حذف المنتهي) | طلبُ نسخة المستندات؛ البناءُ في BuildBusinessArchive |
| `archive:weekly` | --business=، --week= | 41 | نعم | pure-db | كالشهريّ | قرصُ الأرشيف (حذف المنتهي) | كالشهريّ |
| `backup:run` | --business=، --keep=، --force | 215 | نعم | server-ops | كلّ جداول التاجر ← backups | القرص/التخزين | النسخة الاحتياطيّة اليوميّة |
| `boutiques:holds` | --business=، --resync، --json | 69 | — | manual | boutique_settlements (و--resync يكتب) | — | مستحقّات بوتيك |
| `boutiques:old-invoices` | --business=، --json | 87 | — | manual | قراءة | — | تدقيق |
| `boutiques:policy` | --business=، --json | 67 | — | manual | قراءة | — | تدقيق |
| `cache:prune-expired` | --dry-run | 67 | نعم | pure-db | cache ← حذف | — | — |
| `catalog:translate-names` | --business=، --dry-run | 83 | — | manual | categories، product_variants ← name_en | — | — |
| `clock:shift` | --hours=، --before=، --dry-run، --force | 125 | — | manual | أوقاتُ 12 جدولًا | — | مرّةٌ واحدة قديمة — لا يُنقل |
| `crm:sync-website-lead-alert` | — | 37 | نعم | whatsapp-instagram | settings (قالب التنبيه) | Meta Graph | — |
| `customer-invoices:reconcile-loyalty` | — | 27 | نعم | pure-db | customer_payment_links.meta، customer_payment_allocations ← customers.points، point_transactions | — | نقاط ولاء (قيمة ماليّة للزبون) |
| `customer-invoices:reconcile-preparations` | --history، --dry-run | 47 | نعم | pure-db | customer_invoices، customer_payments ← orders/order_items (مهامّ تجهيز)، وقد تدفع إشعار واتساب | طابورُ واتساب عبر OrderObserver لما فُعّل له الإشعار | مهامّ تجهيز فواتير مدفوعة؛ لا قيد |
| `demo:seed-sales` | --fresh، --months=، --email=، --shop-name=، --purge | 251 | — | manual | بيانات عرض | — | عرضٌ فقط — لا يُنقل |
| `domains:check` | — | 62 | نعم | external | website_domains | DNS/HTTP | ظهورُ موقع التاجر |
| `expenses:release-prepaid` | --dry | 55 | نعم | pure-db | expense_prepaid_releases ← journal_entries، journal_lines | — | قيدٌ يوميّ في دفتر التاجر |
| `finance:backfill-collections` | --business=، --apply، --dry-run | 116 | — | manual | customer_payments ← transactions | — | صفوف حركةٍ للتحصيلات |
| `finance:backfill-sales` | --business= | 51 | — | manual | orders ← transactions | — | صفوف دخلٍ قديمة |
| `finance:money-once-audit` | --business=، --sample= | 126 | — | manual | قراءة | — | تدقيق |
| `finance:post-missing-goods-receipts` | --business=، --dry-run | 188 | — | manual | purchase_orders ← journal_* | — | قيود بضاعةٍ مستلمة |
| `finance:post-missing-sales` | --business=، --dry-run، --force | 161 | نعم | pure-db | orders ← journal_entries، journal_lines | — | قيودُ بيعٍ وتكلفة ناقصة في الدفتر |
| `finance:post-missing-stock-losses` | --business=، --dry-run | 133 | — | manual | expenses ← journal_* | — | قيود فاقد |
| `finance:repair-order-income` | --business=، --dry-run | 92 | — | manual | orders ← transactions | — | صفوف دخلٍ ناقصة |
| `google:sync-reviews` | --business= | 98 | نعم | external | google_* ← مراجعات، إشعارات | Google API | — |
| `images:optimize` | --apply، --limit=، --business=، --sample=، --retry-failed، --swap، --rollback=، --recover، --retire-plan، --path=، --backlog، --halt، --resume | 990 | نعم | server-ops | صور المنتجات على القرص ← نسخٌ أصغر | القرص وأدوات الصور وحملُ الخادم | — |
| `instagram:answer-pending` | — | 26 | نعم | whatsapp-instagram | instagram_events | Meta Graph | — |
| `instagram:refresh-tokens` | — | 29 | نعم | whatsapp-instagram | instagram_connections | Meta Graph | — |
| `inventory:repair-balance` | --business=، --dry-run | 125 | — | manual | products، branch_stocks ← branch_stocks، inventory_movements | — | مخزون |
| `invoices:remind` | --business= | 70 | نعم | whatsapp-instagram | customer_invoices ← whatsapp_messages، jobs | طابور واتساب | تذكيرُ سداد لزبائن التاجر |
| `payment-links:expire` | — | 27 | نعم | pure-db | customer_payment_links | — | حالةُ رابط دفعٍ فقط؛ لا مال |
| `payroll:accrue-expenses` | --dry، --period= | 67 | نعم | pure-db | users، payroll_* ← expenses، expense_types | — | مصروف راتب غير مدفوع بلا قيد |
| `payroll:open-drafts` | --dry، --period= | 54 | نعم | pure-db | users، settings ← payroll_runs، payroll_lines، expenses | — | مسودّة رواتب بلا قيد؛ السياسةُ غيرُ متاحة اليوم (available=false) فالأمر لا يفتح شيئًا |
| `pos:printing-audit` | --business=، --detail، --json | 283 | — | server-ops | pos_devices، print_jobs (READ ONLY) | — | قراءةٌ بيد |
| `pos:printing-watch` | — | 110 | نعم | server-ops | pos_devices، print_jobs (READ ONLY) ← ملفُّ بصمةٍ وسجلّ | ملفٌّ على الخادم | مطفأ (POS_PRINTING_AUDIT_ENABLED) |
| `purge:check` | — | 384 | نعم | server-ops | business_purges | التخزين المستقلّ (كتابةُ جسم فحصٍ وقراءتُه وحذفُه)، HTTP، عمليّات الخادم | جاهزيّة الحذف النهائيّ |
| `purge:restore` | run?، --archive=، --into=، --keep | 372 | — | server-ops | أرشيفُ شركةٍ محذوفة ← قاعدةٌ فارغة | التخزين المستقلّ | استعادة |
| `queue:prune-failed` | --hours= | — | نعم | pure-db | failed_jobs ← حذف (أمرُ الإطار) | — | — |
| `report:daily-summary` | --date= | 59 | نعم | external | Demo::dailySummaryFor ← لا شيء | بريد | أرقامُ يوم التاجر |
| `reports:email` | --month= | 66 | نعم | external | orders، order_items ← لا شيء | بريد | أرقامُ شهر التاجر |
| `stock:invoice-reconcile` | business | 135 | — | manual | قراءة | — | تدقيق |
| `store:fulfil-paid-intents` | — | 35 | نعم | external | store_payment_intents ← orders وكلّ ما تكتبه البيعة | Paymob::refund (HTTP) إن تبدّل السعر بعد الدفع؛ طابور واتساب | يحوّل دفعةً مقبوضة إلى طلب، أو يردّ المال |
| `store:publishing` | business، --undo | 99 | — | manual | store_sites، store_* ← نشرةٌ أولى | — | واجهة متجر |
| `subscriptions:expire` | --dry | 59 | نعم | pure-db | businesses.ends_at ← businesses.status، activity_logs | — | يقلب حالة اشتراك التاجر إلى «منتهي» |
| `subscriptions:notify` | --dry | 180 | نعم | external | businesses، settings ← لا شيء (وواتساب المنصّة) | بريد + Meta Graph | إنذارُ التاجر قبل الإقفال |
| `subscriptions:whatsapp-templates` | --create | 66 | — | whatsapp-instagram | قوالب إنذار الاشتراك | Meta Graph | — |
| `translations:check` | --stub | 228 | — | manual | ملفّات الكود وlang/en.json | القرص | أداةُ مطوّر — لا تُنقل |
| `trash:purge` | --days=، --dry-run | 222 | نعم | pure-db | كلُّ جدولٍ في TrashController::PURGEABLE، dismissed_notifications، notification_states ← حذفٌ نهائيّ | ملفّات صور ما يُمحى (التخزين العامّ) | محوٌ لا رجعة فيه لبيانات التاجر |
| `whatsapp:adopt-numbers` | --watch | 33 | نعم | whatsapp-instagram | whatsapp_connections | Meta Graph | — |
| `whatsapp:own-billing` | — | 65 | نعم | whatsapp-instagram | whatsapp_connections، whatsapp_billings | Meta Graph | — |
| `whatsapp:own-numbers` | --business=، --record، --json | 116 | — | whatsapp-instagram | whatsapp_connections | Meta Graph | — |
| `whatsapp:run-campaigns` | --templates | 41 | نعم | whatsapp-instagram | whatsapp_campaigns* | Meta Graph | رسائلُ مدفوعة |
| `whatsapp:sync-templates` | — | 70 | نعم | whatsapp-instagram | whatsapp_templates | Meta Graph | — |

## 3) المهامّ

| المهمّة | المعاملات | محاولات | backoff | مهلة | فريدة (ث) | مشفّرة | بعد التثبيت | failed() | التصنيف | ما تفعله | تُدفع من |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `AnswerInstagramEvent` | int $eventId | 1 | — | 60 | — | — | — | — | whatsapp-instagram | يردّ على تعليق أو رسالة إنستقرام | app/Support/InstagramAutomations.php:105 |
| `BuildBusinessArchive` | int $archiveId | 2 | 120 | 3600 | 3900 | — | نعم | نعم | external | يبني ملفّ أرشيف المتجر (12 ورقة إكسل وفواتير PDF) على قرص الأرشيف، ويحدّث business_archives | app/Support/Archive/Archives.php:100، app/Support/Archive/Archives.php:140 |
| `IssueWhatsAppOrderPayment` | int $sessionId | 1 | — | — | — | — | نعم | — | whatsapp-instagram | ينشئ فاتورةً ورابط دفع بعد موافقة الزبون في واتساب | app/Support/WhatsAppOrders.php:287 |
| `PurgeBusiness` | int $runId | 1 | — | 3600 | 3900 | — | نعم | نعم | server-ops | يمحو شركةً نهائيًّا بعد أرشفتها مشفَّرةً في تخزينٍ مستقلّ — BUSINESS_PURGE_ENABLED | app/Http/Controllers/SuperAdmin/BusinessController.php:459 |
| `RequestWhatsAppCoexistenceSync` | int $connectionId | 8 | 60/300/900/1800/3600/7200/14400 | — | — | — | نعم | — | whatsapp-instagram | يطلب من Meta مزامنة جهات الاتصال والمحادثات | app/Support/WhatsAppCoexistence.php:116 |
| `SendPlatformInvoiceWhatsApp` | int $sendId | 3 | 30/120 | — | — | — | نعم | — | whatsapp-instagram | يرسل فاتورة المنصّة | app/Support/Platform/InvoiceSends.php:160 |
| `SendSignupQuoteWhatsApp` | int $sendId، string $language | 3 | 30/120 | — | — | — | نعم | — | whatsapp-instagram | يرسل وثيقة طلب التسجيل | app/Support/Signup/SignupQuoteWhatsApp.php:183 |
| `SendWebsiteLeadWhatsAppAlert` | int $leadId، int $noteId | 3 | 60/300 | — | — | — | نعم | نعم | whatsapp-instagram | ينبّه فريق أبعاد بطلبٍ من الموقع | app/Support/WebsiteLeadWhatsAppAlert.php:85 |
| `SendWhatsAppMessage` | int $messageId | 3 | 60/300/900 | — | — | — | نعم | نعم | whatsapp-instagram | يُخرج رسالة واتساب إلى Graph | app/Support/WhatsAppOrders.php:562، app/Support/WhatsAppAutomation.php:136، app/Support/WhatsAppAutomation.php:444 |
| `NewOrderMail` | App\Models\Order $order | — | — | — | — | — | — | — | external | بريدُ طلبٍ جديد | app/Http/Controllers/Pos/PosController.php:1915 |
| `WebsiteLeadMail` | int $leadId، array $inquiry | 3 | 60/300 | — | — | نعم | نعم | نعم | external | بريدُ طلب تواصلٍ من الموقع | app/Support/CrmWebsiteInquiries.php:139 |

## 4) من ينادي من

- `archive:monthly` و`archive:weekly` ← `Archives::request` ← `BuildBusinessArchive` لكلّ متجر.
- `store:fulfil-paid-intents` ← `WebCheckout::place` ← `OrderObserver` ← `OrderStatusChanged` ← `SendWhatsAppMessage`؛ وعند تبدّل السعر `Paymob::refund`.
- `customer-invoices:reconcile-preparations` ← طلبُ تجهيز ← `OrderObserver` (الحدثُ نفسه).
- `invoices:remind` ← `WhatsAppAutomation::handleInvoice` ← `SendWhatsAppMessage`.
- `payroll:open-drafts` ← `PayrollDraft::open` ← `PayrollAccruals::safely` (ما يفعله `payroll:accrue-expenses` لمتجرٍ واحد).
- `subscriptions:notify` ينادي Meta مباشرةً (`SubscriptionWhatsApp::send`) لا عبر الطابور.
- `abaad:queue-alert` يناديه systemd (`OnFailure`) لا المجدول.
- كلُّ أمرٍ وكلُّ مهمّةٍ تكتب في جدولٍ ماليّ تُحدّث ختمَ `live-stamp:0` في الكاش عند انتهائها (`AppServiceProvider`).
