/** C14 — المتحكّمُ الذي تُسجَّل به المسارات (start/routes_c14.ts) */
import * as catalog from './catalog.js'
import * as composition from './composition.js'
import { behind } from './http.js'
import * as products from './products.js'

export default class ProductsController {
  store = behind(products.store)
  update = behind(products.update)
  quickUpdate = behind(products.quickUpdate)
  duplicate = behind(products.duplicate)
  bulk = behind(products.bulk)
  websiteStatus = behind(products.websiteStatus)
  toggle = behind(products.toggle)
  destroy = behind(products.destroy)

  storeCategory = behind(catalog.storeCategory)
  updateCategory = behind(catalog.updateCategory)
  destroyCategory = behind(catalog.destroyCategory)
  categoryCard = behind(catalog.categoryCard)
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
}
