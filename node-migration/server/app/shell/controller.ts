/** C10 — ما تُسجَّل به المسارات (start/routes_c10.ts): كلُّ فعلٍ دالّةٌ في وحدته خلف وسائطها */
import * as auth from './auth.js'
import { health } from './health.js'
import * as recovery from './recovery.js'
import * as signup from './signup.js'
import { web } from './web.js'

export default class ShellController {
  showLogin = web([], auth.showLogin)
  attempt = web([], auth.attempt)
  logout = web([], auth.logout)
  demo = web([], auth.demo)
  forgetDevice = web([], auth.forgetDevice)
  guestLanguage = web([], auth.guestLanguage)
  subscriptionExpired = web(['auth'], auth.subscriptionExpired)
  stopImpersonating = web(['auth'], auth.stopImpersonating)
  health = web([], health)

  register = web(['guest'], signup.show)
  registerStore = web(['guest'], signup.store)

  forgotPassword = web([], recovery.requestLink)
  sendLink = web([], recovery.sendLink)
  resetPassword = web([], recovery.resetForm)
  resetStore = web([], recovery.reset)
  recoveryStart = web([], recovery.start)
  recoveryVerify = web([], recovery.verify)
  recoveryCheck = web([], recovery.check)
  recoveryResend = web([], recovery.resend)
  recoveryPassword = web([], recovery.password)
  recoveryStore = web([], recovery.store)
}
