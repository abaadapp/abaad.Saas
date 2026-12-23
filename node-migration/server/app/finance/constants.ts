/* مولَّد من c7/gen-constants.php — لا يُحرَّر باليد */
export const MODELS: Record<string, { table: string; soft: boolean; owned: boolean }> = {
    "App\\Models\\Account": {
        "table": "accounts",
        "soft": false,
        "owned": true
    },
    "App\\Models\\ActivityLog": {
        "table": "activity_logs",
        "soft": false,
        "owned": true
    },
    "App\\Models\\Addon": {
        "table": "addons",
        "soft": false,
        "owned": true
    },
    "App\\Models\\AddonOrder": {
        "table": "addon_orders",
        "soft": false,
        "owned": true
    },
    "App\\Models\\BankAccount": {
        "table": "bank_accounts",
        "soft": false,
        "owned": true
    },
    "App\\Models\\BankStatementLine": {
        "table": "bank_statement_lines",
        "soft": false,
        "owned": true
    },
    "App\\Models\\Boutique": {
        "table": "boutiques",
        "soft": false,
        "owned": true
    },
    "App\\Models\\BoutiqueClassification": {
        "table": "boutique_classifications",
        "soft": false,
        "owned": true
    },
    "App\\Models\\BoutiqueComponentDue": {
        "table": "boutique_component_dues",
        "soft": false,
        "owned": true
    },
    "App\\Models\\BoutiqueCreditOffset": {
        "table": "boutique_credit_offsets",
        "soft": false,
        "owned": true
    },
    "App\\Models\\BoutiqueInvoiceLine": {
        "table": "boutique_invoice_lines",
        "soft": false,
        "owned": true
    },
    "App\\Models\\BoutiqueInvoiceReturn": {
        "table": "boutique_invoice_returns",
        "soft": false,
        "owned": true
    },
    "App\\Models\\BoutiquePieceCheck": {
        "table": "boutique_piece_checks",
        "soft": false,
        "owned": true
    },
    "App\\Models\\BoutiquePriceAgreement": {
        "table": "boutique_price_agreements",
        "soft": false,
        "owned": true
    },
    "App\\Models\\BoutiquePriceAgreementEnding": {
        "table": "boutique_price_agreement_endings",
        "soft": false,
        "owned": true
    },
    "App\\Models\\BoutiqueReturn": {
        "table": "boutique_returns",
        "soft": false,
        "owned": true
    },
    "App\\Models\\BoutiqueReturnNetting": {
        "table": "boutique_return_nettings",
        "soft": false,
        "owned": true
    },
    "App\\Models\\BoutiqueReturnRecovery": {
        "table": "boutique_return_recoveries",
        "soft": false,
        "owned": true
    },
    "App\\Models\\BoutiqueSettlement": {
        "table": "boutique_settlements",
        "soft": false,
        "owned": true
    },
    "App\\Models\\BoutiqueSheetHold": {
        "table": "boutique_sheet_holds",
        "soft": false,
        "owned": true
    },
    "App\\Models\\BoutiqueSheetPayment": {
        "table": "boutique_sheet_payments",
        "soft": false,
        "owned": true
    },
    "App\\Models\\Branch": {
        "table": "branches",
        "soft": true,
        "owned": true
    },
    "App\\Models\\BranchGooglePlace": {
        "table": "branch_google_places",
        "soft": false,
        "owned": false
    },
    "App\\Models\\BranchOperationEvent": {
        "table": "branch_operation_events",
        "soft": false,
        "owned": true
    },
    "App\\Models\\BranchStock": {
        "table": "branch_stocks",
        "soft": false,
        "owned": true
    },
    "App\\Models\\BranchSupplyRequest": {
        "table": "branch_supply_requests",
        "soft": false,
        "owned": true
    },
    "App\\Models\\BranchSupplyRequestLine": {
        "table": "branch_supply_request_lines",
        "soft": false,
        "owned": true
    },
    "App\\Models\\BranchTransfer": {
        "table": "branch_transfers",
        "soft": false,
        "owned": true
    },
    "App\\Models\\BranchTransferLine": {
        "table": "branch_transfer_lines",
        "soft": false,
        "owned": true
    },
    "App\\Models\\Business": {
        "table": "businesses",
        "soft": false,
        "owned": false
    },
    "App\\Models\\BusinessAddon": {
        "table": "business_addons",
        "soft": false,
        "owned": true
    },
    "App\\Models\\BusinessArchive": {
        "table": "business_archives",
        "soft": false,
        "owned": true
    },
    "App\\Models\\Category": {
        "table": "categories",
        "soft": false,
        "owned": true
    },
    "App\\Models\\ChannelAutomation": {
        "table": "channel_automations",
        "soft": false,
        "owned": true
    },
    "App\\Models\\ChannelAutomationRun": {
        "table": "channel_automation_runs",
        "soft": false,
        "owned": true
    },
    "App\\Models\\Coupon": {
        "table": "coupons",
        "soft": false,
        "owned": true
    },
    "App\\Models\\CrmAiFeedback": {
        "table": "crm_ai_feedback",
        "soft": false,
        "owned": false
    },
    "App\\Models\\CrmAttachment": {
        "table": "crm_attachments",
        "soft": false,
        "owned": false
    },
    "App\\Models\\CrmLead": {
        "table": "crm_leads",
        "soft": false,
        "owned": false
    },
    "App\\Models\\CrmMessage": {
        "table": "crm_messages",
        "soft": false,
        "owned": false
    },
    "App\\Models\\CrmNote": {
        "table": "crm_notes",
        "soft": false,
        "owned": false
    },
    "App\\Models\\CrmRead": {
        "table": "crm_reads",
        "soft": false,
        "owned": false
    },
    "App\\Models\\CrmStageEvent": {
        "table": "crm_stage_events",
        "soft": false,
        "owned": false
    },
    "App\\Models\\CrmTask": {
        "table": "crm_tasks",
        "soft": false,
        "owned": false
    },
    "App\\Models\\CrmWebsiteInquiryRead": {
        "table": "crm_website_inquiry_reads",
        "soft": false,
        "owned": false
    },
    "App\\Models\\Currency": {
        "table": "currencies",
        "soft": false,
        "owned": true
    },
    "App\\Models\\CustomAlert": {
        "table": "custom_alerts",
        "soft": false,
        "owned": true
    },
    "App\\Models\\CustomOrderField": {
        "table": "custom_order_fields",
        "soft": false,
        "owned": false
    },
    "App\\Models\\CustomOrderFieldOption": {
        "table": "custom_order_field_options",
        "soft": false,
        "owned": false
    },
    "App\\Models\\CustomOrderTemplate": {
        "table": "custom_order_templates",
        "soft": true,
        "owned": true
    },
    "App\\Models\\Customer": {
        "table": "customers",
        "soft": true,
        "owned": true
    },
    "App\\Models\\CustomerAddress": {
        "table": "customer_addresses",
        "soft": false,
        "owned": false
    },
    "App\\Models\\CustomerCreditNote": {
        "table": "customer_credit_notes",
        "soft": false,
        "owned": true
    },
    "App\\Models\\CustomerCreditNoteOrder": {
        "table": "customer_credit_note_orders",
        "soft": false,
        "owned": true
    },
    "App\\Models\\CustomerDebitNote": {
        "table": "customer_debit_notes",
        "soft": false,
        "owned": true
    },
    "App\\Models\\CustomerInvoice": {
        "table": "customer_invoices",
        "soft": false,
        "owned": true
    },
    "App\\Models\\CustomerInvoiceAttachment": {
        "table": "customer_invoice_attachments",
        "soft": false,
        "owned": true
    },
    "App\\Models\\CustomerInvoiceItem": {
        "table": "customer_invoice_items",
        "soft": false,
        "owned": false
    },
    "App\\Models\\CustomerInvoicePreparation": {
        "table": "customer_invoice_preparations",
        "soft": false,
        "owned": true
    },
    "App\\Models\\CustomerInvoiceRevision": {
        "table": "customer_invoice_revisions",
        "soft": false,
        "owned": true
    },
    "App\\Models\\CustomerPayment": {
        "table": "customer_payments",
        "soft": false,
        "owned": true
    },
    "App\\Models\\CustomerPaymentAllocation": {
        "table": "customer_payment_allocations",
        "soft": false,
        "owned": false
    },
    "App\\Models\\CustomerPaymentLink": {
        "table": "customer_payment_links",
        "soft": false,
        "owned": true
    },
    "App\\Models\\CustomerPortalLink": {
        "table": "customer_portal_links",
        "soft": false,
        "owned": true
    },
    "App\\Models\\CustomerPortalSession": {
        "table": "customer_portal_sessions",
        "soft": false,
        "owned": true
    },
    "App\\Models\\DeliveryNote": {
        "table": "delivery_notes",
        "soft": false,
        "owned": true
    },
    "App\\Models\\DeliveryNoteItem": {
        "table": "delivery_note_items",
        "soft": false,
        "owned": false
    },
    "App\\Models\\DismissedNotification": {
        "table": "dismissed_notifications",
        "soft": false,
        "owned": false
    },
    "App\\Models\\DocumentLink": {
        "table": "document_links",
        "soft": false,
        "owned": true
    },
    "App\\Models\\EmployeeAdvance": {
        "table": "employee_advances",
        "soft": false,
        "owned": true
    },
    "App\\Models\\EosbSettlement": {
        "table": "eosb_settlements",
        "soft": false,
        "owned": true
    },
    "App\\Models\\Expense": {
        "table": "expenses",
        "soft": true,
        "owned": true
    },
    "App\\Models\\ExpenseBranchAllocation": {
        "table": "expense_branch_allocations",
        "soft": false,
        "owned": false
    },
    "App\\Models\\ExpensePrepaidRelease": {
        "table": "expense_prepaid_releases",
        "soft": false,
        "owned": true
    },
    "App\\Models\\ExpenseType": {
        "table": "expense_types",
        "soft": false,
        "owned": true
    },
    "App\\Models\\FinancialCorrection": {
        "table": "financial_corrections",
        "soft": false,
        "owned": true
    },
    "App\\Models\\FixedAsset": {
        "table": "fixed_assets",
        "soft": false,
        "owned": true
    },
    "App\\Models\\GoodsReceiptNote": {
        "table": "goods_receipt_notes",
        "soft": false,
        "owned": true
    },
    "App\\Models\\GoodsReceiptNoteItem": {
        "table": "goods_receipt_note_items",
        "soft": false,
        "owned": false
    },
    "App\\Models\\GoogleBusinessAccount": {
        "table": "google_business_accounts",
        "soft": false,
        "owned": true
    },
    "App\\Models\\GoogleBusinessReview": {
        "table": "google_business_reviews",
        "soft": false,
        "owned": false
    },
    "App\\Models\\ImportBatch": {
        "table": "import_batches",
        "soft": false,
        "owned": true
    },
    "App\\Models\\InstagramConnection": {
        "table": "instagram_connections",
        "soft": false,
        "owned": true
    },
    "App\\Models\\InstagramDataDeletion": {
        "table": "instagram_data_deletions",
        "soft": false,
        "owned": true
    },
    "App\\Models\\InstagramEvent": {
        "table": "instagram_events",
        "soft": false,
        "owned": true
    },
    "App\\Models\\InventoryMovement": {
        "table": "inventory_movements",
        "soft": false,
        "owned": true
    },
    "App\\Models\\Invoice": {
        "table": "invoices",
        "soft": false,
        "owned": true
    },
    "App\\Models\\JobTitle": {
        "table": "job_titles",
        "soft": false,
        "owned": true
    },
    "App\\Models\\JournalEntry": {
        "table": "journal_entries",
        "soft": false,
        "owned": true
    },
    "App\\Models\\JournalLine": {
        "table": "journal_lines",
        "soft": false,
        "owned": false
    },
    "App\\Models\\NotificationState": {
        "table": "notification_states",
        "soft": false,
        "owned": true
    },
    "App\\Models\\Order": {
        "table": "orders",
        "soft": false,
        "owned": true
    },
    "App\\Models\\OrderEdit": {
        "table": "order_edits",
        "soft": false,
        "owned": true
    },
    "App\\Models\\OrderItem": {
        "table": "order_items",
        "soft": false,
        "owned": false
    },
    "App\\Models\\OrderItemAddon": {
        "table": "order_item_addons",
        "soft": false,
        "owned": false
    },
    "App\\Models\\OrderItemComponent": {
        "table": "order_item_components",
        "soft": false,
        "owned": false
    },
    "App\\Models\\OrderLineRemoval": {
        "table": "order_line_removals",
        "soft": false,
        "owned": true
    },
    "App\\Models\\OrderLineRemovalLink": {
        "table": "order_line_removal_links",
        "soft": false,
        "owned": false
    },
    "App\\Models\\OrderPrepCheck": {
        "table": "order_prep_checks",
        "soft": false,
        "owned": true
    },
    "App\\Models\\PasswordRecoveryChallenge": {
        "table": "password_recovery_challenges",
        "soft": false,
        "owned": true
    },
    "App\\Models\\PasswordRecoveryOtp": {
        "table": "password_recovery_otps",
        "soft": false,
        "owned": false
    },
    "App\\Models\\PaymentGateway": {
        "table": "payment_gateways",
        "soft": false,
        "owned": true
    },
    "App\\Models\\PaymobSettlement": {
        "table": "paymob_settlements",
        "soft": false,
        "owned": true
    },
    "App\\Models\\PaymobSettlementItem": {
        "table": "paymob_settlement_items",
        "soft": false,
        "owned": true
    },
    "App\\Models\\PayrollDeduction": {
        "table": "payroll_deductions",
        "soft": false,
        "owned": true
    },
    "App\\Models\\PayrollLine": {
        "table": "payroll_lines",
        "soft": false,
        "owned": false
    },
    "App\\Models\\PayrollPayment": {
        "table": "payroll_payments",
        "soft": false,
        "owned": true
    },
    "App\\Models\\PayrollRun": {
        "table": "payroll_runs",
        "soft": false,
        "owned": true
    },
    "App\\Models\\Plan": {
        "table": "plans",
        "soft": false,
        "owned": false
    },
    "App\\Models\\PlanPolicyPrice": {
        "table": "plan_policy_prices",
        "soft": false,
        "owned": false
    },
    "App\\Models\\PlatformAttachment": {
        "table": "platform_attachments",
        "soft": false,
        "owned": true
    },
    "App\\Models\\PlatformDocument": {
        "table": "platform_documents",
        "soft": false,
        "owned": false
    },
    "App\\Models\\PlatformDocumentTemplate": {
        "table": "platform_document_templates",
        "soft": false,
        "owned": false
    },
    "App\\Models\\PlatformDocumentTemplateVersion": {
        "table": "platform_document_template_versions",
        "soft": false,
        "owned": false
    },
    "App\\Models\\PlatformInvoiceSend": {
        "table": "platform_invoice_sends",
        "soft": false,
        "owned": true
    },
    "App\\Models\\PointTransaction": {
        "table": "point_transactions",
        "soft": false,
        "owned": true
    },
    "App\\Models\\PosDevice": {
        "table": "pos_devices",
        "soft": false,
        "owned": true
    },
    "App\\Models\\PosPeripheral": {
        "table": "pos_peripherals",
        "soft": false,
        "owned": true
    },
    "App\\Models\\PrintJob": {
        "table": "print_jobs",
        "soft": false,
        "owned": true
    },
    "App\\Models\\Product": {
        "table": "products",
        "soft": true,
        "owned": true
    },
    "App\\Models\\ProductImage": {
        "table": "product_images",
        "soft": false,
        "owned": true
    },
    "App\\Models\\ProductVariant": {
        "table": "product_variants",
        "soft": true,
        "owned": true
    },
    "App\\Models\\Project": {
        "table": "projects",
        "soft": false,
        "owned": true
    },
    "App\\Models\\PurchaseOrder": {
        "table": "purchase_orders",
        "soft": false,
        "owned": true
    },
    "App\\Models\\PurchaseOrderItem": {
        "table": "purchase_order_items",
        "soft": false,
        "owned": false
    },
    "App\\Models\\PurgeRun": {
        "table": "business_purges",
        "soft": false,
        "owned": true
    },
    "App\\Models\\Quotation": {
        "table": "quotations",
        "soft": false,
        "owned": true
    },
    "App\\Models\\QuotationItem": {
        "table": "quotation_items",
        "soft": false,
        "owned": false
    },
    "App\\Models\\RecipeItem": {
        "table": "recipe_items",
        "soft": false,
        "owned": true
    },
    "App\\Models\\Review": {
        "table": "reviews",
        "soft": false,
        "owned": true
    },
    "App\\Models\\Season": {
        "table": "seasons",
        "soft": false,
        "owned": true
    },
    "App\\Models\\SeasonReminder": {
        "table": "season_reminders",
        "soft": false,
        "owned": true
    },
    "App\\Models\\Sector": {
        "table": "sectors",
        "soft": false,
        "owned": false
    },
    "App\\Models\\Setting": {
        "table": "settings",
        "soft": false,
        "owned": true
    },
    "App\\Models\\Shift": {
        "table": "shifts",
        "soft": false,
        "owned": true
    },
    "App\\Models\\SignupRequest": {
        "table": "signup_requests",
        "soft": false,
        "owned": true
    },
    "App\\Models\\SignupRequestDocument": {
        "table": "signup_request_documents",
        "soft": false,
        "owned": false
    },
    "App\\Models\\SignupRequestSend": {
        "table": "signup_request_sends",
        "soft": false,
        "owned": false
    },
    "App\\Models\\SocialProtectionRate": {
        "table": "social_protection_rates",
        "soft": false,
        "owned": true
    },
    "App\\Models\\StockAdjustment": {
        "table": "stock_adjustments",
        "soft": false,
        "owned": true
    },
    "App\\Models\\StockCount": {
        "table": "stock_counts",
        "soft": false,
        "owned": true
    },
    "App\\Models\\StockCountLine": {
        "table": "stock_count_lines",
        "soft": false,
        "owned": false
    },
    "App\\Models\\StockTransfer": {
        "table": "stock_transfers",
        "soft": false,
        "owned": true
    },
    "App\\Models\\StoreLegalVersion": {
        "table": "store_legal_versions",
        "soft": false,
        "owned": true
    },
    "App\\Models\\StorePaymentIntent": {
        "table": "store_payment_intents",
        "soft": false,
        "owned": true
    },
    "App\\Models\\StoreSite": {
        "table": "store_sites",
        "soft": false,
        "owned": true
    },
    "App\\Models\\StoreTermsVersion": {
        "table": "store_terms_versions",
        "soft": false,
        "owned": true
    },
    "App\\Models\\Subscription": {
        "table": "subscriptions",
        "soft": false,
        "owned": true
    },
    "App\\Models\\SubscriptionAddon": {
        "table": "subscription_addons",
        "soft": false,
        "owned": false
    },
    "App\\Models\\SubscriptionAgreement": {
        "table": "subscription_agreements",
        "soft": false,
        "owned": true
    },
    "App\\Models\\SubscriptionAgreementVersion": {
        "table": "subscription_agreement_versions",
        "soft": false,
        "owned": true
    },
    "App\\Models\\Supplier": {
        "table": "suppliers",
        "soft": false,
        "owned": true
    },
    "App\\Models\\SupplierInvoice": {
        "table": "supplier_invoices",
        "soft": false,
        "owned": true
    },
    "App\\Models\\SupplierSettlement": {
        "table": "supplier_settlements",
        "soft": false,
        "owned": true
    },
    "App\\Models\\SupplierSettlementPayment": {
        "table": "supplier_settlement_payments",
        "soft": false,
        "owned": true
    },
    "App\\Models\\SupplierSettlementPaymentLine": {
        "table": "supplier_settlement_payment_lines",
        "soft": false,
        "owned": false
    },
    "App\\Models\\SupportAttachment": {
        "table": "support_attachments",
        "soft": false,
        "owned": false
    },
    "App\\Models\\SupportConversation": {
        "table": "support_conversations",
        "soft": false,
        "owned": true
    },
    "App\\Models\\SupportMessage": {
        "table": "support_messages",
        "soft": false,
        "owned": false
    },
    "App\\Models\\SupportRead": {
        "table": "support_reads",
        "soft": false,
        "owned": false
    },
    "App\\Models\\Transaction": {
        "table": "transactions",
        "soft": true,
        "owned": true
    },
    "App\\Models\\User": {
        "table": "users",
        "soft": true,
        "owned": true
    },
    "App\\Models\\Website": {
        "table": "websites",
        "soft": false,
        "owned": true
    },
    "App\\Models\\WebsiteDomain": {
        "table": "website_domains",
        "soft": false,
        "owned": true
    },
    "App\\Models\\WebsitePage": {
        "table": "website_pages",
        "soft": false,
        "owned": true
    },
    "App\\Models\\WebsiteSection": {
        "table": "website_sections",
        "soft": false,
        "owned": true
    },
    "App\\Models\\WebsiteVersion": {
        "table": "website_versions",
        "soft": false,
        "owned": true
    },
    "App\\Models\\WhatsAppBilling": {
        "table": "whatsapp_billings",
        "soft": false,
        "owned": true
    },
    "App\\Models\\WhatsAppBillingEvent": {
        "table": "whatsapp_billing_events",
        "soft": false,
        "owned": true
    },
    "App\\Models\\WhatsAppBillingTrial": {
        "table": "whatsapp_billing_trials",
        "soft": false,
        "owned": true
    },
    "App\\Models\\WhatsAppCampaign": {
        "table": "whatsapp_campaigns",
        "soft": false,
        "owned": true
    },
    "App\\Models\\WhatsAppCampaignRecipient": {
        "table": "whatsapp_campaign_recipients",
        "soft": false,
        "owned": true
    },
    "App\\Models\\WhatsAppCampaignTemplate": {
        "table": "whatsapp_campaign_templates",
        "soft": false,
        "owned": true
    },
    "App\\Models\\WhatsAppChat": {
        "table": "whatsapp_chats",
        "soft": false,
        "owned": true
    },
    "App\\Models\\WhatsAppChatAttachment": {
        "table": "whatsapp_chat_attachments",
        "soft": false,
        "owned": true
    },
    "App\\Models\\WhatsAppChatMessage": {
        "table": "whatsapp_chat_messages",
        "soft": false,
        "owned": true
    },
    "App\\Models\\WhatsAppChatRead": {
        "table": "whatsapp_chat_reads",
        "soft": false,
        "owned": true
    },
    "App\\Models\\WhatsAppClientLink": {
        "table": "whatsapp_client_links",
        "soft": false,
        "owned": true
    },
    "App\\Models\\WhatsAppConnection": {
        "table": "whatsapp_connections",
        "soft": false,
        "owned": true
    },
    "App\\Models\\WhatsAppContact": {
        "table": "whatsapp_contacts",
        "soft": false,
        "owned": true
    },
    "App\\Models\\WhatsAppInboundMessage": {
        "table": "whatsapp_inbound_messages",
        "soft": false,
        "owned": true
    },
    "App\\Models\\WhatsAppMessage": {
        "table": "whatsapp_messages",
        "soft": false,
        "owned": true
    },
    "App\\Models\\WhatsAppMessagePack": {
        "table": "whatsapp_message_packs",
        "soft": false,
        "owned": true
    },
    "App\\Models\\WhatsAppMessagePrice": {
        "table": "whatsapp_message_prices",
        "soft": false,
        "owned": true
    },
    "App\\Models\\WhatsAppOptOut": {
        "table": "whatsapp_optouts",
        "soft": false,
        "owned": true
    },
    "App\\Models\\WhatsAppOrderSession": {
        "table": "whatsapp_order_sessions",
        "soft": false,
        "owned": true
    },
    "App\\Models\\WhatsAppSenderAdoption": {
        "table": "whatsapp_sender_adoptions",
        "soft": false,
        "owned": true
    },
    "App\\Models\\WhatsAppTemplateMapping": {
        "table": "whatsapp_template_mappings",
        "soft": false,
        "owned": true
    },
    "App\\Models\\WhatsAppUsagePeriod": {
        "table": "whatsapp_usage_periods",
        "soft": false,
        "owned": true
    }
}
export const ACCOUNT_TYPES = {
    "أصل": "debit",
    "خصم": "credit",
    "حقوق ملكية": "credit",
    "إيراد": "credit",
    "مصروف": "debit"
} as const
export const ASSET_CATEGORIES = [
    "أجهزة",
    "أثاث",
    "ثلاجات",
    "مركبات",
    "حواسيب",
    "تجهيزات المحل",
    "معدات"
] as const
export const MOVEMENTS = {
    "expense": {
        "label": "مصروف",
        "hint": "مالٌ خرج مقابل شيءٍ للمتجر — إيجار، كهرباء، صيانة",
        "direction": "مصروف",
        "asks": "من أين خرج المال؟",
        "debit": "@expense",
        "credit": "@side"
    },
    "other_income": {
        "label": "دخل آخر (غير المبيعات)",
        "hint": "مالٌ دخل من غير البيع — تعويض، إيجار محلٍّ تملكه، فرق عملة",
        "direction": "دخل",
        "asks": "أين دخل المال؟",
        "debit": "@side",
        "credit": "other_income"
    },
    "owner_deposit": {
        "label": "إيداع نقدي من المالك",
        "hint": "مالٌ وضعه المالك في المتجر — ليس بيعًا ولا دخلًا",
        "direction": "دخل",
        "asks": "أين وُضع المال؟",
        "debit": "@side",
        "credit": "capital"
    },
    "owner_withdrawal": {
        "label": "سحب مال للمالك",
        "hint": "مالٌ أخذه المالك لنفسه — لا يُنقص ربح المتجر",
        "direction": "مصروف",
        "asks": "من أين أُخذ المال؟",
        "debit": "drawings",
        "credit": "@side"
    },
    "cash_to_bank": {
        "label": "تحويل من الصندوق إلى البنك",
        "hint": "المال ينتقل ولا يدخل ولا يخرج — لا يمسّ الربح",
        "direction": "تحويل",
        "asks": null,
        "debit": "bank",
        "credit": "cash"
    },
    "bank_to_cash": {
        "label": "تحويل من البنك إلى الصندوق",
        "hint": "المال ينتقل ولا يدخل ولا يخرج — لا يمسّ الربح",
        "direction": "تحويل",
        "asks": null,
        "debit": "cash",
        "credit": "bank"
    }
} as const
export const AUTOMATIC = {
    "sale": "مبيعات نقطة البيع",
    "web_sale": "مبيعات الموقع الإلكتروني",
    "order_balance": "تحصيل متبقّي فاتورة",
    "customer_collection": "تحصيل فاتورة عميل",
    "supplier_payment": "سداد سند مورّد",
    "order_refund": "ردّ فرق فاتورة",
    "boutique_sheet": "سداد ورقة بوتيك",
    "boutique_pieces": "سداد قطع بوتيك",
    "boutique_refund": "استرداد رصيد من بوتيك",
    "boutique_claim": "تحصيل مطالبة من بوتيك",
    "boutique_held": "سداد معلّق لبوتيك"
} as const
export const UNCOLLECTED = {
    "STATUSES": {
        "unpaid": "غير مدفوع",
        "partial": "مدفوع جزئيًا",
        "cheque_pending": "شيك تحت التحصيل",
        "cod_awaiting": "الدفع عند الاستلام — بانتظار التحصيل"
    },
    "SOURCES": {
        "pos_credit": "بيع آجل من نقطة البيع",
        "website_cod": "طلب الموقع — الدفع عند الاستلام",
        "website": "طلب من الموقع",
        "order_balance": "متبقٍّ على فاتورة مدفوعة بعد تعديلها",
        "order": "طلب مبيعات",
        "manual_invoice": "فاتورة عميل يدوية",
        "whatsapp_order": "طلب واتساب",
        "invoice_from_orders": "فاتورة من طلبات"
    },
    "CREDIT_NOTE": "customerCreditNote.create",
    "INVOICE_CANCEL": "customerInvoice.cancel",
    "PREPARATION_CANCEL": "preparation.cancel"
} as const
export const PAYMENT_CREATE = "customerPayment.create" as const
export const PAYMOB_SETTLE = "paymob.settle" as const
export const LINK_CREATE = "paymentLink.create" as const
export const PAYMENT_CANCEL = "customerPayment.cancel" as const
export const INVOICE_ISSUE = "customerInvoice.issue" as const
export const CREDIT_OVERRIDE = "credit.override" as const
export const PERIOD_EVERYTHING = {
    "presets": [
        "today",
        "week",
        "month",
        "year",
        "all"
    ],
    "yesterday": true,
    "previous_week": true,
    "previous_month": true,
    "previous_year": true,
    "month": true,
    "month_range": true,
    "year": true,
    "custom": true,
    "all": true
} as const
export const BUCKETS = [
    {
        "key": "not_due",
        "label": "لم يستحقّ بعد",
        "from": null,
        "to": 0
    },
    {
        "key": "1_30",
        "label": "متأخّر ١–٣٠ يومًا",
        "from": 1,
        "to": 30
    },
    {
        "key": "31_60",
        "label": "متأخّر ٣١–٦٠",
        "from": 31,
        "to": 60
    },
    {
        "key": "61_90",
        "label": "متأخّر ٦١–٩٠",
        "from": 61,
        "to": 90
    },
    {
        "key": "90_plus",
        "label": "متأخّر أكثر من ٩٠",
        "from": 91,
        "to": null
    }
] as const
