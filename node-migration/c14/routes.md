# C14 — routes (generated from manifest/routes.json)

| # | method | uri | name | action | extra middleware | page |
|---|---|---|---|---|---|---|
| 1 | GET | /admin/products | admin.products.index | ProductController@index | plan | Admin/Products/Index |
| 2 | POST | /admin/products | admin.products.store | ProductController@store | plan |  |
| 3 | POST | /admin/products/addons | admin.products.addons.store | CatalogQuickAddController@storeAddon | plan |  |
| 4 | PUT | /admin/products/addons/display | admin.products.addons.display | CatalogQuickAddController@addonsDisplay | plan |  |
| 5 | PUT | /admin/products/addons/{addon} | admin.products.addons.update | CatalogQuickAddController@updateAddon | plan |  |
| 6 | GET | /admin/products/boutiques | admin.boutiques.index | BoutiqueController@index | plan | Admin/Boutiques/Index |
| 7 | POST | /admin/products/boutiques | admin.boutiques.store | BoutiqueController@store | plan |  |
| 8 | GET | /admin/products/boutiques/invoice-review | admin.boutiques.invoiceReview | BoutiqueInvoiceReviewController@index | plan may:boutique.invoiceMoney |  |
| 9 | GET | /admin/products/boutiques/sales | admin.boutiques.sales | BoutiqueController@sales | plan |  |
| 10 | GET | /admin/products/boutiques/sales/invoices/{invoice} | admin.boutiques.sales.invoice | BoutiqueController@salesInvoice | plan may:boutique.invoiceMoney |  |
| 11 | GET | /admin/products/boutiques/sales/orders/{order} | admin.boutiques.sales.order | BoutiqueController@salesOrder | plan |  |
| 12 | GET | /admin/products/boutiques/sales/summary | admin.boutiques.sales.summary | BoutiqueController@salesSummary | plan |  |
| 13 | DELETE | /admin/products/boutiques/{id} | admin.boutiques.destroy | BoutiqueController@destroy | plan |  |
| 14 | GET | /admin/products/boutiques/{id} | admin.boutiques.show | BoutiqueController@show | plan | Admin/Boutiques/Show |
| 15 | PUT | /admin/products/boutiques/{id} | admin.boutiques.update | BoutiqueController@update | plan |  |
| 16 | POST | /admin/products/boutiques/{id}/agreements | admin.boutiques.agreements.store | BoutiqueController@agree | plan may:boutique.agreements |  |
| 17 | POST | /admin/products/boutiques/{id}/agreements/{agreement}/end | admin.boutiques.agreements.end | BoutiqueController@endAgreement | plan may:boutique.agreements |  |
| 18 | POST | /admin/products/boutiques/{id}/holds/{hold}/pay | admin.boutiques.holds.pay | BoutiqueController@payHold | plan may:boutique.holds |  |
| 19 | POST | /admin/products/boutiques/{id}/holds/{hold}/release | admin.boutiques.holds.release | BoutiqueController@releaseHold | plan may:boutique.holds |  |
| 20 | POST | /admin/products/boutiques/{id}/holds/{hold}/review | admin.boutiques.holds.review | BoutiqueController@reviewHold | plan may:boutique.holds |  |
| 21 | GET | /admin/products/boutiques/{id}/movements | admin.boutiques.movements | BoutiqueController@movements | plan may:boutique.movements |  |
| 22 | POST | /admin/products/boutiques/{id}/products | admin.boutiques.attach | BoutiqueController@attach | plan |  |
| 23 | POST | /admin/products/boutiques/{id}/refund | admin.boutiques.refund | BoutiqueController@refund | plan |  |
| 24 | POST | /admin/products/boutiques/{id}/returns/offset | admin.boutiques.returns.offset | BoutiqueController@returnOffset | plan |  |
| 25 | POST | /admin/products/boutiques/{id}/returns/receipt | admin.boutiques.returns.receipt | BoutiqueController@returnReceipt | plan |  |
| 26 | POST | /admin/products/boutiques/{id}/returns/review | admin.boutiques.returns.review | BoutiqueController@reviewReturn | plan |  |
| 27 | POST | /admin/products/boutiques/{id}/settle | admin.boutiques.settle | BoutiqueController@settle | plan |  |
| 28 | POST | /admin/products/boutiques/{id}/settlements/{settlement}/pay | admin.boutiques.components.pay | BoutiqueController@payComponents | plan |  |
| 29 | POST | /admin/products/bulk | admin.products.bulk | ProductController@bulk | plan |  |
| 30 | POST | /admin/products/categories | admin.products.categories.store | CatalogQuickAddController@storeCategory | plan |  |
| 31 | PUT | /admin/products/categories/order | admin.products.categories.order | CatalogQuickAddController@orderCategories | plan |  |
| 32 | DELETE | /admin/products/categories/{category} | admin.products.categories.destroy | CatalogQuickAddController@destroyCategory | plan |  |
| 33 | PATCH | /admin/products/categories/{category} | admin.products.categories.update | CatalogQuickAddController@updateCategory | plan |  |
| 34 | PATCH | /admin/products/categories/{category}/card | admin.products.categories.card | CatalogQuickAddController@categoryCard | plan |  |
| 35 | DELETE | /admin/products/categories/{category}/card-image | admin.products.categories.cardImage.clear | CatalogQuickAddController@clearCategoryCardImage | plan |  |
| 36 | POST | /admin/products/categories/{category}/card-image | admin.products.categories.cardImage | CatalogQuickAddController@categoryCardImage | plan |  |
| 37 | GET | /admin/products/create | admin.products.create | PageController@productsCreate | plan | Admin/Products/Create |
| 38 | GET | /admin/products/export-pdf | admin.products.exportPdf | App\Http\Controllers\PdfController@productsReport | plan |  |
| 39 | GET | /admin/products/export/pdf | admin.products.export.pdf | ProductImportExportController@exportPdf | plan |  |
| 40 | GET | /admin/products/export/xlsx | admin.products.export.xlsx | ProductImportExportController@exportXlsx | plan |  |
| 41 | POST | /admin/products/import | admin.products.import.upload | ProductImportExportController@upload | plan |  |
| 42 | POST | /admin/products/import/cancel | admin.products.import.cancel | ProductImportExportController@cancel | plan |  |
| 43 | POST | /admin/products/import/confirm | admin.products.import.confirm | ProductImportExportController@confirm | plan |  |
| 44 | GET | /admin/products/import/preview | admin.products.import.preview | ProductImportExportController@preview | plan | Admin/Products/ImportPreview |
| 45 | POST | /admin/products/import/remap | admin.products.import.remap | ProductImportExportController@remap | plan |  |
| 46 | POST | /admin/products/import/undo | admin.products.import.undo | ProductImportExportController@undo | plan |  |
| 47 | GET | /admin/products/seasons | admin.seasons.index | SeasonController@index | plan | Admin/Seasons/Index |
| 48 | POST | /admin/products/seasons | admin.seasons.store | SeasonController@store | plan |  |
| 49 | DELETE | /admin/products/seasons/{id} | admin.seasons.destroy | SeasonController@destroy | plan |  |
| 50 | GET | /admin/products/seasons/{id} | admin.seasons.show | SeasonController@show | plan | Admin/Seasons/Show |
| 51 | PUT | /admin/products/seasons/{id} | admin.seasons.update | SeasonController@update | plan |  |
| 52 | PUT | /admin/products/seasons/{id}/cycle | admin.seasons.cycle | SeasonController@updateCycle | plan |  |
| 53 | GET | /admin/products/seasons/{id}/products | admin.seasons.products | SeasonController@products | plan |  |
| 54 | POST | /admin/products/seasons/{id}/products | admin.seasons.attach | SeasonController@attach | plan |  |
| 55 | DELETE | /admin/products/seasons/{id}/products/{productId} | admin.seasons.detach | SeasonController@detach | plan |  |
| 56 | POST | /admin/products/seasons/{id}/reminders | admin.seasons.reminders.store | SeasonController@storeReminder | plan |  |
| 57 | DELETE | /admin/products/seasons/{id}/reminders/{reminderId} | admin.seasons.reminders.destroy | SeasonController@destroyReminder | plan |  |
| 58 | PATCH | /admin/products/seasons/{id}/reminders/{reminderId} | admin.seasons.reminders.update | SeasonController@updateReminder | plan |  |
| 59 | POST | /admin/products/seasons/{id}/reminders/{reminderId}/read | admin.seasons.reminders.read | SeasonController@acknowledgeReminder | plan |  |
| 60 | GET | /admin/products/stock-feed | admin.products.stockFeed | ProductController@stockFeed | plan |  |
| 61 | GET | /admin/products/xlsx | admin.products.xlsx | ReportExportController@productsXlsx | plan |  |
| 62 | DELETE | /admin/products/{id} | admin.products.destroy | ProductController@destroy | plan |  |
| 63 | GET | /admin/products/{id} | admin.products.show | PageController@productsShow | plan | Admin/Products/Show |
| 64 | PUT | /admin/products/{id} | admin.products.update | ProductController@update | plan |  |
| 65 | PUT | /admin/products/{id}/addons | admin.products.addons.sync | ProductCompositionController@syncAddons | plan |  |
| 66 | DELETE | /admin/products/{id}/addons/{addon} | admin.products.addons.destroy | ProductCompositionController@destroyAddon | plan |  |
| 67 | DELETE | /admin/products/{id}/addons/{addon}/link | admin.products.addons.unlink | AddonController@unlink | plan |  |
| 68 | PUT | /admin/products/{id}/addons/{addon}/link | admin.products.addons.link | AddonController@link | plan |  |
| 69 | POST | /admin/products/{id}/boutique-parts | admin.products.boutique-parts.store | BoutiquePartsController@store | plan |  |
| 70 | DELETE | /admin/products/{id}/boutique-parts/{kind}/{part} | admin.products.boutique-parts.destroy | BoutiquePartsController@destroy | plan |  |
| 71 | POST | /admin/products/{id}/duplicate | admin.products.duplicate | ProductController@duplicate | plan |  |
| 72 | GET | /admin/products/{id}/edit | admin.products.edit | PageController@productsEdit | plan | Admin/Products/Edit |
| 73 | DELETE | /admin/products/{id}/image | admin.products.images.destroyMain | ProductImageController@destroyMain | plan |  |
| 74 | POST | /admin/products/{id}/images | admin.products.images.store | ProductImageController@store | plan |  |
| 75 | PUT | /admin/products/{id}/images/order | admin.products.images.order | ProductImageController@order | plan |  |
| 76 | DELETE | /admin/products/{id}/images/{imageId} | admin.products.images.destroy | ProductImageController@destroy | plan |  |
| 77 | POST | /admin/products/{id}/images/{imageId}/main | admin.products.images.promote | ProductImageController@promote | plan |  |
| 78 | DELETE | /admin/products/{id}/purge | admin.products.purge | TrashController@purge | plan |  |
| 79 | PATCH | /admin/products/{id}/quick | admin.products.quick | ProductController@quickUpdate | plan |  |
| 80 | POST | /admin/products/{id}/recipe | admin.products.recipe.store | ProductCompositionController@storeRecipeItem | plan |  |
| 81 | DELETE | /admin/products/{id}/recipe/{item} | admin.products.recipe.destroy | ProductCompositionController@destroyRecipeItem | plan |  |
| 82 | PUT | /admin/products/{id}/recipe/{item} | admin.products.recipe.update | ProductCompositionController@updateRecipeItem | plan |  |
| 83 | POST | /admin/products/{id}/restore | admin.products.restore | TrashController@restore | plan |  |
| 84 | POST | /admin/products/{id}/toggle | admin.products.toggle | ProductController@toggle | plan |  |
| 85 | POST | /admin/products/{id}/variants | admin.products.variants.store | ProductCompositionController@storeVariant | plan |  |
| 86 | DELETE | /admin/products/{id}/variants/{variant} | admin.products.variants.destroy | ProductCompositionController@destroyVariant | plan |  |
| 87 | PUT | /admin/products/{id}/variants/{variant} | admin.products.variants.update | ProductCompositionController@updateVariant | plan |  |
| 88 | PATCH | /admin/products/{id}/website-status | admin.products.websiteStatus | ProductController@websiteStatus | plan |  |
