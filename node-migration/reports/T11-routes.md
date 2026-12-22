# T11 — جدول مسارات واتساب والإشعارات (مولَّد من `route:list` على Laravel المرجعيّ)

الحالة: **complete** = مقارنةٌ كاملة (ردٌّ وكلّ صفّ) · **partial501** = منقولٌ مع حالاتٍ تردّ 501 موثَّقة السبب (لا يُحتسب مكتملًا) · **501** = غير منقول · **deferred** = مؤجَّل بقرار النطاق. `super-admin/*` و`webhooks/paymob` خارج هذا المسار.


## صندوق المحادثات (admin/whatsapp-inbox)

| الطريقة | المسار | الإجراء | الوسائط | الحالة | السبب |
|---|---|---|---|---|---|
| GET | `admin/whatsapp-inbox` | Admin\WhatsAppInboxController@index | may:whatsapp.inbox.view | 501 | لم يُنقل بعدُ |
| GET | `admin/whatsapp-inbox/attachments/{attachment}` | Admin\WhatsAppInboxController@attachment | may:whatsapp.inbox.view | 501 | لم يُنقل بعدُ |
| GET | `admin/whatsapp-inbox/from/{message}` | Admin\WhatsAppInboxController@open | may:whatsapp.inbox.view | 501 | لم يُنقل بعدُ |
| GET | `admin/whatsapp-inbox/poll` | Admin\WhatsAppInboxController@poll | may:whatsapp.inbox.view,throttle:60,1,whatsapp-inbox-poll | 501 | لم يُنقل بعدُ |
| POST | `admin/whatsapp-inbox/{chat}/follow-up` | Admin\WhatsAppInboxController@followUp | may:whatsapp.inbox.view,may:whatsapp.inbox.reply,throttle:10,1,whatsapp-inbox-follow-up | 501 | لم يُنقل بعدُ |
| GET | `admin/whatsapp-inbox/{chat}/older` | Admin\WhatsAppInboxController@older | may:whatsapp.inbox.view | 501 | لم يُنقل بعدُ |
| POST | `admin/whatsapp-inbox/{chat}/order/close` | Admin\WhatsAppInboxController@closeOrder | may:whatsapp.inbox.view,may:whatsapp.inbox.reply | 501 | لم يُنقل بعدُ |
| POST | `admin/whatsapp-inbox/{chat}/order/resend-link` | Admin\WhatsAppInboxController@resendOrderLink | may:whatsapp.inbox.view,may:whatsapp.inbox.reply,throttle:10,1,whatsapp-order-resend | 501 | لم يُنقل بعدُ |
| POST | `admin/whatsapp-inbox/{chat}/order/resend-paid` | Admin\WhatsAppInboxController@resendOrderPaid | may:whatsapp.inbox.view,may:whatsapp.inbox.reply,throttle:10,1,whatsapp-order-resend | 501 | لم يُنقل بعدُ |
| POST | `admin/whatsapp-inbox/{chat}/order/take-over` | Admin\WhatsAppInboxController@takeOverOrder | may:whatsapp.inbox.view,may:whatsapp.inbox.reply | 501 | لم يُنقل بعدُ |
| POST | `admin/whatsapp-inbox/{chat}/reply` | Admin\WhatsAppInboxController@reply | may:whatsapp.inbox.view,may:whatsapp.inbox.reply,throttle:30,1,whatsapp-inbox-reply | 501 | لم يُنقل بعدُ |

## الإشعارات الواردة (webhooks)

| الطريقة | المسار | الإجراء | الوسائط | الحالة | السبب |
|---|---|---|---|---|---|
| GET | `instagram/deletion/{code}` | Instagram\WebhookController@status | throttle:30,1,instagram-meta | 501 | لم يُنقل بعدُ |
| GET | `webhooks/instagram` | Instagram\WebhookController@verify |  | 501 | لم يُنقل بعدُ |
| POST | `webhooks/instagram` | Instagram\WebhookController@handle |  | 501 | لم يُنقل بعدُ |
| POST | `webhooks/instagram/deauthorize` | Instagram\WebhookController@deauthorize | throttle:30,1,instagram-meta | 501 | لم يُنقل بعدُ |
| POST | `webhooks/instagram/deletion` | Instagram\WebhookController@deletion | throttle:30,1,instagram-meta | 501 | لم يُنقل بعدُ |
| GET | `webhooks/whatsapp` | WhatsApp\WebhookController@verify |  | 501 | لم يُنقل بعدُ |
| POST | `webhooks/whatsapp` | WhatsApp\WebhookController@handle |  | 501 | لم يُنقل بعدُ |
| GET | `webhooks/whatsapp/m/{key}` | WhatsApp\WebhookController@verifyOwn |  | 501 | لم يُنقل بعدُ |
| POST | `webhooks/whatsapp/m/{key}` | WhatsApp\WebhookController@handleOwn |  | 501 | لم يُنقل بعدُ |

