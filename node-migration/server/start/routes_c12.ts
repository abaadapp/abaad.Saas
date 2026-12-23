/** C12 — حساباتُ المنصّة: الشركات وطلبات التسجيل والاشتراكات والباقات والإضافات والفواتير والمستندات. يُستورد بسطرٍ واحد من routes.ts بعد routes_t12. ما لا يُسجَّل يبقى عند Laravel. */
import router from '@adonisjs/core/services/router'
import { registerFromManifest } from '../app/manifest/register.js'
const Plans = () => import('../app/platform_accounts/controllers/plans.js')
const Addons = () => import('../app/platform_accounts/controllers/addons.js')
const Files = () => import('../app/platform_accounts/controllers/files.js')
const Businesses = () => import('../app/platform_accounts/controllers/businesses.js')

registerFromManifest({
  'super-admin.plans.store': [Plans, 'storePlan'],
  'super-admin.plans.update': [Plans, 'updatePlan'],
  'super-admin.subscriptions.update': [Plans, 'updateSubscription'],
  'super-admin.subscriptions.destroy': [Plans, 'destroySubscription'],
  'super-admin.businesses.store': [Businesses, 'store'],
  'super-admin.businesses.update': [Businesses, 'update'],
  'super-admin.businesses.destroy': [Businesses, 'destroy'],
  'super-admin.businesses.activate': [Businesses, 'activate'],
  'super-admin.businesses.account': [Businesses, 'account'],
  'super-admin.businesses.purge': [Businesses, 'purge'],
  'super-admin.businesses.purgeStatus': [Businesses, 'purgeStatus'],
  'super-admin.businesses.recovery.set': [Businesses, 'setRecovery'],
  'super-admin.businesses.recovery.resend': [Businesses, 'resendRecovery'],
  'super-admin.businesses.recovery.clear': [Businesses, 'clearRecovery'],
  'super-admin.businesses.impersonate': [Businesses, 'impersonate'],
  'super-admin.businesses.renew': [Plans, 'renew'],
  'super-admin.businesses.upgrade': [Plans, 'upgrade'],
  'super-admin.invoices.pay': [Plans, 'pay'],
  'super-admin.invoices.cancel': [Plans, 'cancelInvoice'],
  'super-admin.invoice-corrections.update': [Plans, 'corrections'],
  'super-admin.addons.store': [Addons, 'store'],
  'super-admin.addons.update': [Addons, 'update'],
  'super-admin.addons.plans': [Addons, 'plans'],
  'super-admin.addons.launch': [Addons, 'launch'],
  'super-admin.plans.policyPrice': [Addons, 'planPrice'],
  'super-admin.addonOrders.approve': [Addons, 'approve'],
  'super-admin.addonOrders.cancel': [Addons, 'cancelOrder'],
  'super-admin.businesses.addons.order': [Addons, 'order'],
  'super-admin.businesses.addons.order-many': [Addons, 'orderMany'],
  'super-admin.businesses.addons.grant': [Addons, 'grant'],
  'super-admin.businessAddons.renew': [Addons, 'renew'],
  'super-admin.businessAddons.renews': [Addons, 'renews'],
  'super-admin.businessAddons.end': [Addons, 'end'],
  'super-admin.businesses.agreement.preview': [Files, 'previewAgreement'],
  'super-admin.businesses.agreement.update': [Files, 'updateAgreement'],
  'super-admin.businesses.send-documents.state': [Files, 'sendState'],
  'super-admin.businesses.send-documents': [Files, 'send'],
  'super-admin.businesses.invoice-link.revoke': [Files, 'revokeLink'],
  'super-admin.businesses.invoice-link.reissue': [Files, 'reissueLink'],
  'super-admin.businesses.invoice-addendum': [Files, 'invoiceAddendum'],
  'super-admin.businesses.addendum': [Files, 'addendum'],
  'super-admin.agreements.link': [Files, 'relink'],
  'super-admin.signup-requests.agreement.issue': [Files, 'issueAgreement'],
  'super-admin.signup-requests.agreement.link': [Files, 'agreementLink'],
  'super-admin.businesses.attachments.store': [Files, 'attachToBusiness'],
  'super-admin.platform-attachments.show': [Files, 'attachment'],
  'super-admin.platform-attachments.destroy': [Files, 'deleteAttachment'],
  'super-admin.platform-invoice-design.show': [Files, 'design'],
  'super-admin.platform-invoice-design.save': [Files, 'saveDesign'],
})
// نموذجُ الشركة يُرسل POST ومعه ‎_method=put‎ ليرفع الشعار (Laravel يقرأ ‎_method‎ من الجسم)
router.post('/super-admin/businesses/:id', [Businesses, 'spoofed']).as('super-admin.businesses.update.spoofed')
