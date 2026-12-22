# T11 — جدول مسارات واتساب والإشعارات (مولَّد من `route:list` على Laravel المرجعيّ)

الحالة: **complete** = مقارنةٌ كاملة (ردٌّ وكلّ صفّ) · **partial501** = منقولٌ مع حالاتٍ تردّ 501 موثَّقة السبب (لا يُحتسب مكتملًا) · **501** = غير منقول · **deferred** = مؤجَّل بقرار النطاق. `super-admin/*` و`webhooks/paymob` خارج هذا المسار.


## صندوق المحادثات (admin/whatsapp-inbox)

| الطريقة | المسار | الإجراء | الوسائط | الحالة | السبب |
|---|---|---|---|---|---|
| GET | `admin/whatsapp-inbox` | Admin\WhatsAppInboxController@index | may:whatsapp.inbox.view | partial501 | منقول ومقارَن (خصائص Inertia، chat_reads، صحّة التسليم WhatsAppHealth::delivery بعشر حالات، إشعارات الطلب/الفاتورة/الفاشلة) بلا إزاحة زمنيّة. 501 المتبقّي: وصلة own_app، وصلة API غير معفاة من قفل الفوترة، تعدّد وصلات المتجر بلا اختيار، طلبٌ آليّ لمتجرٍ مأذون، جلسة دعم، سياسة تسعير addons_v1 أو اتفاقيّة/إضافات مشتراة (plan.ts لا ينقل featureMap لها) |
| GET | `admin/whatsapp-inbox/attachments/{attachment}` | Admin\WhatsAppInboxController@attachment | may:whatsapp.inbox.view | partial501 | منقول ومقارَن؛ 501: 501 عند سياسة تسعير addons_v1 أو اتفاقيّة اشتراك (plan.ts لا ينقل featureMap لهما)، وملحقاتٌ على قرصٍ غير محلّيّ |
| GET | `admin/whatsapp-inbox/from/{message}` | Admin\WhatsAppInboxController@open | may:whatsapp.inbox.view | partial501 | منقول ومقارَن؛ 501: 501 عند سياسة تسعير addons_v1 أو اتفاقيّة اشتراك (plan.ts لا ينقل featureMap لهما)، وملحقاتٌ على قرصٍ غير محلّيّ |
| GET | `admin/whatsapp-inbox/poll` | Admin\WhatsAppInboxController@poll | may:whatsapp.inbox.view,throttle:60,1,whatsapp-inbox-poll | partial501 | منقول ومقارَن (JSON + عدّاد الخنق المشترك)؛ 501 عند سياسة تسعير addons_v1 أو اتفاقيّة اشتراك (plan.ts لا ينقل featureMap لهما)؛ جسم صفحة 429 لعميل HTML غير مطابق |
| POST | `admin/whatsapp-inbox/{chat}/follow-up` | Admin\WhatsAppInboxController@followUp | may:whatsapp.inbox.view,may:whatsapp.inbox.reply,throttle:10,1,whatsapp-inbox-follow-up | 501 | الحرّاس منقولة؛ الإرسال لم يُفحص بعد (قالب خارج النافذة عبر WhatsAppInbox::followUp) — يحتاج نقل عميل Meta وstub كما reply |
| GET | `admin/whatsapp-inbox/{chat}/older` | Admin\WhatsAppInboxController@older | may:whatsapp.inbox.view | partial501 | منقول ومقارَن؛ 501: 501 عند سياسة تسعير addons_v1 أو اتفاقيّة اشتراك (plan.ts لا ينقل featureMap لهما)، وملحقاتٌ على قرصٍ غير محلّيّ |
| POST | `admin/whatsapp-inbox/{chat}/order/close` | Admin\WhatsAppInboxController@closeOrder | may:whatsapp.inbox.view,may:whatsapp.inbox.reply | partial501 | الحرّاس منقولة؛ 404 حين لا طلب آليّ للمتجر (الافتراضيّ) مقارَن؛ المتجر المأذون له: 501 (WhatsAppOrders) · 501 عند سياسة تسعير addons_v1 أو اتفاقيّة اشتراك (plan.ts لا ينقل featureMap لهما) |
| POST | `admin/whatsapp-inbox/{chat}/order/resend-link` | Admin\WhatsAppInboxController@resendOrderLink | may:whatsapp.inbox.view,may:whatsapp.inbox.reply,throttle:10,1,whatsapp-order-resend | partial501 | الحرّاس منقولة؛ 404 حين لا طلب آليّ للمتجر (الافتراضيّ) مقارَن؛ المتجر المأذون له: 501 (WhatsAppOrders) · 501 عند سياسة تسعير addons_v1 أو اتفاقيّة اشتراك (plan.ts لا ينقل featureMap لهما) |
| POST | `admin/whatsapp-inbox/{chat}/order/resend-paid` | Admin\WhatsAppInboxController@resendOrderPaid | may:whatsapp.inbox.view,may:whatsapp.inbox.reply,throttle:10,1,whatsapp-order-resend | partial501 | الحرّاس منقولة؛ 404 حين لا طلب آليّ للمتجر (الافتراضيّ) مقارَن؛ المتجر المأذون له: 501 (WhatsAppOrders) · 501 عند سياسة تسعير addons_v1 أو اتفاقيّة اشتراك (plan.ts لا ينقل featureMap لهما) |
| POST | `admin/whatsapp-inbox/{chat}/order/take-over` | Admin\WhatsAppInboxController@takeOverOrder | may:whatsapp.inbox.view,may:whatsapp.inbox.reply | partial501 | الحرّاس منقولة؛ 404 حين لا طلب آليّ للمتجر (الافتراضيّ) مقارَن؛ المتجر المأذون له: 501 (WhatsAppOrders) · 501 عند سياسة تسعير addons_v1 أو اتفاقيّة اشتراك (plan.ts لا ينقل featureMap لهما) |
| POST | `admin/whatsapp-inbox/{chat}/reply` | Admin\WhatsAppInboxController@reply | may:whatsapp.inbox.view,may:whatsapp.inbox.reply,throttle:30,1,whatsapp-inbox-reply | 501 | الحرّاس منقولة ومقارَنة. الإرسال في WhatsAppInbox::reply **متزامن** (نداء Graph داخل الطلب عبر WhatsAppMedia::deliver → MetaWhatsAppClient::sendText) لا طابور، فلا صفّ jobs يُقارَن؛ المتبقّي: نقل MetaWhatsAppClient/WhatsAppOwnApp/BillingTrials/BillingLock وstub محلّيّ لـMETA_GRAPH_URL (قابل للتحويل بمتغيّر بيئة) + وميض الجلسة والتحقّق |

