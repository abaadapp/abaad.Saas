# T12 — جدول مسارات `super-admin/*` (من Laravel المرجعيّ في الفتحة)

المصدر: `php artisan route:list --json --except-vendor` على `laravel-ref` (c611dfbf7). العدد: **220** صفّ طريقة.


## الملخّص

- not-started/read: 36
- not-started/write-money: 57
- not-started/write-nonfin: 53
- deferred-T9: 24
- deferred-external: 33
- deferred-T5C: 7
- complete: 10
الحالة: `complete` (تكافؤ كامل بلا 501 قابل للوصول) · `ported-501` (منقول مع 501 موثّق) · `deferred-*` (مؤجَّل لمرحلة/سبب) · `not-started`. القرار الحاكم: 501 قابل للوصول ⇒ ليس مكتملًا.

| # | الطريقة | المسار | الاسم | الإجراء | الوسيط | التصنيف | الحالة | ملاحظة |
|--:|---|---|---|---|---|---|---|---|
| 1 | GET | `super-admin/activity` | super-admin.activity.index | ActivityController@superIndex | role:super_admin tenant | read | not-started |  |
| 2 | POST | `super-admin/addon-orders/{id}/approve` | super-admin.addonOrders.approve | SuperAdmin\AddonController@approve | role:super_admin tenant | write-money | not-started |  |
| 3 | POST | `super-admin/addon-orders/{id}/cancel` | super-admin.addonOrders.cancel | SuperAdmin\AddonController@cancelOrder | role:super_admin tenant | write-money | not-started |  |
| 4 | POST | `super-admin/agreements/{id}/link` | super-admin.agreements.link | SuperAdmin\UnifiedAgreementController@relink | role:super_admin tenant | write-money | not-started |  |
| 5 | POST | `super-admin/automations/switch` | super-admin.automations.switch | SuperAdmin\ChannelAutomationsController@switch | role:super_admin tenant | write-nonfin | not-started |  |
| 6 | POST | `super-admin/business-addons/{id}/end` | super-admin.businessAddons.end | SuperAdmin\AddonController@end | role:super_admin tenant | write-money | not-started |  |
| 7 | POST | `super-admin/business-addons/{id}/renew` | super-admin.businessAddons.renew | SuperAdmin\AddonController@renew | role:super_admin tenant | write-money | not-started |  |
| 8 | PUT | `super-admin/business-addons/{id}/renews` | super-admin.businessAddons.renews | SuperAdmin\AddonController@renews | role:super_admin tenant | write-money | not-started |  |
| 9 | GET | `super-admin/businesses` | super-admin.businesses.index | SuperAdmin\BusinessController@index | role:super_admin tenant | read | not-started |  |
| 10 | POST | `super-admin/businesses` | super-admin.businesses.store | SuperAdmin\BusinessController@store | role:super_admin tenant | write-money | not-started |  |
| 11 | GET | `super-admin/businesses/create` | super-admin.businesses.create | SuperAdmin\PageController@businessesCreate | role:super_admin tenant | read | not-started |  |
| 12 | GET | `super-admin/businesses/export-pdf` | super-admin.businesses.exportPdf | PdfController@businessesReport | role:super_admin tenant | deferred-T9 | deferred-T9 |  |
| 13 | GET | `super-admin/businesses/purges` | super-admin.businesses.purges | SuperAdmin\PageController@businessesPurges | role:super_admin tenant | read | not-started |  |
| 14 | GET | `super-admin/businesses/purges/{runId}/download` | super-admin.businesses.purgeDownload | SuperAdmin\BusinessController@purgeDownload | role:super_admin tenant | deferred-T9 | deferred-T9 |  |
| 15 | GET | `super-admin/businesses/self-signups` | super-admin.businesses.self-signups.index | SuperAdmin\SelfSignupController@index | role:super_admin tenant | read | not-started |  |
| 16 | GET | `super-admin/businesses/xlsx` | super-admin.businesses.xlsx | Admin\ReportExportController@businessesXlsx | role:super_admin tenant | deferred-T9 | deferred-T9 |  |
| 17 | POST | `super-admin/businesses/{business}/addendum` | super-admin.businesses.addendum | SuperAdmin\UnifiedAgreementController@addendum | role:super_admin tenant | write-money | not-started |  |
| 18 | GET | `super-admin/businesses/{business}/final-invoice` | super-admin.businesses.final-invoice | SuperAdmin\SubscriptionFileController@invoice | role:super_admin tenant | deferred-T9 | deferred-T9 |  |
| 19 | POST | `super-admin/businesses/{business}/invoices/{invoice}/addendum` | super-admin.businesses.invoice-addendum | SuperAdmin\SubscriptionFileController@addendum | role:super_admin tenant | write-money | not-started |  |
| 20 | POST | `super-admin/businesses/{business}/invoices/{invoice}/archive` | super-admin.businesses.archive-invoice | SuperAdmin\SubscriptionFileController@archive | role:super_admin tenant | write-money | not-started |  |
| 21 | POST | `super-admin/businesses/{business}/invoices/{invoice}/link/reissue` | super-admin.businesses.invoice-link.reissue | SuperAdmin\SubscriptionFileController@reissueLink | role:super_admin tenant | write-money | not-started |  |
| 22 | POST | `super-admin/businesses/{business}/invoices/{invoice}/link/revoke` | super-admin.businesses.invoice-link.revoke | SuperAdmin\SubscriptionFileController@revokeLink | role:super_admin tenant | write-money | not-started |  |
| 23 | GET | `super-admin/businesses/{business}/send-documents` | super-admin.businesses.send-documents.state | SuperAdmin\SubscriptionFileController@sendState | role:super_admin tenant | deferred-external | deferred-external |  |
| 24 | POST | `super-admin/businesses/{business}/send-documents` | super-admin.businesses.send-documents | SuperAdmin\SubscriptionFileController@send | role:super_admin tenant | deferred-external | deferred-external |  |
| 25 | GET | `super-admin/businesses/{business}/subscription-file` | super-admin.businesses.subscription-file | SuperAdmin\SubscriptionFileController@full | role:super_admin tenant | deferred-T9 | deferred-T9 |  |
| 26 | GET | `super-admin/businesses/{id}` | super-admin.businesses.show | SuperAdmin\PageController@businessesShow | role:super_admin tenant | read | not-started |  |
| 27 | PUT | `super-admin/businesses/{id}` | super-admin.businesses.update | SuperAdmin\BusinessController@update | role:super_admin tenant | write-money | not-started |  |
| 28 | DELETE | `super-admin/businesses/{id}` | super-admin.businesses.destroy | SuperAdmin\BusinessController@destroy | role:super_admin tenant | write-money | not-started |  |
| 29 | POST | `super-admin/businesses/{id}/account` | super-admin.businesses.account | SuperAdmin\BusinessController@account | role:super_admin tenant | write-money | not-started |  |
| 30 | POST | `super-admin/businesses/{id}/activate` | super-admin.businesses.activate | SuperAdmin\BusinessController@activate | role:super_admin tenant | write-money | not-started |  |
| 31 | POST | `super-admin/businesses/{id}/addon-orders` | super-admin.businesses.addons.order | SuperAdmin\AddonController@order | role:super_admin tenant | write-money | not-started |  |
| 32 | POST | `super-admin/businesses/{id}/addon-orders/many` | super-admin.businesses.addons.order-many | SuperAdmin\AddonController@orderMany | role:super_admin tenant | write-money | not-started |  |
| 33 | POST | `super-admin/businesses/{id}/addons` | super-admin.businesses.addons.grant | SuperAdmin\AddonController@grant | role:super_admin tenant | write-money | not-started |  |
| 34 | PUT | `super-admin/businesses/{id}/agreement` | super-admin.businesses.agreement.update | SuperAdmin\BusinessAgreementController@update | role:super_admin tenant | write-money | not-started |  |
| 35 | POST | `super-admin/businesses/{id}/agreement/preview` | super-admin.businesses.agreement.preview | SuperAdmin\BusinessAgreementController@preview | role:super_admin tenant | deferred-T9 | deferred-T9 |  |
| 36 | POST | `super-admin/businesses/{id}/attachments` | super-admin.businesses.attachments.store | SuperAdmin\PlatformAttachmentController@storeForBusiness | role:super_admin tenant | deferred-T5C | deferred-T5C |  |
| 37 | GET | `super-admin/businesses/{id}/edit` | super-admin.businesses.edit | SuperAdmin\PageController@businessesEdit | role:super_admin tenant | read | not-started |  |
| 38 | POST | `super-admin/businesses/{id}/impersonate` | super-admin.businesses.impersonate | SuperAdmin\ImpersonationController@start | role:super_admin tenant | write-money | not-started |  |
| 39 | DELETE | `super-admin/businesses/{id}/purge` | super-admin.businesses.purge | SuperAdmin\BusinessController@purge | role:super_admin tenant | write-money | not-started |  |
| 40 | GET | `super-admin/businesses/{id}/purge-status` | super-admin.businesses.purgeStatus | SuperAdmin\BusinessController@purgeStatus | role:super_admin tenant | read | not-started |  |
| 41 | POST | `super-admin/businesses/{id}/recovery-email` | super-admin.businesses.recovery.set | SuperAdmin\RecoveryController@setEmail | role:super_admin tenant | write-money | not-started |  |
| 42 | DELETE | `super-admin/businesses/{id}/recovery-email` | super-admin.businesses.recovery.clear | SuperAdmin\RecoveryController@clear | role:super_admin tenant | write-money | not-started |  |
| 43 | POST | `super-admin/businesses/{id}/recovery-email/resend` | super-admin.businesses.recovery.resend | SuperAdmin\RecoveryController@resend | role:super_admin tenant | write-money | not-started |  |
| 44 | POST | `super-admin/businesses/{id}/renew` | super-admin.businesses.renew | SuperAdmin\BillingController@renew | role:super_admin tenant | write-money | not-started |  |
| 45 | POST | `super-admin/businesses/{id}/upgrade` | super-admin.businesses.upgrade | SuperAdmin\BillingController@upgrade | role:super_admin tenant | write-money | not-started |  |
| 46 | PUT | `super-admin/businesses/{id}/whatsapp` | super-admin.businesses.whatsapp.update | SuperAdmin\WhatsAppController@updateBusiness | role:super_admin tenant | deferred-external | deferred-external |  |
| 47 | POST | `super-admin/businesses/{id}/whatsapp/billing` | super-admin.businesses.whatsapp.billing | SuperAdmin\WhatsAppController@confirmBilling | role:super_admin tenant | deferred-external | deferred-external |  |
| 48 | POST | `super-admin/businesses/{id}/whatsapp/billing/estimate` | super-admin.businesses.whatsapp.billing.estimate | SuperAdmin\WhatsAppBillingController@estimate | role:super_admin tenant | deferred-external | deferred-external |  |
| 49 | POST | `super-admin/businesses/{id}/whatsapp/billing/read` | super-admin.businesses.whatsapp.billing.read | SuperAdmin\WhatsAppBillingController@read | role:super_admin tenant | deferred-external | deferred-external |  |
| 50 | POST | `super-admin/businesses/{id}/whatsapp/billing/reopen` | super-admin.businesses.whatsapp.billing.reopen | SuperAdmin\WhatsAppBillingController@reopen | role:super_admin tenant | deferred-external | deferred-external |  |
| 51 | POST | `super-admin/businesses/{id}/whatsapp/billing/retry` | super-admin.businesses.whatsapp.billing.retry | SuperAdmin\WhatsAppBillingController@retry | role:super_admin tenant | deferred-external | deferred-external |  |
| 52 | POST | `super-admin/businesses/{id}/whatsapp/check` | super-admin.businesses.whatsapp.check | SuperAdmin\WhatsAppController@checkBusinessLink | role:super_admin tenant | deferred-external | deferred-external |  |
| 53 | POST | `super-admin/businesses/{id}/whatsapp/client-link` | super-admin.businesses.whatsapp.clientLink.store | SuperAdmin\WhatsAppClientLinkController@store | role:super_admin tenant | deferred-external | deferred-external |  |
| 54 | DELETE | `super-admin/businesses/{id}/whatsapp/client-link` | super-admin.businesses.whatsapp.clientLink.destroy | SuperAdmin\WhatsAppClientLinkController@destroy | role:super_admin tenant | deferred-external | deferred-external |  |
| 55 | GET | `super-admin/conversations` | super-admin.conversations.index | SuperAdmin\ConversationController@index | role:super_admin tenant | read | not-started |  |
| 56 | POST | `super-admin/conversations/{id}/assign` | super-admin.conversations.assign | SuperAdmin\ConversationController@assign | role:super_admin tenant | write-nonfin | not-started |  |
| 57 | GET | `super-admin/conversations/{id}/files/{attachment}` | super-admin.conversations.attachment | SupportAttachmentController | role:super_admin tenant | deferred-T5C | deferred-T5C |  |
| 58 | POST | `super-admin/conversations/{id}/priority` | super-admin.conversations.priority | SuperAdmin\ConversationController@priority | role:super_admin tenant | write-nonfin | not-started |  |
| 59 | POST | `super-admin/conversations/{id}/reply` | super-admin.conversations.reply | SuperAdmin\ConversationController@reply | role:super_admin tenant | write-nonfin | not-started |  |
| 60 | POST | `super-admin/conversations/{id}/status` | super-admin.conversations.status | SuperAdmin\ConversationController@status | role:super_admin tenant | write-nonfin | not-started |  |
| 61 | POST | `super-admin/conversations/{id}/to-crm` | super-admin.conversations.toCrm | SuperAdmin\ConversationController@toCrm | role:super_admin tenant | write-nonfin | not-started |  |
| 62 | GET | `super-admin/crm` | super-admin.crm.dashboard | SuperAdmin\CrmController@dashboard | role:platform_sales tenant | read | complete | تكافؤ كامل: الاستعلام بمصفوفاته، الصيانة 503، ضيف بلا استعلام |
| 63 | GET | `super-admin/crm/conversations` | super-admin.crm.conversations | SuperAdmin\CrmConversationController@index | role:platform_sales tenant | read | not-started |  |
| 64 | POST | `super-admin/crm/conversations/start` | super-admin.crm.conversations.start | SuperAdmin\CrmConversationController@start | role:super_admin tenant | write-nonfin | not-started |  |
| 65 | POST | `super-admin/crm/conversations/{id}/feedback` | super-admin.crm.conversations.feedback | SuperAdmin\CrmConversationController@feedback | role:super_admin tenant | write-nonfin | not-started |  |
| 66 | GET | `super-admin/crm/conversations/{id}/files/{attachment}` | super-admin.crm.conversations.attachment | SuperAdmin\CrmAttachmentController | role:platform_sales tenant | deferred-T5C | deferred-T5C |  |
| 67 | POST | `super-admin/crm/conversations/{id}/reply` | super-admin.crm.conversations.reply | SuperAdmin\CrmConversationController@reply | role:platform_sales tenant | write-nonfin | not-started |  |
| 68 | POST | `super-admin/crm/conversations/{id}/suggest` | super-admin.crm.conversations.suggest | SuperAdmin\CrmConversationController@suggest | role:super_admin tenant | write-nonfin | not-started |  |
| 69 | POST | `super-admin/crm/language` | super-admin.crm.language.update | Admin\LanguageController@update | role:platform_sales tenant | write-nonfin | not-started |  |
| 70 | GET | `super-admin/crm/leads` | super-admin.crm.leads.index | SuperAdmin\CrmController@index | role:platform_sales tenant | read | not-started |  |
| 71 | POST | `super-admin/crm/leads` | super-admin.crm.leads.store | SuperAdmin\CrmController@store | role:platform_sales tenant | write-nonfin | not-started |  |
| 72 | GET | `super-admin/crm/leads/{id}` | super-admin.crm.leads.show | SuperAdmin\CrmController@show | role:platform_sales tenant | read | not-started |  |
| 73 | PUT | `super-admin/crm/leads/{id}` | super-admin.crm.leads.update | SuperAdmin\CrmController@update | role:platform_sales tenant | write-nonfin | not-started |  |
| 74 | POST | `super-admin/crm/leads/{id}/assign` | super-admin.crm.leads.assign | SuperAdmin\CrmController@assign | role:platform_sales tenant | write-nonfin | not-started |  |
| 75 | POST | `super-admin/crm/leads/{id}/convert` | super-admin.crm.leads.convert | SuperAdmin\CrmController@convert | role:super_admin tenant | write-nonfin | not-started |  |
| 76 | POST | `super-admin/crm/leads/{id}/lose` | super-admin.crm.leads.lose | SuperAdmin\CrmController@lose | role:platform_sales tenant | write-nonfin | not-started |  |
| 77 | POST | `super-admin/crm/leads/{id}/notes` | super-admin.crm.leads.note | SuperAdmin\CrmController@note | role:platform_sales tenant | write-nonfin | not-started |  |
| 78 | POST | `super-admin/crm/leads/{id}/reopen` | super-admin.crm.leads.reopen | SuperAdmin\CrmController@reopen | role:platform_sales tenant | write-nonfin | not-started |  |
| 79 | GET | `super-admin/crm/leads/{id}/signup-documents/{doc}/pdf` | super-admin.crm.leads.signup-documents.pdf | SuperAdmin\CrmSignupDocumentController@pdf | role:platform_sales tenant | deferred-T9 | deferred-T9 |  |
| 80 | POST | `super-admin/crm/leads/{id}/signup-documents/{doc}/send` | super-admin.crm.leads.signup-documents.send | SuperAdmin\CrmSignupDocumentController@send | role:platform_sales tenant | write-nonfin | not-started |  |
| 81 | POST | `super-admin/crm/leads/{id}/stage` | super-admin.crm.leads.stage | SuperAdmin\CrmController@stage | role:platform_sales tenant | write-nonfin | not-started |  |
| 82 | POST | `super-admin/crm/leads/{id}/tasks` | super-admin.crm.leads.tasks.store | SuperAdmin\CrmController@storeTask | role:platform_sales tenant | write-nonfin | not-started |  |
| 83 | POST | `super-admin/crm/notifications/clear` | super-admin.crm.notifications.clear | NotificationController@clear | role:platform_sales tenant | write-nonfin | not-started |  |
| 84 | POST | `super-admin/crm/notifications/dismiss` | super-admin.crm.notifications.dismiss | NotificationController@dismiss | role:platform_sales tenant | write-nonfin | not-started |  |
| 85 | POST | `super-admin/crm/notifications/done` | super-admin.crm.notifications.done | NotificationController@done | role:platform_sales tenant | write-nonfin | not-started |  |
| 86 | GET | `super-admin/crm/notifications/feed` | super-admin.crm.notifications.feed | NotificationController@feed | role:platform_sales tenant | read | not-started |  |
| 87 | GET | `super-admin/crm/notifications/history` | super-admin.crm.notifications.history | NotificationController@history | role:platform_sales tenant | read | not-started |  |
| 88 | POST | `super-admin/crm/notifications/open` | super-admin.crm.notifications.open | NotificationController@open | role:platform_sales tenant | write-nonfin | not-started |  |
| 89 | POST | `super-admin/crm/notifications/reopen` | super-admin.crm.notifications.reopen | NotificationController@reopen | role:platform_sales tenant | write-nonfin | not-started |  |
| 90 | POST | `super-admin/crm/notifications/snooze` | super-admin.crm.notifications.snooze | NotificationController@snooze | role:platform_sales tenant | write-nonfin | not-started |  |
| 91 | GET | `super-admin/crm/pipeline` | super-admin.crm.pipeline | SuperAdmin\CrmController@pipeline | role:platform_sales tenant | read | complete | تكافؤ كامل: الاستعلام بمصفوفاته، الصيانة 503، ضيف بلا استعلام |
| 92 | GET | `super-admin/crm/reports` | super-admin.crm.reports | SuperAdmin\CrmController@reports | role:platform_sales tenant | read | complete | تكافؤ كامل: الاستعلام بمصفوفاته، الصيانة 503، ضيف بلا استعلام |
| 93 | GET | `super-admin/crm/tasks` | super-admin.crm.tasks | SuperAdmin\CrmController@tasks | role:platform_sales tenant | read | complete | تكافؤ كامل: الاستعلام بمصفوفاته، الصيانة 503، ضيف بلا استعلام |
| 94 | POST | `super-admin/crm/tasks/{task}` | super-admin.crm.tasks.update | SuperAdmin\CrmController@updateTask | role:platform_sales tenant | write-nonfin | not-started |  |
| 95 | GET | `super-admin/dashboard` | super-admin.dashboard | SuperAdmin\PageController@dashboard | role:super_admin tenant | read | not-started |  |
| 96 | GET | `super-admin/dashboard/stats` | super-admin.dashboard.stats | DashboardController@superStats | role:super_admin tenant | read | not-started |  |
| 97 | GET | `super-admin/demo` | super-admin.demo.index | SuperAdmin\DemoController@index | role:super_admin tenant | read | not-started |  |
| 98 | POST | `super-admin/demo` | super-admin.demo.store | SuperAdmin\DemoController@store | role:super_admin tenant | write-money | not-started |  |
| 99 | DELETE | `super-admin/demo/{id}` | super-admin.demo.destroy | SuperAdmin\DemoController@destroy | role:super_admin tenant | write-money | not-started |  |
| 100 | POST | `super-admin/demo/{id}/reseed` | super-admin.demo.reseed | SuperAdmin\DemoController@reseed | role:super_admin tenant | write-money | not-started |  |
| 101 | GET | `super-admin/documents` | super-admin.documents.index | SuperAdmin\DocumentController@index | role:super_admin tenant | read | not-started |  |
| 102 | POST | `super-admin/documents` | super-admin.documents.store | SuperAdmin\DocumentController@store | role:super_admin tenant | write-nonfin | not-started |  |
| 103 | GET | `super-admin/documents/templates` | super-admin.documents.templates | SuperAdmin\DocumentTemplateController@index | role:super_admin tenant | read | not-started |  |
| 104 | POST | `super-admin/documents/templates` | super-admin.documents.templates.store | SuperAdmin\DocumentTemplateController@store | role:super_admin tenant | write-nonfin | not-started |  |
| 105 | PUT | `super-admin/documents/templates/{id}` | super-admin.documents.templates.update | SuperAdmin\DocumentTemplateController@update | role:super_admin tenant | write-nonfin | not-started |  |
| 106 | GET | `super-admin/documents/templates/{id}/preview` | super-admin.documents.templates.preview | SuperAdmin\DocumentTemplateController@preview | role:super_admin tenant | deferred-T9 | deferred-T9 |  |
| 107 | GET | `super-admin/documents/templates/{id}/preview.pdf` | super-admin.documents.templates.preview-pdf | SuperAdmin\DocumentTemplateController@previewPdf | role:super_admin tenant | deferred-T9 | deferred-T9 |  |
| 108 | GET | `super-admin/documents/{id}` | super-admin.documents.show | SuperAdmin\DocumentController@show | role:super_admin tenant | read | not-started |  |
| 109 | POST | `super-admin/documents/{id}/cancel` | super-admin.documents.cancel | SuperAdmin\DocumentController@cancel | role:super_admin tenant | write-nonfin | not-started |  |
| 110 | GET | `super-admin/documents/{id}/pdf` | super-admin.documents.pdf | SuperAdmin\DocumentController@pdf | role:super_admin tenant | deferred-T9 | deferred-T9 |  |
| 111 | POST | `super-admin/documents/{id}/shared` | super-admin.documents.shared | SuperAdmin\DocumentController@shared | role:super_admin tenant | write-nonfin | not-started |  |
| 112 | GET | `super-admin/export/businesses` | super-admin.export.businesses | ExportController@businesses | role:super_admin tenant | deferred-T9 | deferred-T9 |  |
| 113 | GET | `super-admin/export/invoices` | super-admin.export.invoices | ExportController@invoices | role:super_admin tenant | deferred-T9 | deferred-T9 |  |
| 114 | GET | `super-admin/flower-shops` | super-admin.flower-shops.index | Closure | role:super_admin tenant | read | complete | تحويلات 302 (G/P-flower-id) |
| 115 | GET | `super-admin/flower-shops/create` | super-admin.flower-shops.create | Closure | role:super_admin tenant | read | complete |  |
| 116 | GET | `super-admin/flower-shops/{id}` | super-admin.flower-shops.show | Closure | role:super_admin tenant | read | complete | معامل id رقميّ وإلّا 404 |
| 117 | GET | `super-admin/flower-shops/{id}/edit` | super-admin.flower-shops.edit | Closure | role:super_admin tenant | read | complete |  |
| 118 | POST | `super-admin/instagram/credentials` | super-admin.instagram.credentials | SuperAdmin\InstagramPlatformController@credentials | role:super_admin tenant | deferred-external | deferred-external |  |
| 119 | POST | `super-admin/instagram/mode` | super-admin.instagram.mode | SuperAdmin\InstagramPlatformController@mode | role:super_admin tenant | deferred-external | deferred-external |  |
| 120 | POST | `super-admin/invoice-corrections` | super-admin.invoice-corrections.update | SuperAdmin\InvoiceCorrectionsSwitchController@update | role:super_admin tenant | write-money | not-started |  |
| 121 | POST | `super-admin/invoices/{id}/cancel` | super-admin.invoices.cancel | SuperAdmin\BillingController@cancel | role:super_admin tenant | write-money | not-started |  |
| 122 | POST | `super-admin/invoices/{id}/pay` | super-admin.invoices.pay | SuperAdmin\BillingController@pay | role:super_admin tenant | write-money | not-started |  |
| 123 | GET | `super-admin/invoices/{number}/paper` | super-admin.invoices.paper | SuperAdmin\PlatformPaperController@invoicePaper | role:super_admin tenant | deferred-T9 | deferred-T9 |  |
| 124 | GET | `super-admin/invoices/{number}/pdf` | super-admin.invoices.pdf | PdfController@platformInvoice | role:super_admin tenant | deferred-T9 | deferred-T9 |  |
| 125 | POST | `super-admin/language` | super-admin.language.update | Admin\LanguageController@update | role:super_admin tenant | write-nonfin | not-started |  |
| 126 | POST | `super-admin/notifications/clear` | super-admin.notifications.clear | NotificationController@clear | role:super_admin tenant | write-nonfin | not-started |  |
| 127 | POST | `super-admin/notifications/dismiss` | super-admin.notifications.dismiss | NotificationController@dismiss | role:super_admin tenant | write-nonfin | not-started |  |
| 128 | POST | `super-admin/notifications/done` | super-admin.notifications.done | NotificationController@done | role:super_admin tenant | write-nonfin | not-started |  |
| 129 | GET | `super-admin/notifications/feed` | super-admin.notifications.feed | NotificationController@feed | role:super_admin tenant | read | not-started |  |
| 130 | GET | `super-admin/notifications/history` | super-admin.notifications.history | NotificationController@history | role:super_admin tenant | read | not-started |  |
| 131 | POST | `super-admin/notifications/open` | super-admin.notifications.open | NotificationController@open | role:super_admin tenant | write-nonfin | not-started |  |
| 132 | POST | `super-admin/notifications/reopen` | super-admin.notifications.reopen | NotificationController@reopen | role:super_admin tenant | write-nonfin | not-started |  |
| 133 | POST | `super-admin/notifications/snooze` | super-admin.notifications.snooze | NotificationController@snooze | role:super_admin tenant | write-nonfin | not-started |  |
| 134 | POST | `super-admin/payroll-expenses` | super-admin.payroll-expenses.update | SuperAdmin\PayrollExpenseSwitchController@update | role:super_admin tenant | write-money | not-started |  |
| 135 | POST | `super-admin/plans` | super-admin.plans.store | SuperAdmin\PlanController@store | role:super_admin tenant | write-money | not-started |  |
| 136 | PUT | `super-admin/plans/{id}` | super-admin.plans.update | SuperAdmin\PlanController@update | role:super_admin tenant | write-money | not-started |  |
| 137 | PUT | `super-admin/plans/{id}/policy-price` | super-admin.plans.policyPrice | SuperAdmin\AddonController@planPrice | role:super_admin tenant | write-money | not-started |  |
| 138 | GET | `super-admin/platform-attachments/{attachment}` | super-admin.platform-attachments.show | SuperAdmin\PlatformAttachmentController@show | role:super_admin tenant | deferred-T5C | deferred-T5C |  |
| 139 | DELETE | `super-admin/platform-attachments/{attachment}` | super-admin.platform-attachments.destroy | SuperAdmin\PlatformAttachmentController@destroy | role:super_admin tenant | deferred-T5C | deferred-T5C |  |
| 140 | GET | `super-admin/platform-invoice-design` | super-admin.platform-invoice-design.show | SuperAdmin\PlatformPaperController@design | role:super_admin tenant | deferred-T9 | deferred-T9 |  |
| 141 | POST | `super-admin/platform-invoice-design` | super-admin.platform-invoice-design.save | SuperAdmin\PlatformPaperController@saveDesign | role:super_admin tenant | deferred-T9 | deferred-T9 |  |
| 142 | POST | `super-admin/platform-invoice-design/preview` | super-admin.platform-invoice-design.preview | SuperAdmin\PlatformPaperController@designPreview | role:super_admin tenant | deferred-T9 | deferred-T9 |  |
| 143 | POST | `super-admin/pos-catalog` | super-admin.pos-catalog.update | SuperAdmin\TillCatalogSwitchController@update | role:super_admin tenant | write-nonfin | not-started |  |
| 144 | GET | `super-admin/reports` | super-admin.reports.index | SuperAdmin\PageController@reports | role:super_admin tenant | read | not-started |  |
| 145 | GET | `super-admin/reports/feed` | super-admin.reports.feed | SuperAdmin\PageController@reportsFeed | role:super_admin tenant | read | not-started |  |
| 146 | GET | `super-admin/reports/pdf` | super-admin.reports.pdf | PdfController@platformReport | role:super_admin tenant | deferred-T9 | deferred-T9 |  |
| 147 | GET | `super-admin/search` | super-admin.search | SearchController@super | role:super_admin tenant | read | not-started |  |
| 148 | GET | `super-admin/sectors` | super-admin.sectors.index | SuperAdmin\SectorController@index | role:super_admin tenant | read | complete | تكافؤ كامل: الاستعلام بمصفوفاته، الصيانة 503، ضيف بلا استعلام |
| 149 | POST | `super-admin/sectors` | super-admin.sectors.store | SuperAdmin\SectorController@store | role:super_admin tenant | write-nonfin | not-started |  |
| 150 | GET | `super-admin/sectors/{id}` | super-admin.sectors.show | SuperAdmin\SectorController@show | role:super_admin tenant | read | complete | تكافؤ كامل: مرشّحات وفرز وترقيم ومصفوفات واللغتان (مجموعة D) |
| 151 | PUT | `super-admin/sectors/{id}` | super-admin.sectors.update | SuperAdmin\SectorController@update | role:super_admin tenant | write-nonfin | not-started |  |
| 152 | GET | `super-admin/service-terms/book` | super-admin.service-terms.book | SuperAdmin\DocumentTemplateController@termsBook | role:super_admin tenant | deferred-T9 | deferred-T9 |  |
| 153 | PUT | `super-admin/service-terms/{id}` | super-admin.service-terms.update | SuperAdmin\DocumentTemplateController@termsUpdate | role:super_admin tenant | write-nonfin | not-started |  |
| 154 | POST | `super-admin/service-terms/{id}/approve` | super-admin.service-terms.approve | SuperAdmin\DocumentTemplateController@termsApprove | role:super_admin tenant | write-nonfin | not-started |  |
| 155 | GET | `super-admin/service-terms/{id}/preview` | super-admin.service-terms.preview | SuperAdmin\DocumentTemplateController@termsPreview | role:super_admin tenant | deferred-T9 | deferred-T9 |  |
| 156 | GET | `super-admin/settings` | super-admin.settings.index | SuperAdmin\PageController@settings | role:super_admin tenant | read | not-started |  |
| 157 | POST | `super-admin/settings` | super-admin.settings.update | SuperAdmin\SettingController@update | role:super_admin tenant | write-nonfin | not-started |  |
| 158 | POST | `super-admin/settings/billing-logo` | super-admin.settings.billingLogo | SuperAdmin\SettingController@billingLogo | role:super_admin tenant | deferred-T5C | deferred-T5C |  |
| 159 | POST | `super-admin/settings/test-email` | super-admin.settings.testEmail | SuperAdmin\SettingController@testEmail | role:super_admin tenant | write-nonfin | not-started |  |
| 160 | GET | `super-admin/signup-requests` | super-admin.signup-requests.index | SuperAdmin\SignupRequestController@index | role:super_admin tenant | read | not-started |  |
| 161 | POST | `super-admin/signup-requests` | super-admin.signup-requests.store | SuperAdmin\SignupRequestController@save | role:super_admin tenant | write-money | not-started |  |
| 162 | GET | `super-admin/signup-requests/new` | super-admin.signup-requests.new | SuperAdmin\SignupRequestController@wizard | role:super_admin tenant | read | not-started |  |
| 163 | POST | `super-admin/signup-requests/preview-paper` | super-admin.signup-requests.preview-paper | SuperAdmin\PlatformPaperController@previewPaper | role:super_admin tenant | deferred-T9 | deferred-T9 |  |
| 164 | POST | `super-admin/signup-requests/quote` | super-admin.signup-requests.quote | SuperAdmin\SignupRequestController@quote | role:super_admin tenant | write-money | not-started |  |
| 165 | PUT | `super-admin/signup-requests/{id}` | super-admin.signup-requests.update | SuperAdmin\SignupRequestController@save | role:super_admin tenant | write-money | not-started |  |
| 166 | POST | `super-admin/signup-requests/{id}/account` | super-admin.signup-requests.account | SuperAdmin\SignupRequestController@createAccount | role:super_admin tenant | write-money | not-started |  |
| 167 | GET | `super-admin/signup-requests/{id}/agreement` | super-admin.signup-requests.agreement | SuperAdmin\UnifiedAgreementController@show | role:super_admin tenant | read | not-started |  |
| 168 | POST | `super-admin/signup-requests/{id}/agreement` | super-admin.signup-requests.agreement.issue | SuperAdmin\UnifiedAgreementController@issue | role:super_admin tenant | write-money | not-started |  |
| 169 | POST | `super-admin/signup-requests/{id}/agreement/link` | super-admin.signup-requests.agreement.link | SuperAdmin\UnifiedAgreementController@link | role:super_admin tenant | write-money | not-started |  |
| 170 | POST | `super-admin/signup-requests/{id}/approve` | super-admin.signup-requests.approve | SuperAdmin\SignupRequestController@approve | role:super_admin tenant | write-money | not-started |  |
| 171 | POST | `super-admin/signup-requests/{id}/attachments` | super-admin.signup-requests.attach | SuperAdmin\SignupRequestController@attach | role:super_admin tenant | deferred-T5C | deferred-T5C |  |
| 172 | POST | `super-admin/signup-requests/{id}/cancel` | super-admin.signup-requests.cancel | SuperAdmin\SignupRequestController@cancel | role:super_admin tenant | write-money | not-started |  |
| 173 | POST | `super-admin/signup-requests/{id}/documents/{docId}/archive` | super-admin.signup-requests.archive | SuperAdmin\SignupRequestController@archive | role:super_admin tenant | write-money | not-started |  |
| 174 | GET | `super-admin/signup-requests/{id}/documents/{docId}/pdf` | super-admin.signup-requests.pdf | SuperAdmin\SignupRequestController@pdf | role:super_admin tenant | deferred-T9 | deferred-T9 |  |
| 175 | GET | `super-admin/signup-requests/{id}/edit` | super-admin.signup-requests.edit | SuperAdmin\SignupRequestController@wizard | role:super_admin tenant | read | not-started |  |
| 176 | POST | `super-admin/signup-requests/{id}/issue` | super-admin.signup-requests.issue | SuperAdmin\SignupRequestController@issue | role:super_admin tenant | write-money | not-started |  |
| 177 | POST | `super-admin/signup-requests/{id}/link` | super-admin.signup-requests.link | SuperAdmin\SignupRequestController@link | role:super_admin tenant | write-money | not-started |  |
| 178 | POST | `super-admin/signup-requests/{id}/payment` | super-admin.signup-requests.payment | SuperAdmin\SignupRequestController@payment | role:super_admin tenant | write-money | not-started |  |
| 179 | POST | `super-admin/signup-requests/{id}/send` | super-admin.signup-requests.send | SuperAdmin\SignupRequestController@send | role:super_admin tenant | write-money | not-started |  |
| 180 | POST | `super-admin/signup-requests/{id}/settle` | super-admin.signup-requests.settle | SuperAdmin\SignupRequestController@settle | role:super_admin tenant | write-money | not-started |  |
| 181 | GET | `super-admin/subscriptions` | super-admin.subscriptions.index | SuperAdmin\PageController@subscriptionsIndex | role:super_admin tenant | read | not-started |  |
| 182 | GET | `super-admin/subscriptions/addons` | super-admin.subscriptions.addons | SuperAdmin\AddonController@index | role:super_admin tenant | read | not-started |  |
| 183 | POST | `super-admin/subscriptions/addons` | super-admin.addons.store | SuperAdmin\AddonController@store | role:super_admin tenant | write-money | not-started |  |
| 184 | POST | `super-admin/subscriptions/addons/launch` | super-admin.addons.launch | SuperAdmin\AddonController@launch | role:super_admin tenant | write-money | not-started |  |
| 185 | PUT | `super-admin/subscriptions/addons/{id}` | super-admin.addons.update | SuperAdmin\AddonController@update | role:super_admin tenant | write-money | not-started |  |
| 186 | PUT | `super-admin/subscriptions/addons/{id}/plans` | super-admin.addons.plans | SuperAdmin\AddonController@plans | role:super_admin tenant | write-money | not-started |  |
| 187 | GET | `super-admin/subscriptions/invoices` | super-admin.subscriptions.invoices | SuperAdmin\PageController@invoices | role:super_admin tenant | read | not-started |  |
| 188 | GET | `super-admin/subscriptions/invoices/pdf` | super-admin.invoices.exportPdf | PdfController@invoicesReport | role:super_admin tenant | deferred-T9 | deferred-T9 |  |
| 189 | GET | `super-admin/subscriptions/invoices/xlsx` | super-admin.invoices.xlsx | Admin\ReportExportController@invoicesXlsx | role:super_admin tenant | deferred-T9 | deferred-T9 |  |
| 190 | GET | `super-admin/subscriptions/plans` | super-admin.subscriptions.plans | SuperAdmin\PageController@plans | role:super_admin tenant | read | not-started |  |
| 191 | PUT | `super-admin/subscriptions/{id}` | super-admin.subscriptions.update | SuperAdmin\SubscriptionController@update | role:super_admin tenant | write-money | not-started |  |
| 192 | DELETE | `super-admin/subscriptions/{id}` | super-admin.subscriptions.destroy | SuperAdmin\SubscriptionController@destroy | role:super_admin tenant | write-money | not-started |  |
| 193 | GET | `super-admin/users` | super-admin.users.index | SuperAdmin\UserController@index | role:super_admin tenant | read | not-started |  |
| 194 | POST | `super-admin/users` | super-admin.users.store | SuperAdmin\UserController@store | role:super_admin tenant | write-nonfin | not-started |  |
| 195 | PUT | `super-admin/users/{id}` | super-admin.users.update | SuperAdmin\UserController@update | role:super_admin tenant | write-nonfin | not-started |  |
| 196 | DELETE | `super-admin/users/{id}` | super-admin.users.destroy | SuperAdmin\UserController@destroy | role:super_admin tenant | write-nonfin | not-started |  |
| 197 | GET | `super-admin/users/{id}` | super-admin.users.show | SuperAdmin\PageController@usersShow | role:super_admin tenant | read | not-started |  |
| 198 | POST | `super-admin/users/{id}/impersonate` | super-admin.users.impersonate | SuperAdmin\ImpersonationController@startUser | role:super_admin tenant | write-nonfin | not-started |  |
| 199 | POST | `super-admin/users/{id}/restore` | super-admin.users.restore | SuperAdmin\UserController@restore | role:super_admin tenant | write-nonfin | not-started |  |
| 200 | POST | `super-admin/users/{id}/toggle` | super-admin.users.toggle | SuperAdmin\UserController@toggleStatus | role:super_admin tenant | write-nonfin | not-started |  |
| 201 | POST | `super-admin/whatsapp-campaigns/switch` | super-admin.whatsappCampaigns.switch | SuperAdmin\WhatsAppCampaignsController@switch | role:super_admin tenant | deferred-external | deferred-external |  |
| 202 | POST | `super-admin/whatsapp/app-webhook/check` | super-admin.whatsapp.app-webhook.check | SuperAdmin\WhatsAppController@checkAppWebhook | role:super_admin tenant | deferred-external | deferred-external |  |
| 203 | POST | `super-admin/whatsapp/billing-lock/launch` | super-admin.whatsapp.billing-lock.launch | SuperAdmin\WhatsAppBillingController@launch | role:super_admin tenant | deferred-external | deferred-external |  |
| 204 | POST | `super-admin/whatsapp/billing-lock/relock` | super-admin.whatsapp.billing-lock.relock | SuperAdmin\WhatsAppBillingController@relock | role:super_admin tenant | deferred-external | deferred-external |  |
| 205 | POST | `super-admin/whatsapp/billing-trial` | super-admin.whatsapp.billing-trial.open | SuperAdmin\WhatsAppBillingController@open | role:super_admin tenant | deferred-external | deferred-external |  |
| 206 | DELETE | `super-admin/whatsapp/billing-trial/{trial}` | super-admin.whatsapp.billing-trial.close | SuperAdmin\WhatsAppBillingController@close | role:super_admin tenant | deferred-external | deferred-external |  |
| 207 | POST | `super-admin/whatsapp/billing-trial/{trial}/pass` | super-admin.whatsapp.billing-trial.pass | SuperAdmin\WhatsAppBillingController@pass | role:super_admin tenant | deferred-external | deferred-external |  |
| 208 | POST | `super-admin/whatsapp/merchant-link` | super-admin.whatsapp.merchant-link.mode | SuperAdmin\WhatsAppMerchantLinkController@mode | role:super_admin tenant | deferred-external | deferred-external |  |
| 209 | POST | `super-admin/whatsapp/merchant-link/auto-sender` | super-admin.whatsapp.merchant-link.auto-sender | SuperAdmin\WhatsAppMerchantLinkController@autoSender | role:super_admin tenant | deferred-external | deferred-external |  |
| 210 | POST | `super-admin/whatsapp/merchant-link/coexistence` | super-admin.whatsapp.merchant-link.coexistence | SuperAdmin\WhatsAppMerchantLinkController@coexistence | role:super_admin tenant | deferred-external | deferred-external |  |
| 211 | POST | `super-admin/whatsapp/merchant-link/config` | super-admin.whatsapp.merchant-link.config | SuperAdmin\WhatsAppMerchantLinkController@configId | role:super_admin tenant | deferred-external | deferred-external |  |
| 212 | POST | `super-admin/whatsapp/merchant-link/pilot` | super-admin.whatsapp.merchant-link.pilot | SuperAdmin\WhatsAppMerchantLinkController@pilot | role:super_admin tenant | deferred-external | deferred-external |  |
| 213 | DELETE | `super-admin/whatsapp/packs/{id}` | super-admin.whatsapp.packs.cancel | SuperAdmin\WhatsAppController@cancelPack | role:super_admin tenant | deferred-external | deferred-external |  |
| 214 | POST | `super-admin/whatsapp/packs/{id}/approve` | super-admin.whatsapp.packs.approve | SuperAdmin\WhatsAppController@approvePack | role:super_admin tenant | deferred-external | deferred-external |  |
| 215 | POST | `super-admin/whatsapp/sales` | super-admin.whatsapp.sales.connect | SuperAdmin\WhatsAppController@connectSales | role:super_admin tenant | deferred-external | deferred-external |  |
| 216 | DELETE | `super-admin/whatsapp/sales` | super-admin.whatsapp.sales.disconnect | SuperAdmin\WhatsAppController@disconnectSales | role:super_admin tenant | deferred-external | deferred-external |  |
| 217 | POST | `super-admin/whatsapp/shared` | super-admin.whatsapp.shared.connect | SuperAdmin\WhatsAppController@connectShared | role:super_admin tenant | deferred-external | deferred-external |  |
| 218 | DELETE | `super-admin/whatsapp/shared` | super-admin.whatsapp.shared.disconnect | SuperAdmin\WhatsAppController@disconnectShared | role:super_admin tenant | deferred-external | deferred-external |  |
| 219 | POST | `super-admin/whatsapp/shared-cost` | super-admin.whatsapp.shared-cost | SuperAdmin\WhatsAppBillingController@sharedCost | role:super_admin tenant | deferred-external | deferred-external |  |
| 220 | POST | `super-admin/whatsapp/support-inbox` | super-admin.whatsapp.support-inbox | SuperAdmin\WhatsAppController@supportInbox | role:super_admin tenant | deferred-external | deferred-external |  |
