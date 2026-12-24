# T11 — جدول مسارات واتساب والإشعارات (مولَّد من `route:list` على Laravel المرجعيّ)

الحالة: **complete** = مقارنةٌ كاملة (ردٌّ وكلّ صفّ) · **partial501** = منقولٌ مع حالاتٍ تردّ 501 موثَّقة السبب (لا يُحتسب مكتملًا) · **501** = غير منقول · **deferred** = مؤجَّل بقرار النطاق. `super-admin/*` و`webhooks/paymob` خارج هذا المسار.


## صندوق المحادثات (admin/whatsapp-inbox)

| الطريقة | المسار | الإجراء | الوسائط | الحالة | السبب |
|---|---|---|---|---|---|
| GET | `admin/whatsapp-inbox` | Admin\WhatsAppInboxController@index | may:whatsapp.inbox.view | complete | 49 سيناريو · 310 طلب صفحة |
| GET | `admin/whatsapp-inbox/attachments/{attachment}` | Admin\WhatsAppInboxController@attachment | may:whatsapp.inbox.view | complete | 20 سيناريو · 34 طلب صفحة |
| GET | `admin/whatsapp-inbox/from/{message}` | Admin\WhatsAppInboxController@open | may:whatsapp.inbox.view | complete | 25 سيناريو · 8 طلب صفحة |
| GET | `admin/whatsapp-inbox/poll` | Admin\WhatsAppInboxController@poll | may:whatsapp.inbox.view,throttle:60,1,whatsapp-inbox-poll | complete | 23 سيناريو · 56 طلب صفحة |
| POST | `admin/whatsapp-inbox/{chat}/follow-up` | Admin\WhatsAppInboxController@followUp | may:whatsapp.inbox.view,may:whatsapp.inbox.reply,throttle:10,1,whatsapp-inbox-follow-up | complete | 30 سيناريو |
| GET | `admin/whatsapp-inbox/{chat}/older` | Admin\WhatsAppInboxController@older | may:whatsapp.inbox.view | complete | 20 سيناريو · 28 طلب صفحة |
| POST | `admin/whatsapp-inbox/{chat}/order/close` | Admin\WhatsAppInboxController@closeOrder | may:whatsapp.inbox.view,may:whatsapp.inbox.reply | complete | 28 سيناريو · منها تزامن |
| POST | `admin/whatsapp-inbox/{chat}/order/resend-link` | Admin\WhatsAppInboxController@resendOrderLink | may:whatsapp.inbox.view,may:whatsapp.inbox.reply,throttle:10,1,whatsapp-order-resend | partial501 | مطابقٌ (6 سيناريوهات)، لكنّه يُصدر فاتورةً وقيدًا (`WhatsAppOrderCheckout::issue`) — موقوفٌ على جواب المنسّق (PROGRESS §7) |
| POST | `admin/whatsapp-inbox/{chat}/order/resend-paid` | Admin\WhatsAppInboxController@resendOrderPaid | may:whatsapp.inbox.view,may:whatsapp.inbox.reply,throttle:10,1,whatsapp-order-resend | complete | 29 سيناريو |
| POST | `admin/whatsapp-inbox/{chat}/order/take-over` | Admin\WhatsAppInboxController@takeOverOrder | may:whatsapp.inbox.view,may:whatsapp.inbox.reply | complete | 27 سيناريو · منها تزامن |
| POST | `admin/whatsapp-inbox/{chat}/reply` | Admin\WhatsAppInboxController@reply | may:whatsapp.inbox.view,may:whatsapp.inbox.reply,throttle:30,1,whatsapp-inbox-reply | complete | 71 سيناريو · منها تزامن |

## الإشعارات الواردة (webhooks)

