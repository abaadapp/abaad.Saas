/** C14 — المتحكّمُ الذي تُسجَّل به المسارات (start/routes_c14.ts) */
import * as boutiques from './boutiques.js'
import * as catalog from './catalog.js'
import * as composition from './composition.js'
import { exportXlsx } from './export.js'
import { behind } from './http.js'
import * as images from './images.js'
import * as imports from './import.js'
import * as inventory from './inventory.js'
import { adjustmentStore, movementStore, stocktakeApply } from '../t5b/inventory.js'
import * as products from './products.js'
import * as reads from './reads.js'
import * as seasons from './seasons.js'
import * as supply from './supply.js'
import * as trash from './trash.js'

export default class ProductsController {
  index = behind(reads.index)
  stockFeed = behind(reads.stockFeed)
  createForm = behind(reads.createForm)
  show = behind(reads.show)
  edit = behind(reads.edit)

  inventoryIndex = behind(inventory.inventoryIndex)
  stocktake = behind(inventory.stocktake)
  adjustments = behind(inventory.adjustments)
  addonsIndex = behind(inventory.addonsIndex)
  adjustmentStore = behind(adjustmentStore)
  stocktakeApply = behind(stocktakeApply)
  movementStore = behind(movementStore)

  store = behind(products.store)
  update = behind(products.update)
  quickUpdate = behind(products.quickUpdate)
  duplicate = behind(products.duplicate)
  bulk = behind(products.bulk)
  websiteStatus = behind(products.websiteStatus)
  toggle = behind(products.toggle)
  destroy = behind(products.destroy)
  restore = behind(trash.restore)
  purge = behind(trash.purge)

  imagesStore = behind(images.storeImages)
  imagesOrder = behind(images.order)
  imagesPromote = behind(images.promote)
  imagesDestroy = behind(images.destroy)
  imagesDestroyMain = behind(images.destroyMain)

  exportXlsx = exportXlsx
  importUpload = behind(imports.upload)
  importPreview = behind(imports.preview)
  importRemap = behind(imports.remap)
  importConfirm = behind(imports.confirm)
  importUndo = behind(imports.undo)
  importCancel = behind(imports.cancel)

  seasonIndex = behind(seasons.index)
  seasonStore = behind(seasons.store)
  seasonShow = behind(seasons.show)
  seasonUpdate = behind(seasons.update)
  seasonDestroy = behind(seasons.destroy)
  seasonUpdateCycle = behind(seasons.updateCycle)
  seasonProducts = behind(seasons.products)
  seasonAttach = behind(seasons.attach)
  seasonDetach = behind(seasons.detach)
  seasonStoreReminder = behind(seasons.storeReminder)
  seasonUpdateReminder = behind(seasons.updateReminder)
  seasonAcknowledgeReminder = behind(seasons.acknowledgeReminder)
  seasonDestroyReminder = behind(seasons.destroyReminder)

  boutiqueIndex = behind(boutiques.index)
  boutiqueSales = behind(boutiques.sales)
  boutiqueSalesSummary = behind(boutiques.salesSummary)
  boutiqueSalesOrder = behind(boutiques.salesOrder)
  boutiqueShow = behind(boutiques.show)
  boutiqueSettle = behind(boutiques.settle)
  boutiquePayComponents = behind(boutiques.payComponents)
  boutiqueRefund = behind(boutiques.refund)
  boutiqueReviewReturn = behind(boutiques.reviewReturn)
  boutiqueReturnReceipt = behind(boutiques.returnReceipt)
  boutiqueReturnOffset = behind(boutiques.returnOffset)
  boutiqueSalesInvoice = behind(boutiques.salesInvoice)
  boutiqueInvoiceReview = behind(boutiques.invoiceReview)
  boutiqueHoldPay = behind(boutiques.holdPay)
  boutiqueHoldRelease = behind(boutiques.holdRelease)
  boutiqueHoldReview = behind(boutiques.holdReview)
  boutiqueStore = behind(boutiques.store)
  boutiqueUpdate = behind(boutiques.update)
  boutiqueDestroy = behind(boutiques.destroy)
  boutiqueAttach = behind(boutiques.attach)
  boutiqueUnavailable = behind(boutiques.unavailable)

  storeCategory = behind(catalog.storeCategory)
  updateCategory = behind(catalog.updateCategory)
  destroyCategory = behind(catalog.destroyCategory)
  categoryCard = behind(catalog.categoryCard)
  categoryCardImage = behind(catalog.categoryCardImage)
  clearCategoryCardImage = behind(catalog.clearCategoryCardImage)
  orderCategories = behind(catalog.orderCategories)
  storeAddon = behind(catalog.storeAddon)
  updateAddon = behind(catalog.updateAddon)
  addonsDisplay = behind(catalog.addonsDisplay)
  link = behind(catalog.link)
  unlink = behind(catalog.unlink)

  storeVariant = behind(composition.storeVariant)
  updateVariant = behind(composition.updateVariant)
  destroyVariant = behind(composition.destroyVariant)
  storeRecipeItem = behind(composition.storeRecipeItem)
  updateRecipeItem = behind(composition.updateRecipeItem)
  destroyRecipeItem = behind(composition.destroyRecipeItem)
  syncAddons = behind(composition.syncAddons)
  destroyAddon = behind(composition.destroyAddon)
  storeBoutiquePart = behind(composition.storeBoutiquePart)
  destroyBoutiquePart = behind(composition.destroyBoutiquePart)

  supplyIndex = behind(supply.supplyIndex)
  supplyStore = behind(supply.supplyStore)
  supplyShow = behind(supply.supplyShow)
  supplyApprove = behind(supply.supplyApprove)
  supplyReject = behind(supply.supplyReject)
  supplyCancel = behind(supply.supplyCancel)
}
