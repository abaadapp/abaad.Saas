/**
 * C4 — مساراتُ الإعدادات والموظّفين والفروع. الطريقةُ والمسارُ وقيودُه من المانيفست.
 * يلزمه في start/routes.ts سطرُ الاستيراد وحذفُ سطرَي ‎/admin/branches‎ من T4 (PROGRESS-C4 §8؛ c4/hooks.py يطبّقها في نسخة الاختبار).
 */
import config from '@adonisjs/core/services/config'
import { registeredFromManifest, registerFromManifest } from '../app/manifest/register.js'

const C = () => import('../app/settings/controller.js')
const ROUTES: Parameters<typeof registerFromManifest>[0] = {
  'admin.branches.index': [C, 'branchesIndex'],
  'admin.branches.store': [C, 'branchesStore'],
  'admin.branches.update': [C, 'branchesUpdate'],
  'admin.branches.destroy': [C, 'branchesDestroy'],
  'admin.branches.restore': [C, 'branchesRestore'],
  'admin.branch.switch': [C, 'branchSwitch'],

  'admin.employees.index': [C, 'employeesIndex'],
  'admin.employees.create': [C, 'employeesCreate'],
  'admin.employees.store': [C, 'employeesStore'],
  'admin.employees.inboxAccess': [C, 'employeesInboxAccess'],
  'admin.employees.edit': [C, 'employeesEdit'],
  'admin.employees.update': [C, 'employeesUpdate'],
  'admin.employees.toggle': [C, 'employeesToggle'],
  'admin.employees.resetPassword': [C, 'employeesResetPassword'],
  'admin.employees.show': [C, 'employeesShow'],

  'admin.jobTitles.store': [C, 'titlesStore'],
  'admin.jobTitles.update': [C, 'titlesUpdate'],
  'admin.jobTitles.destroy': [C, 'titlesDestroy'],

  'admin.setup.index': [C, 'setupIndex'],
  'admin.setup.confirm': [C, 'setupConfirm'],
  'admin.settings.portal.index': [C, 'portalIndex'],
  'admin.settings.portal.staff': [C, 'portalStaff'],
  'admin.settings.portal.signOut': [C, 'portalSignOut'],
  'admin.settings.portal.link': [C, 'portalStop'],
  'admin.settings.portal.allow': [C, 'portalAllow'],
  'admin.settings.trash': [C, 'trashIndex'],
  'admin.settings.index': [C, 'settingsIndex'],
  'admin.settings.recovery.start': [C, 'recoveryStart'],
  'admin.settings.recovery.confirm': [C, 'recoveryConfirm'],
  'admin.settings.templates.preview': [C, 'templatePreview'],
  'admin.settings.update': [C, 'settingsUpdate'],
  'admin.settings.accountingPolicies.update': [C, 'policiesUpdate'],
  'admin.settings.logo': [C, 'settingsLogo'],
  'admin.settings.templates.edit': [C, 'templateEdit'],
  'admin.settings.templates.update': [C, 'templateUpdate'],
  'admin.settings.documents.brand': [C, 'documentsBrand'],
  'admin.settings.documents.cover': [C, 'documentsCover'],
  'admin.alerts.store': [C, 'alertsStore'],
  'admin.alerts.update': [C, 'alertsUpdate'],
  'admin.alerts.destroy': [C, 'alertsDestroy'],

  'admin.devices.index': [C, 'devicesIndex'],
  'admin.devices.update': [C, 'devicesUpdate'],
  'admin.devices.revoke': [C, 'devicesRevoke'],
  'admin.devices.destroy': [C, 'devicesDestroy'],
  'admin.devices.peripherals.store': [C, 'peripheralsStore'],
  'admin.devices.peripherals.update': [C, 'peripheralsUpdate'],
  'admin.devices.peripherals.destroy': [C, 'peripheralsDestroy'],

  'admin.activity.index': [C, 'activityIndex'],
  'profile.edit': [C, 'profileEdit'],
  'profile.update': [C, 'profileUpdate'],
  'admin.language.update': [C, 'language'],
  'language.guest': [C, 'guestLanguage'],
}
registerFromManifest(ROUTES)

// جسمُ multipart يقرؤه محرّكُ التحقّق كما تقرؤه PHP، فلا يسبقه إليه قارئُ الإطار (القائمةُ أنماطٌ حرفيّة لا بادئات)
const manual = config.get<string[]>('bodyparser.multipart.processManually')
for (const { pattern, method, name } of registeredFromManifest())
  if (method !== 'GET' && name in ROUTES) manual.push(pattern)
