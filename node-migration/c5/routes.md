# مسارات الصندوق `/pos/*` — مولَّد من `manifest/routes.json` بـ`node c5/routes-table.mjs`، لا يُحرَّر

سلسلةُ المجموعة كلّها: `web → auth → export.tenant → tenant → business → ability → plan → pos.branch`؛ وعمودُ «وسيطٌ زائد» ما فوقها. «الخدمات» مسحٌ نصّيّ للدالّة وما تناديه في متحكّمها.

| الطريقة | المسار | الاسم | المتحكّم | وسيطٌ زائد | النوع | الخدمات | يخدمه |
|---|---|---|---|---|---|---|---|
| GET | `/pos` | pos.index | Pos\PageController@index | — | قراءة | Activity، CustomArrangement، CustomerFlags، Demo، FlowerOrder، Loyalty، PaymentMethods، Permissions، PosAddonsLayout، PosCashier، PosTerminal، Seasons، TillActivation، TillCatalog، TillCatalogSwitch، TillStock، TillTicket، Vat | Node (C5) |
| GET | `/pos/cashier` | pos.cashier | Pos\CashierController@choose | — | قراءة | PosCashier | Node (C5) |
| POST | `/pos/cashier` | pos.cashier.select | Pos\CashierController@select | — | كتابة | PosCashier | Node (C5) |
| POST | `/pos/cashier/leave` | pos.cashier.leave | Pos\CashierController@leave | — | كتابة | PosCashier | Node (C5) |
| POST | `/pos/catalog-feed` | pos.catalog-feed | Pos\TillCatalogController@feed | throttle:60,1,pos-catalog-feed | كتابة | Demo، TillCatalog، TillCatalogSwitch | Node (C5) |
| POST | `/pos/checkout` | pos.checkout | Pos\PosController@checkout | — | كتابة · مال | Activity، AddonStock، Bank، Books، BoutiqueDues، Boutiques، CouponLimits، CreditSales، CustomArrangement، CustomerFlags، CustomerInvoices، CustomerPayments، Demo، FlowerOrder، Loyalty، Money، NewOrderMail، OrderNumbers، OrderStatus، PaymentMethods، PosCashier، PosTerminal، Recipe، RedemptionChanged، RibbonPortal\Portal، SaleLines، SalesChannel، SeasonSales، StockLedger، TillRedemption، TillTicket، TotalChanged، Vat، WhatsAppEvent | Node (C5) |
| POST | `/pos/coupon` | pos.coupon.apply | Pos\PosController@applyCoupon | — | كتابة · مال | CouponLimits، Demo | Node (C5) |
| GET | `/pos/currency/{code}/switch` | pos.currency.switch | Admin\CurrencyController@switch | — | قراءة | Demo | Node (C5) |
| GET | `/pos/customers` | pos.customers | Pos\PageController@customers | — | قراءة | CustomerFlags، Demo | Node (C5) |
| POST | `/pos/customers` | pos.customers.store | Pos\PosController@storeCustomer | — | كتابة | Activity، Customers، Demo | Node (C5) |
| POST | `/pos/hold` | pos.hold | Pos\PosController@hold | — | كتابة · مال | Boutiques، CustomArrangement، Demo، OrderNumbers، PosCashier، SaleLines، SeasonSales | Node (C5) |
| POST | `/pos/language` | pos.language.update | Admin\LanguageController@update | — | كتابة | Activity | Node (C5) |
| POST | `/pos/lock` | pos.lock | Pos\PageController@lock | — | كتابة | Activity، PosCashier | Node (C5) |
| GET | `/pos/me` | pos.me | Pos\MeController@show | — | قراءة | Demo | Node (C5) |
| POST | `/pos/movements` | pos.movements.store | Pos\MovementController@store | — | كتابة · مال | Activity، Books، Demo، Permissions، PosCashier | Node (C5) |
| POST | `/pos/occasions` | pos.occasions.store | Pos\PosController@storeOccasion | — | كتابة | Activity، Demo، FlowerOrder | Node (C5) |
| GET | `/pos/orders` | pos.orders | Pos\PageController@orders | — | قراءة | Demo | Node (C5) |
| DELETE | `/pos/orders/{id}` | pos.orders.discard | Pos\PosController@discard | — | كتابة · مال | Demo | Node (C5) |
| GET | `/pos/orders/{id}/resume` | pos.orders.resume | Pos\PosController@resume | — | قراءة | CustomArrangement، Demo | Node (C5) |
| GET | `/pos/orders/{number}` | pos.order-details | Pos\PageController@orderDetails | — | قراءة | Demo، NotesAndEdits | Node (C5) |
| POST | `/pos/orders/{number}/balance` | pos.orders.balance.collect | Pos\OrderEditController@collect | — | كتابة · مال | Demo، NotesAndEdits، OrderCorrection | Node (C5) |
| POST | `/pos/orders/{number}/items` | pos.orders.items.store | Pos\OrderEditController@store | — | كتابة · مال | Demo، NotesAndEdits، OrderCorrection | Node (C5) |
| PUT | `/pos/orders/{number}/items/{item}` | pos.orders.items.update | Pos\OrderEditController@update | — | كتابة · مال | Demo، OrderCorrection | Node (C5) |
| PUT | `/pos/orders/{number}/items/{item}/addons/{addon}` | pos.orders.items.addons.update | Pos\OrderEditController@addon | — | كتابة · مال | Demo، OrderCorrection | Node (C5) |
| PUT | `/pos/orders/{number}/items/{item}/note` | pos.orders.items.note | Pos\OrderEditController@note | — | كتابة · مال | Demo، NotesAndEdits، OrderCorrection | Node (C5) |
| POST | `/pos/orders/{number}/items/{item}/replace` | pos.orders.items.replace | Pos\OrderEditController@replace | — | كتابة · مال | Demo، NotesAndEdits، OrderCorrection | Node (C5) |
| PUT | `/pos/orders/{number}/payment` | pos.orders.payment.update | Pos\OrderEditController@payment | — | كتابة · مال | Demo، OrderCorrection | Node (C5) |
| POST | `/pos/outbox/status` | pos.outbox.status | Pos\PosController@outboxStatus | throttle:60,1,pos-outbox-status | كتابة | Demo | Node (C5) |
| GET | `/pos/payments` | pos.payments | Pos\PageController@payments | — | قراءة | Demo | Node (C5) |
| GET | `/pos/print-jobs` | pos.printJobs.index | Pos\PrintJobController@index | — | قراءة | Demo، PosTerminal، PrintJobs | Node (C5) |
| POST | `/pos/print-jobs/claim` | pos.printJobs.claim | Pos\PrintJobController@claim | — | كتابة | Demo، PosTerminal، PrintJobs | Node (C5) |
| POST | `/pos/print-jobs/{id}/ack` | pos.printJobs.ack | Pos\PrintJobController@ack | — | كتابة | Demo، PosTerminal، PrintJobs | Node (C5) |
| POST | `/pos/print-jobs/{id}/confirm` | pos.printJobs.confirm | Pos\PrintJobController@confirm | — | كتابة | CustomerInvoicePreparations، Demo، PosTerminal، PrintJobs | Node (C5) |
| GET | `/pos/print-jobs/{id}/pdf` | pos.printJobs.pdf | Pos\PrintJobController@pdf | — | قراءة | CustomerInvoicePreparations، Demo، PosTerminal، PrintJobs | Node (C5) |
| GET | `/pos/receipt/{number}/paper` | pos.receipt.paper | Pos\PosController@receiptPaper | — | قراءة | Demo | Node (C5) |
| GET | `/pos/receipt/{number}/pdf` | pos.receipt.pdf | PdfController@orderThermal | — | قراءة | Demo، DocumentRenderer، DocumentTemplates، EInvoice، GoogleReviews، PaperSize، Pdf، PosTerminal، PublicDocument، TenantExportGuard | Node (C5) |
| GET | `/pos/receipts` | pos.receipts | Pos\PageController@receipts | — | قراءة | Demo، ReceiptVisibility | Node (C5) |
| GET | `/pos/receipts/search` | pos.receipts.search | Pos\PosController@searchReceipts | — | قراءة | Demo، ReceiptVisibility | Node (C5) |
| GET | `/pos/receipts/{number}` | pos.receipts.show | Pos\PosController@showReceipt | — | قراءة | Demo | Node (C5) |
| GET | `/pos/settings` | pos.settings | Pos\PageController@settings | — | قراءة | Demo | Node (C5) |
| GET | `/pos/setup` | pos.setup | Pos\DeviceController@setup | — | قراءة | Demo، PosTerminal، TillActivation | Node (C5) |
| POST | `/pos/setup` | pos.setup.activate | Pos\DeviceController@activate | — | كتابة | Activity، Demo، TillActivation | Node (C5) |
| GET | `/pos/stock-feed` | pos.stock-feed | Pos\PosController@stockFeed | — | قراءة | Demo، TillStock | Node (C5) |
| POST | `/pos/stock-feed` | pos.stock-feed | Pos\PosController@stockFeed | — | كتابة | Demo، TillStock | Node (C5) |
| POST | `/pos/till-customers/sync` | pos.tillCustomers.sync | Pos\TillCustomerController@sync | throttle:60,1,pos-till-customers-sync | كتابة | Demo، TillCustomers | Node (C5) |
| GET | `/pos/till-customers/{customer}` | pos.tillCustomers.show | Pos\TillCustomerController@show | throttle:240,1,pos-till-customer | قراءة | Demo، TillCustomers | Node (C5) |
| POST | `/pos/till-ticket` | pos.till-ticket | Pos\PageController@tillTicket | throttle:30,1,pos-till-ticket | كتابة | Permissions، PosCashier، TillTicket | Node (C5) |
