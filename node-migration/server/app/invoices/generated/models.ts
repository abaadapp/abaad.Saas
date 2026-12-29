// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
import { ClosedPeriod } from './classes/ClosedPeriod.js'
import { CollectionLooksRepeated } from './classes/CollectionLooksRepeated.js'
import { CollectionRefused } from './classes/CollectionRefused.js'
import { LedgerRefused } from './classes/LedgerRefused.js'
import { SettlementRefused } from './classes/SettlementRefused.js'
import { CustomerImportExportController } from './classes/CustomerImportExportController.js'
import { CustomerInvoiceController } from './classes/CustomerInvoiceController.js'
import { DeliveryNoteController } from './classes/DeliveryNoteController.js'
import { DocumentPrintController } from './classes/DocumentPrintController.js'
import { FinancialAttachmentController } from './classes/FinancialAttachmentController.js'
import { FinancialCorrectionController } from './classes/FinancialCorrectionController.js'
import { PreparationController } from './classes/PreparationController.js'
import { ProductImportExportController } from './classes/ProductImportExportController.js'
import { QuotationController } from './classes/QuotationController.js'
import { ReportDownloadController } from './classes/ReportDownloadController.js'
import { ReportPageController } from './classes/ReportPageController.js'
import { SalesRegisterController } from './classes/SalesRegisterController.js'
import { SupplierExportController } from './classes/SupplierExportController.js'
import { ContractSigningController } from './classes/ContractSigningController.js'
import { Controller } from './classes/Controller.js'
import { PdfController } from './classes/PdfController.js'
import { PosController } from './classes/PosController.js'
import { PrintJobController } from './classes/PrintJobController.js'
import { PublicDocumentController } from './classes/PublicDocumentController.js'
import { PublicPlatformInvoiceController } from './classes/PublicPlatformInvoiceController.js'
import { PublicSignupQuoteController } from './classes/PublicSignupQuoteController.js'
import { ReviewInviteController } from './classes/ReviewInviteController.js'
import { RibbonPortalController } from './classes/RibbonPortalController.js'
import { CrmSignupDocumentController } from './classes/CrmSignupDocumentController.js'
import { DocumentController } from './classes/DocumentController.js'
import { DocumentTemplateController } from './classes/DocumentTemplateController.js'
import { SignupRequestController } from './classes/SignupRequestController.js'
import { SubscriptionFileController } from './classes/SubscriptionFileController.js'
import { CheckPlanFeature } from './classes/CheckPlanFeature.js'
import { SendWhatsAppMessage } from './classes/SendWhatsAppMessage.js'
import { Account } from './classes/Account.js'
import { ActivityLog } from './classes/ActivityLog.js'
import { Addon } from './classes/Addon.js'
import { AddonOrder } from './classes/AddonOrder.js'
import { BankAccount } from './classes/BankAccount.js'
import { BankStatementLine } from './classes/BankStatementLine.js'
import { Boutique } from './classes/Boutique.js'
import { BoutiqueClassification } from './classes/BoutiqueClassification.js'
import { BoutiqueComponentDue } from './classes/BoutiqueComponentDue.js'
import { BoutiqueInvoiceLine } from './classes/BoutiqueInvoiceLine.js'
import { BoutiqueInvoiceReturn } from './classes/BoutiqueInvoiceReturn.js'
import { BoutiquePriceAgreement } from './classes/BoutiquePriceAgreement.js'
import { BoutiquePriceAgreementEnding } from './classes/BoutiquePriceAgreementEnding.js'
import { BoutiqueReturn } from './classes/BoutiqueReturn.js'
import { BoutiqueReturnNetting } from './classes/BoutiqueReturnNetting.js'
import { BoutiqueReturnRecovery } from './classes/BoutiqueReturnRecovery.js'
import { BoutiqueSettlement } from './classes/BoutiqueSettlement.js'
import { BoutiqueSheetHold } from './classes/BoutiqueSheetHold.js'
import { Branch } from './classes/Branch.js'
import { BranchGooglePlace } from './classes/BranchGooglePlace.js'
import { BranchStock } from './classes/BranchStock.js'
import { Business } from './classes/Business.js'
import { BusinessAddon } from './classes/BusinessAddon.js'
import { Category } from './classes/Category.js'
import { CrmLead } from './classes/CrmLead.js'
import { CrmNote } from './classes/CrmNote.js'
import { Currency } from './classes/Currency.js'
import { CustomOrderField } from './classes/CustomOrderField.js'
import { Customer } from './classes/Customer.js'
import { CustomerCreditNote } from './classes/CustomerCreditNote.js'
import { CustomerCreditNoteOrder } from './classes/CustomerCreditNoteOrder.js'
import { CustomerDebitNote } from './classes/CustomerDebitNote.js'
import { CustomerInvoice } from './classes/CustomerInvoice.js'
import { CustomerInvoiceAttachment } from './classes/CustomerInvoiceAttachment.js'
import { CustomerInvoiceItem } from './classes/CustomerInvoiceItem.js'
import { CustomerInvoicePreparation } from './classes/CustomerInvoicePreparation.js'
import { CustomerInvoiceRevision } from './classes/CustomerInvoiceRevision.js'
import { CustomerPayment } from './classes/CustomerPayment.js'
import { CustomerPaymentAllocation } from './classes/CustomerPaymentAllocation.js'
import { CustomerPaymentLink } from './classes/CustomerPaymentLink.js'
import { CustomerPortalLink } from './classes/CustomerPortalLink.js'
import { CustomerPortalSession } from './classes/CustomerPortalSession.js'
import { DeliveryNote } from './classes/DeliveryNote.js'
import { DeliveryNoteItem } from './classes/DeliveryNoteItem.js'
import { DocumentLink } from './classes/DocumentLink.js'
import { Expense } from './classes/Expense.js'
import { ExpenseBranchAllocation } from './classes/ExpenseBranchAllocation.js'
import { ExpenseType } from './classes/ExpenseType.js'
import { FinancialCorrection } from './classes/FinancialCorrection.js'
import { GoodsReceiptNote } from './classes/GoodsReceiptNote.js'
import { GoodsReceiptNoteItem } from './classes/GoodsReceiptNoteItem.js'
import { InventoryMovement } from './classes/InventoryMovement.js'
import { Invoice } from './classes/Invoice.js'
import { JournalEntry } from './classes/JournalEntry.js'
import { JournalLine } from './classes/JournalLine.js'
import { Order } from './classes/Order.js'
import { OrderItem } from './classes/OrderItem.js'
import { OrderItemAddon } from './classes/OrderItemAddon.js'
import { OrderItemComponent } from './classes/OrderItemComponent.js'
import { OrderPrepCheck } from './classes/OrderPrepCheck.js'
import { PaymentGateway } from './classes/PaymentGateway.js'
import { Plan } from './classes/Plan.js'
import { PlatformAttachment } from './classes/PlatformAttachment.js'
import { PlatformDocument } from './classes/PlatformDocument.js'
import { PlatformDocumentTemplate } from './classes/PlatformDocumentTemplate.js'
import { PointTransaction } from './classes/PointTransaction.js'
import { PosDevice } from './classes/PosDevice.js'
import { PosPeripheral } from './classes/PosPeripheral.js'
import { PrintJob } from './classes/PrintJob.js'
import { Product } from './classes/Product.js'
import { ProductVariant } from './classes/ProductVariant.js'
import { Project } from './classes/Project.js'
import { PurchaseOrder } from './classes/PurchaseOrder.js'
import { PurchaseOrderItem } from './classes/PurchaseOrderItem.js'
import { Quotation } from './classes/Quotation.js'
import { QuotationItem } from './classes/QuotationItem.js'
import { RecipeItem } from './classes/RecipeItem.js'
import { Review } from './classes/Review.js'
import { Setting } from './classes/Setting.js'
import { SignupRequest } from './classes/SignupRequest.js'
import { SignupRequestDocument } from './classes/SignupRequestDocument.js'
import { StockAdjustment } from './classes/StockAdjustment.js'
import { StockCount } from './classes/StockCount.js'
import { StockCountLine } from './classes/StockCountLine.js'
import { Subscription } from './classes/Subscription.js'
import { SubscriptionAddon } from './classes/SubscriptionAddon.js'
import { SubscriptionAgreement } from './classes/SubscriptionAgreement.js'
import { Supplier } from './classes/Supplier.js'
import { SupplierInvoice } from './classes/SupplierInvoice.js'
import { SupplierSettlement } from './classes/SupplierSettlement.js'
import { Transaction } from './classes/Transaction.js'
import { User } from './classes/User.js'
import { WebsiteDomain } from './classes/WebsiteDomain.js'
import { WhatsAppBilling } from './classes/WhatsAppBilling.js'
import { WhatsAppBillingTrial } from './classes/WhatsAppBillingTrial.js'
import { WhatsAppConnection } from './classes/WhatsAppConnection.js'
import { WhatsAppMessage } from './classes/WhatsAppMessage.js'
import { WhatsAppOrderSession } from './classes/WhatsAppOrderSession.js'
import { WhatsAppTemplateMapping } from './classes/WhatsAppTemplateMapping.js'
import { AccountingPolicies } from './classes/AccountingPolicies.js'
import { Activity } from './classes/Activity.js'
import { AddonSales } from './classes/AddonSales.js'
import { AddonStock } from './classes/AddonStock.js'
import { Catalog } from './classes/Catalog.js'
import { Entitlements } from './classes/Entitlements.js'
import { Modules } from './classes/Modules.js'
import { PricingPolicy } from './classes/PricingPolicy.js'
import { Agreement } from './classes/Agreement.js'
import { TermsBookDocx } from './classes/TermsBookDocx.js'
import { UnifiedAgreement } from './classes/UnifiedAgreement.js'
import { AlreadySigned } from './classes/AlreadySigned.js'
import { Baisa } from './classes/Baisa.js'
import { Bank } from './classes/Bank.js'
import { BilledOrderCancel } from './classes/BilledOrderCancel.js'
import { Billing } from './classes/Billing.js'
import { Books } from './classes/Books.js'
import { BooksPeriod } from './classes/BooksPeriod.js'
import { BoutiqueAccess } from './classes/BoutiqueAccess.js'
import { BoutiqueAmountCap } from './classes/BoutiqueAmountCap.js'
import { BoutiqueDues } from './classes/BoutiqueDues.js'
import { BoutiqueHolds } from './classes/BoutiqueHolds.js'
import { BoutiqueInvoiceDues } from './classes/BoutiqueInvoiceDues.js'
import { BoutiqueInvoicePieces } from './classes/BoutiqueInvoicePieces.js'
import { BoutiqueMoney } from './classes/BoutiqueMoney.js'
import { BoutiquePartialReturns } from './classes/BoutiquePartialReturns.js'
import { BoutiquePolicy } from './classes/BoutiquePolicy.js'
import { BoutiqueReturns } from './classes/BoutiqueReturns.js'
import { BoutiqueSaleAccrual } from './classes/BoutiqueSaleAccrual.js'
import { BoutiqueSwitches } from './classes/BoutiqueSwitches.js'
import { Boutiques } from './classes/Boutiques.js'
import { BranchGoogle } from './classes/BranchGoogle.js'
import { BusinessTypes } from './classes/BusinessTypes.js'
import { CategoryName } from './classes/CategoryName.js'
import { Cheques } from './classes/Cheques.js'
import { CollectionRows } from './classes/CollectionRows.js'
import { Color } from './classes/Color.js'
import { CostsAndLosses } from './classes/CostsAndLosses.js'
import { CreditNoteOrderRefused } from './classes/CreditNoteOrderRefused.js'
import { CreditNoteOrders } from './classes/CreditNoteOrders.js'
import { Crm } from './classes/Crm.js'
import { CustomArrangement } from './classes/CustomArrangement.js'
import { CustomerFlags } from './classes/CustomerFlags.js'
import { CustomerInvoiceEdits } from './classes/CustomerInvoiceEdits.js'
import { CustomerInvoicePreparations } from './classes/CustomerInvoicePreparations.js'
import { CustomerInvoices } from './classes/CustomerInvoices.js'
import { CustomerPayments } from './classes/CustomerPayments.js'
import { CustomerPhone } from './classes/CustomerPhone.js'
import { CustomerPurchases } from './classes/CustomerPurchases.js'
import { Customers } from './classes/Customers.js'
import { DeliveryPaper } from './classes/DeliveryPaper.js'
import { Demo } from './classes/Demo.js'
import { Digits } from './classes/Digits.js'
import { DocumentForms } from './classes/DocumentForms.js'
import { DocumentPaper } from './classes/DocumentPaper.js'
import { DocumentRenderer } from './classes/DocumentRenderer.js'
import { DocumentTemplates } from './classes/DocumentTemplates.js'
import { Branding } from './classes/Branding.js'
import { PaperSize } from './classes/PaperSize.js'
import { MpdfDriver } from './classes/MpdfDriver.js'
import { Snapshot } from './classes/Snapshot.js'
import { Theme } from './classes/Theme.js'
import { Version } from './classes/Version.js'
import { EInvoice } from './classes/EInvoice.js'
import { EarnedPointsOnReturn } from './classes/EarnedPointsOnReturn.js'
import { ExpenseScope } from './classes/ExpenseScope.js'
import { ExpenseTotals } from './classes/ExpenseTotals.js'
import { PdfRows } from './classes/PdfRows.js'
import { Workbook } from './classes/Workbook.js'
import { FinancialCorrections } from './classes/FinancialCorrections.js'
import { FlowerOrder } from './classes/FlowerOrder.js'
import { GoogleReviews } from './classes/GoogleReviews.js'
import { ImageVariants } from './classes/ImageVariants.js'
import { InvoiceAfterDocuments } from './classes/InvoiceAfterDocuments.js'
import { InvoiceAttachments } from './classes/InvoiceAttachments.js'
import { InvoiceBranding } from './classes/InvoiceBranding.js'
import { InvoiceCorrectionsSwitch } from './classes/InvoiceCorrectionsSwitch.js'
import { InvoiceDeliveries } from './classes/InvoiceDeliveries.js'
import { InvoiceLineDetails } from './classes/InvoiceLineDetails.js'
import { InvoiceLoyalty } from './classes/InvoiceLoyalty.js'
import { InvoiceStock } from './classes/InvoiceStock.js'
import { InvoiceWhatsAppSend } from './classes/InvoiceWhatsAppSend.js'
import { ItemAddons } from './classes/ItemAddons.js'
import { Ledger } from './classes/Ledger.js'
import { Lexicon } from './classes/Lexicon.js'
import { ListFilters } from './classes/ListFilters.js'
import { AllSalesList } from './classes/AllSalesList.js'
import { BusinessesList } from './classes/BusinessesList.js'
import { CustomersList } from './classes/CustomersList.js'
import { ExpensesList } from './classes/ExpensesList.js'
import { InMemory } from './classes/InMemory.js'
import { InventoryList } from './classes/InventoryList.js'
import { OrdersList } from './classes/OrdersList.js'
import { PaidLinksList } from './classes/PaidLinksList.js'
import { PlatformInvoicesList } from './classes/PlatformInvoicesList.js'
import { ProductsList } from './classes/ProductsList.js'
import { SaleCells } from './classes/SaleCells.js'
import { SalesRegister } from './classes/SalesRegister.js'
import { SuppliersList } from './classes/SuppliersList.js'
import { TransactionsList } from './classes/TransactionsList.js'
import { LiveStamp } from './classes/LiveStamp.js'
import { Loyalty } from './classes/Loyalty.js'
import { ManualInvoiceAdjustments } from './classes/ManualInvoiceAdjustments.js'
import { MarketingSettings } from './classes/MarketingSettings.js'
import { Money } from './classes/Money.js'
import { NameTransliterator } from './classes/NameTransliterator.js'
import { NeedsApproval } from './classes/NeedsApproval.js'
import { NotesAndEdits } from './classes/NotesAndEdits.js'
import { OrderPaymentState } from './classes/OrderPaymentState.js'
import { OrderStatus } from './classes/OrderStatus.js'
import { Paper } from './classes/Paper.js'
import { PaymentLinks } from './classes/PaymentLinks.js'
import { PaymentMethods } from './classes/PaymentMethods.js'
import { PaymobRefunds } from './classes/PaymobRefunds.js'
import { PayrollAccruals } from './classes/PayrollAccruals.js'
import { Permissions } from './classes/Permissions.js'
import { PlanFeatures } from './classes/PlanFeatures.js'
import { PlatformBilling } from './classes/PlatformBilling.js'
import { PlatformDocuments } from './classes/PlatformDocuments.js'
import { PlatformInvoiceDesign } from './classes/PlatformInvoiceDesign.js'
import { PlatformPaper } from './classes/PlatformPaper.js'
import { SubscriptionFile } from './classes/SubscriptionFile.js'
import { PosCashier } from './classes/PosCashier.js'
import { PosTerminal } from './classes/PosTerminal.js'
import { PrepChecklist } from './classes/PrepChecklist.js'
import { PrepSheet } from './classes/PrepSheet.js'
import { PreparationScope } from './classes/PreparationScope.js'
import { PrintJobs } from './classes/PrintJobs.js'
import { ProductAddons } from './classes/ProductAddons.js'
import { ProductImages } from './classes/ProductImages.js'
import { ProductName } from './classes/ProductName.js'
import { PublicDocument } from './classes/PublicDocument.js'
import { PurchaseOrders } from './classes/PurchaseOrders.js'
import { Quotations } from './classes/Quotations.js'
import { ReceiptTemplate } from './classes/ReceiptTemplate.js'
import { Receivables } from './classes/Receivables.js'
import { Recipe } from './classes/Recipe.js'
import { Refusal } from './classes/Refusal.js'
import { ReportColumns } from './classes/ReportColumns.js'
import { ReportingPeriod } from './classes/ReportingPeriod.js'
import { Reports } from './classes/Reports.js'
import { ReviewInvite } from './classes/ReviewInvite.js'
import { Access } from './classes/Access.js'
import { RibbonPortal_Paper } from './classes/RibbonPortal_Paper.js'
import { Texts } from './classes/Texts.js'
import { SaleLines } from './classes/SaleLines.js'
import { SalesChannel } from './classes/SalesChannel.js'
import { SaudPurchases } from './classes/SaudPurchases.js'
import { Search } from './classes/Search.js'
import { Settlements } from './classes/Settlements.js'
import { ShopIdentity } from './classes/ShopIdentity.js'
import { SignupDocuments } from './classes/SignupDocuments.js'
import { SignupRequests } from './classes/SignupRequests.js'
import { Sort } from './classes/Sort.js'
import { Stock } from './classes/Stock.js'
import { StockCounts } from './classes/StockCounts.js'
import { StockLedger } from './classes/StockLedger.js'
import { CardIdentity } from './classes/CardIdentity.js'
import { GiftCardProduct } from './classes/GiftCardProduct.js'
import { GiftOrders } from './classes/GiftOrders.js'
import { PaymobSettings } from './classes/PaymobSettings.js'
import { ShopClock } from './classes/ShopClock.js'
import { StoreImageUpload } from './classes/StoreImageUpload.js'
import { WebsiteSoldOut } from './classes/WebsiteSoldOut.js'
import { Storefront } from './classes/Storefront.js'
import { SupplierBillMode } from './classes/SupplierBillMode.js'
import { SupplierBillNature } from './classes/SupplierBillNature.js'
import { SupplierBillRows } from './classes/SupplierBillRows.js'
import { SupplierBillState } from './classes/SupplierBillState.js'
import { SupplierBillView } from './classes/SupplierBillView.js'
import { SupplierInvoices } from './classes/SupplierInvoices.js'
import { SupplierPayments } from './classes/SupplierPayments.js'
import { SupplierSettlements } from './classes/SupplierSettlements.js'
import { Tenancy } from './classes/Tenancy.js'
import { TenantExportGuard } from './classes/TenantExportGuard.js'
import { TillTicket } from './classes/TillTicket.js'
import { Vat } from './classes/Vat.js'
import { VatLines } from './classes/VatLines.js'
import { Domains } from './classes/Domains.js'
import { WhatsAppAutomation } from './classes/WhatsAppAutomation.js'
import { WhatsAppBillingLock } from './classes/WhatsAppBillingLock.js'
import { WhatsAppBillingTrials } from './classes/WhatsAppBillingTrials.js'
import { WhatsAppConnections } from './classes/WhatsAppConnections.js'
import { WhatsAppEvent } from './classes/WhatsAppEvent.js'
import { WhatsAppFeature } from './classes/WhatsAppFeature.js'
import { WhatsAppInbox } from './classes/WhatsAppInbox.js'
import { WhatsAppLinkCheck } from './classes/WhatsAppLinkCheck.js'
import { WhatsAppMode } from './classes/WhatsAppMode.js'
import { WhatsAppNumberChoice } from './classes/WhatsAppNumberChoice.js'
import { WhatsAppOrders } from './classes/WhatsAppOrders.js'
import { WhatsAppOwnApp } from './classes/WhatsAppOwnApp.js'
import { WhatsAppPhone } from './classes/WhatsAppPhone.js'
import { WhatsAppStatus } from './classes/WhatsAppStatus.js'
import { WhatsAppTemplates } from './classes/WhatsAppTemplates.js'
/** تُسجَّل صراحةً بعد نماذج C15: ترتيبُ الاستيراد لا يضمنه */
export const all: any[] = [
  ClosedPeriod,
  CollectionLooksRepeated,
  CollectionRefused,
  LedgerRefused,
  SettlementRefused,
  CustomerImportExportController,
  CustomerInvoiceController,
  DeliveryNoteController,
  DocumentPrintController,
  FinancialAttachmentController,
  FinancialCorrectionController,
  PreparationController,
  ProductImportExportController,
  QuotationController,
  ReportDownloadController,
  ReportPageController,
  SalesRegisterController,
  SupplierExportController,
  ContractSigningController,
  Controller,
  PdfController,
  PosController,
  PrintJobController,
  PublicDocumentController,
  PublicPlatformInvoiceController,
  PublicSignupQuoteController,
  ReviewInviteController,
  RibbonPortalController,
  CrmSignupDocumentController,
  DocumentController,
  DocumentTemplateController,
  SignupRequestController,
  SubscriptionFileController,
  CheckPlanFeature,
  SendWhatsAppMessage,
  Account,
  ActivityLog,
  Addon,
  AddonOrder,
  BankAccount,
  BankStatementLine,
  Boutique,
  BoutiqueClassification,
  BoutiqueComponentDue,
  BoutiqueInvoiceLine,
  BoutiqueInvoiceReturn,
  BoutiquePriceAgreement,
  BoutiquePriceAgreementEnding,
  BoutiqueReturn,
  BoutiqueReturnNetting,
  BoutiqueReturnRecovery,
  BoutiqueSettlement,
  BoutiqueSheetHold,
  Branch,
  BranchGooglePlace,
  BranchStock,
  Business,
  BusinessAddon,
  Category,
  CrmLead,
  CrmNote,
  Currency,
  CustomOrderField,
  Customer,
  CustomerCreditNote,
  CustomerCreditNoteOrder,
  CustomerDebitNote,
  CustomerInvoice,
  CustomerInvoiceAttachment,
  CustomerInvoiceItem,
  CustomerInvoicePreparation,
  CustomerInvoiceRevision,
  CustomerPayment,
  CustomerPaymentAllocation,
  CustomerPaymentLink,
  CustomerPortalLink,
  CustomerPortalSession,
  DeliveryNote,
  DeliveryNoteItem,
  DocumentLink,
  Expense,
  ExpenseBranchAllocation,
  ExpenseType,
  FinancialCorrection,
  GoodsReceiptNote,
  GoodsReceiptNoteItem,
  InventoryMovement,
  Invoice,
  JournalEntry,
  JournalLine,
  Order,
  OrderItem,
  OrderItemAddon,
  OrderItemComponent,
  OrderPrepCheck,
  PaymentGateway,
  Plan,
  PlatformAttachment,
  PlatformDocument,
  PlatformDocumentTemplate,
  PointTransaction,
  PosDevice,
  PosPeripheral,
  PrintJob,
  Product,
  ProductVariant,
  Project,
  PurchaseOrder,
  PurchaseOrderItem,
  Quotation,
  QuotationItem,
  RecipeItem,
  Review,
  Setting,
  SignupRequest,
  SignupRequestDocument,
  StockAdjustment,
  StockCount,
  StockCountLine,
  Subscription,
  SubscriptionAddon,
  SubscriptionAgreement,
  Supplier,
  SupplierInvoice,
  SupplierSettlement,
  Transaction,
  User,
  WebsiteDomain,
  WhatsAppBilling,
  WhatsAppBillingTrial,
  WhatsAppConnection,
  WhatsAppMessage,
  WhatsAppOrderSession,
  WhatsAppTemplateMapping,
  AccountingPolicies,
  Activity,
  AddonSales,
  AddonStock,
  Catalog,
  Entitlements,
  Modules,
  PricingPolicy,
  Agreement,
  TermsBookDocx,
  UnifiedAgreement,
  AlreadySigned,
  Baisa,
  Bank,
  BilledOrderCancel,
  Billing,
  Books,
  BooksPeriod,
  BoutiqueAccess,
  BoutiqueAmountCap,
  BoutiqueDues,
  BoutiqueHolds,
  BoutiqueInvoiceDues,
  BoutiqueInvoicePieces,
  BoutiqueMoney,
  BoutiquePartialReturns,
  BoutiquePolicy,
  BoutiqueReturns,
  BoutiqueSaleAccrual,
  BoutiqueSwitches,
  Boutiques,
  BranchGoogle,
  BusinessTypes,
  CategoryName,
  Cheques,
  CollectionRows,
  Color,
  CostsAndLosses,
  CreditNoteOrderRefused,
  CreditNoteOrders,
  Crm,
  CustomArrangement,
  CustomerFlags,
  CustomerInvoiceEdits,
  CustomerInvoicePreparations,
  CustomerInvoices,
  CustomerPayments,
  CustomerPhone,
  CustomerPurchases,
  Customers,
  DeliveryPaper,
  Demo,
  Digits,
  DocumentForms,
  DocumentPaper,
  DocumentRenderer,
  DocumentTemplates,
  Branding,
  PaperSize,
  MpdfDriver,
  Snapshot,
  Theme,
  Version,
  EInvoice,
  EarnedPointsOnReturn,
  ExpenseScope,
  ExpenseTotals,
  PdfRows,
  Workbook,
  FinancialCorrections,
  FlowerOrder,
  GoogleReviews,
  ImageVariants,
  InvoiceAfterDocuments,
  InvoiceAttachments,
  InvoiceBranding,
  InvoiceCorrectionsSwitch,
  InvoiceDeliveries,
  InvoiceLineDetails,
  InvoiceLoyalty,
  InvoiceStock,
  InvoiceWhatsAppSend,
  ItemAddons,
  Ledger,
  Lexicon,
  ListFilters,
  AllSalesList,
  BusinessesList,
  CustomersList,
  ExpensesList,
  InMemory,
  InventoryList,
  OrdersList,
  PaidLinksList,
  PlatformInvoicesList,
  ProductsList,
  SaleCells,
  SalesRegister,
  SuppliersList,
  TransactionsList,
  LiveStamp,
  Loyalty,
  ManualInvoiceAdjustments,
  MarketingSettings,
  Money,
  NameTransliterator,
  NeedsApproval,
  NotesAndEdits,
  OrderPaymentState,
  OrderStatus,
  Paper,
  PaymentLinks,
  PaymentMethods,
  PaymobRefunds,
  PayrollAccruals,
  Permissions,
  PlanFeatures,
  PlatformBilling,
  PlatformDocuments,
  PlatformInvoiceDesign,
  PlatformPaper,
  SubscriptionFile,
  PosCashier,
  PosTerminal,
  PrepChecklist,
  PrepSheet,
  PreparationScope,
  PrintJobs,
  ProductAddons,
  ProductImages,
  ProductName,
  PublicDocument,
  PurchaseOrders,
  Quotations,
  ReceiptTemplate,
  Receivables,
  Recipe,
  Refusal,
  ReportColumns,
  ReportingPeriod,
  Reports,
  ReviewInvite,
  Access,
  RibbonPortal_Paper,
  Texts,
  SaleLines,
  SalesChannel,
  SaudPurchases,
  Search,
  Settlements,
  ShopIdentity,
  SignupDocuments,
  SignupRequests,
  Sort,
  Stock,
  StockCounts,
  StockLedger,
  CardIdentity,
  GiftCardProduct,
  GiftOrders,
  PaymobSettings,
  ShopClock,
  StoreImageUpload,
  WebsiteSoldOut,
  Storefront,
  SupplierBillMode,
  SupplierBillNature,
  SupplierBillRows,
  SupplierBillState,
  SupplierBillView,
  SupplierInvoices,
  SupplierPayments,
  SupplierSettlements,
  Tenancy,
  TenantExportGuard,
  TillTicket,
  Vat,
  VatLines,
  Domains,
  WhatsAppAutomation,
  WhatsAppBillingLock,
  WhatsAppBillingTrials,
  WhatsAppConnections,
  WhatsAppEvent,
  WhatsAppFeature,
  WhatsAppInbox,
  WhatsAppLinkCheck,
  WhatsAppMode,
  WhatsAppNumberChoice,
  WhatsAppOrders,
  WhatsAppOwnApp,
  WhatsAppPhone,
  WhatsAppStatus,
  WhatsAppTemplates,
]