| الطريقة | المسار | الإجراء | الوسائط | الحالة | السبب |
|---|---|---|---|---|---|
| GET | `instagram/deletion/{code}` | Instagram\WebhookController@status | throttle:30,1,instagram-meta | complete | 3 سيناريو |
| GET | `webhooks/instagram` | Instagram\WebhookController@verify |  | complete | 5 سيناريو |
| POST | `webhooks/instagram` | Instagram\WebhookController@handle |  | complete | 31 سيناريو · منها تزامن |
| POST | `webhooks/instagram/deauthorize` | Instagram\WebhookController@deauthorize | throttle:30,1,instagram-meta | complete | 16 سيناريو |
| POST | `webhooks/instagram/deletion` | Instagram\WebhookController@deletion | throttle:30,1,instagram-meta | complete | 19 سيناريو |
| GET | `webhooks/whatsapp` | WhatsApp\WebhookController@verify |  | complete | 5 سيناريو |
| POST | `webhooks/whatsapp` | WhatsApp\WebhookController@handle |  | complete | 395 سيناريو · منها تزامن |
| GET | `webhooks/whatsapp/m/{key}` | WhatsApp\WebhookController@verifyOwn |  | complete | 5 سيناريو |
| POST | `webhooks/whatsapp/m/{key}` | WhatsApp\WebhookController@handleOwn |  | complete | 14 سيناريو |

## ربط العميل (connect/whatsapp)

| الطريقة | المسار | الإجراء | الوسائط | الحالة | السبب |
|---|---|---|---|---|---|
| GET | `connect/whatsapp` | WhatsApp\ClientLinkController@show | throttle:60,1,client-link-page | complete | 20 سيناريو |
| POST | `connect/whatsapp` | WhatsApp\ClientLinkController@connect | throttle:10,1,client-link-connect | complete | 20 سيناريو · منها تزامن |
| POST | `connect/whatsapp/register` | WhatsApp\ClientLinkController@register | throttle:5,10,client-link-register | complete | 2 سيناريو |
| GET | `connect/whatsapp/{token}` | WhatsApp\ClientLinkController@open | throttle:30,1,client-link-open | complete | 18 سيناريو |

## إعدادات التاجر (admin/integrations)

