/** C12 — حساباتُ المنصّة: الشركات وطلبات التسجيل والاشتراكات والباقات والإضافات والفواتير والمستندات. يُستورد بسطرٍ واحد من routes.ts بعد routes_t12. ما لا يُسجَّل يبقى عند Laravel. */
import { registerFromManifest } from '../app/manifest/register.js'
const Plans = () => import('../app/platform_accounts/controllers/plans.js')
const Addons = () => import('../app/platform_accounts/controllers/addons.js')

registerFromManifest({
  'super-admin.plans.store': [Plans, 'storePlan'],
  'super-admin.plans.update': [Plans, 'updatePlan'],
  'super-admin.subscriptions.update': [Plans, 'updateSubscription'],
  'super-admin.subscriptions.destroy': [Plans, 'destroySubscription'],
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
})