## ربط العميل (connect/whatsapp)

| الطريقة | المسار | الإجراء | الوسائط | الحالة | السبب |
|---|---|---|---|---|---|
| GET | `connect/whatsapp` | WhatsApp\ClientLinkController@show | throttle:60,1,client-link-page | 501 | لم يُنقل بعدُ |
| POST | `connect/whatsapp` | WhatsApp\ClientLinkController@connect | throttle:10,1,client-link-connect | 501 | لم يُنقل بعدُ |
| POST | `connect/whatsapp/register` | WhatsApp\ClientLinkController@register | throttle:5,10,client-link-register | 501 | لم يُنقل بعدُ |
| GET | `connect/whatsapp/{token}` | WhatsApp\ClientLinkController@open | throttle:30,1,client-link-open | 501 | لم يُنقل بعدُ |

## إعدادات التاجر (admin/integrations)

| الطريقة | المسار | الإجراء | الوسائط | الحالة | السبب |
|---|---|---|---|---|---|
| POST | `admin/integrations/connect/{tool}` | Admin\IntegrationsController@connect |  | 501 | لم يُنقل بعدُ |
| GET | `admin/integrations/instagram` | Admin\InstagramController@show |  | 501 | لم يُنقل بعدُ |
| GET | `admin/integrations/instagram/automations` | Admin\InstagramAutomationsController@index |  | 501 | لم يُنقل بعدُ |
| POST | `admin/integrations/instagram/automations` | Admin\InstagramAutomationsController@store | throttle:30,1,instagram-automations | 501 | لم يُنقل بعدُ |
| GET | `admin/integrations/instagram/automations/posts` | Admin\InstagramAutomationsController@posts | throttle:30,1,instagram-automations | 501 | لم يُنقل بعدُ |
| PUT | `admin/integrations/instagram/automations/{automation}` | Admin\InstagramAutomationsController@update | throttle:60,1,instagram-automations | 501 | لم يُنقل بعدُ |
| DELETE | `admin/integrations/instagram/automations/{automation}` | Admin\InstagramAutomationsController@destroy |  | 501 | لم يُنقل بعدُ |
| POST | `admin/integrations/instagram/automations/{automation}/status` | Admin\InstagramAutomationsController@status | throttle:60,1,instagram-automations | 501 | لم يُنقل بعدُ |
| GET | `admin/integrations/instagram/callback` | Admin\InstagramController@callback | throttle:10,1,instagram-link | 501 | لم يُنقل بعدُ |
| POST | `admin/integrations/instagram/connect` | Admin\InstagramController@connect | throttle:10,1,instagram-link | 501 | لم يُنقل بعدُ |
| POST | `admin/integrations/instagram/disconnect` | Admin\InstagramController@disconnect |  | 501 | لم يُنقل بعدُ |
| GET | `admin/integrations/whatsapp` | Admin\IntegrationsController@whatsapp |  | 501 | لم يُنقل بعدُ |
| GET | `admin/integrations/whatsapp-business` | Admin\WhatsAppBusinessController@show |  | 501 | لم يُنقل بعدُ |
| POST | `admin/integrations/whatsapp/auto-reply` | Admin\WhatsAppOnboardingController@autoReply |  | 501 | لم يُنقل بعدُ |
| GET | `admin/integrations/whatsapp/automations` | Admin\WhatsAppAutomationsController@index |  | 501 | لم يُنقل بعدُ |
| POST | `admin/integrations/whatsapp/automations` | Admin\WhatsAppAutomationsController@store | throttle:30,1,whatsapp-automations | 501 | لم يُنقل بعدُ |
| PUT | `admin/integrations/whatsapp/automations/{automation}` | Admin\WhatsAppAutomationsController@update | throttle:60,1,whatsapp-automations | 501 | لم يُنقل بعدُ |
| DELETE | `admin/integrations/whatsapp/automations/{automation}` | Admin\WhatsAppAutomationsController@destroy |  | 501 | لم يُنقل بعدُ |
| POST | `admin/integrations/whatsapp/automations/{automation}/status` | Admin\WhatsAppAutomationsController@status | throttle:60,1,whatsapp-automations | 501 | لم يُنقل بعدُ |
| POST | `admin/integrations/whatsapp/billing/request` | Admin\WhatsAppOnboardingController@billingRequest | throttle:5,10,whatsapp-billing-request | 501 | لم يُنقل بعدُ |
| POST | `admin/integrations/whatsapp/billing/retry` | Admin\WhatsAppOnboardingController@billingRetry | throttle:5,10,whatsapp-billing-retry | 501 | لم يُنقل بعدُ |
| POST | `admin/integrations/whatsapp/connect` | Admin\WhatsAppController@connect |  | 501 | لم يُنقل بعدُ |
| DELETE | `admin/integrations/whatsapp/connect` | Admin\WhatsAppController@disconnect |  | 501 | لم يُنقل بعدُ |
| POST | `admin/integrations/whatsapp/embedded-signup/callback` | Admin\WhatsAppOnboardingController@callback | throttle:10,1 | 501 | لم يُنقل بعدُ |
| POST | `admin/integrations/whatsapp/guided-orders` | Admin\WhatsAppOnboardingController@guidedOrders |  | 501 | لم يُنقل بعدُ |
| POST | `admin/integrations/whatsapp/mode` | Admin\WhatsAppController@mode |  | 501 | لم يُنقل بعدُ |
| POST | `admin/integrations/whatsapp/numbers` | Admin\WhatsAppController@numbers |  | 501 | لم يُنقل بعدُ |
| POST | `admin/integrations/whatsapp/packs` | Admin\WhatsAppController@requestPack | throttle:5,60 | 501 | لم يُنقل بعدُ |
| POST | `admin/integrations/whatsapp/register` | Admin\WhatsAppOnboardingController@register | throttle:5,10,whatsapp-register | 501 | لم يُنقل بعدُ |
| POST | `admin/integrations/whatsapp/test` | Admin\WhatsAppOnboardingController@test | throttle:20,1 | 501 | لم يُنقل بعدُ |

