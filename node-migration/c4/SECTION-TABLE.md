# C4 — جدول القسم (مولَّد: node c4/section-table.mjs)

المسارات: 63 · مسجَّلة في Node: 52

## web → auth → export.tenant → tenant → business → panel → ability → plan

| الطريقة | المسار | الاسم | المتحكّم | الصنف | في Node | ملاحظة |
|---|---|---|---|---|---|---|
| GET | /admin/activity | admin.activity.index | ActivityController@adminIndex (app/Http/Controllers/ActivityController.php:58) | قراءة | مسجَّل |  |
| POST | /admin/alerts | admin.alerts.store | CustomAlertController@store (app/Http/Controllers/Admin/CustomAlertController.php:19) | كتابة غير ماليّة | مسجَّل |  |
| DELETE | /admin/alerts/{id} | admin.alerts.destroy | CustomAlertController@destroy (app/Http/Controllers/Admin/CustomAlertController.php:48) | كتابة غير ماليّة | مسجَّل |  |
| PUT | /admin/alerts/{id} | admin.alerts.update | CustomAlertController@update (app/Http/Controllers/Admin/CustomAlertController.php:32) | كتابة غير ماليّة | مسجَّل |  |
| POST | /admin/backup/frequency | admin.backup.frequency | BackupController@frequency (app/Http/Controllers/BackupController.php:91) | خارج الدفعة | عند C10 | نسخٌ واستعادةٌ مشفّرة لبيانات المتجر كلّها |
| POST | /admin/backup/latest/restore | admin.backup.latest.restore | BackupController@restoreLatest (app/Http/Controllers/BackupController.php:163) | خارج الدفعة | عند C10 | نسخٌ واستعادةٌ مشفّرة لبيانات المتجر كلّها |
| POST | /admin/backup/restore | admin.backup.restore | BackupController@restore (app/Http/Controllers/BackupController.php:198) | خارج الدفعة | عند C10 | نسخٌ واستعادةٌ مشفّرة لبيانات المتجر كلّها |
| GET | /admin/branch/{branch}/switch | admin.branch.switch | BranchController@switch (app/Http/Controllers/Admin/BranchController.php:26) | قراءة | مسجَّل |  |
| GET | /admin/branches | admin.branches.index | PageController@branchesIndex (app/Http/Controllers/Admin/PageController.php:244) | قراءة | مسجَّل |  |
| POST | /admin/branches | admin.branches.store | BranchController@store (app/Http/Controllers/Admin/BranchController.php:48) | كتابة غير ماليّة | مسجَّل |  |
| DELETE | /admin/branches/{id} | admin.branches.destroy | BranchController@destroy (app/Http/Controllers/Admin/BranchController.php:194) | كتابة غير ماليّة | مسجَّل |  |
| PUT | /admin/branches/{id} | admin.branches.update | BranchController@update (app/Http/Controllers/Admin/BranchController.php:126) | كتابة غير ماليّة | مسجَّل |  |
| POST | /admin/branches/{id}/restore | admin.branches.restore | TrashController@restore (app/Http/Controllers/Admin/TrashController.php:331) | كتابة غير ماليّة | مسجَّل |  |
| GET | /admin/devices | admin.devices.index | DeviceController@index (app/Http/Controllers/Pos/DeviceController.php:149) | قراءة | مسجَّل |  |
| POST | /admin/devices/{device}/peripherals | admin.devices.peripherals.store | PeripheralController@store (app/Http/Controllers/Pos/PeripheralController.php:25) | كتابة غير ماليّة | مسجَّل |  |
| DELETE | /admin/devices/{device}/peripherals/{id} | admin.devices.peripherals.destroy | PeripheralController@destroy (app/Http/Controllers/Pos/PeripheralController.php:71) | كتابة غير ماليّة | مسجَّل |  |
| PUT | /admin/devices/{device}/peripherals/{id} | admin.devices.peripherals.update | PeripheralController@update (app/Http/Controllers/Pos/PeripheralController.php:54) | كتابة غير ماليّة | مسجَّل |  |
| DELETE | /admin/devices/{id} | admin.devices.revoke | DeviceController@revoke (app/Http/Controllers/Pos/DeviceController.php:344) | كتابة غير ماليّة | مسجَّل |  |
| PUT | /admin/devices/{id} | admin.devices.update | DeviceController@update (app/Http/Controllers/Pos/DeviceController.php:258) | كتابة غير ماليّة | مسجَّل |  |
| DELETE | /admin/devices/{id}/record | admin.devices.destroy | DeviceController@destroy (app/Http/Controllers/Pos/DeviceController.php:379) | كتابة غير ماليّة | مسجَّل |  |
| GET | /admin/employees | admin.employees.index | PageController@employeesIndex (app/Http/Controllers/Admin/PageController.php:631) | قراءة | مسجَّل |  |
| POST | /admin/employees | admin.employees.store | EmployeeController@store (app/Http/Controllers/Admin/EmployeeController.php:31) | كتابة + رواتب | مسجَّل | تنادي PayrollAccruals::syncEmployee — القيدُ لمسار الدفتر (L-T5B) |
| GET | /admin/employees/create | admin.employees.create | PageController@employeesCreate (app/Http/Controllers/Admin/PageController.php:666) | قراءة | مسجَّل |  |
| POST | /admin/employees/whatsapp-inbox | admin.employees.inboxAccess | EmployeeController@inboxAccess (app/Http/Controllers/Admin/EmployeeController.php:1175) | كتابة غير ماليّة | مسجَّل |  |
| GET | /admin/employees/{id} | admin.employees.show | PageController@employeesShow (app/Http/Controllers/Admin/PageController.php:716) | قراءة | مسجَّل |  |
| PUT | /admin/employees/{id} | admin.employees.update | EmployeeController@update (app/Http/Controllers/Admin/EmployeeController.php:628) | كتابة + رواتب | مسجَّل | تنادي PayrollAccruals::syncEmployee — القيدُ لمسار الدفتر (L-T5B) |
| GET | /admin/employees/{id}/edit | admin.employees.edit | EmployeeController@edit (app/Http/Controllers/Admin/EmployeeController.php:551) | قراءة | مسجَّل |  |
| POST | /admin/employees/{id}/reset-password | admin.employees.resetPassword | EmployeeController@resetPassword (app/Http/Controllers/Admin/EmployeeController.php:1291) | كتابة غير ماليّة | مسجَّل |  |
| POST | /admin/employees/{id}/toggle | admin.employees.toggle | EmployeeController@toggleStatus (app/Http/Controllers/Admin/EmployeeController.php:1243) | كتابة + رواتب | مسجَّل | تنادي PayrollAccruals::syncEmployee — القيدُ لمسار الدفتر (L-T5B) |
| POST | /admin/job-titles | admin.jobTitles.store | JobTitleController@store (app/Http/Controllers/Admin/JobTitleController.php:60) | كتابة غير ماليّة | مسجَّل |  |
| DELETE | /admin/job-titles/{id} | admin.jobTitles.destroy | JobTitleController@destroy (app/Http/Controllers/Admin/JobTitleController.php:141) | كتابة غير ماليّة | مسجَّل |  |
| PUT | /admin/job-titles/{id} | admin.jobTitles.update | JobTitleController@update (app/Http/Controllers/Admin/JobTitleController.php:103) | كتابة غير ماليّة | مسجَّل |  |
| POST | /admin/language | admin.language.update | LanguageController@update (app/Http/Controllers/Admin/LanguageController.php:33) | كتابة غير ماليّة | مسجَّل |  |
| GET | /admin/settings | admin.settings.index | PageController@settingsIndex (app/Http/Controllers/Admin/PageController.php:998) | قراءة | مسجَّل | **غير مكتمل**: ‎501‎ لمتجرٍ له رقمُ واتساب خاصّ أو رابطُ ربطٍ حديث (مصادرُ الجرس الثلاثة في shell/bell.ts: C10/C16) |
| POST | /admin/settings | admin.settings.update | SettingController@update (app/Http/Controllers/Admin/SettingController.php:332) | كتابة غير ماليّة | مسجَّل |  |
| POST | /admin/settings/accounting-policies | admin.settings.accountingPolicies.update | AccountingPolicyController@update (app/Http/Controllers/Admin/AccountingPolicyController.php:21) | مال/باقة | مسجَّل | يكتب صفَّ إعدادٍ وسطرَ سجلّ؛ وأثرُه على قيود ما يصدر بعده لمسار الدفتر |
| GET | /admin/settings/customer-portal | admin.settings.portal.index | RibbonPortalController@settings (app/Http/Controllers/Admin/RibbonPortalController.php:76) | قراءة | مسجَّل |  |
| DELETE | /admin/settings/customer-portal/links | admin.settings.portal.signOut | RibbonPortalController@signOut (app/Http/Controllers/Admin/RibbonPortalController.php:157) | كتابة غير ماليّة | مسجَّل |  |
| DELETE | /admin/settings/customer-portal/links/{link} | admin.settings.portal.link | RibbonPortalController@stopLink (app/Http/Controllers/Admin/RibbonPortalController.php:139) | كتابة غير ماليّة | مسجَّل |  |
| POST | /admin/settings/customer-portal/links/{link} | admin.settings.portal.allow | RibbonPortalController@allowLink (app/Http/Controllers/Admin/RibbonPortalController.php:148) | كتابة غير ماليّة | مسجَّل |  |
| POST | /admin/settings/customer-portal/staff | admin.settings.portal.staff | RibbonPortalController@staff (app/Http/Controllers/Admin/RibbonPortalController.php:120) | كتابة غير ماليّة | مسجَّل |  |
| POST | /admin/settings/documents/brand | admin.settings.documents.brand | TemplateController@brand (app/Http/Controllers/Admin/TemplateController.php:80) | كتابة غير ماليّة | مسجَّل |  |
| POST | /admin/settings/documents/cover | admin.settings.documents.cover | TemplateController@cover (app/Http/Controllers/Admin/TemplateController.php:104) | كتابة غير ماليّة | مسجَّل |  |
| POST | /admin/settings/logo | admin.settings.logo | SettingController@logo (app/Http/Controllers/Admin/SettingController.php:583) | كتابة غير ماليّة | مسجَّل |  |
| POST | /admin/settings/recovery-email | admin.settings.recovery.start | RecoveryEmailController@start (app/Http/Controllers/Admin/RecoveryEmailController.php:54) | كتابة غير ماليّة | مسجَّل |  |
| POST | /admin/settings/recovery-email/confirm | admin.settings.recovery.confirm | RecoveryEmailController@confirm (app/Http/Controllers/Admin/RecoveryEmailController.php:113) | كتابة غير ماليّة | مسجَّل |  |
| GET | /admin/settings/templates/{type} | admin.settings.templates.edit | TemplateController@edit (app/Http/Controllers/Admin/TemplateController.php:31) | قراءة | مسجَّل |  |
| POST | /admin/settings/templates/{type} | admin.settings.templates.update | TemplateController@update (app/Http/Controllers/Admin/TemplateController.php:49) | كتابة غير ماليّة | مسجَّل |  |
| POST | /admin/settings/templates/{type}/preview | admin.settings.templates.preview | TemplateController@preview (app/Http/Controllers/Admin/TemplateController.php:133) | كتابة غير ماليّة | مسجَّل |  |
| GET | /admin/settings/trash | admin.settings.trash | TrashController@index (app/Http/Controllers/Admin/TrashController.php:77) | قراءة | مسجَّل |  |
| GET | /admin/setup | admin.setup.index | SetupController@index (app/Http/Controllers/Admin/SetupController.php:29) | قراءة | مسجَّل |  |
| POST | /admin/setup/confirm | admin.setup.confirm | SetupController@confirm (app/Http/Controllers/Admin/SetupController.php:64) | كتابة غير ماليّة | مسجَّل |  |
| GET | /admin/subscription/addons | admin.subscription.addons | SubscriptionAddonController@index (app/Http/Controllers/Admin/SubscriptionAddonController.php:49) | مال/باقة | عند C10 | طلبُ إضافةٍ وتجديدها يُنشئ فاتورة اشتراك |
| PUT | /admin/subscription/addons/{id}/renews | admin.subscription.addons.renews | SubscriptionAddonController@renews (app/Http/Controllers/Admin/SubscriptionAddonController.php:94) | مال/باقة | عند C10 | طلبُ إضافةٍ وتجديدها يُنشئ فاتورة اشتراك |