## الإشعارات الواردة (webhooks)

| الطريقة | المسار | الإجراء | الوسائط | الحالة | السبب |
|---|---|---|---|---|---|
| GET | `instagram/deletion/{code}` | Instagram\WebhookController@status | throttle:30,1,instagram-meta | partial501 | منقول ومقارَن (توقيع/تحقّق/خنق مشترك/طلب حذف بلا وصلة)؛ 501: حسابٌ موصول (تخزين الأحداث + طابور AnswerInstagramEvent + حذف الوصلة)، صفحة حال الحذف (Blade)، مفاتيح بأقواس |
| GET | `webhooks/instagram` | Instagram\WebhookController@verify |  | partial501 | منقول ومقارَن (توقيع/تحقّق/خنق مشترك/طلب حذف بلا وصلة)؛ 501: حسابٌ موصول (تخزين الأحداث + طابور AnswerInstagramEvent + حذف الوصلة)، صفحة حال الحذف (Blade)، مفاتيح بأقواس |
| POST | `webhooks/instagram` | Instagram\WebhookController@handle |  | partial501 | منقول ومقارَن (توقيع/تحقّق/خنق مشترك/طلب حذف بلا وصلة)؛ 501: حسابٌ موصول (تخزين الأحداث + طابور AnswerInstagramEvent + حذف الوصلة)، صفحة حال الحذف (Blade)، مفاتيح بأقواس |
| POST | `webhooks/instagram/deauthorize` | Instagram\WebhookController@deauthorize | throttle:30,1,instagram-meta | partial501 | منقول ومقارَن (توقيع/تحقّق/خنق مشترك/طلب حذف بلا وصلة)؛ 501: حسابٌ موصول (تخزين الأحداث + طابور AnswerInstagramEvent + حذف الوصلة)، صفحة حال الحذف (Blade)، مفاتيح بأقواس |
| POST | `webhooks/instagram/deletion` | Instagram\WebhookController@deletion | throttle:30,1,instagram-meta | partial501 | منقول ومقارَن (توقيع/تحقّق/خنق مشترك/طلب حذف بلا وصلة)؛ 501: حسابٌ موصول (تخزين الأحداث + طابور AnswerInstagramEvent + حذف الوصلة)، صفحة حال الحذف (Blade)، مفاتيح بأقواس |
| GET | `webhooks/whatsapp` | WhatsApp\WebhookController@verify |  | partial501 | المصافحة والتوقيع والحالات والعدّاد منقولة ومقارَنة (تزامنًا أيضًا)؛ 501: رسائل واردة، حقول account_update/message_template_status_update/coexistence، pricing/billing-lock، حملات، CRM، مفاتيح بأقواس |
| POST | `webhooks/whatsapp` | WhatsApp\WebhookController@handle |  | partial501 | المصافحة والتوقيع والحالات والعدّاد منقولة ومقارَنة (تزامنًا أيضًا)؛ 501: رسائل واردة، حقول account_update/message_template_status_update/coexistence، pricing/billing-lock، حملات، CRM، مفاتيح بأقواس |
| GET | `webhooks/whatsapp/m/{key}` | WhatsApp\WebhookController@verifyOwn |  | partial501 | المصافحة والتوقيع والحالات والعدّاد منقولة ومقارَنة (تزامنًا أيضًا)؛ 501: رسائل واردة، حقول account_update/message_template_status_update/coexistence، pricing/billing-lock، حملات، CRM، مفاتيح بأقواس |
| POST | `webhooks/whatsapp/m/{key}` | WhatsApp\WebhookController@handleOwn |  | partial501 | المصافحة والتوقيع والحالات والعدّاد منقولة ومقارَنة (تزامنًا أيضًا)؛ 501: رسائل واردة، حقول account_update/message_template_status_update/coexistence، pricing/billing-lock، حملات، CRM، مفاتيح بأقواس |