| الطريقة | المسار | الإجراء | الوسائط | الحالة | السبب |
|---|---|---|---|---|---|
| POST | `admin/integrations/connect/{tool}` | Admin\IntegrationsController@connect |  | complete | 4 سيناريو |
| GET | `admin/integrations/instagram` | Admin\InstagramController@show |  | complete | 9 سيناريو · 76 طلب صفحة |
| GET | `admin/integrations/instagram/automations` | Admin\InstagramAutomationsController@index |  | complete | 30 سيناريو · 76 طلب صفحة |
| POST | `admin/integrations/instagram/automations` | Admin\InstagramAutomationsController@store | throttle:30,1,instagram-automations | complete | 8 سيناريو |
| GET | `admin/integrations/instagram/automations/posts` | Admin\InstagramAutomationsController@posts | throttle:30,1,instagram-automations | complete | 5 سيناريو |
| PUT | `admin/integrations/instagram/automations/{automation}` | Admin\InstagramAutomationsController@update | throttle:60,1,instagram-automations | complete | 2 سيناريو |
| DELETE | `admin/integrations/instagram/automations/{automation}` | Admin\InstagramAutomationsController@destroy |  | complete | 3 سيناريو |
| POST | `admin/integrations/instagram/automations/{automation}/status` | Admin\InstagramAutomationsController@status | throttle:60,1,instagram-automations | complete | 4 سيناريو |
| GET | `admin/integrations/instagram/callback` | Admin\InstagramController@callback | throttle:10,1,instagram-link | complete | 13 سيناريو |
| POST | `admin/integrations/instagram/connect` | Admin\InstagramController@connect | throttle:10,1,instagram-link | complete | 4 سيناريو |
| POST | `admin/integrations/instagram/disconnect` | Admin\InstagramController@disconnect |  | complete | 4 سيناريو |
| GET | `admin/integrations/whatsapp` | Admin\IntegrationsController@whatsapp |  | complete | 81 سيناريو · 148 طلب صفحة |
| GET | `admin/integrations/whatsapp-business` | Admin\WhatsAppBusinessController@show |  | complete | 26 سيناريو · 148 طلب صفحة |
| POST | `admin/integrations/whatsapp/auto-reply` | Admin\WhatsAppOnboardingController@autoReply |  | complete | 26 سيناريو |
| GET | `admin/integrations/whatsapp/automations` | Admin\WhatsAppAutomationsController@index |  | complete | 10 سيناريو · 56 طلب صفحة |
| POST | `admin/integrations/whatsapp/automations` | Admin\WhatsAppAutomationsController@store | throttle:30,1,whatsapp-automations | complete | 17 سيناريو · منها تزامن |
| PUT | `admin/integrations/whatsapp/automations/{automation}` | Admin\WhatsAppAutomationsController@update | throttle:60,1,whatsapp-automations | complete | 5 سيناريو |
| DELETE | `admin/integrations/whatsapp/automations/{automation}` | Admin\WhatsAppAutomationsController@destroy |  | complete | 4 سيناريو |
| POST | `admin/integrations/whatsapp/automations/{automation}/status` | Admin\WhatsAppAutomationsController@status | throttle:60,1,whatsapp-automations | complete | 6 سيناريو |
| POST | `admin/integrations/whatsapp/billing/request` | Admin\WhatsAppOnboardingController@billingRequest | throttle:5,10,whatsapp-billing-request | complete | 22 سيناريو · منها تزامن |
| POST | `admin/integrations/whatsapp/billing/retry` | Admin\WhatsAppOnboardingController@billingRetry | throttle:5,10,whatsapp-billing-retry | complete | 12 سيناريو |
| POST | `admin/integrations/whatsapp/connect` | Admin\WhatsAppController@connect |  | complete | 56 سيناريو |
| DELETE | `admin/integrations/whatsapp/connect` | Admin\WhatsAppController@disconnect |  | complete | 4 سيناريو |
| POST | `admin/integrations/whatsapp/embedded-signup/callback` | Admin\WhatsAppOnboardingController@callback | throttle:10,1 | complete | 59 سيناريو · منها تزامن |
| POST | `admin/integrations/whatsapp/guided-orders` | Admin\WhatsAppOnboardingController@guidedOrders |  | complete | 4 سيناريو |
| POST | `admin/integrations/whatsapp/mode` | Admin\WhatsAppController@mode |  | complete | 11 سيناريو |
| POST | `admin/integrations/whatsapp/numbers` | Admin\WhatsAppController@numbers |  | complete | 6 سيناريو |
| POST | `admin/integrations/whatsapp/packs` | Admin\WhatsAppController@requestPack | throttle:5,60 | complete | 3 سيناريو |
| POST | `admin/integrations/whatsapp/register` | Admin\WhatsAppOnboardingController@register | throttle:5,10,whatsapp-register | complete | 5 سيناريو |
| POST | `admin/integrations/whatsapp/test` | Admin\WhatsAppOnboardingController@test | throttle:20,1 | complete | 67 سيناريو |

## تسويق واتساب (مؤجَّل: إرسال جماعيّ)