## web → auth → export.tenant → tenant → business → panel → ability → plan → may:business.export → throttle:10,1

| الطريقة | المسار | الاسم | المتحكّم | الصنف | في Node | ملاحظة |
|---|---|---|---|---|---|---|
| POST | /admin/archives | admin.archives.store | BusinessArchiveController@store (app/Http/Controllers/Admin/BusinessArchiveController.php:155) | خارج الدفعة | عند C10 | نسخٌ واستعادةٌ مشفّرة لبيانات المتجر كلّها |

## web → auth → export.tenant → tenant → business → panel → ability → plan → may:business.export

| الطريقة | المسار | الاسم | المتحكّم | الصنف | في Node | ملاحظة |
|---|---|---|---|---|---|---|
| GET | /admin/archives/{archive}/download | admin.archives.download | BusinessArchiveController@download (app/Http/Controllers/Admin/BusinessArchiveController.php:215) | خارج الدفعة | عند C10 | نسخٌ واستعادةٌ مشفّرة لبيانات المتجر كلّها |
| GET | /admin/backup/download | admin.backup.download | BackupController@download (app/Http/Controllers/BackupController.php:45) | خارج الدفعة | عند C10 | نسخٌ واستعادةٌ مشفّرة لبيانات المتجر كلّها |
| GET | /admin/backup/latest/download | admin.backup.latest.download | BackupController@downloadLatest (app/Http/Controllers/BackupController.php:126) | خارج الدفعة | عند C10 | نسخٌ واستعادةٌ مشفّرة لبيانات المتجر كلّها |