## تسويق واتساب (مؤجَّل: إرسال جماعيّ)

| الطريقة | المسار | الإجراء | الوسائط | الحالة | السبب |
|---|---|---|---|---|---|
| GET | `admin/marketing/whatsapp` | Admin\Marketing\MarketingController@whatsapp |  | 501 | لم يُنقل بعدُ |
| POST | `admin/marketing/whatsapp` | Admin\Marketing\MarketingController@saveWhatsapp |  | 501 | لم يُنقل بعدُ |
| GET | `admin/marketing/whatsapp/campaigns` | Admin\WhatsAppCampaignsController@index |  | 501 | لم يُنقل بعدُ |
| POST | `admin/marketing/whatsapp/campaigns` | Admin\WhatsAppCampaignsController@store | throttle:10,1,whatsapp-campaigns | 501 | لم يُنقل بعدُ |
| POST | `admin/marketing/whatsapp/campaigns/optouts` | Admin\WhatsAppCampaignsController@optOut | throttle:30,1,whatsapp-campaigns | 501 | لم يُنقل بعدُ |
| POST | `admin/marketing/whatsapp/campaigns/preview` | Admin\WhatsAppCampaignsController@preview | throttle:60,1,whatsapp-campaigns-preview | 501 | لم يُنقل بعدُ |
| POST | `admin/marketing/whatsapp/campaigns/templates` | Admin\WhatsAppCampaignsController@storeTemplate | throttle:10,1,whatsapp-campaigns | 501 | لم يُنقل بعدُ |
| POST | `admin/marketing/whatsapp/campaigns/templates/sync` | Admin\WhatsAppCampaignsController@syncTemplates | throttle:10,1,whatsapp-campaigns | 501 | لم يُنقل بعدُ |
| DELETE | `admin/marketing/whatsapp/campaigns/templates/{template}` | Admin\WhatsAppCampaignsController@destroyTemplate |  | 501 | لم يُنقل بعدُ |
| POST | `admin/marketing/whatsapp/campaigns/{campaign}/cancel` | Admin\WhatsAppCampaignsController@cancel |  | 501 | لم يُنقل بعدُ |
| POST | `admin/marketing/whatsapp/campaigns/{campaign}/pause` | Admin\WhatsAppCampaignsController@pause |  | 501 | لم يُنقل بعدُ |
| POST | `admin/marketing/whatsapp/campaigns/{campaign}/resume` | Admin\WhatsAppCampaignsController@resume |  | 501 | لم يُنقل بعدُ |
| GET | `admin/marketing/whatsapp/log` | Admin\WhatsAppController@log |  | 501 | لم يُنقل بعدُ |

## متفرّقات

| الطريقة | المسار | الإجراء | الوسائط | الحالة | السبب |
|---|---|---|---|---|---|
| POST | `admin/customer-invoices/{id}/whatsapp-send` | Admin\CustomerInvoiceController@sendWhatsApp | throttle:20,1,customer-invoice-whatsapp | 501 | لم يُنقل بعدُ |
| POST | `admin/employees/whatsapp-inbox` | Admin\EmployeeController@inboxAccess |  | 501 | لم يُنقل بعدُ |

## الإجماليّ

501: 69 · المجموع 69