| الطريقة | المسار | الإجراء | الوسائط | الحالة | السبب |
|---|---|---|---|---|---|
| GET | `admin/marketing/whatsapp` | Admin\Marketing\MarketingController@whatsapp |  | deferred | سجّله C9، وحكمُه في PROGRESS-C9.md — لم أقسه ولا أعدّه |
| POST | `admin/marketing/whatsapp` | Admin\Marketing\MarketingController@saveWhatsapp |  | deferred | سجّله C9، وحكمُه في PROGRESS-C9.md — لم أقسه ولا أعدّه |
| GET | `admin/marketing/whatsapp/campaigns` | Admin\WhatsAppCampaignsController@index |  | deferred | سجّله C9، وحكمُه في PROGRESS-C9.md — لم أقسه ولا أعدّه |
| POST | `admin/marketing/whatsapp/campaigns` | Admin\WhatsAppCampaignsController@store | throttle:10,1,whatsapp-campaigns | deferred | سجّله C9، وحكمُه في PROGRESS-C9.md — لم أقسه ولا أعدّه |
| POST | `admin/marketing/whatsapp/campaigns/optouts` | Admin\WhatsAppCampaignsController@optOut | throttle:30,1,whatsapp-campaigns | deferred | سجّله C9، وحكمُه في PROGRESS-C9.md — لم أقسه ولا أعدّه |
| POST | `admin/marketing/whatsapp/campaigns/preview` | Admin\WhatsAppCampaignsController@preview | throttle:60,1,whatsapp-campaigns-preview | deferred | سجّله C9، وحكمُه في PROGRESS-C9.md — لم أقسه ولا أعدّه |
| POST | `admin/marketing/whatsapp/campaigns/templates` | Admin\WhatsAppCampaignsController@storeTemplate | throttle:10,1,whatsapp-campaigns | deferred | سجّله C9، وحكمُه في PROGRESS-C9.md — لم أقسه ولا أعدّه |
| POST | `admin/marketing/whatsapp/campaigns/templates/sync` | Admin\WhatsAppCampaignsController@syncTemplates | throttle:10,1,whatsapp-campaigns | deferred | سجّله C9، وحكمُه في PROGRESS-C9.md — لم أقسه ولا أعدّه |
| DELETE | `admin/marketing/whatsapp/campaigns/templates/{template}` | Admin\WhatsAppCampaignsController@destroyTemplate |  | deferred | سجّله C9، وحكمُه في PROGRESS-C9.md — لم أقسه ولا أعدّه |
| POST | `admin/marketing/whatsapp/campaigns/{campaign}/cancel` | Admin\WhatsAppCampaignsController@cancel |  | deferred | سجّله C9، وحكمُه في PROGRESS-C9.md — لم أقسه ولا أعدّه |
| POST | `admin/marketing/whatsapp/campaigns/{campaign}/pause` | Admin\WhatsAppCampaignsController@pause |  | deferred | سجّله C9، وحكمُه في PROGRESS-C9.md — لم أقسه ولا أعدّه |
| POST | `admin/marketing/whatsapp/campaigns/{campaign}/resume` | Admin\WhatsAppCampaignsController@resume |  | deferred | سجّله C9، وحكمُه في PROGRESS-C9.md — لم أقسه ولا أعدّه |
| GET | `admin/marketing/whatsapp/log` | Admin\WhatsAppController@log |  | deferred | سجّله C9، وحكمُه في PROGRESS-C9.md — لم أقسه ولا أعدّه |

## متفرّقات

| الطريقة | المسار | الإجراء | الوسائط | الحالة | السبب |
|---|---|---|---|---|---|
| POST | `admin/customer-invoices/{id}/whatsapp-send` | Admin\CustomerInvoiceController@sendWhatsApp | throttle:20,1,customer-invoice-whatsapp | deferred | سجّله C6، وحكمُه في PROGRESS-C6.md — لم أقسه ولا أعدّه |
| POST | `admin/employees/whatsapp-inbox` | Admin\EmployeeController@inboxAccess |  | deferred | سجّله C4، وحكمُه في PROGRESS-C4.md — لم أقسه ولا أعدّه |

## الإجماليّ

complete: 53 · deferred: 15 · partial501: 1 · المجموع 69


> **419 لعميل JSON:** زال التحفّظ — مساراتُ C16 تمرّ بسلسلة C4 (`server/app/settings/http.ts`) فتردّ `{"message":"CSRF token mismatch."}` كـLaravel (مقارَن: سيناريو «inbox بلا CSRF لعميل JSON»). و`deferred` هنا: مسارٌ يملكه عاملٌ آخر وحكمُه في PROGRESS خاصّته.
