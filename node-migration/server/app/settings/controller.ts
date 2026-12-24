/** C4 — المتحكّمُ الذي تُسجَّل به المسارات (start/routes_c4.ts): كلُّ فعلٍ دالّةٌ في وحدته خلف `merchant()` */
import type { HttpContext } from '@adonisjs/core/http'
import * as activity from './activity_page.js'
import * as alerts from './alerts.js'
import * as branches from './branches.js'
import * as devices from './devices.js'
import * as employees from './employees.js'
import { merchant, type Handler } from './http.js'
import * as titles from './job_titles.js'
import * as policies from './policies.js'
import * as portal from './portal.js'
import * as profile from './profile.js'
import * as recovery from './recovery_email.js'
import * as settings from './settings.js'
import * as settingsPage from './settings_page.js'
import * as setup from './setup.js'
import * as templates from './templates.js'
import * as trash from './trash.js'

const behind = (handler: Handler, gate?: 'auth') => (ctx: HttpContext) =>
  merchant(ctx, handler, gate)
export default class SettingsController {
  branchesIndex = behind(branches.index)
  branchesStore = behind(branches.store)
  branchesUpdate = behind(branches.update)
  branchesDestroy = behind(branches.destroy)
  branchesRestore = behind(branches.restore)
  branchSwitch = behind(branches.switchBranch)

  employeesIndex = behind(employees.index)
  employeesCreate = behind(employees.create)
  employeesStore = behind(employees.store)
  employeesShow = behind(employees.show)
  employeesEdit = behind(employees.edit)
  employeesUpdate = behind(employees.update)
  employeesToggle = behind(employees.toggle)
  employeesResetPassword = behind(employees.resetPassword)
  employeesInboxAccess = behind(employees.inboxAccess)

  titlesStore = behind(titles.store)
  titlesUpdate = behind(titles.update)
  titlesDestroy = behind(titles.destroy)

  portalIndex = behind(portal.index)
  portalStaff = behind(portal.saveStaff)
  portalSignOut = behind(portal.signOutAll)
  portalStop = behind(portal.stop)
  portalAllow = behind(portal.allow)

  setupIndex = behind(setup.index)
  setupConfirm = behind(setup.confirm)
  trashIndex = behind(trash.index)
  settingsIndex = behind(settingsPage.index)
  settingsUpdate = behind(settings.update)
  templateEdit = behind(templates.edit)
  templateUpdate = behind(templates.update)
  templatePreview = behind(templates.preview)
  recoveryStart = behind(recovery.start)
  recoveryConfirm = behind(recovery.confirm)
  documentsBrand = behind(templates.saveBrand)
  policiesUpdate = behind(policies.update)
  settingsLogo = behind(templates.logo)
  documentsCover = behind(templates.cover)
  alertsStore = behind(alerts.store)
  alertsUpdate = behind(alerts.update)
  alertsDestroy = behind(alerts.destroy)

  devicesIndex = behind(devices.index)
  devicesUpdate = behind(devices.update)
  devicesRevoke = behind(devices.revoke)
  devicesDestroy = behind(devices.destroy)
  peripheralsStore = behind(devices.addPeripheral)
  peripheralsUpdate = behind(devices.updatePeripheral)
  peripheralsDestroy = behind(devices.destroyPeripheral)

  activityIndex = behind(activity.index)
  profileEdit = behind(profile.edit, 'auth')
  profileUpdate = behind(profile.update, 'auth')
  language = behind(profile.language)
  guestLanguage = (ctx: HttpContext) => profile.guestLanguage(ctx)
}
