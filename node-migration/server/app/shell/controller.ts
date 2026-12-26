/** C10 — ما تُسجَّل به المسارات (start/routes_c10.ts): كلُّ فعلٍ دالّةٌ في وحدته خلف وسائطها */
import { DIAGNOSTICS } from '../core/diagnostics.js'
import type { HttpContext } from '@adonisjs/core/http'
import * as addons from './addons.js'
import { appHome } from './app_home.js'
import * as archives from './archives.js'
import * as auth from './auth.js'
import { health } from './health.js'
import { routeGroup } from './route_groups.js'
import * as backup from './backup.js'
import { dashboard } from './dashboard.js'
import T4Controller from '../controllers/t4_controller.js'
import * as help from './help.js'
import * as bell from './notifications.js'
import * as pages from './pages.js'
import * as recovery from './recovery.js'
import { platformSearch, search } from './search.js'
import * as signup from './signup.js'
import { web } from './web.js'

const home = web(dashboard)

export default class ShellController {
  showLogin = web(auth.showLogin)
  attempt = web(auth.attempt)
  logout = web(auth.logout)
  demo = web(auth.demo)
  forgetDevice = web(auth.forgetDevice)
  guestLanguage = web(auth.guestLanguage)
  language = web(auth.language)
  subscriptionExpired = web(auth.subscriptionExpired)
  stopImpersonating = web(auth.stopImpersonating)
  health = web(health)
  routeGroup = web(routeGroup)

  register = web(signup.show)
  registerStore = web(signup.store)

  forgotPassword = web(recovery.requestLink)
  sendLink = web(recovery.sendLink)
  resetPassword = web(recovery.resetForm)
  resetStore = web(recovery.reset)
  recoveryStart = web(recovery.start)
  recoveryVerify = web(recovery.verify)
  recoveryCheck = web(recovery.check)
  recoveryResend = web(recovery.resend)
  recoveryPassword = web(recovery.password)
  recoveryStore = web(recovery.store)

  setup = web(pages.setup)
  confirmSetup = web(pages.confirmSetup)
  goal = web(pages.goal)
  switchCurrency = web(pages.switchCurrency)
  live = web(pages.live)
  dismissPhoneReview = web(pages.dismissPhoneReview)
  switchAddon = web(pages.switchAddon)
  search = web(search)
  platformSearch = web(platformSearch)
  appHome = web(appHome)

  help = web(help.index)
  helpShow = web(help.show)
  helpStore = web(help.store)
  helpReply = web(help.reply)
  helpFile = web(help.file)

  archiveStore = web(archives.store)
  archiveDownload = web(archives.download)

  /** والترويسةُ التشخيصيّة لاختبار الشريط الجانبيّ (T4) تبقى عند صاحبها */
  dashboard = (ctx: HttpContext) =>
    DIAGNOSTICS && ctx.request.header('x-t4-passthrough') ? new T4Controller().entry(ctx) : home(ctx)

  addons = web(addons.index)
  addonRequest = web(addons.request)
  addonRenews = web(addons.renews)

  backupDownload = web(backup.download)
  backupFrequency = web(backup.frequency)
  backupCreate = web(backup.create)
  backupLatest = web(backup.downloadLatest)
  backupRestoreLatest = web(backup.restoreLatest)
  backupRestore = web(backup.restore)

  bellFeed = web(bell.feed)
  bellDismiss = web(bell.dismiss)
  bellClear = web(bell.clear)
  bellOpen = web(bell.open)
  bellDone = web(bell.done)
  bellSnooze = web(bell.snooze)
  bellReopen = web(bell.reopen)
  bellHistory = web(bell.history)
}
