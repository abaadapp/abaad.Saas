/**
 * C10 — أبوابُ الدخول والاستعادة والتسجيل وصفحاتُ اللوحة المشتركة. الطريقةُ والمسارُ وقيودُه من المانيفست.
 * يلزمه في start/routes.ts سطرُ الاستيراد (PROGRESS-C10 §8؛ c10/hooks.py يطبّقه في نسخة الاختبار).
 */
import router from '@adonisjs/core/services/router'
import config from '@adonisjs/core/services/config'
import { registeredFromManifest, registerFromManifest } from '../app/manifest/register.js'

const C = () => import('../app/shell/controller.js')
const ROUTES: Parameters<typeof registerFromManifest>[0] = {
  'login': [C, 'showLogin'],
  'login.form': [C, 'showLogin'],
  'login.attempt': [C, 'attempt'],
  'demo.login': [C, 'demo'],
  'device.forget': [C, 'forgetDevice'],
  'language.guest': [C, 'guestLanguage'],
  'subscription.expired': [C, 'subscriptionExpired'],
  'impersonate.stop': [C, 'stopImpersonating'],
  'health': [C, 'health'],
  'routeGroups.show': [C, 'routeGroup'],
  'register': [C, 'register'],
  'register.store': [C, 'registerStore'],
  'password.request': [C, 'forgotPassword'],
  'password.email': [C, 'sendLink'],
  'password.reset': [C, 'resetPassword'],
  'password.update': [C, 'resetStore'],
  'recovery.start': [C, 'recoveryStart'],
  'recovery.verify': [C, 'recoveryVerify'],
  'recovery.check': [C, 'recoveryCheck'],
  'recovery.resend': [C, 'recoveryResend'],
  'recovery.password': [C, 'recoveryPassword'],
  'recovery.password.store': [C, 'recoveryStore'],

  'admin.setup.index': [C, 'setup'],
  'admin.setup.confirm': [C, 'confirmSetup'],
  'admin.goals.update': [C, 'goal'],
  'admin.currency.switch': [C, 'switchCurrency'],
  'admin.live.stamp': [C, 'live'],
  'admin.dashboard': [C, 'dashboard'],
  'admin.dashboard.phoneReview.dismiss': [C, 'dismissPhoneReview'],
  'admin.addons.active': [C, 'switchAddon'],
  'admin.search': [C, 'search'],
  'admin.archives.store': [C, 'archiveStore'],
  'admin.archives.download': [C, 'archiveDownload'],
  'admin.subscription.addons': [C, 'addons'],
  'admin.subscription.addons.request': [C, 'addonRequest'],
  'admin.subscription.addons.renews': [C, 'addonRenews'],
  'admin.backup.download': [C, 'backupDownload'],
  'admin.backup.frequency': [C, 'backupFrequency'],
  'admin.backup.create': [C, 'backupCreate'],
  'admin.backup.latest.download': [C, 'backupLatest'],
  'admin.backup.latest.restore': [C, 'backupRestoreLatest'],
  'admin.backup.restore': [C, 'backupRestore'],
  'admin.notifications.feed': [C, 'bellFeed'],
  'admin.notifications.dismiss': [C, 'bellDismiss'],
  'admin.notifications.clear': [C, 'bellClear'],
  'admin.notifications.open': [C, 'bellOpen'],
  'admin.notifications.done': [C, 'bellDone'],
  'admin.notifications.snooze': [C, 'bellSnooze'],
  'admin.notifications.reopen': [C, 'bellReopen'],
  'admin.notifications.history': [C, 'bellHistory'],
  'admin.help.index': [C, 'help'],
  'admin.help.show': [C, 'helpShow'],
  'admin.help.store': [C, 'helpStore'],
  'admin.help.reply': [C, 'helpReply'],
  'admin.help.attachment': [C, 'helpFile'],

  // المنصّة: مديرُها وموظّفُ مبيعاتها
  'admin.dashboard.app': [C, 'appHome'],
  'super-admin.search': [C, 'platformSearch'],
  'super-admin.language.update': [C, 'language'],
  'super-admin.notifications.feed': [C, 'bellFeed'],
  'super-admin.notifications.dismiss': [C, 'bellDismiss'],
  'super-admin.notifications.clear': [C, 'bellClear'],
  'super-admin.notifications.open': [C, 'bellOpen'],
  'super-admin.notifications.done': [C, 'bellDone'],
  'super-admin.notifications.snooze': [C, 'bellSnooze'],
  'super-admin.notifications.reopen': [C, 'bellReopen'],
  'super-admin.notifications.history': [C, 'bellHistory'],
  'super-admin.crm.language.update': [C, 'language'],
  'super-admin.crm.notifications.feed': [C, 'bellFeed'],
  'super-admin.crm.notifications.dismiss': [C, 'bellDismiss'],
  'super-admin.crm.notifications.clear': [C, 'bellClear'],
  'super-admin.crm.notifications.open': [C, 'bellOpen'],
  'super-admin.crm.notifications.done': [C, 'bellDone'],
  'super-admin.crm.notifications.snooze': [C, 'bellSnooze'],
  'super-admin.crm.notifications.reopen': [C, 'bellReopen'],
  'super-admin.crm.notifications.history': [C, 'bellHistory'],
}
registerFromManifest(ROUTES)
registerFromManifest({ logout: [C, 'logout'] }, { onlyMethods: ['GET'] })
// اسمٌ واحدٌ للطريقتين عند Laravel، والموجِّهُ هنا يرفض تكرارَه
router.post('/logout', [C, 'logout'] as any).as('logout.post')

// جسمُ multipart يقرؤه محرّكُ التحقّق كما تقرؤه PHP
const manual = config.get<string[]>('bodyparser.multipart.processManually')
for (const { pattern, method, name } of registeredFromManifest())
  if (method !== 'GET' && name in ROUTES) manual.push(pattern)