## ربط العميل (connect/whatsapp)

| الطريقة | المسار | الإجراء | الوسائط | الحالة | السبب |
|---|---|---|---|---|---|
| GET | `connect/whatsapp` | WhatsApp\ClientLinkController@show | throttle:60,1,client-link-page | 501 | لم يُنقل في هذه الجولة (ضيق الوقت)؛ ClientLinkController يحوي إشاراتٍ إلى Meta ولم تُفحص إجراءً إجراءً |
| POST | `connect/whatsapp` | WhatsApp\ClientLinkController@connect | throttle:10,1,client-link-connect | 501 | لم يُنقل في هذه الجولة (ضيق الوقت)؛ ClientLinkController يحوي إشاراتٍ إلى Meta ولم تُفحص إجراءً إجراءً |
| POST | `connect/whatsapp/register` | WhatsApp\ClientLinkController@register | throttle:5,10,client-link-register | 501 | لم يُنقل في هذه الجولة (ضيق الوقت)؛ ClientLinkController يحوي إشاراتٍ إلى Meta ولم تُفحص إجراءً إجراءً |
| GET | `connect/whatsapp/{token}` | WhatsApp\ClientLinkController@open | throttle:30,1,client-link-open | 501 | لم يُنقل في هذه الجولة (ضيق الوقت)؛ ClientLinkController يحوي إشاراتٍ إلى Meta ولم تُفحص إجراءً إجراءً |

## إعدادات التاجر (admin/integrations)

