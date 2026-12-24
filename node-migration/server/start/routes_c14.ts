/**
 * C14 — مساراتُ ‎/admin/products‎. الطريقةُ والمسارُ وقيودُه من المانيفست، والترتيبُ ترتيبُ Laravel: الثابتُ قبل ‎{id}‎.
 * يلزمه في start/routes.ts سطرُ الاستيراد وحذفُ مسارات T5A/T5B للمنتجات (PROGRESS-C14 §8؛ c14/hooks.py يطبّقها في نسخة الاختبار).
 */
import config from '@adonisjs/core/services/config'
import { registeredFromManifest, registerFromManifest } from '../app/manifest/register.js'

const C = () => import('../app/products/controller.js')
/** محادثاتُ المنصّة (12-24، عن L-T12): المتحكّمُ مولَّدٌ من Laravel بمولّد C16، خلف سلسلة المنصّة نفسها */
const X = () => import('../app/t11/gen/controller.js')
const platform = (...names: string[]) => Object.fromEntries(names.map((n) => ['super-admin.' + n, [X, 'platform'] as [typeof X, string]]))
const ROUTES: Parameters<typeof registerFromManifest>[0] = {
  'admin.products.index': [C, 'index'],
  'admin.products.create': [C, 'createForm'],
  'admin.products.stockFeed': [C, 'stockFeed'],
  'admin.products.store': [C, 'store'],
  'admin.products.export.xlsx': [C, 'exportXlsx'],
  'admin.products.import.upload': [C, 'importUpload'],
  'admin.products.import.preview': [C, 'importPreview'],
  'admin.products.import.remap': [C, 'importRemap'],
  'admin.products.import.confirm': [C, 'importConfirm'],
  'admin.products.import.undo': [C, 'importUndo'],
  'admin.products.import.cancel': [C, 'importCancel'],

  'admin.boutiques.index': [C, 'boutiqueIndex'],
  'admin.boutiques.store': [C, 'boutiqueStore'],
  'admin.boutiques.sales': [C, 'boutiqueSales'],
  'admin.boutiques.sales.summary': [C, 'boutiqueSalesSummary'],
  'admin.boutiques.sales.order': [C, 'boutiqueSalesOrder'],
  'admin.boutiques.invoiceReview': [C, 'boutiqueInvoiceReview'],
  'admin.boutiques.sales.invoice': [C, 'boutiqueSalesInvoice'],
  'admin.boutiques.holds.pay': [C, 'boutiqueHoldPay'],
  'admin.boutiques.holds.release': [C, 'boutiqueHoldRelease'],
  'admin.boutiques.holds.review': [C, 'boutiqueHoldReview'],
  'admin.boutiques.show': [C, 'boutiqueShow'],
  'admin.boutiques.settle': [C, 'boutiqueSettle'],
  'admin.boutiques.components.pay': [C, 'boutiquePayComponents'],
  'admin.boutiques.refund': [C, 'boutiqueRefund'],
  'admin.boutiques.returns.review': [C, 'boutiqueReviewReturn'],
  'admin.boutiques.returns.receipt': [C, 'boutiqueReturnReceipt'],
  'admin.boutiques.returns.offset': [C, 'boutiqueReturnOffset'],
  'admin.boutiques.destroy': [C, 'boutiqueDestroy'],
  'admin.boutiques.update': [C, 'boutiqueUpdate'],
  'admin.boutiques.agreements.store': [C, 'boutiqueUnavailable'],
  'admin.boutiques.agreements.end': [C, 'boutiqueUnavailable'],
  'admin.boutiques.movements': [C, 'boutiqueUnavailable'],
  'admin.boutiques.attach': [C, 'boutiqueAttach'],

  'admin.seasons.index': [C, 'seasonIndex'],
  'admin.seasons.store': [C, 'seasonStore'],
  'admin.seasons.show': [C, 'seasonShow'],
  'admin.seasons.update': [C, 'seasonUpdate'],
  'admin.seasons.destroy': [C, 'seasonDestroy'],
  'admin.seasons.cycle': [C, 'seasonUpdateCycle'],
  'admin.seasons.products': [C, 'seasonProducts'],
  'admin.seasons.attach': [C, 'seasonAttach'],
  'admin.seasons.detach': [C, 'seasonDetach'],
  'admin.seasons.reminders.store': [C, 'seasonStoreReminder'],
  'admin.seasons.reminders.update': [C, 'seasonUpdateReminder'],
  'admin.seasons.reminders.read': [C, 'seasonAcknowledgeReminder'],
  'admin.seasons.reminders.destroy': [C, 'seasonDestroyReminder'],

  'admin.products.bulk': [C, 'bulk'],

  'admin.products.categories.store': [C, 'storeCategory'],
  'admin.products.categories.order': [C, 'orderCategories'],
  'admin.products.categories.update': [C, 'updateCategory'],
  'admin.products.categories.destroy': [C, 'destroyCategory'],
  'admin.products.categories.card': [C, 'categoryCard'],
  'admin.products.categories.cardImage': [C, 'categoryCardImage'],
  'admin.products.categories.cardImage.clear': [C, 'clearCategoryCardImage'],

  'admin.products.addons.store': [C, 'storeAddon'],
  'admin.products.addons.display': [C, 'addonsDisplay'],
  'admin.products.addons.update': [C, 'updateAddon'],
  'admin.products.addons.link': [C, 'link'],
  'admin.products.addons.unlink': [C, 'unlink'],
  'admin.products.addons.sync': [C, 'syncAddons'],
  'admin.products.addons.destroy': [C, 'destroyAddon'],

  'admin.products.variants.store': [C, 'storeVariant'],
  'admin.products.variants.update': [C, 'updateVariant'],
  'admin.products.variants.destroy': [C, 'destroyVariant'],
  'admin.products.recipe.store': [C, 'storeRecipeItem'],
  'admin.products.recipe.update': [C, 'updateRecipeItem'],
  'admin.products.recipe.destroy': [C, 'destroyRecipeItem'],
  'admin.products.boutique-parts.store': [C, 'storeBoutiquePart'],
  'admin.products.boutique-parts.destroy': [C, 'destroyBoutiquePart'],

  'admin.products.images.store': [C, 'imagesStore'],
  'admin.products.images.order': [C, 'imagesOrder'],
  'admin.products.images.promote': [C, 'imagesPromote'],
  'admin.products.images.destroy': [C, 'imagesDestroy'],
  'admin.products.images.destroyMain': [C, 'imagesDestroyMain'],

  'admin.products.restore': [C, 'restore'],
  'admin.products.purge': [C, 'purge'],
  'admin.products.edit': [C, 'edit'],
  'admin.products.show': [C, 'show'],
  'admin.products.duplicate': [C, 'duplicate'],
  'admin.products.toggle': [C, 'toggle'],
  'admin.products.quick': [C, 'quickUpdate'],
  'admin.products.websiteStatus': [C, 'websiteStatus'],
  'admin.products.update': [C, 'update'],
  'admin.products.destroy': [C, 'destroy'],

  // طلباتُ التزويد بين الفروع (بقرار المالك، 12-24)
  'admin.inventory.supply': [C, 'supplyIndex'],
  'admin.inventory.supply.store': [C, 'supplyStore'],
  'admin.inventory.supply.show': [C, 'supplyShow'],
  'admin.inventory.supply.approve': [C, 'supplyApprove'],
  'admin.inventory.supply.reject': [C, 'supplyReject'],
  'admin.inventory.supply.cancel': [C, 'supplyCancel'],

  ...platform(...['index', 'reply', 'assign', 'status', 'priority', 'toCrm', 'attachment'].map((n) => 'conversations.' + n)),
  ...platform('crm.conversations', ...['reply', 'attachment', 'start', 'suggest', 'feedback'].map((n) => 'crm.conversations.' + n)),
}
registerFromManifest(ROUTES)

// جسمُ multipart يقرؤه محرّكُ التحقّق كما تقرؤه PHP
const manual = config.get<string[]>('bodyparser.multipart.processManually')
for (const { pattern, method, name } of registeredFromManifest())
  if (method !== 'GET' && name in ROUTES) manual.push(pattern)
