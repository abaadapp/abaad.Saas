/* مولَّد من c1/generate.mjs — معرّف الموضع في الجرد ⇒ [الملفّ، الدالّة] */
export const SITES: Record<string, [() => Promise<any>, string]> = {
  'Admin\\AccountingPolicyController@update#1': [
    () => import('./admin_accounting_policy_controller.js'),
    'update',
  ],
  'Admin\\AddonController@active#1': [() => import('./admin_addon_controller.js'), 'active'],
  'Admin\\AutomationsController@status#1': [
    () => import('./admin_automations_controller.js'),
    'status',
  ],
  'Admin\\AutomationsController@validated#1': [
    () => import('./admin_automations_controller.js'),
    'validated',
  ],
  'Admin\\BankStatementController@import#1': [
    () => import('./admin_bank_statement_controller.js'),
    'importRules',
  ],
  'Admin\\BoutiqueController@agree#1': [() => import('./admin_boutique_controller.js'), 'agree'],
  'Admin\\BoutiqueController@endAgreement#1': [
    () => import('./admin_boutique_controller.js'),
    'endAgreement',
  ],
  'Admin\\BoutiqueController@payComponents#1': [
    () => import('./admin_boutique_controller.js'),
    'payComponents',
  ],
  'Admin\\BoutiqueController@refund#1': [() => import('./admin_boutique_controller.js'), 'refund'],
  'Admin\\BoutiqueController@reviewReturn#1': [
    () => import('./admin_boutique_controller.js'),
    'reviewReturn',
  ],
  'Admin\\BoutiqueController@releaseHold#1': [
    () => import('./admin_boutique_controller.js'),
    'releaseHold',
  ],
  'Admin\\BoutiqueController@reviewHold#1': [
    () => import('./admin_boutique_controller.js'),
    'reviewHold',
  ],
  'Admin\\BoutiqueController@payHold#1': [
    () => import('./admin_boutique_controller.js'),
    'payHold',
  ],
  'Admin\\BoutiqueController@returnReceipt#1': [
    () => import('./admin_boutique_controller.js'),
    'returnReceipt',
  ],
  'Admin\\BoutiqueController@returnOffset#1': [
    () => import('./admin_boutique_controller.js'),
    'returnOffset',
  ],
  'Admin\\BoutiqueController@attach#1': [() => import('./admin_boutique_controller.js'), 'attach'],
  'Admin\\BoutiqueController@validated#1': [
    () => import('./admin_boutique_controller.js'),
    'validated',
  ],
  'Admin\\BoutiquePartsController@store#1': [
    () => import('./admin_boutique_parts_controller.js'),
    'store',
  ],
  'Admin\\BranchController@store#1': [() => import('./admin_branch_controller.js'), 'store'],
  'Admin\\BranchController@update#1': [() => import('./admin_branch_controller.js'), 'update'],
  'Admin\\BusinessArchiveController@store#1': [
    () => import('./admin_business_archive_controller.js'),
    'store',
  ],
  'Admin\\CatalogQuickAddController@storeCategory#1': [
    () => import('./admin_catalog_quick_add_controller.js'),
    'storeCategory',
  ],
  'Admin\\CatalogQuickAddController@updateCategory#1': [
    () => import('./admin_catalog_quick_add_controller.js'),
    'updateCategory',
  ],
  'Admin\\CatalogQuickAddController@categoryCard#1': [
    () => import('./admin_catalog_quick_add_controller.js'),
    'categoryCard',
  ],
  'Admin\\CatalogQuickAddController@categoryCardImage#1': [
    () => import('./admin_catalog_quick_add_controller.js'),
    'categoryCardImage',
  ],
  'Admin\\CatalogQuickAddController@orderCategories#1': [
    () => import('./admin_catalog_quick_add_controller.js'),
    'orderCategories',
  ],
  'Admin\\CatalogQuickAddController@storeAddon#1': [
    () => import('./admin_catalog_quick_add_controller.js'),
    'storeAddon',
  ],
  'Admin\\CatalogQuickAddController@addonsDisplay#1': [
    () => import('./admin_catalog_quick_add_controller.js'),
    'addonsDisplay',
  ],
  'Admin\\CatalogQuickAddController@updateAddon#1': [
    () => import('./admin_catalog_quick_add_controller.js'),
    'updateAddon',
  ],
  'Admin\\ChequeController@clear#1': [() => import('./admin_cheque_controller.js'), 'clear'],
  'Admin\\ChequeController@unclear#1': [() => import('./admin_cheque_controller.js'), 'unclear'],
  'Admin\\ChequeController@bounce#1': [() => import('./admin_cheque_controller.js'), 'bounce'],
  'Admin\\CollectOnDeliveryController@store#1': [
    () => import('./admin_collect_on_delivery_controller.js'),
    'store',
  ],
  'Admin\\CouponController@store#1': [() => import('./admin_coupon_controller.js'), 'store'],
  'Admin\\CouponController@limits#1': [() => import('./admin_coupon_controller.js'), 'limits'],
  'Admin\\CustomAlertController@validated#1': [
    () => import('./admin_custom_alert_controller.js'),
    'validated',
  ],
  'Admin\\CustomOrderTemplateController@reorder#1': [
    () => import('./admin_custom_order_template_controller.js'),
    'reorder',
  ],
  'Admin\\CustomOrderTemplateController@validated#1': [
    () => import('./admin_custom_order_template_controller.js'),
    'validated',
  ],
  'Admin\\CustomerController@store#1': [() => import('./admin_customer_controller.js'), 'store'],
  'Admin\\CustomerController@update#1': [() => import('./admin_customer_controller.js'), 'update'],
  'Admin\\CustomerController@language#1': [
    () => import('./admin_customer_controller.js'),
    'language',
  ],
  'Admin\\CustomerController@internal#1': [
    () => import('./admin_customer_controller.js'),
    'internal',
  ],
  'Admin\\CustomerController@saveNote#1': [
    () => import('./admin_customer_controller.js'),
    'saveNote',
  ],
  'Admin\\CustomerController@adjustPoints#1': [
    () => import('./admin_customer_controller.js'),
    'adjustPoints',
  ],
  'Admin\\CustomerController@saveAddress#1': [
    () => import('./admin_customer_controller.js'),
    'saveAddress',
  ],
  'Admin\\CustomerImportExportController@upload#1': [
    () => import('./admin_customer_import_export_controller.js'),
    'upload',
  ],
  'Admin\\CustomerInvoiceController@preview#1': [
    () => import('./admin_customer_invoice_controller.js'),
    'preview',
  ],
  'Admin\\CustomerInvoiceController@branding#1': [
    () => import('./admin_customer_invoice_controller.js'),
    'branding',
  ],
  'Admin\\CustomerInvoiceController@defaultCustomer#1': [
    () => import('./admin_customer_invoice_controller.js'),
    'defaultCustomer',
  ],
  'Admin\\CustomerInvoiceController@storeCustomer#1': [
    () => import('./admin_customer_invoice_controller.js'),
    'storeCustomer',
  ],
  'Admin\\CustomerInvoiceController@store#1': [
    () => import('./admin_customer_invoice_controller.js'),
    'store',
  ],
  'Admin\\CustomerInvoiceController@store#2': [
    () => import('./admin_customer_invoice_controller.js'),
    'store2',
  ],
  'Admin\\CustomerInvoiceController@attach#1': [
    () => import('./admin_customer_invoice_controller.js'),
    'attach',
  ],
  'Admin\\CustomerInvoiceController@cancel#1': [
    () => import('./admin_customer_invoice_controller.js'),
    'cancel',
  ],
  'Admin\\CustomerInvoiceController@creditNote#1': [
    () => import('./admin_customer_invoice_controller.js'),
    'creditNote',
  ],
  'Admin\\CustomerInvoiceController@editPreview#1': [
    () => import('./admin_customer_invoice_controller.js'),
    'editPreview',
  ],
  'Admin\\CustomerInvoiceController@update#1': [
    () => import('./admin_customer_invoice_controller.js'),
    'update',
  ],
  'Admin\\CustomerInvoiceController@boutiquePieces#1': [
    () => import('./admin_customer_invoice_controller.js'),
    'boutiquePieces',
  ],
  'Admin\\CustomerInvoiceController@replace#1': [
    () => import('./admin_customer_invoice_controller.js'),
    'replace',
  ],
  'Admin\\CustomerInvoiceController@creditNoteOrder#1': [
    () => import('./admin_customer_invoice_controller.js'),
    'creditNoteOrder',
  ],
  'Admin\\CustomerInvoiceController@pay#1': [
    () => import('./admin_customer_invoice_controller.js'),
    'pay',
  ],
  'Admin\\CustomerInvoiceController@cancelPayment#1': [
    () => import('./admin_customer_invoice_controller.js'),
    'cancelPayment',
  ],
  'Admin\\CustomerInvoiceController@savePreparation#1': [
    () => import('./admin_customer_invoice_controller.js'),
    'savePreparation',
  ],
  'Admin\\DeliveryNoteController@store#1': [
    () => import('./admin_delivery_note_controller.js'),
    'store',
  ],
  'Admin\\EmployeeController@store#1': [() => import('./admin_employee_controller.js'), 'store'],
  'Admin\\EmployeeController@update#1': [() => import('./admin_employee_controller.js'), 'update'],
  'Admin\\EmployeeController@inboxGrant#1': [
    () => import('./admin_employee_controller.js'),
    'inboxGrant',
  ],
  'Admin\\EmployeeController@moneyGrant#1': [
    () => import('./admin_employee_controller.js'),
    'moneyGrant',
  ],
  'Admin\\EmployeeController@inboxAccess#1': [
    () => import('./admin_employee_controller.js'),
    'inboxAccess',
  ],
  'Admin\\ExpenseController@store#1': [() => import('./admin_expense_controller.js'), 'store'],
  'Admin\\ExpenseController@markPaid#1': [
    () => import('./admin_expense_controller.js'),
    'markPaid',
  ],
  'Admin\\ExpenseController@correction#1': [
    () => import('./admin_expense_controller.js'),
    'correction',
  ],
  'Admin\\ExpenseTypeController@store#1': [
    () => import('./admin_expense_type_controller.js'),
    'store',
  ],
  'Admin\\ExpenseTypeController@update#1': [
    () => import('./admin_expense_type_controller.js'),
    'update',
  ],
  'Admin\\Finance\\BankAccountController@rules#1': [
    () => import('./admin_finance_bank_account_controller.js'),
    'rules',
  ],
  'Admin\\Finance\\ChartController@store#1': [
    () => import('./admin_finance_chart_controller.js'),
    'store',
  ],
  'Admin\\Finance\\ChartController@update#1': [
    () => import('./admin_finance_chart_controller.js'),
    'update',
  ],
  'Admin\\Finance\\ChartController@update#2': [
    () => import('./admin_finance_chart_controller.js'),
    'update2',
  ],
  'Admin\\Finance\\FixedAssetController@hideCategory#1': [
    () => import('./admin_finance_fixed_asset_controller.js'),
    'hideCategory',
  ],
  'Admin\\Finance\\FixedAssetController@store#1': [
    () => import('./admin_finance_fixed_asset_controller.js'),
    'store',
  ],
  'Admin\\Finance\\FixedAssetController@dispose#1': [
    () => import('./admin_finance_fixed_asset_controller.js'),
    'dispose',
  ],
  'Admin\\Finance\\JournalController@store#1': [
    () => import('./admin_finance_journal_controller.js'),
    'store',
  ],
  'Admin\\Finance\\JournalController@reverse#1': [
    () => import('./admin_finance_journal_controller.js'),
    'reverse',
  ],
  'Admin\\Finance\\PaymentLinkController@store#1': [
    () => import('./admin_finance_payment_link_controller.js'),
    'store',
  ],
  'Admin\\Finance\\PaymentLinkController@settle#1': [
    () => import('./admin_finance_payment_link_controller.js'),
    'settle',
  ],
  'Admin\\Finance\\PaymentLinkController@openSettlementDraft#1': [
    () => import('./admin_finance_payment_link_controller.js'),
    'openSettlementDraft',
  ],
  'Admin\\Finance\\PaymentLinkController@addWaitingToSettlementDraft#1': [
    () => import('./admin_finance_payment_link_controller.js'),
    'addWaitingToSettlementDraft',
  ],
  'Admin\\Finance\\PaymentLinkController@draftItems#1': [
    () => import('./admin_finance_payment_link_controller.js'),
    'draftItems',
  ],
  'Admin\\Finance\\PaymentLinkController@attributeSettlement#1': [
    () => import('./admin_finance_payment_link_controller.js'),
    'attributeSettlement',
  ],
  'Admin\\FinanceController@store#1': [() => import('./admin_finance_controller.js'), 'store'],
  'Admin\\FinancialCorrectionController@approve#1': [
    () => import('./admin_financial_correction_controller.js'),
    'approve',
  ],
  'Admin\\FinancialCorrectionController@reject#1': [
    () => import('./admin_financial_correction_controller.js'),
    'reject',
  ],
  'Admin\\GoalController@update#1': [() => import('./admin_goal_controller.js'), 'update'],
  'Admin\\GoogleBusinessController@linkLocation#1': [
    () => import('./admin_google_business_controller.js'),
    'linkLocation',
  ],
  'Admin\\GoogleBusinessController@reply#1': [
    () => import('./admin_google_business_controller.js'),
    'reply',
  ],
  'Admin\\GoogleBusinessController@alerts#1': [
    () => import('./admin_google_business_controller.js'),
    'alerts',
  ],
  'Admin\\HelpController@store#1': [() => import('./admin_help_controller.js'), 'store'],
  'Admin\\HelpController@reply#1': [() => import('./admin_help_controller.js'), 'reply'],
  'Admin\\IntegrationsController@searchPlaces#1': [
    () => import('./admin_integrations_controller.js'),
    'searchPlaces',
  ],
  'Admin\\IntegrationsController@linkBranch#1': [
    () => import('./admin_integrations_controller.js'),
    'linkBranch',
  ],
  'Admin\\IntegrationsController@saveGoogleKey#1': [
    () => import('./admin_integrations_controller.js'),
    'saveGoogleKey',
  ],
  'Admin\\IntegrationsController@setGoogleEnabled#1': [
    () => import('./admin_integrations_controller.js'),
    'setGoogleEnabled',
  ],
  'Admin\\IntegrationsController@testGoogleKey#1': [
    () => import('./admin_integrations_controller.js'),
    'testGoogleKey',
  ],
  'Admin\\IntegrationsController@saveGoogle#1': [
    () => import('./admin_integrations_controller.js'),
    'saveGoogle',
  ],
  'Admin\\Inventory\\BranchTransferController@store#1': [
    () => import('./admin_inventory_branch_transfer_controller.js'),
    'store',
  ],
  'Admin\\Inventory\\BranchTransferController@approve#1': [
    () => import('./admin_inventory_branch_transfer_controller.js'),
    'approve',
  ],
  'Admin\\Inventory\\BranchTransferController@reject#1': [
    () => import('./admin_inventory_branch_transfer_controller.js'),
    'reject',
  ],
  'Admin\\Inventory\\BranchTransferController@send#1': [
    () => import('./admin_inventory_branch_transfer_controller.js'),
    'send',
  ],
  'Admin\\Inventory\\BranchTransferController@receive#1': [
    () => import('./admin_inventory_branch_transfer_controller.js'),
    'receive',
  ],
  'Admin\\Inventory\\BranchTransferController@resolve#1': [
    () => import('./admin_inventory_branch_transfer_controller.js'),
    'resolve',
  ],
  'Admin\\Inventory\\BranchTransferController@cancel#1': [
    () => import('./admin_inventory_branch_transfer_controller.js'),
    'cancel',
  ],
  'Admin\\Inventory\\StockAdjustmentController@store#1': [
    () => import('./admin_inventory_stock_adjustment_controller.js'),
    'store',
  ],
  'Admin\\Inventory\\SupplyRequestController@store#1': [
    () => import('./admin_inventory_supply_request_controller.js'),
    'store',
  ],
  'Admin\\Inventory\\SupplyRequestController@approve#1': [
    () => import('./admin_inventory_supply_request_controller.js'),
    'approve',
  ],
  'Admin\\Inventory\\SupplyRequestController@reject#1': [
    () => import('./admin_inventory_supply_request_controller.js'),
    'reject',
  ],
  'Admin\\Inventory\\SupplyRequestController@cancel#1': [
    () => import('./admin_inventory_supply_request_controller.js'),
    'cancel',
  ],
  'Admin\\InventoryController@applyStocktake#1': [
    () => import('./admin_inventory_controller.js'),
    'applyStocktake',
  ],
  'Admin\\InventoryController@store#1': [() => import('./admin_inventory_controller.js'), 'store'],
  'Admin\\InventoryController@startStockCount#1': [
    () => import('./admin_inventory_controller.js'),
    'startStockCount',
  ],
  'Admin\\InventoryController@saveStockCount#1': [
    () => import('./admin_inventory_controller.js'),
    'saveStockCount',
  ],
  'Admin\\InventoryController@approveStockCount#1': [
    () => import('./admin_inventory_controller.js'),
    'approveStockCount',
  ],
  'Admin\\InventoryController@approveEmptyStockCount#1': [
    () => import('./admin_inventory_controller.js'),
    'approveEmptyStockCount',
  ],
  'Admin\\JobTitleController@store#1': [() => import('./admin_job_title_controller.js'), 'store'],
  'Admin\\JobTitleController@update#1': [() => import('./admin_job_title_controller.js'), 'update'],
  'Admin\\LanguageController@guest#1': [() => import('./admin_language_controller.js'), 'guest'],
  'Admin\\LanguageController@update#1': [() => import('./admin_language_controller.js'), 'update'],
  'Admin\\Marketing\\MarketingController@saveWebsite#1': [
    () => import('./admin_marketing_marketing_controller.js'),
    'saveWebsite',
  ],
  'Admin\\Marketing\\MarketingController@saveDomainPath#1': [
    () => import('./admin_marketing_marketing_controller.js'),
    'saveDomainPath',
  ],
  'Admin\\Marketing\\MarketingController@publishProducts#1': [
    () => import('./admin_marketing_marketing_controller.js'),
    'publishProducts',
  ],
  'Admin\\Marketing\\MarketingController@saveStore#1': [
    () => import('./admin_marketing_marketing_controller.js'),
    'saveStore',
  ],
  'Admin\\Marketing\\MarketingController@uploadStoreImage#1': [
    () => import('./admin_marketing_marketing_controller.js'),
    'uploadStoreImage',
  ],
  'Admin\\Marketing\\MarketingController@saveSeo#1': [
    () => import('./admin_marketing_marketing_controller.js'),
    'saveSeo',
  ],
  'Admin\\Marketing\\MarketingController@saveLoyalty#1': [
    () => import('./admin_marketing_marketing_controller.js'),
    'saveLoyalty',
  ],
  'Admin\\Marketing\\MarketingController@saveWhatsapp#1': [
    () => import('./admin_marketing_marketing_controller.js'),
    'saveWhatsapp',
  ],
  'Admin\\Marketing\\ReviewController@store#1': [
    () => import('./admin_marketing_review_controller.js'),
    'store',
  ],
  'Admin\\Marketing\\ReviewController@status#1': [
    () => import('./admin_marketing_review_controller.js'),
    'status',
  ],
  'Admin\\Marketing\\ReviewController@reply#1': [
    () => import('./admin_marketing_review_controller.js'),
    'reply',
  ],
  'Admin\\OrderController@destroy#1': [() => import('./admin_order_controller.js'), 'destroy'],
  'Admin\\OrderDetailController@update#1': [
    () => import('./admin_order_detail_controller.js'),
    'update',
  ],
  'Admin\\OrderDetailController@boutiquePieces#1': [
    () => import('./admin_order_detail_controller.js'),
    'boutiquePieces',
  ],
  'Admin\\OrderDetailController@boutiqueReturns#1': [
    () => import('./admin_order_detail_controller.js'),
    'boutiqueReturns',
  ],
  'Admin\\OrderDetailController@boutiqueChecks#1': [
    () => import('./admin_order_detail_controller.js'),
    'boutiqueChecks',
  ],
  'Admin\\OrderDetailController@status#1': [
    () => import('./admin_order_detail_controller.js'),
    'status',
  ],
  'Admin\\PaymentRequestController@forInvoice#1': [
    () => import('./admin_payment_request_controller.js'),
    'forInvoice',
  ],
  'Admin\\PaymentRequestController@forCustomer#1': [
    () => import('./admin_payment_request_controller.js'),
    'forCustomer',
  ],
  'Admin\\Payroll\\EmployeeAdvanceController@store#1': [
    () => import('./admin_payroll_employee_advance_controller.js'),
    'store',
  ],
  'Admin\\Payroll\\EndOfServiceController@settle#1': [
    () => import('./admin_payroll_end_of_service_controller.js'),
    'settle',
  ],
  'Admin\\Payroll\\PayrollPaymentController@pay#1': [
    () => import('./admin_payroll_payroll_payment_controller.js'),
    'pay',
  ],
  'Admin\\Payroll\\PayrollRunController@store#1': [
    () => import('./admin_payroll_payroll_run_controller.js'),
    'store',
  ],
  'Admin\\Payroll\\PayrollRunController@updateLine#1': [
    () => import('./admin_payroll_payroll_run_controller.js'),
    'updateLine',
  ],
  'Admin\\Payroll\\PayrollRunController@addLine#1': [
    () => import('./admin_payroll_payroll_run_controller.js'),
    'addLine',
  ],
  'Admin\\Payroll\\SocialProtectionRateController@store#1': [
    () => import('./admin_payroll_social_protection_rate_controller.js'),
    'store',
  ],
  'Admin\\Payroll\\SocialProtectionRateController@update#1': [
    () => import('./admin_payroll_social_protection_rate_controller.js'),
    'update',
  ],
  'Admin\\PreparationController@check#1': [
    () => import('./admin_preparation_controller.js'),
    'check',
  ],
  'Admin\\PreparationController@move#1': [
    () => import('./admin_preparation_controller.js'),
    'move',
  ],
  'Admin\\PreparationController@invoiceMove#1': [
    () => import('./admin_preparation_controller.js'),
    'invoiceMove',
  ],
  'Admin\\PreparationController@invoiceDetails#1': [
    () => import('./admin_preparation_controller.js'),
    'invoiceDetails',
  ],
  'Admin\\ProductCompositionController@storeVariant#1': [
    () => import('./admin_product_composition_controller.js'),
    'storeVariant',
  ],
  'Admin\\ProductCompositionController@updateVariant#1': [
    () => import('./admin_product_composition_controller.js'),
    'updateVariant',
  ],
  'Admin\\ProductCompositionController@storeRecipeItem#1': [
    () => import('./admin_product_composition_controller.js'),
    'storeRecipeItem',
  ],
  'Admin\\ProductCompositionController@updateRecipeItem#1': [
    () => import('./admin_product_composition_controller.js'),
    'updateRecipeItem',
  ],
  'Admin\\ProductCompositionController@syncAddons#1': [
    () => import('./admin_product_composition_controller.js'),
    'syncAddons',
  ],
  'Admin\\ProductController@store#1': [() => import('./admin_product_controller.js'), 'store'],
  'Admin\\ProductController@update#1': [() => import('./admin_product_controller.js'), 'update'],
  'Admin\\ProductController@quickUpdate#1': [
    () => import('./admin_product_controller.js'),
    'quickUpdate',
  ],
  'Admin\\ProductController@bulk#1': [() => import('./admin_product_controller.js'), 'bulk'],
  'Admin\\ProductController@websiteStatus#1': [
    () => import('./admin_product_controller.js'),
    'websiteStatus',
  ],
  'Admin\\ProductImageController@store#1': [
    () => import('./admin_product_image_controller.js'),
    'store',
  ],
  'Admin\\ProductImageController@order#1': [
    () => import('./admin_product_image_controller.js'),
    'order',
  ],
  'Admin\\ProductImportExportController@upload#1': [
    () => import('./admin_product_import_export_controller.js'),
    'upload',
  ],
  'Admin\\ProductImportExportController@remap#1': [
    () => import('./admin_product_import_export_controller.js'),
    'remap',
  ],
  'Admin\\ProjectController@validated#1': [
    () => import('./admin_project_controller.js'),
    'validated',
  ],
  'Admin\\ProjectController@attachInvoice#1': [
    () => import('./admin_project_controller.js'),
    'attachInvoice',
  ],
  'Admin\\PurchaseOrderController@preview#1': [
    () => import('./admin_purchase_order_controller.js'),
    'preview',
  ],
  'Admin\\PurchaseOrderController@defaultSupplier#1': [
    () => import('./admin_purchase_order_controller.js'),
    'defaultSupplier',
  ],
  'Admin\\PurchaseOrderController@store#1': [
    () => import('./admin_purchase_order_controller.js'),
    'store',
  ],
  'Admin\\PurchaseOrderController@hideUnit#1': [
    () => import('./admin_purchase_order_controller.js'),
    'hideUnit',
  ],
  'Admin\\PurchaseOrderController@receive#1': [
    () => import('./admin_purchase_order_controller.js'),
    'receive',
  ],
  'Admin\\PurchaseOrderController@rejectReceipt#1': [
    () => import('./admin_purchase_order_controller.js'),
    'rejectReceipt',
  ],
  'Admin\\PurchaseOrderController@uploadReceipt#1': [
    () => import('./admin_purchase_order_controller.js'),
    'uploadReceipt',
  ],
  'Admin\\Purchasing\\SupplierBillModeController@update#1': [
    () => import('./admin_purchasing_supplier_bill_mode_controller.js'),
    'update',
  ],
  'Admin\\Purchasing\\SupplierInvoiceController@store#1': [
    () => import('./admin_purchasing_supplier_invoice_controller.js'),
    'store',
  ],
  'Admin\\Purchasing\\SupplierInvoiceController@storeStock#1': [
    () => import('./admin_purchasing_supplier_invoice_controller.js'),
    'storeStock',
  ],
  'Admin\\Purchasing\\SupplierInvoiceController@approve#1': [
    () => import('./admin_purchasing_supplier_invoice_controller.js'),
    'approve',
  ],
  'Admin\\Purchasing\\SupplierInvoiceController@reject#1': [
    () => import('./admin_purchasing_supplier_invoice_controller.js'),
    'reject',
  ],
  'Admin\\Purchasing\\SupplierInvoiceController@cancel#1': [
    () => import('./admin_purchasing_supplier_invoice_controller.js'),
    'cancel',
  ],
  'Admin\\Purchasing\\SupplierInvoiceController@pay#1': [
    () => import('./admin_purchasing_supplier_invoice_controller.js'),
    'pay',
  ],
  'Admin\\Purchasing\\SupplierInvoiceController@pay#2': [
    () => import('./admin_purchasing_supplier_invoice_controller.js'),
    'pay2',
  ],
  'Admin\\Purchasing\\SupplierInvoiceController@reversePayment#1': [
    () => import('./admin_purchasing_supplier_invoice_controller.js'),
    'reversePayment',
  ],
  'Admin\\Purchasing\\SupplierInvoiceController@saudPayAtApproval#1': [
    () => import('./admin_purchasing_supplier_invoice_controller.js'),
    'saudPayAtApproval',
  ],
  'Admin\\Purchasing\\SupplierSettlementController@pay#1': [
    () => import('./admin_purchasing_supplier_settlement_controller.js'),
    'pay',
  ],
  'Admin\\Purchasing\\SupplierSettlementController@reverse#1': [
    () => import('./admin_purchasing_supplier_settlement_controller.js'),
    'reverse',
  ],
  'Admin\\QuotationController@validated#1': [
    () => import('./admin_quotation_controller.js'),
    'validated',
  ],
  'Admin\\QuotationController@status#1': [
    () => import('./admin_quotation_controller.js'),
    'status',
  ],
  'Admin\\ReceivablesController@bill#1': [
    () => import('./admin_receivables_controller.js'),
    'bill',
  ],
  'Admin\\ReceivablesController@credit#1': [
    () => import('./admin_receivables_controller.js'),
    'credit',
  ],
  'Admin\\RecoveryEmailController@start#1': [
    () => import('./admin_recovery_email_controller.js'),
    'start',
  ],
  'Admin\\RecoveryEmailController@confirm#1': [
    () => import('./admin_recovery_email_controller.js'),
    'confirm',
  ],
  'Admin\\RibbonPortalController@staff#1': [
    () => import('./admin_ribbon_portal_controller.js'),
    'staff',
  ],
  'Admin\\SeasonController@attach#1': [() => import('./admin_season_controller.js'), 'attach'],
  'Admin\\SeasonController@storeReminder#1': [
    () => import('./admin_season_controller.js'),
    'storeReminder',
  ],
  'Admin\\SeasonController@updateReminder#1': [
    () => import('./admin_season_controller.js'),
    'updateReminder',
  ],
  'Admin\\SeasonController@updateCycle#1': [
    () => import('./admin_season_controller.js'),
    'updateCycle',
  ],
  'Admin\\SeasonController@validated#1': [
    () => import('./admin_season_controller.js'),
    'validated',
  ],
  'Admin\\SettingController@update#1': [() => import('./admin_setting_controller.js'), 'update'],
  'Admin\\SettingController@logo#1': [() => import('./admin_setting_controller.js'), 'logo'],
  'Admin\\SubscriptionAddonController@request#1': [
    () => import('./admin_subscription_addon_controller.js'),
    'request',
  ],
  'Admin\\SubscriptionAddonController@renews#1': [
    () => import('./admin_subscription_addon_controller.js'),
    'renews',
  ],
  'Admin\\SupplierController@store#1': [() => import('./admin_supplier_controller.js'), 'store'],
  'Admin\\SupplierController@update#1': [() => import('./admin_supplier_controller.js'), 'update'],
  'Admin\\SupplierExportController@upload#1': [
    () => import('./admin_supplier_export_controller.js'),
    'upload',
  ],
  'Admin\\TemplateController@update#1': [() => import('./admin_template_controller.js'), 'update'],
  'Admin\\TemplateController@brand#1': [() => import('./admin_template_controller.js'), 'brand'],
  'Admin\\TemplateController@cover#1': [() => import('./admin_template_controller.js'), 'cover'],
  'Admin\\TemplateController@preview#1': [
    () => import('./admin_template_controller.js'),
    'preview',
  ],
  'Admin\\TrashController@restoreExpense#1': [
    () => import('./admin_trash_controller.js'),
    'restoreExpense',
  ],
  'Admin\\Website\\BuilderController@store#1': [
    () => import('./admin_website_builder_controller.js'),
    'store',
  ],
  'Admin\\Website\\BuilderController@maintenance#1': [
    () => import('./admin_website_builder_controller.js'),
    'maintenance',
  ],
  'Admin\\Website\\DesignController@update#1': [
    () => import('./admin_website_design_controller.js'),
    'update',
  ],
  'Admin\\Website\\DomainController@save#1': [
    () => import('./admin_website_domain_controller.js'),
    'save',
  ],
  'Admin\\Website\\EditorController@addSection#1': [
    () => import('./admin_website_editor_controller.js'),
    'addSection',
  ],
  'Admin\\Website\\EditorController@reorderSections#1': [
    () => import('./admin_website_editor_controller.js'),
    'reorderSections',
  ],
  'Admin\\Website\\LegalPagesController@saveFacts#1': [
    () => import('./admin_website_legal_pages_controller.js'),
    'saveFacts',
  ],
  'Admin\\Website\\LegalPagesController@body#1': [
    () => import('./admin_website_legal_pages_controller.js'),
    'body',
  ],
  'Admin\\Website\\MediaController@upload#1': [
    () => import('./admin_website_media_controller.js'),
    'upload',
  ],
  'Admin\\Website\\PageController@store#1': [
    () => import('./admin_website_page_controller.js'),
    'store',
  ],
  'Admin\\Website\\PageController@update#1': [
    () => import('./admin_website_page_controller.js'),
    'update',
  ],
  'Admin\\Website\\PageController@reorder#1': [
    () => import('./admin_website_page_controller.js'),
    'reorder',
  ],
  'Admin\\Website\\SettingsController@saveStore#1': [
    () => import('./admin_website_settings_controller.js'),
    'saveStore',
  ],
  'Admin\\Website\\SettingsController@saveSeo#1': [
    () => import('./admin_website_settings_controller.js'),
    'saveSeo',
  ],
  'Admin\\Website\\SettingsController@themedSaveSeo#1': [
    () => import('./admin_website_settings_controller.js'),
    'themedSaveSeo',
  ],
  'Admin\\Website\\SettingsController@saveSite#1': [
    () => import('./admin_website_settings_controller.js'),
    'saveSite',
  ],
  'Admin\\WhatsAppCampaignsController@store#1': [
    () => import('./admin_whats_app_campaigns_controller.js'),
    'store',
  ],
  'Admin\\WhatsAppCampaignsController@storeTemplate#1': [
    () => import('./admin_whats_app_campaigns_controller.js'),
    'storeTemplate',
  ],
  'Admin\\WhatsAppCampaignsController@optOut#1': [
    () => import('./admin_whats_app_campaigns_controller.js'),
    'optOut',
  ],
  'Admin\\WhatsAppController@mode#1': [() => import('./admin_whats_app_controller.js'), 'mode'],
  'Admin\\WhatsAppController@connect#1': [
    () => import('./admin_whats_app_controller.js'),
    'connect',
  ],
  'Admin\\WhatsAppController@connect#2': [
    () => import('./admin_whats_app_controller.js'),
    'connect2',
  ],
  'Admin\\WhatsAppController@numbers#1': [
    () => import('./admin_whats_app_controller.js'),
    'numbers',
  ],
  'Admin\\WhatsAppInboxController@reply#1': [
    () => import('./admin_whats_app_inbox_controller.js'),
    'reply',
  ],
  'Admin\\WhatsAppInboxController@followUp#1': [
    () => import('./admin_whats_app_inbox_controller.js'),
    'followUp',
  ],
  'Admin\\WhatsAppInboxController@resendOrderLink#1': [
    () => import('./admin_whats_app_inbox_controller.js'),
    'resendOrderLink',
  ],
  'Admin\\WhatsAppOnboardingController@callback#1': [
    () => import('./admin_whats_app_onboarding_controller.js'),
    'callback',
  ],
  'Admin\\WhatsAppOnboardingController@register#1': [
    () => import('./admin_whats_app_onboarding_controller.js'),
    'register',
  ],
  'Admin\\WhatsAppOnboardingController@autoReply#1': [
    () => import('./admin_whats_app_onboarding_controller.js'),
    'autoReply',
  ],
  'Admin\\WhatsAppOnboardingController@guidedOrders#1': [
    () => import('./admin_whats_app_onboarding_controller.js'),
    'guidedOrders',
  ],
  'Auth\\AccountRecoveryController@start#1': [
    () => import('./auth_account_recovery_controller.js'),
    'start',
  ],
  'Auth\\AccountRecoveryController@check#1': [
    () => import('./auth_account_recovery_controller.js'),
    'check',
  ],
  'Auth\\AccountRecoveryController@resend#1': [
    () => import('./auth_account_recovery_controller.js'),
    'resend',
  ],
  'Auth\\AccountRecoveryController@store#1': [
    () => import('./auth_account_recovery_controller.js'),
    'store',
  ],
  'Auth\\LoginController@attempt#1': [() => import('./auth_login_controller.js'), 'attempt'],
  'Auth\\PasswordResetController@send#1': [
    () => import('./auth_password_reset_controller.js'),
    'send',
  ],
  'Auth\\PasswordResetController@store#1': [
    () => import('./auth_password_reset_controller.js'),
    'store',
  ],
  'Auth\\RegisterController@store#1': [() => import('./auth_register_controller.js'), 'store'],
  'BackupController@frequency#1': [() => import('./backup_controller.js'), 'frequency'],
  'BackupController@restoreLatest#1': [() => import('./backup_controller.js'), 'restoreLatest'],
  'BackupController@restore#1': [() => import('./backup_controller.js'), 'restore'],
  'ContractSigningController@sign#1': [() => import('./contract_signing_controller.js'), 'sign'],
  'NotificationController@dismiss#1': [() => import('./notification_controller.js'), 'dismiss'],
  'NotificationController@open#1': [() => import('./notification_controller.js'), 'open'],
  'NotificationController@done#1': [() => import('./notification_controller.js'), 'done'],
  'NotificationController@snooze#1': [() => import('./notification_controller.js'), 'snooze'],
  'NotificationController@reopen#1': [() => import('./notification_controller.js'), 'reopen'],
  'Pos\\CashierController@select#1': [() => import('./pos_cashier_controller.js'), 'select'],
  'Pos\\DeviceController@activate#1': [() => import('./pos_device_controller.js'), 'activate'],
  'Pos\\DeviceController@update#1': [() => import('./pos_device_controller.js'), 'update'],
  'Pos\\MovementController@store#1': [() => import('./pos_movement_controller.js'), 'store'],
  'Pos\\OrderEditController@update#1': [() => import('./pos_order_edit_controller.js'), 'update'],
  'Pos\\OrderEditController@addon#1': [() => import('./pos_order_edit_controller.js'), 'addon'],
  'Pos\\OrderEditController@payment#1': [() => import('./pos_order_edit_controller.js'), 'payment'],
  'Pos\\OrderEditController@store#1': [() => import('./pos_order_edit_controller.js'), 'store'],
  'Pos\\OrderEditController@replace#1': [() => import('./pos_order_edit_controller.js'), 'replace'],
  'Pos\\OrderEditController@note#1': [() => import('./pos_order_edit_controller.js'), 'note'],
  'Pos\\OrderEditController@collect#1': [() => import('./pos_order_edit_controller.js'), 'collect'],
  'Pos\\PeripheralController@validated#1': [
    () => import('./pos_peripheral_controller.js'),
    'validated',
  ],
  'Pos\\PosController@applyCoupon#1': [() => import('./pos_pos_controller.js'), 'applyCoupon'],
  'Pos\\PosController@checkout#1': [() => import('./pos_pos_controller.js'), 'checkout'],
  'Pos\\PosController@hold#1': [() => import('./pos_pos_controller.js'), 'hold'],
  'Pos\\PosController@storeOccasion#1': [() => import('./pos_pos_controller.js'), 'storeOccasion'],
  'Pos\\PosController@storeCustomer#1': [() => import('./pos_pos_controller.js'), 'storeCustomer'],
  'Pos\\PosController@outboxStatus#1': [() => import('./pos_pos_controller.js'), 'outboxStatus'],
  'Pos\\PrintJobController@ack#1': [() => import('./pos_print_job_controller.js'), 'ack'],
  'Pos\\PrintJobController@confirm#1': [() => import('./pos_print_job_controller.js'), 'confirm'],
  'Pos\\TillCustomerController@sync#1': [() => import('./pos_till_customer_controller.js'), 'sync'],
  'ProfileController@update#1': [() => import('./profile_controller.js'), 'update'],
  'ProfileController@update#2': [() => import('./profile_controller.js'), 'update2'],
  'ReviewInviteController@store#1': [() => import('./review_invite_controller.js'), 'store'],
  'Store\\RibbonController@giftCard#1': [() => import('./store_ribbon_controller.js'), 'giftCard'],
  'SuperAdmin\\AddonController@plans#1': [
    () => import('./super_admin_addon_controller.js'),
    'plans',
  ],
  'SuperAdmin\\AddonController@approve#1': [
    () => import('./super_admin_addon_controller.js'),
    'approve',
  ],
  'SuperAdmin\\AddonController@order#1': [
    () => import('./super_admin_addon_controller.js'),
    'order',
  ],
  'SuperAdmin\\AddonController@orderMany#1': [
    () => import('./super_admin_addon_controller.js'),
    'orderMany',
  ],
  'SuperAdmin\\AddonController@cancelOrder#1': [
    () => import('./super_admin_addon_controller.js'),
    'cancelOrder',
  ],
  'SuperAdmin\\AddonController@grant#1': [
    () => import('./super_admin_addon_controller.js'),
    'grant',
  ],
  'SuperAdmin\\AddonController@renews#1': [
    () => import('./super_admin_addon_controller.js'),
    'renews',
  ],
  'SuperAdmin\\AddonController@end#1': [() => import('./super_admin_addon_controller.js'), 'end'],
  'SuperAdmin\\AddonController@launch#1': [
    () => import('./super_admin_addon_controller.js'),
    'launch',
  ],
  'SuperAdmin\\AddonController@planPrice#1': [
    () => import('./super_admin_addon_controller.js'),
    'planPrice',
  ],
  'SuperAdmin\\AddonController@validated#1': [
    () => import('./super_admin_addon_controller.js'),
    'validated',
  ],
  'SuperAdmin\\BillingController@renew#1': [
    () => import('./super_admin_billing_controller.js'),
    'renew',
  ],
  'SuperAdmin\\BillingController@upgrade#1': [
    () => import('./super_admin_billing_controller.js'),
    'upgrade',
  ],
  'SuperAdmin\\BusinessAgreementController@input#1': [
    () => import('./super_admin_business_agreement_controller.js'),
    'input',
  ],
  'SuperAdmin\\BusinessAgreementController@update#1': [
    () => import('./super_admin_business_agreement_controller.js'),
    'update',
  ],
  'SuperAdmin\\BusinessController@validateSubscription#1': [
    () => import('./super_admin_business_controller.js'),
    'validateSubscription',
  ],
  'SuperAdmin\\BusinessController@update#1': [
    () => import('./super_admin_business_controller.js'),
    'update',
  ],
  'SuperAdmin\\BusinessController@classify#1': [
    () => import('./super_admin_business_controller.js'),
    'classify',
  ],
  'SuperAdmin\\BusinessController@syncAccount#1': [
    () => import('./super_admin_business_controller.js'),
    'syncAccount',
  ],
  'SuperAdmin\\BusinessController@validateAccount#1': [
    () => import('./super_admin_business_controller.js'),
    'validateAccount',
  ],
  'SuperAdmin\\BusinessController@validateData#1': [
    () => import('./super_admin_business_controller.js'),
    'validateData',
  ],
  'SuperAdmin\\ChannelAutomationsController@switch#1': [
    () => import('./super_admin_channel_automations_controller.js'),
    'switchRules',
  ],
  'SuperAdmin\\ChannelAutomationsController@instagram#1': [
    () => import('./super_admin_channel_automations_controller.js'),
    'instagram',
  ],
  'SuperAdmin\\ConversationController@reply#1': [
    () => import('./super_admin_conversation_controller.js'),
    'reply',
  ],
  'SuperAdmin\\ConversationController@assign#1': [
    () => import('./super_admin_conversation_controller.js'),
    'assign',
  ],
  'SuperAdmin\\ConversationController@status#1': [
    () => import('./super_admin_conversation_controller.js'),
    'status',
  ],
  'SuperAdmin\\ConversationController@priority#1': [
    () => import('./super_admin_conversation_controller.js'),
    'priority',
  ],
  'SuperAdmin\\CrmController@store#1': [() => import('./super_admin_crm_controller.js'), 'store'],
  'SuperAdmin\\CrmController@update#1': [() => import('./super_admin_crm_controller.js'), 'update'],
  'SuperAdmin\\CrmController@stage#1': [() => import('./super_admin_crm_controller.js'), 'stage'],
  'SuperAdmin\\CrmController@lose#1': [() => import('./super_admin_crm_controller.js'), 'lose'],
  'SuperAdmin\\CrmController@assign#1': [() => import('./super_admin_crm_controller.js'), 'assign'],
  'SuperAdmin\\CrmController@note#1': [() => import('./super_admin_crm_controller.js'), 'note'],
  'SuperAdmin\\CrmController@convert#1': [
    () => import('./super_admin_crm_controller.js'),
    'convert',
  ],
  'SuperAdmin\\CrmController@storeTask#1': [
    () => import('./super_admin_crm_controller.js'),
    'storeTask',
  ],
  'SuperAdmin\\CrmController@updateTask#1': [
    () => import('./super_admin_crm_controller.js'),
    'updateTask',
  ],
  'SuperAdmin\\CrmConversationController@reply#1': [
    () => import('./super_admin_crm_conversation_controller.js'),
    'reply',
  ],
  'SuperAdmin\\CrmConversationController@start#1': [
    () => import('./super_admin_crm_conversation_controller.js'),
    'start',
  ],
  'SuperAdmin\\CrmConversationController@suggest#1': [
    () => import('./super_admin_crm_conversation_controller.js'),
    'suggest',
  ],
  'SuperAdmin\\CrmConversationController@feedback#1': [
    () => import('./super_admin_crm_conversation_controller.js'),
    'feedback',
  ],
  'SuperAdmin\\DemoController@store#1': [() => import('./super_admin_demo_controller.js'), 'store'],
  'SuperAdmin\\DemoController@reseed#1': [
    () => import('./super_admin_demo_controller.js'),
    'reseed',
  ],
  'SuperAdmin\\DocumentController@store#1': [
    () => import('./super_admin_document_controller.js'),
    'store',
  ],
  'SuperAdmin\\DocumentController@shared#1': [
    () => import('./super_admin_document_controller.js'),
    'shared',
  ],
  'SuperAdmin\\DocumentController@cancel#1': [
    () => import('./super_admin_document_controller.js'),
    'cancel',
  ],
  'SuperAdmin\\DocumentTemplateController@termsUpdate#1': [
    () => import('./super_admin_document_template_controller.js'),
    'termsUpdate',
  ],
  'SuperAdmin\\DocumentTemplateController@termsApprove#1': [
    () => import('./super_admin_document_template_controller.js'),
    'termsApprove',
  ],
  'SuperAdmin\\DocumentTemplateController@validated#1': [
    () => import('./super_admin_document_template_controller.js'),
    'validated',
  ],
  'SuperAdmin\\InstagramPlatformController@credentials#1': [
    () => import('./super_admin_instagram_platform_controller.js'),
    'credentials',
  ],
  'SuperAdmin\\InstagramPlatformController@mode#1': [
    () => import('./super_admin_instagram_platform_controller.js'),
    'mode',
  ],
  'SuperAdmin\\IntegrationAppController@links#1': [
    () => import('./super_admin_integration_app_controller.js'),
    'links',
  ],
  'SuperAdmin\\IntegrationAppController@validated#1': [
    () => import('./super_admin_integration_app_controller.js'),
    'validated',
  ],
  'SuperAdmin\\InvoiceCorrectionsSwitchController@update#1': [
    () => import('./super_admin_invoice_corrections_switch_controller.js'),
    'update',
  ],
  'SuperAdmin\\PayrollExpenseSwitchController@update#1': [
    () => import('./super_admin_payroll_expense_switch_controller.js'),
    'update',
  ],
  'SuperAdmin\\PlanController@store#1': [() => import('./super_admin_plan_controller.js'), 'store'],
  'SuperAdmin\\PlanController@update#1': [
    () => import('./super_admin_plan_controller.js'),
    'update',
  ],
  'SuperAdmin\\PlanController@update#2': [
    () => import('./super_admin_plan_controller.js'),
    'update2',
  ],
  'SuperAdmin\\PlatformAttachmentController@store#1': [
    () => import('./super_admin_platform_attachment_controller.js'),
    'store',
  ],
  'SuperAdmin\\PlatformPaperController@saveDesign#1': [
    () => import('./super_admin_platform_paper_controller.js'),
    'saveDesign',
  ],
  'SuperAdmin\\PlatformPaperController@designPreview#1': [
    () => import('./super_admin_platform_paper_controller.js'),
    'designPreview',
  ],
  'SuperAdmin\\RecoveryController@setEmail#1': [
    () => import('./super_admin_recovery_controller.js'),
    'setEmail',
  ],
  'SuperAdmin\\SectorController@store#1': [
    () => import('./super_admin_sector_controller.js'),
    'store',
  ],
  'SuperAdmin\\SectorController@update#1': [
    () => import('./super_admin_sector_controller.js'),
    'update',
  ],
  'SuperAdmin\\SettingController@update#1': [
    () => import('./super_admin_setting_controller.js'),
    'update',
  ],
  'SuperAdmin\\SettingController@billingLogo#1': [
    () => import('./super_admin_setting_controller.js'),
    'billingLogo',
  ],
  'SuperAdmin\\SignupRequestController@payment#1': [
    () => import('./super_admin_signup_request_controller.js'),
    'payment',
  ],
  'SuperAdmin\\SignupRequestController@cancel#1': [
    () => import('./super_admin_signup_request_controller.js'),
    'cancel',
  ],
  'SuperAdmin\\SignupRequestController@settle#1': [
    () => import('./super_admin_signup_request_controller.js'),
    'settle',
  ],
  'SuperAdmin\\SignupRequestController@createAccount#1': [
    () => import('./super_admin_signup_request_controller.js'),
    'createAccount',
  ],
  'SuperAdmin\\SignupRequestController@logo#1': [
    () => import('./super_admin_signup_request_controller.js'),
    'logo',
  ],
  'SuperAdmin\\SubscriptionController@update#1': [
    () => import('./super_admin_subscription_controller.js'),
    'update',
  ],
  'SuperAdmin\\SubscriptionFileController@send#1': [
    () => import('./super_admin_subscription_file_controller.js'),
    'send',
  ],
  'SuperAdmin\\SubscriptionFileController@reissueLink#1': [
    () => import('./super_admin_subscription_file_controller.js'),
    'reissueLink',
  ],
  'SuperAdmin\\TillCatalogSwitchController@update#1': [
    () => import('./super_admin_till_catalog_switch_controller.js'),
    'update',
  ],
  'SuperAdmin\\TrialController@extend#1': [
    () => import('./super_admin_trial_controller.js'),
    'extend',
  ],
  'SuperAdmin\\UnifiedAgreementController@issue#1': [
    () => import('./super_admin_unified_agreement_controller.js'),
    'issue',
  ],
  'SuperAdmin\\UnifiedAgreementController@addendum#1': [
    () => import('./super_admin_unified_agreement_controller.js'),
    'addendum',
  ],
  'SuperAdmin\\UserController@store#1': [() => import('./super_admin_user_controller.js'), 'store'],
  'SuperAdmin\\UserController@update#1': [
    () => import('./super_admin_user_controller.js'),
    'update',
  ],
  'SuperAdmin\\WhatsAppBillingController@reopen#1': [
    () => import('./super_admin_whats_app_billing_controller.js'),
    'reopen',
  ],
  'SuperAdmin\\WhatsAppBillingController@open#1': [
    () => import('./super_admin_whats_app_billing_controller.js'),
    'open',
  ],
  'SuperAdmin\\WhatsAppBillingController@pass#1': [
    () => import('./super_admin_whats_app_billing_controller.js'),
    'pass',
  ],
  'SuperAdmin\\WhatsAppBillingController@launch#1': [
    () => import('./super_admin_whats_app_billing_controller.js'),
    'launch',
  ],
  'SuperAdmin\\WhatsAppBillingController@relock#1': [
    () => import('./super_admin_whats_app_billing_controller.js'),
    'relock',
  ],
  'SuperAdmin\\WhatsAppCampaignsController@switch#1': [
    () => import('./super_admin_whats_app_campaigns_controller.js'),
    'switchRules',
  ],
  'SuperAdmin\\WhatsAppController@connectShared#1': [
    () => import('./super_admin_whats_app_controller.js'),
    'connectShared',
  ],
  'SuperAdmin\\WhatsAppController@connectSales#1': [
    () => import('./super_admin_whats_app_controller.js'),
    'connectSales',
  ],
  'SuperAdmin\\WhatsAppController@supportInbox#1': [
    () => import('./super_admin_whats_app_controller.js'),
    'supportInbox',
  ],
  'SuperAdmin\\WhatsAppController@updateBusiness#1': [
    () => import('./super_admin_whats_app_controller.js'),
    'updateBusiness',
  ],
  'SuperAdmin\\WhatsAppController@confirmBilling#1': [
    () => import('./super_admin_whats_app_controller.js'),
    'confirmBilling',
  ],
  'SuperAdmin\\WhatsAppController@confirmBilling#2': [
    () => import('./super_admin_whats_app_controller.js'),
    'confirmBilling2',
  ],
  'SuperAdmin\\WhatsAppMerchantLinkController@mode#1': [
    () => import('./super_admin_whats_app_merchant_link_controller.js'),
    'mode',
  ],
  'SuperAdmin\\WhatsAppMerchantLinkController@coexistence#1': [
    () => import('./super_admin_whats_app_merchant_link_controller.js'),
    'coexistence',
  ],
  'SuperAdmin\\WhatsAppMerchantLinkController@autoSender#1': [
    () => import('./super_admin_whats_app_merchant_link_controller.js'),
    'autoSender',
  ],
  'SuperAdmin\\WhatsAppMerchantLinkController@pilot#1': [
    () => import('./super_admin_whats_app_merchant_link_controller.js'),
    'pilot',
  ],
  'SuperAdmin\\WhatsAppMerchantLinkController@configId#1': [
    () => import('./super_admin_whats_app_merchant_link_controller.js'),
    'configId',
  ],
  'WebsiteContactController@store#1': [() => import('./website_contact_controller.js'), 'store'],
  'WhatsApp\\ClientLinkController@connect#1': [
    () => import('./whats_app_client_link_controller.js'),
    'connect',
  ],
  'WhatsApp\\ClientLinkController@register#1': [
    () => import('./whats_app_client_link_controller.js'),
    'register',
  ],
  'Support\\OverlapAck@from#1': [() => import('./support_overlap_ack.js'), 'from'],
  'Support\\Signup\\SignupRequests@clean#1': [
    () => import('./support_signup_signup_requests.js'),
    'clean',
  ],
  'Support\\Signup\\SignupRequests@create#1': [
    () => import('./support_signup_signup_requests.js'),
    'create',
  ],
  'Support\\Store\\PaymobSettings@save#1': [
    () => import('./support_store_paymob_settings.js'),
    'save',
  ],
  'Support\\Store\\WebCheckout@validated#1': [
    () => import('./support_store_web_checkout.js'),
    'validated',
  ],
  'Support\\WhatsAppOrderCheckout@preparation#1': [
    () => import('./support_whats_app_order_checkout.js'),
    'preparation',
  ],
}