| الطريقة | المسار | الإجراء | الوسائط | الحالة | السبب |
|---|---|---|---|---|---|
| POST | `admin/integrations/connect/{tool}` | Admin\IntegrationsController@connect |  | 501 | لم يُنقل في هذه الجولة (ضيق الوقت). الاسم يوحي بصلةٍ بـMeta لكن المتحكّم لم يُفحص إجراءً إجراءً للجزم بوجود نداء حيّ — يُفحص عند النقل |
| GET | `admin/integrations/instagram` | Admin\InstagramController@show |  | 501 | لم يُنقل في هذه الجولة (ضيق الوقت) |
| GET | `admin/integrations/instagram/automations` | Admin\InstagramAutomationsController@index |  | 501 | لم يُنقل في هذه الجولة (ضيق الوقت) |
| POST | `admin/integrations/instagram/automations` | Admin\InstagramAutomationsController@store | throttle:30,1,instagram-automations | 501 | لم يُنقل في هذه الجولة (ضيق الوقت) |
| GET | `admin/integrations/instagram/automations/posts` | Admin\InstagramAutomationsController@posts | throttle:30,1,instagram-automations | 501 | لم يُنقل في هذه الجولة (ضيق الوقت) |
| PUT | `admin/integrations/instagram/automations/{automation}` | Admin\InstagramAutomationsController@update | throttle:60,1,instagram-automations | 501 | لم يُنقل في هذه الجولة (ضيق الوقت) |
| DELETE | `admin/integrations/instagram/automations/{automation}` | Admin\InstagramAutomationsController@destroy |  | 501 | لم يُنقل في هذه الجولة (ضيق الوقت) |
| POST | `admin/integrations/instagram/automations/{automation}/status` | Admin\InstagramAutomationsController@status | throttle:60,1,instagram-automations | 501 | لم يُنقل في هذه الجولة (ضيق الوقت) |
| GET | `admin/integrations/instagram/callback` | Admin\InstagramController@callback | throttle:10,1,instagram-link | 501 | لم يُنقل في هذه الجولة (ضيق الوقت). الاسم يوحي بصلةٍ بـMeta لكن المتحكّم لم يُفحص إجراءً إجراءً للجزم بوجود نداء حيّ — يُفحص عند النقل |
| POST | `admin/integrations/instagram/connect` | Admin\InstagramController@connect | throttle:10,1,instagram-link | 501 | لم يُنقل في هذه الجولة (ضيق الوقت). الاسم يوحي بصلةٍ بـMeta لكن المتحكّم لم يُفحص إجراءً إجراءً للجزم بوجود نداء حيّ — يُفحص عند النقل |
| POST | `admin/integrations/instagram/disconnect` | Admin\InstagramController@disconnect |  | 501 | لم يُنقل في هذه الجولة (ضيق الوقت). الاسم يوحي بصلةٍ بـMeta لكن المتحكّم لم يُفحص إجراءً إجراءً للجزم بوجود نداء حيّ — يُفحص عند النقل |
| GET | `admin/integrations/whatsapp` | Admin\IntegrationsController@whatsapp |  | 501 | لم يُنقل في هذه الجولة (ضيق الوقت) |
| GET | `admin/integrations/whatsapp-business` | Admin\WhatsAppBusinessController@show |  | 501 | لم يُنقل في هذه الجولة (ضيق الوقت) |
| POST | `admin/integrations/whatsapp/auto-reply` | Admin\WhatsAppOnboardingController@autoReply |  | 501 | لم يُنقل في هذه الجولة (ضيق الوقت) |
| GET | `admin/integrations/whatsapp/automations` | Admin\WhatsAppAutomationsController@index |  | 501 | لم يُنقل في هذه الجولة (ضيق الوقت) |
| POST | `admin/integrations/whatsapp/automations` | Admin\WhatsAppAutomationsController@store | throttle:30,1,whatsapp-automations | 501 | لم يُنقل في هذه الجولة (ضيق الوقت) |
| PUT | `admin/integrations/whatsapp/automations/{automation}` | Admin\WhatsAppAutomationsController@update | throttle:60,1,whatsapp-automations | 501 | لم يُنقل في هذه الجولة (ضيق الوقت) |
| DELETE | `admin/integrations/whatsapp/automations/{automation}` | Admin\WhatsAppAutomationsController@destroy |  | 501 | لم يُنقل في هذه الجولة (ضيق الوقت) |
| POST | `admin/integrations/whatsapp/automations/{automation}/status` | Admin\WhatsAppAutomationsController@status | throttle:60,1,whatsapp-automations | 501 | لم يُنقل في هذه الجولة (ضيق الوقت) |
| POST | `admin/integrations/whatsapp/billing/request` | Admin\WhatsAppOnboardingController@billingRequest | throttle:5,10,whatsapp-billing-request | 501 | لم يُنقل في هذه الجولة (ضيق الوقت). الاسم يوحي بصلةٍ بـMeta لكن المتحكّم لم يُفحص إجراءً إجراءً للجزم بوجود نداء حيّ — يُفحص عند النقل |
| POST | `admin/integrations/whatsapp/billing/retry` | Admin\WhatsAppOnboardingController@billingRetry | throttle:5,10,whatsapp-billing-retry | 501 | لم يُنقل في هذه الجولة (ضيق الوقت). الاسم يوحي بصلةٍ بـMeta لكن المتحكّم لم يُفحص إجراءً إجراءً للجزم بوجود نداء حيّ — يُفحص عند النقل |
| POST | `admin/integrations/whatsapp/connect` | Admin\WhatsAppController@connect |  | 501 | لم يُنقل في هذه الجولة (ضيق الوقت). الاسم يوحي بصلةٍ بـMeta لكن المتحكّم لم يُفحص إجراءً إجراءً للجزم بوجود نداء حيّ — يُفحص عند النقل |
| DELETE | `admin/integrations/whatsapp/connect` | Admin\WhatsAppController@disconnect |  | 501 | لم يُنقل في هذه الجولة (ضيق الوقت). الاسم يوحي بصلةٍ بـMeta لكن المتحكّم لم يُفحص إجراءً إجراءً للجزم بوجود نداء حيّ — يُفحص عند النقل |
| POST | `admin/integrations/whatsapp/embedded-signup/callback` | Admin\WhatsAppOnboardingController@callback | throttle:10,1 | 501 | لم يُنقل في هذه الجولة (ضيق الوقت). الاسم يوحي بصلةٍ بـMeta لكن المتحكّم لم يُفحص إجراءً إجراءً للجزم بوجود نداء حيّ — يُفحص عند النقل |
| POST | `admin/integrations/whatsapp/guided-orders` | Admin\WhatsAppOnboardingController@guidedOrders |  | 501 | لم يُنقل في هذه الجولة (ضيق الوقت) |
| POST | `admin/integrations/whatsapp/mode` | Admin\WhatsAppController@mode |  | 501 | لم يُنقل في هذه الجولة (ضيق الوقت) |
| POST | `admin/integrations/whatsapp/numbers` | Admin\WhatsAppController@numbers |  | 501 | لم يُنقل في هذه الجولة (ضيق الوقت). الاسم يوحي بصلةٍ بـMeta لكن المتحكّم لم يُفحص إجراءً إجراءً للجزم بوجود نداء حيّ — يُفحص عند النقل |
| POST | `admin/integrations/whatsapp/packs` | Admin\WhatsAppController@requestPack | throttle:5,60 | 501 | لم يُنقل في هذه الجولة (ضيق الوقت). الاسم يوحي بصلةٍ بـMeta لكن المتحكّم لم يُفحص إجراءً إجراءً للجزم بوجود نداء حيّ — يُفحص عند النقل |
| POST | `admin/integrations/whatsapp/register` | Admin\WhatsAppOnboardingController@register | throttle:5,10,whatsapp-register | 501 | لم يُنقل في هذه الجولة (ضيق الوقت). الاسم يوحي بصلةٍ بـMeta لكن المتحكّم لم يُفحص إجراءً إجراءً للجزم بوجود نداء حيّ — يُفحص عند النقل |
| POST | `admin/integrations/whatsapp/test` | Admin\WhatsAppOnboardingController@test | throttle:20,1 | 501 | لم يُنقل في هذه الجولة (ضيق الوقت). الاسم يوحي بصلةٍ بـMeta لكن المتحكّم لم يُفحص إجراءً إجراءً للجزم بوجود نداء حيّ — يُفحص عند النقل |