## web → auth → export.tenant → tenant → business → panel → ability → plan → throttle:6,1

| الطريقة | المسار | الاسم | المتحكّم | الصنف | في Node | ملاحظة |
|---|---|---|---|---|---|---|
| POST | /admin/backup/create | admin.backup.create | BackupController@create (app/Http/Controllers/BackupController.php:110) | خارج الدفعة | عند C10 | نسخٌ واستعادةٌ مشفّرة لبيانات المتجر كلّها |

## web → auth → export.tenant → tenant → business → panel → ability → plan → throttle:10,1

| الطريقة | المسار | الاسم | المتحكّم | الصنف | في Node | ملاحظة |
|---|---|---|---|---|---|---|
| POST | /admin/subscription/addons | admin.subscription.addons.request | SubscriptionAddonController@request (app/Http/Controllers/Admin/SubscriptionAddonController.php:59) | مال/باقة | عند C10 | طلبُ إضافةٍ وتجديدها يُنشئ فاتورة اشتراك |

## web

| الطريقة | المسار | الاسم | المتحكّم | الصنف | في Node | ملاحظة |
|---|---|---|---|---|---|---|
| POST | /language | language.guest | LanguageController@guest (app/Http/Controllers/Admin/LanguageController.php:21) | كتابة غير ماليّة | مسجَّل |  |

## web → auth

| الطريقة | المسار | الاسم | المتحكّم | الصنف | في Node | ملاحظة |
|---|---|---|---|---|---|---|
| GET | /profile | profile.edit | ProfileController@edit (app/Http/Controllers/ProfileController.php:11) | قراءة | مسجَّل |  |
| PUT | /profile | profile.update | ProfileController@update (app/Http/Controllers/ProfileController.php:36) | كتابة غير ماليّة | مسجَّل |  |
