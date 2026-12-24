# C10 — المسارات والخدمات (مولَّد: `node c10/routes.mjs`)

86 مسارًا؛ مسجَّلٌ في Node 86. عمودُ الخدمات مسحٌ نصّيّ لجسم الدالّة.

| الطريقة | المسار | الاسم | الوسائط بعد web | الدالّة | الخدمات | النوع | المال | في Node |
|---|---|---|---|---|---|---|---|---|
| GET | `/` | login | — | LoginController@showLogin | PosTerminal::current، PosTerminal::remembered، PosTerminal::businessName، Mailer::configured، Signup::open | قراءة | — | C10 |
| GET | `/admin/addons` | admin.addons.index | auth export.tenant tenant business panel ability plan | AddonController@index | Business::find، Product::where، Addon::where، CatalogQuickAddController::addonPayload، ProductCompositionController::stockItemOptions، ProductCompositionController::productOptions، Boutiques::options | قراءة | مبالغ | L-T5B (t5a) |
| PUT | `/admin/addons/{addon}/active` | admin.addons.active | auth export.tenant tenant business panel ability plan | AddonController@active | Addon::where، Activity::log، CatalogQuickAddController::addonPayload | كتابة | مبالغ | C10 |
| POST | `/admin/archives` | admin.archives.store | auth export.tenant tenant business panel ability plan may:business.export throttle:10,1 | BusinessArchiveController@store | Policy::manualAllowed، Period::week، Carbon::parse، Period::month، Archives::request | كتابة | — | C10 |
| GET | `/admin/archives/{archive}/download` | admin.archives.download | auth export.tenant tenant business panel ability plan may:business.export | BusinessArchiveController@download | BusinessArchive::where، Activity::log | كتابة | — | C10 |
| POST | `/admin/backup/create` | admin.backup.create | auth export.tenant tenant business panel ability plan throttle:6,1 | BackupController@create | BackupService::store، Activity::log | كتابة | — | C10 |
| GET | `/admin/backup/download` | admin.backup.download | auth export.tenant tenant business panel ability plan may:business.export | BackupController@download | Activity::log، BackupService::json، BackupService::filename | كتابة | — | C10 |
| POST | `/admin/backup/frequency` | admin.backup.frequency | auth export.tenant tenant business panel ability plan | BackupController@frequency | BackupService::setFrequency، Activity::log | كتابة | — | C10 |
| GET | `/admin/backup/latest/download` | admin.backup.latest.download | auth export.tenant tenant business panel ability plan may:business.export | BackupController@downloadLatest | BackupService::latest، Activity::log، BackupCipher::decrypt، BackupService::disk | كتابة | — | C10 |
| POST | `/admin/backup/latest/restore` | admin.backup.latest.restore | auth export.tenant tenant business panel ability plan | BackupController@restoreLatest | BackupService::latest، BackupService::readFile | كتابة | — | C10 |
| POST | `/admin/backup/restore` | admin.backup.restore | auth export.tenant tenant business panel ability plan | BackupController@restore | BackupService::read | كتابة | — | C10 |
| GET | `/admin/currency/{code}/switch` | admin.currency.switch | auth export.tenant tenant business panel ability plan | CurrencyController@switch | Demo::flushCurrency | قراءة | — | C10 |
| GET | `/admin/dashboard` | admin.dashboard | auth export.tenant tenant business panel ability plan | DashboardController@admin | Permissions::seesDashboardMoney، DashboardMetrics::period، DashboardMetrics::snapshot، AlertMetrics::catalog، Demo::bid، CustomerPhone::reviewCount، Demo::orders، Arr::except، Demo::topSellingProducts | قراءة | مبالغ | C10 |
| POST | `/admin/dashboard/phone-review/dismiss` | admin.dashboard.phoneReview.dismiss | auth export.tenant tenant business panel ability plan | DashboardController@dismissPhoneReview |  | كتابة | مبالغ | C10 |
| GET | `/admin/dashboard/stats` | admin.dashboard.stats | auth export.tenant tenant business panel ability plan | DashboardController@adminStats | DashboardMetrics::snapshot، Permissions::seesDashboardMoney | قراءة | مبالغ | C2 |
| GET | `/admin/export/customers` | admin.export.customers | auth export.tenant tenant business panel ability plan | ExportController@customers | Exports::csv، CustomersList::export | قراءة | مبالغ | C2 |
| GET | `/admin/export/expenses` | admin.export.expenses | auth export.tenant tenant business panel ability plan | ExportController@expenses | Exports::csv، ExpensesList::export | قراءة | مبالغ | C2 |
| GET | `/admin/export/inventory` | admin.export.inventory | auth export.tenant tenant business panel ability plan | ExportController@inventory | Exports::csv، InventoryList::export | قراءة | مبالغ | C2 |
| GET | `/admin/export/orders` | admin.export.orders | auth export.tenant tenant business panel ability plan | ExportController@orders | Exports::csv، PaidLinksList::chosen، PaidLinksList::export، AllSalesList::merges، AllSalesList::export، OrdersList::export | قراءة | مبالغ | C2 |
| GET | `/admin/export/products` | admin.export.products | auth export.tenant tenant business panel ability plan | ExportController@products | Exports::csv، ProductsList::export | قراءة | مبالغ | C2 |
| GET | `/admin/export/reports` | admin.export.reports | auth export.tenant tenant business panel ability plan | ExportController@reports | Reports::period، Reports::salesReport، SalesChannel::label، Reports::rowsFor، Demo::paymentBreakdown | قراءة | مبالغ | C2 |
| GET | `/admin/export/suppliers` | admin.export.suppliers | auth export.tenant tenant business panel ability plan | ExportController@suppliers | Exports::csv، SuppliersList::export | قراءة | مبالغ | C2 |
| GET | `/admin/export/transactions` | admin.export.transactions | auth export.tenant tenant business panel ability plan | ExportController@transactions | Exports::csv، TransactionsList::export | قراءة | مبالغ | C2 |
| POST | `/admin/goals` | admin.goals.update | auth export.tenant tenant business panel ability plan | GoalController@update | Demo::bid، Setting::updateOrCreate، Activity::log، Demo::money | كتابة | مبالغ | C10 |
| GET | `/admin/help` | admin.help.index | auth export.tenant tenant business panel ability plan | HelpController@index | Support::visibleTo، Support::digest، Support::statusLabel | قراءة | — | C10 |
| POST | `/admin/help` | admin.help.store | auth export.tenant tenant business panel ability plan | HelpController@store | Support::fileRules، Support::open، Support::attach | كتابة | — | C10 |
| GET | `/admin/help/{id}` | admin.help.show | auth export.tenant tenant business panel ability plan | HelpController@show | Support::markRead، Support::statusLabel، Support::channelLabel | كتابة | — | C10 |
| GET | `/admin/help/{id}/files/{attachment}` | admin.help.attachment | auth export.tenant tenant business panel ability plan | SupportAttachmentController@__invoke | SupportConversation::findOrFail، Support::visibleTo، SupportAttachment::find، SupportAttachment::whereKey | قراءة | — | C10 |
| POST | `/admin/help/{id}/reply` | admin.help.reply | auth export.tenant tenant business panel ability plan | HelpController@reply | Support::fileRules، Support::businessReplied، Support::attach | كتابة | — | C10 |
| GET | `/admin/live/stamp` | admin.live.stamp | auth export.tenant tenant business panel ability plan throttle:240,1 | LiveStampController@show | LiveStamp::payload، Demo::bid | قراءة | — | C10 |
| POST | `/admin/notifications/clear` | admin.notifications.clear | auth export.tenant tenant business panel ability plan | NotificationController@clear | Demo::allNotifications، Notifications::kindOfItem، DismissedNotification::firstOrCreate | كتابة | — | C10 |
| POST | `/admin/notifications/dismiss` | admin.notifications.dismiss | auth export.tenant tenant business panel ability plan | NotificationController@dismiss | Notifications::resolveOf، Notifications::kindOfItem، DismissedNotification::firstOrCreate | كتابة | — | C10 |
| POST | `/admin/notifications/done` | admin.notifications.done | auth export.tenant tenant business panel ability plan | NotificationController@done | Notifications::kindOfItem، Notifications::resolveOf | كتابة | — | C10 |
| GET | `/admin/notifications/feed` | admin.notifications.feed | auth export.tenant tenant business panel ability plan | NotificationController@feed | Demo::bid، BoutiqueAccess::hidesSales، Order::where، Demo::currentBranchId، Demo::notificationFeed، Demo::customerLabel | قراءة | — | C10 |
| GET | `/admin/notifications/history` | admin.notifications.history | auth export.tenant tenant business panel ability plan | NotificationController@history | NotificationState::where | قراءة | — | C10 |
| POST | `/admin/notifications/open` | admin.notifications.open | auth export.tenant tenant business panel ability plan | NotificationController@open | Notifications::kindOfItem | كتابة | — | C10 |
| POST | `/admin/notifications/reopen` | admin.notifications.reopen | auth export.tenant tenant business panel ability plan | NotificationController@reopen |  | كتابة | — | C10 |
| POST | `/admin/notifications/snooze` | admin.notifications.snooze | auth export.tenant tenant business panel ability plan | NotificationController@snooze | Notifications::kindOfItem | كتابة | — | C10 |
| GET | `/admin/search` | admin.search | auth export.tenant tenant business panel ability plan | SearchController@admin | Search::term، Demo::bid، Search::like، Product::where، Demo::ln، Order::where، Customer::where، Supplier::where | قراءة | — | C10 |
| GET | `/admin/setup` | admin.setup.index | auth export.tenant tenant business panel ability plan | SetupController@index | Business::findOrFail، Demo::bid، Setting::where، Vat::enabled، ShopIdentity::steps، ShopIdentity::confirmed | قراءة | — | C10 |
| POST | `/admin/setup/confirm` | admin.setup.confirm | auth export.tenant tenant business panel ability plan | SetupController@confirm | Business::findOrFail، Demo::bid، Activity::log | كتابة | — | C10 |
| GET | `/admin/subscription/addons` | admin.subscription.addons | auth export.tenant tenant business panel ability plan | SubscriptionAddonController@index | AddonViews::forMerchant، Demo::displayCurrency، Permissions::isOwner | قراءة | مبالغ | C10 |
| POST | `/admin/subscription/addons` | admin.subscription.addons.request | auth export.tenant tenant business panel ability plan throttle:10,1 | SubscriptionAddonController@request | Permissions::isOwner، SubscriptionAddon::where، AddonOrders::request | كتابة | مبالغ | C10 |
| PUT | `/admin/subscription/addons/{id}/renews` | admin.subscription.addons.renews | auth export.tenant tenant business panel ability plan | SubscriptionAddonController@renews | BusinessAddon::where، AddonOrders::setRenews | كتابة | مبالغ | C10 |
| GET | `/app` | admin.dashboard.app | auth export.tenant tenant business plan | DashboardController@app | Permissions::entersBySections، Permissions::homeFor، Permissions::routeAction، Permissions::sectionFromRoute، Permissions::seesDashboardMoney، Demo::todayCards | قراءة | — | C10 |
| GET | `/demo-login/{role}` | demo.login | — | LoginController@demo | User::where، PosTerminal::rememberBusiness | كتابة | — | C10 |
| POST | `/forget-device` | device.forget | — | LoginController@forgetDevice | PosTerminal::forget، Permissions::homeFor | كتابة | — | C10 |
| GET | `/forgot-password` | password.request | — | PasswordResetController@request |  | قراءة | — | C10 |
| POST | `/forgot-password` | password.email | — | PasswordResetController@send | User::with، Tenancy::blockReason، Tenancy::isHard، Password::broker، Activity::log | كتابة | — | C10 |
| GET | `/health` | health | — | HealthController@__invoke |  | قراءة | — | C10 |
| POST | `/language` | language.guest | — | LanguageController@guest |  | كتابة | — | C10 (يحلّ محلّ باب C4) |
| GET | `/login` | login.form | — | LoginController@showLogin | PosTerminal::current، PosTerminal::remembered، PosTerminal::businessName، Mailer::configured، Signup::open | قراءة | — | C10 |
| POST | `/login` | login.attempt | — | LoginController@attempt | Activity::log، PosTerminal::rememberBusiness | كتابة | — | C10 |
| GET | `/logout` | logout | — | LoginController@logout | Activity::log | كتابة | — | C10 |
| POST | `/logout` | logout | — | LoginController@logout | Activity::log | كتابة | — | C10 |
| POST | `/recovery/password` | recovery.password.store | — | AccountRecoveryController@store | PasswordRule::min، RecoveryOtp::resolve، PasswordRecoveryOtp::where، Activity::log | كتابة | — | C10 |
| GET | `/recovery/password/{challenge}` | recovery.password | — | AccountRecoveryController@password | RecoveryOtp::resolve | قراءة | — | C10 |
| POST | `/recovery/resend` | recovery.resend | — | AccountRecoveryController@resend | RecoveryOtp::resolve | كتابة | — | C10 |
| POST | `/recovery/start` | recovery.start | — | AccountRecoveryController@start | RecoveryOtp::openChallenge، Activity::log | كتابة | — | C10 |
| POST | `/recovery/verify` | recovery.check | — | AccountRecoveryController@check | RecoveryOtp::resolve، RecoveryOtp::check، Activity::log | كتابة | — | C10 |
| GET | `/recovery/verify/{challenge}` | recovery.verify | — | AccountRecoveryController@verify | RecoveryOtp::resolve، RecoveryEmail::mask | قراءة | — | C10 |
| GET | `/register` | register | guest | RegisterController@show | Signup::open، BusinessTypes::options، Plan::where، Signup::ready | قراءة | — | C10 |
| POST | `/register` | register.store | guest | RegisterController@store | Signup::open، Signup::register، PosTerminal::rememberBusiness، Activity::log | كتابة | — | C10 |
| POST | `/reset-password` | password.update | — | PasswordResetController@store | PasswordRule::min، Password::reset، Activity::log | كتابة | — | C10 |
| GET | `/reset-password/{token}` | password.reset | — | PasswordResetController@reset |  | قراءة | — | C10 |
| POST | `/stop-impersonating` | impersonate.stop | auth | ImpersonationController@stop | User::find، TenantSwitch::reset، Tenancy::blockReason، UserSessions::supportStillValid، Activity::log | كتابة | — | C10 |
| GET | `/subscription-expired` | subscription.expired | auth | SubscriptionExpiredController@__invoke | Tenancy::blockReason، Setting::whereNull | قراءة | مبالغ | C10 |
| POST | `/super-admin/crm/language` | super-admin.crm.language.update | auth role:platform_sales tenant | LanguageController@update | Activity::log | كتابة | — | C10 |
| POST | `/super-admin/crm/notifications/clear` | super-admin.crm.notifications.clear | auth role:platform_sales tenant | NotificationController@clear | Demo::allNotifications، Notifications::kindOfItem، DismissedNotification::firstOrCreate | كتابة | — | C10 |
| POST | `/super-admin/crm/notifications/dismiss` | super-admin.crm.notifications.dismiss | auth role:platform_sales tenant | NotificationController@dismiss | Notifications::resolveOf، Notifications::kindOfItem، DismissedNotification::firstOrCreate | كتابة | — | C10 |
| POST | `/super-admin/crm/notifications/done` | super-admin.crm.notifications.done | auth role:platform_sales tenant | NotificationController@done | Notifications::kindOfItem، Notifications::resolveOf | كتابة | — | C10 |
| GET | `/super-admin/crm/notifications/feed` | super-admin.crm.notifications.feed | auth role:platform_sales tenant | NotificationController@feed | Demo::bid، BoutiqueAccess::hidesSales، Order::where، Demo::currentBranchId، Demo::notificationFeed، Demo::customerLabel | قراءة | — | C10 |
| GET | `/super-admin/crm/notifications/history` | super-admin.crm.notifications.history | auth role:platform_sales tenant | NotificationController@history | NotificationState::where | قراءة | — | C10 |
| POST | `/super-admin/crm/notifications/open` | super-admin.crm.notifications.open | auth role:platform_sales tenant | NotificationController@open | Notifications::kindOfItem | كتابة | — | C10 |
| POST | `/super-admin/crm/notifications/reopen` | super-admin.crm.notifications.reopen | auth role:platform_sales tenant | NotificationController@reopen |  | كتابة | — | C10 |
| POST | `/super-admin/crm/notifications/snooze` | super-admin.crm.notifications.snooze | auth role:platform_sales tenant | NotificationController@snooze | Notifications::kindOfItem | كتابة | — | C10 |
| POST | `/super-admin/language` | super-admin.language.update | auth role:super_admin tenant | LanguageController@update | Activity::log | كتابة | — | C10 |
| POST | `/super-admin/notifications/clear` | super-admin.notifications.clear | auth role:super_admin tenant | NotificationController@clear | Demo::allNotifications، Notifications::kindOfItem، DismissedNotification::firstOrCreate | كتابة | — | C10 |
| POST | `/super-admin/notifications/dismiss` | super-admin.notifications.dismiss | auth role:super_admin tenant | NotificationController@dismiss | Notifications::resolveOf، Notifications::kindOfItem، DismissedNotification::firstOrCreate | كتابة | — | C10 |
| POST | `/super-admin/notifications/done` | super-admin.notifications.done | auth role:super_admin tenant | NotificationController@done | Notifications::kindOfItem، Notifications::resolveOf | كتابة | — | C10 |
| GET | `/super-admin/notifications/feed` | super-admin.notifications.feed | auth role:super_admin tenant | NotificationController@feed | Demo::bid، BoutiqueAccess::hidesSales، Order::where، Demo::currentBranchId، Demo::notificationFeed، Demo::customerLabel | قراءة | — | C10 |
| GET | `/super-admin/notifications/history` | super-admin.notifications.history | auth role:super_admin tenant | NotificationController@history | NotificationState::where | قراءة | — | C10 |
| POST | `/super-admin/notifications/open` | super-admin.notifications.open | auth role:super_admin tenant | NotificationController@open | Notifications::kindOfItem | كتابة | — | C10 |
| POST | `/super-admin/notifications/reopen` | super-admin.notifications.reopen | auth role:super_admin tenant | NotificationController@reopen |  | كتابة | — | C10 |
| POST | `/super-admin/notifications/snooze` | super-admin.notifications.snooze | auth role:super_admin tenant | NotificationController@snooze | Notifications::kindOfItem | كتابة | — | C10 |
| GET | `/super-admin/search` | super-admin.search | auth role:super_admin tenant | SearchController@super | Search::term، Search::like، Business::where، User::where | قراءة | — | C10 |