## تسويق واتساب (مؤجَّل: إرسال جماعيّ)

| الطريقة | المسار | الإجراء | الوسائط | الحالة | السبب |
|---|---|---|---|---|---|
| GET | `admin/marketing/whatsapp` | Admin\Marketing\MarketingController@whatsapp |  | deferred | مرتبط بالحملات الجماعيّة — مستثنى بقرار النطاق |
| POST | `admin/marketing/whatsapp` | Admin\Marketing\MarketingController@saveWhatsapp |  | deferred | مرتبط بالحملات الجماعيّة — مستثنى بقرار النطاق |
| GET | `admin/marketing/whatsapp/campaigns` | Admin\WhatsAppCampaignsController@index |  | deferred | حملات تسويق جماعيّة: مستثناة بقرار النطاق (إرسال جماعيّ) |
| POST | `admin/marketing/whatsapp/campaigns` | Admin\WhatsAppCampaignsController@store | throttle:10,1,whatsapp-campaigns | deferred | حملات تسويق جماعيّة: مستثناة بقرار النطاق (إرسال جماعيّ) |
| POST | `admin/marketing/whatsapp/campaigns/optouts` | Admin\WhatsAppCampaignsController@optOut | throttle:30,1,whatsapp-campaigns | deferred | حملات تسويق جماعيّة: مستثناة بقرار النطاق (إرسال جماعيّ) |
| POST | `admin/marketing/whatsapp/campaigns/preview` | Admin\WhatsAppCampaignsController@preview | throttle:60,1,whatsapp-campaigns-preview | deferred | حملات تسويق جماعيّة: مستثناة بقرار النطاق (إرسال جماعيّ) |
| POST | `admin/marketing/whatsapp/campaigns/templates` | Admin\WhatsAppCampaignsController@storeTemplate | throttle:10,1,whatsapp-campaigns | deferred | حملات تسويق جماعيّة: مستثناة بقرار النطاق (إرسال جماعيّ) |
| POST | `admin/marketing/whatsapp/campaigns/templates/sync` | Admin\WhatsAppCampaignsController@syncTemplates | throttle:10,1,whatsapp-campaigns | deferred | حملات تسويق جماعيّة: مستثناة بقرار النطاق (إرسال جماعيّ) |
| DELETE | `admin/marketing/whatsapp/campaigns/templates/{template}` | Admin\WhatsAppCampaignsController@destroyTemplate |  | deferred | حملات تسويق جماعيّة: مستثناة بقرار النطاق (إرسال جماعيّ) |
| POST | `admin/marketing/whatsapp/campaigns/{campaign}/cancel` | Admin\WhatsAppCampaignsController@cancel |  | deferred | حملات تسويق جماعيّة: مستثناة بقرار النطاق (إرسال جماعيّ) |
| POST | `admin/marketing/whatsapp/campaigns/{campaign}/pause` | Admin\WhatsAppCampaignsController@pause |  | deferred | حملات تسويق جماعيّة: مستثناة بقرار النطاق (إرسال جماعيّ) |
| POST | `admin/marketing/whatsapp/campaigns/{campaign}/resume` | Admin\WhatsAppCampaignsController@resume |  | deferred | حملات تسويق جماعيّة: مستثناة بقرار النطاق (إرسال جماعيّ) |
| GET | `admin/marketing/whatsapp/log` | Admin\WhatsAppController@log |  | deferred | مرتبط بالحملات الجماعيّة — مستثنى بقرار النطاق |

## متفرّقات

| الطريقة | المسار | الإجراء | الوسائط | الحالة | السبب |
|---|---|---|---|---|---|
| POST | `admin/customer-invoices/{id}/whatsapp-send` | Admin\CustomerInvoiceController@sendWhatsApp | throttle:20,1,customer-invoice-whatsapp | deferred | إرسال واتساب عبر الطابور (SendWhatsAppMessage) — الطابور لـLaravel |
| POST | `admin/employees/whatsapp-inbox` | Admin\EmployeeController@inboxAccess |  | 501 | لم يُنقل في هذه الجولة (ضيق الوقت) |

## الإجماليّ

501: 37 · deferred: 14 · partial501: 18 · المجموع 69
