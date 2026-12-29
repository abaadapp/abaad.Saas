-- Five invented shops and their people. Nothing here comes from a merchant. Passwords and dates are set by run.mjs.
SELECT pg_catalog.set_config('search_path', '', false);

INSERT INTO public.sectors (id, code, name, name_en, icon, sort, active, system, created_at, updated_at) VALUES
	(1, 'retail', 'التجارة والتجزئة', 'Retail & Commerce', 'store', 1, true, 'abaad', '2026-12-29 13:54:28', '2026-12-29 13:54:28');

INSERT INTO public.plans (id, name, monthly_price, yearly_price, max_branches, max_employees, max_products, features, color, is_popular, created_at, updated_at, capabilities, code, sector_id, name_en) VALUES
	(1, 'باقة تجريبيّة', 0.000, 0.000, 5, 50, 1000, '[]', 'primary', false, '2026-12-29 13:54:49', '2026-12-29 13:54:49', NULL, 'poc', 1, NULL);

INSERT INTO public.businesses (id, name, type, owner_name, phone, email, country, city, address, plan_id, logo, status, branches_count, starts_at, ends_at, created_at, updated_at, is_demo, whatsapp_enabled, whatsapp_mode, whatsapp_monthly_limit, whatsapp_own_allowed, site_slug, identity_confirmed_at, name_en, tier, storefront_theme, boutiques_enabled, whatsapp_message_credits, gift_orders_enabled, whatsapp_shared_allowed, order_notes_and_edits_enabled, whatsapp_conversations_enabled, registration_source, thermal_delivery_note_enabled, customer_invoice_preparation_enabled, customer_invoice_preparation_enabled_at, boutique_components_enabled, pricing_policy, whatsapp_inbox_enabled, sector_id) VALUES
	(1, 'متجر أ (تجريبي)', 'محل ورود', 'مالك تجريبي', NULL, NULL, 'عُمان', 'مسقط', NULL, 1, NULL, 'نشط', 1, '2025-12-29', '2027-12-29', '2026-12-29 13:54:49', '2026-12-29 13:54:49', false, true, 'abaad_shared', NULL, true, NULL, NULL, NULL, NULL, NULL, false, 0, false, true, false, false, NULL, false, false, NULL, false, 'legacy', false, 1),
	(2, 'متجر ب (تجريبي)', 'محل ورود', 'مالك تجريبي', NULL, NULL, 'عُمان', 'مسقط', NULL, 1, NULL, 'نشط', 1, '2025-12-29', '2027-12-29', '2026-12-29 13:54:49', '2026-12-29 13:54:49', false, true, 'abaad_shared', NULL, true, NULL, NULL, NULL, NULL, NULL, false, 0, false, true, false, false, NULL, false, false, NULL, false, 'legacy', false, 1),
	(3, 'متجر ج — اشتراك منتهٍ', 'محل ورود', 'مالك تجريبي', NULL, NULL, 'عُمان', 'مسقط', NULL, 1, NULL, 'نشط', 1, '2025-12-29', '2026-10-30', '2026-12-29 13:54:49', '2026-12-29 13:54:49', false, true, 'abaad_shared', NULL, true, NULL, NULL, NULL, NULL, NULL, false, 0, false, true, false, false, NULL, false, false, NULL, false, 'legacy', false, 1),
	(4, 'متجر د — معطّل', 'محل ورود', 'مالك تجريبي', NULL, NULL, 'عُمان', 'مسقط', NULL, 1, NULL, 'معطل', 1, '2025-12-29', '2027-12-29', '2026-12-29 13:54:49', '2026-12-29 13:54:49', false, true, 'abaad_shared', NULL, true, NULL, NULL, NULL, NULL, NULL, false, 0, false, true, false, false, NULL, false, false, NULL, false, 'legacy', false, 1),
	(5, 'متجر هـ — ضمن المهلة', 'محل ورود', 'مالك تجريبي', NULL, NULL, 'عُمان', 'مسقط', NULL, 1, NULL, 'نشط', 1, '2025-12-29', '2026-12-26', '2026-12-29 13:54:49', '2026-12-29 13:54:49', false, true, 'abaad_shared', NULL, true, NULL, NULL, NULL, NULL, NULL, false, 0, false, true, false, false, NULL, false, false, NULL, false, 'legacy', false, 1);

INSERT INTO public.accounts (id, business_id, parent_id, code, name, name_en, type, normal_side, active, system_key, notes, created_at, updated_at) VALUES
	(1, 1, NULL, '1', 'الأصول', NULL, 'أصل', 'debit', true, NULL, NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(2, 1, 1, '1100', 'الصندوق', NULL, 'أصل', 'debit', true, 'cash', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(3, 1, 1, '1200', 'البنك', NULL, 'أصل', 'debit', true, 'bank', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(4, 1, 1, '1250', 'ضريبة المدخلات', NULL, 'أصل', 'debit', true, 'tax_input', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(5, 1, 1, '1300', 'ذمم العملاء', NULL, 'أصل', 'debit', true, 'receivable', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(6, 1, 1, '1350', 'شيكات تحت التحصيل', NULL, 'أصل', 'debit', true, 'cheques_receivable', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(7, 1, 1, '1360', 'Paymob تحت التسوية', NULL, 'أصل', 'debit', true, 'paymob_clearing', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(8, 1, 1, '1370', 'مستحقّ على البوتيكات', NULL, 'أصل', 'debit', true, 'boutique_receivable', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(9, 1, 1, '1400', 'المخزون', NULL, 'أصل', 'debit', true, 'inventory', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(10, 1, 1, '1450', 'سلف الموظفين', NULL, 'أصل', 'debit', true, 'employee_advances', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(11, 1, 1, '1460', 'مصروفات مدفوعة مقدّمًا', NULL, 'أصل', 'debit', true, 'prepaid_expenses', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(12, 1, 1, '1500', 'الأصول الثابتة', NULL, 'أصل', 'debit', true, 'fixed_assets', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(13, 1, 1, '1590', 'مجمّع الإهلاك', NULL, 'أصل', 'credit', true, 'accumulated_depreciation', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(14, 1, NULL, '2', 'الخصوم', NULL, 'خصم', 'credit', true, NULL, NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(15, 1, 14, '2100', 'ذمم الموردين', NULL, 'خصم', 'credit', true, 'payable', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(16, 1, 14, '2200', 'رواتب مستحقّة', NULL, 'خصم', 'credit', true, 'salaries_payable', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(17, 1, 14, '2210', 'مصروفات مستحقّة', NULL, 'خصم', 'credit', true, 'accrued_expenses', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(18, 1, 14, '2220', 'تأمينات اجتماعية مستحقة', NULL, 'خصم', 'credit', true, 'social_protection_payable', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(19, 1, 14, '2230', 'غرامات محتجزة (التزام مؤقت)', NULL, 'خصم', 'credit', true, 'penalties_held', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(20, 1, 14, '2250', 'مخصص مكافأة نهاية الخدمة', NULL, 'خصم', 'credit', true, 'eosb_provision', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(21, 1, 14, '2300', 'ضريبة مستحقّة', NULL, 'خصم', 'credit', true, 'tax_payable', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(22, 1, 14, '2150', 'بضاعة مستلمة بلا فاتورة', NULL, 'خصم', 'credit', true, 'goods_received_not_invoiced', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(23, 1, 14, '2160', 'مستحقّات البوتيكات', NULL, 'خصم', 'credit', true, 'boutique_payable', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(24, 1, NULL, '3', 'حقوق الملكية', NULL, 'حقوق ملكية', 'credit', true, NULL, NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(25, 1, 24, '3100', 'رأس المال', NULL, 'حقوق ملكية', 'credit', true, 'capital', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(26, 1, 24, '3200', 'الأرباح المحتجزة', NULL, 'حقوق ملكية', 'credit', true, 'retained_earnings', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(27, 1, 24, '3150', 'أرصدة افتتاحيّة', NULL, 'حقوق ملكية', 'credit', true, 'opening_balance_equity', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(28, 1, 24, '3300', 'مسحوبات المالك', NULL, 'حقوق ملكية', 'debit', true, 'drawings', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(29, 1, NULL, '4', 'الإيرادات', NULL, 'إيراد', 'credit', true, NULL, NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(30, 1, 29, '4100', 'إيراد المبيعات', NULL, 'إيراد', 'credit', true, 'sales', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(31, 1, 29, '4150', 'مبيعات الموقع الإلكتروني', NULL, 'إيراد', 'credit', true, 'sales_website', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(32, 1, 29, '4800', 'إيرادات أخرى', NULL, 'إيراد', 'credit', true, 'other_income', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(33, 1, 29, '4900', 'مردودات المبيعات', NULL, 'إيراد', 'debit', true, 'sales_returns', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(34, 1, 29, '4190', 'حصص البوتيك (مقابل إيراد)', NULL, 'إيراد', 'debit', true, 'boutique_shares', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(35, 1, NULL, '5', 'المصروفات', NULL, 'مصروف', 'debit', true, NULL, NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(36, 1, 35, '5100', 'تكلفة البضاعة المباعة', NULL, 'مصروف', 'debit', true, 'cogs', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(37, 1, 35, '5110', 'تكلفة بضاعة الأمانة', NULL, 'مصروف', 'debit', true, 'consigned_cogs', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(38, 1, 35, '5200', 'الرواتب والأجور', NULL, 'مصروف', 'debit', true, 'salaries', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(39, 1, 35, '5210', 'مصروف مكافأة نهاية الخدمة', NULL, 'مصروف', 'debit', true, 'eosb_expense', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(40, 1, 35, '5220', 'مصروف تأمينات اجتماعية', NULL, 'مصروف', 'debit', true, 'social_protection_expense', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(41, 1, 35, '5300', 'الإيجار', NULL, 'مصروف', 'debit', true, 'rent', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(42, 1, 35, '5400', 'مصروف الإهلاك', NULL, 'مصروف', 'debit', true, 'depreciation', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(43, 1, 35, '5500', 'الكهرباء والماء', NULL, 'مصروف', 'debit', true, 'utilities', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(44, 1, 35, '5600', 'التسويق والإعلان', NULL, 'مصروف', 'debit', true, 'marketing', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(45, 1, 35, '5700', 'الصيانة', NULL, 'مصروف', 'debit', true, 'maintenance', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(46, 1, 35, '5800', 'النقل والتوصيل', NULL, 'مصروف', 'debit', true, 'transport', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(47, 1, 35, '5150', 'مشتريات مباشرة', NULL, 'مصروف', 'debit', true, 'direct_purchases', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(48, 1, 35, '5120', 'فاقد وتلف', NULL, 'مصروف', 'debit', true, 'stock_loss', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(49, 1, 35, '5850', 'رسوم بوابات الدفع', NULL, 'مصروف', 'debit', true, 'payment_gateway_fees', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(50, 1, 35, '5900', 'مصروفات أخرى', NULL, 'مصروف', 'debit', true, 'other_expenses', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54');

INSERT INTO public.accounts (id, business_id, parent_id, code, name, name_en, type, normal_side, active, system_key, notes, created_at, updated_at) VALUES
	(51, 2, NULL, '1', 'الأصول', NULL, 'أصل', 'debit', true, NULL, NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(52, 2, 51, '1100', 'الصندوق', NULL, 'أصل', 'debit', true, 'cash', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(53, 2, 51, '1200', 'البنك', NULL, 'أصل', 'debit', true, 'bank', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(54, 2, 51, '1250', 'ضريبة المدخلات', NULL, 'أصل', 'debit', true, 'tax_input', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(55, 2, 51, '1300', 'ذمم العملاء', NULL, 'أصل', 'debit', true, 'receivable', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(56, 2, 51, '1350', 'شيكات تحت التحصيل', NULL, 'أصل', 'debit', true, 'cheques_receivable', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(57, 2, 51, '1360', 'Paymob تحت التسوية', NULL, 'أصل', 'debit', true, 'paymob_clearing', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(58, 2, 51, '1370', 'مستحقّ على البوتيكات', NULL, 'أصل', 'debit', true, 'boutique_receivable', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(59, 2, 51, '1400', 'المخزون', NULL, 'أصل', 'debit', true, 'inventory', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(60, 2, 51, '1450', 'سلف الموظفين', NULL, 'أصل', 'debit', true, 'employee_advances', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(61, 2, 51, '1460', 'مصروفات مدفوعة مقدّمًا', NULL, 'أصل', 'debit', true, 'prepaid_expenses', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(62, 2, 51, '1500', 'الأصول الثابتة', NULL, 'أصل', 'debit', true, 'fixed_assets', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(63, 2, 51, '1590', 'مجمّع الإهلاك', NULL, 'أصل', 'credit', true, 'accumulated_depreciation', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(64, 2, NULL, '2', 'الخصوم', NULL, 'خصم', 'credit', true, NULL, NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(65, 2, 64, '2100', 'ذمم الموردين', NULL, 'خصم', 'credit', true, 'payable', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(66, 2, 64, '2200', 'رواتب مستحقّة', NULL, 'خصم', 'credit', true, 'salaries_payable', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(67, 2, 64, '2210', 'مصروفات مستحقّة', NULL, 'خصم', 'credit', true, 'accrued_expenses', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(68, 2, 64, '2220', 'تأمينات اجتماعية مستحقة', NULL, 'خصم', 'credit', true, 'social_protection_payable', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(69, 2, 64, '2230', 'غرامات محتجزة (التزام مؤقت)', NULL, 'خصم', 'credit', true, 'penalties_held', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(70, 2, 64, '2250', 'مخصص مكافأة نهاية الخدمة', NULL, 'خصم', 'credit', true, 'eosb_provision', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(71, 2, 64, '2300', 'ضريبة مستحقّة', NULL, 'خصم', 'credit', true, 'tax_payable', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(72, 2, 64, '2150', 'بضاعة مستلمة بلا فاتورة', NULL, 'خصم', 'credit', true, 'goods_received_not_invoiced', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(73, 2, 64, '2160', 'مستحقّات البوتيكات', NULL, 'خصم', 'credit', true, 'boutique_payable', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(74, 2, NULL, '3', 'حقوق الملكية', NULL, 'حقوق ملكية', 'credit', true, NULL, NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(75, 2, 74, '3100', 'رأس المال', NULL, 'حقوق ملكية', 'credit', true, 'capital', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(76, 2, 74, '3200', 'الأرباح المحتجزة', NULL, 'حقوق ملكية', 'credit', true, 'retained_earnings', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(77, 2, 74, '3150', 'أرصدة افتتاحيّة', NULL, 'حقوق ملكية', 'credit', true, 'opening_balance_equity', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(78, 2, 74, '3300', 'مسحوبات المالك', NULL, 'حقوق ملكية', 'debit', true, 'drawings', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(79, 2, NULL, '4', 'الإيرادات', NULL, 'إيراد', 'credit', true, NULL, NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(80, 2, 79, '4100', 'إيراد المبيعات', NULL, 'إيراد', 'credit', true, 'sales', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(81, 2, 79, '4150', 'مبيعات الموقع الإلكتروني', NULL, 'إيراد', 'credit', true, 'sales_website', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(82, 2, 79, '4800', 'إيرادات أخرى', NULL, 'إيراد', 'credit', true, 'other_income', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(83, 2, 79, '4900', 'مردودات المبيعات', NULL, 'إيراد', 'debit', true, 'sales_returns', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(84, 2, 79, '4190', 'حصص البوتيك (مقابل إيراد)', NULL, 'إيراد', 'debit', true, 'boutique_shares', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(85, 2, NULL, '5', 'المصروفات', NULL, 'مصروف', 'debit', true, NULL, NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(86, 2, 85, '5100', 'تكلفة البضاعة المباعة', NULL, 'مصروف', 'debit', true, 'cogs', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(87, 2, 85, '5110', 'تكلفة بضاعة الأمانة', NULL, 'مصروف', 'debit', true, 'consigned_cogs', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(88, 2, 85, '5200', 'الرواتب والأجور', NULL, 'مصروف', 'debit', true, 'salaries', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(89, 2, 85, '5210', 'مصروف مكافأة نهاية الخدمة', NULL, 'مصروف', 'debit', true, 'eosb_expense', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(90, 2, 85, '5220', 'مصروف تأمينات اجتماعية', NULL, 'مصروف', 'debit', true, 'social_protection_expense', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(91, 2, 85, '5300', 'الإيجار', NULL, 'مصروف', 'debit', true, 'rent', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(92, 2, 85, '5400', 'مصروف الإهلاك', NULL, 'مصروف', 'debit', true, 'depreciation', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(93, 2, 85, '5500', 'الكهرباء والماء', NULL, 'مصروف', 'debit', true, 'utilities', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(94, 2, 85, '5600', 'التسويق والإعلان', NULL, 'مصروف', 'debit', true, 'marketing', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(95, 2, 85, '5700', 'الصيانة', NULL, 'مصروف', 'debit', true, 'maintenance', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(96, 2, 85, '5800', 'النقل والتوصيل', NULL, 'مصروف', 'debit', true, 'transport', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(97, 2, 85, '5150', 'مشتريات مباشرة', NULL, 'مصروف', 'debit', true, 'direct_purchases', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(98, 2, 85, '5120', 'فاقد وتلف', NULL, 'مصروف', 'debit', true, 'stock_loss', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(99, 2, 85, '5850', 'رسوم بوابات الدفع', NULL, 'مصروف', 'debit', true, 'payment_gateway_fees', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54'),
	(100, 2, 85, '5900', 'مصروفات أخرى', NULL, 'مصروف', 'debit', true, 'other_expenses', NULL, '2026-12-29 13:54:54', '2026-12-29 13:54:54');

INSERT INTO public.branches (id, business_id, name, phone, address, created_at, updated_at, deleted_at) VALUES
	(1, 1, 'فرع الرئيسي — متجر أ (تجريبي)', '90001000', 'عنوان اصطناعي', '2026-12-29 13:54:49', '2026-12-29 13:54:49', NULL),
	(2, 1, 'فرع الثاني — متجر أ (تجريبي)', '90001001', 'عنوان اصطناعي', '2026-12-29 13:54:49', '2026-12-29 13:54:49', NULL),
	(3, 2, 'فرع الرئيسي — متجر ب (تجريبي)', '90002000', 'عنوان اصطناعي', '2026-12-29 13:54:49', '2026-12-29 13:54:49', NULL),
	(4, 2, 'فرع الثاني — متجر ب (تجريبي)', '90002001', 'عنوان اصطناعي', '2026-12-29 13:54:49', '2026-12-29 13:54:49', NULL),
	(5, 3, 'فرع الرئيسي — متجر ج — اشتراك منتهٍ', '90003000', 'عنوان اصطناعي', '2026-12-29 13:54:49', '2026-12-29 13:54:49', NULL),
	(6, 3, 'فرع الثاني — متجر ج — اشتراك منتهٍ', '90003001', 'عنوان اصطناعي', '2026-12-29 13:54:49', '2026-12-29 13:54:49', NULL),
	(7, 4, 'فرع الرئيسي — متجر د — معطّل', '90004000', 'عنوان اصطناعي', '2026-12-29 13:54:49', '2026-12-29 13:54:49', NULL),
	(8, 4, 'فرع الثاني — متجر د — معطّل', '90004001', 'عنوان اصطناعي', '2026-12-29 13:54:49', '2026-12-29 13:54:49', NULL),
	(9, 5, 'فرع الرئيسي — متجر هـ — ضمن المهلة', '90005000', 'عنوان اصطناعي', '2026-12-29 13:54:49', '2026-12-29 13:54:49', NULL),
	(10, 5, 'فرع الثاني — متجر هـ — ضمن المهلة', '90005001', 'عنوان اصطناعي', '2026-12-29 13:54:49', '2026-12-29 13:54:49', NULL);

INSERT INTO public.users (id, business_id, name, email, phone, role, avatar, branch, status, last_login_at, email_verified_at, password, remember_token, created_at, updated_at, monthly_target, job_title, locale, permissions, basic_salary, allowances, deleted_at, recovery_email, recovery_email_verified_at, whatsapp_inbox, dashboard_money, permissions_known, hired_on, left_on, covered_by_art61, social_protection_covered) VALUES
	(1, NULL, 'مستخدم super', 'super@poc.test', NULL, 'super_admin', NULL, NULL, 'نشط', NULL, NULL, '@PASSWORD@', NULL, '2026-12-29 13:54:49', '2026-12-29 13:54:49', 0.000, NULL, NULL, NULL, 0.000, 0.000, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, false, false),
	(2, NULL, 'مستخدم psales', 'psales@poc.test', NULL, 'platform_sales', NULL, NULL, 'نشط', NULL, NULL, '@PASSWORD@', NULL, '2026-12-29 13:54:50', '2026-12-29 13:54:50', 0.000, NULL, NULL, NULL, 0.000, 0.000, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, false, false),
	(3, 1, 'مستخدم admin_a', 'admin_a@poc.test', NULL, 'admin', NULL, NULL, 'نشط', NULL, NULL, '@PASSWORD@', NULL, '2026-12-29 13:54:50', '2026-12-29 13:54:50', 0.000, NULL, NULL, NULL, 0.000, 0.000, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, false, false),
	(4, 1, 'مستخدم manager_a', 'manager_a@poc.test', NULL, 'manager', NULL, NULL, 'نشط', NULL, NULL, '@PASSWORD@', NULL, '2026-12-29 13:54:50', '2026-12-29 13:54:50', 0.000, NULL, NULL, NULL, 0.000, 0.000, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, false, false),
	(5, 1, 'مستخدم accountant_a', 'accountant_a@poc.test', NULL, 'accountant', NULL, NULL, 'نشط', NULL, NULL, '@PASSWORD@', NULL, '2026-12-29 13:54:50', '2026-12-29 13:54:50', 0.000, NULL, NULL, NULL, 0.000, 0.000, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, false, false),
	(6, 1, 'مستخدم inventory_a', 'inventory_a@poc.test', NULL, 'inventory', NULL, NULL, 'نشط', NULL, NULL, '@PASSWORD@', NULL, '2026-12-29 13:54:50', '2026-12-29 13:54:50', 0.000, NULL, NULL, NULL, 0.000, 0.000, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, false, false),
	(7, 1, 'مستخدم sales_a', 'sales_a@poc.test', NULL, 'sales', NULL, NULL, 'نشط', NULL, NULL, '@PASSWORD@', NULL, '2026-12-29 13:54:51', '2026-12-29 13:54:51', 0.000, NULL, NULL, NULL, 0.000, 0.000, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, false, false),
	(8, 1, 'مستخدم delivery_a', 'delivery_a@poc.test', NULL, 'delivery', NULL, NULL, 'نشط', NULL, NULL, '@PASSWORD@', NULL, '2026-12-29 13:54:51', '2026-12-29 13:54:51', 0.000, NULL, NULL, NULL, 0.000, 0.000, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, false, false),
	(9, 1, 'مستخدم cashier_a', 'cashier_a@poc.test', NULL, 'cashier', NULL, NULL, 'نشط', NULL, NULL, '@PASSWORD@', NULL, '2026-12-29 13:54:51', '2026-12-29 13:54:51', 0.000, NULL, NULL, NULL, 0.000, 0.000, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, false, false),
	(10, 1, 'مستخدم suspended_a', 'suspended_a@poc.test', NULL, 'sales', NULL, NULL, 'موقوف', NULL, NULL, '@PASSWORD@', NULL, '2026-12-29 13:54:51', '2026-12-29 13:54:51', 0.000, NULL, NULL, NULL, 0.000, 0.000, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, false, false),
	(11, 1, 'مستخدم manual_a', 'manual_a@poc.test', NULL, 'cashier', NULL, NULL, 'نشط', NULL, NULL, '@PASSWORD@', NULL, '2026-12-29 13:54:51', '2026-12-29 13:54:51', 0.000, NULL, NULL, '["settings","products","pos"]', 0.000, 0.000, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, false, false),
	(12, 1, 'مستخدم manualempty_a', 'manualempty_a@poc.test', NULL, 'sales', NULL, NULL, 'نشط', NULL, NULL, '@PASSWORD@', NULL, '2026-12-29 13:54:52', '2026-12-29 13:54:52', 0.000, NULL, NULL, '[]', 0.000, 0.000, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, false, false),
	(13, 1, 'مستخدم bound_a', 'bound_a@poc.test', NULL, 'manager', NULL, NULL, 'نشط', NULL, NULL, '@PASSWORD@', NULL, '2026-12-29 13:54:52', '2026-12-29 13:54:52', 0.000, NULL, NULL, NULL, 0.000, 0.000, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, false, false),
	(18, 4, 'مستخدم admin_d', 'admin_d@poc.test', NULL, 'admin', NULL, NULL, 'نشط', NULL, NULL, '@PASSWORD@', NULL, '2026-12-29 13:54:53', '2026-12-29 13:54:53', 0.000, NULL, NULL, NULL, 0.000, 0.000, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, false, false),
	(14, 1, 'مستخدم removed_a', 'removed_a@poc.test', NULL, 'sales', NULL, NULL, 'نشط', NULL, NULL, '@PASSWORD@', NULL, '2026-12-29 13:54:52', '2026-12-29 13:54:52', 0.000, NULL, NULL, NULL, 0.000, 0.000, '2026-12-29 13:54:52', NULL, NULL, NULL, NULL, NULL, NULL, NULL, false, false),
	(15, 2, 'مستخدم admin_b', 'admin_b@poc.test', NULL, 'admin', NULL, NULL, 'نشط', NULL, NULL, '@PASSWORD@', NULL, '2026-12-29 13:54:52', '2026-12-29 13:54:52', 0.000, NULL, NULL, NULL, 0.000, 0.000, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, false, false),
	(16, 2, 'مستخدم cashier_b', 'cashier_b@poc.test', NULL, 'cashier', NULL, NULL, 'نشط', NULL, NULL, '@PASSWORD@', NULL, '2026-12-29 13:54:53', '2026-12-29 13:54:53', 0.000, NULL, NULL, NULL, 0.000, 0.000, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, false, false),
	(17, 3, 'مستخدم admin_c', 'admin_c@poc.test', NULL, 'admin', NULL, NULL, 'نشط', NULL, NULL, '@PASSWORD@', NULL, '2026-12-29 13:54:53', '2026-12-29 13:54:53', 0.000, NULL, NULL, NULL, 0.000, 0.000, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, false, false),
	(19, 5, 'مستخدم admin_e', 'admin_e@poc.test', NULL, 'admin', NULL, NULL, 'نشط', NULL, NULL, '@PASSWORD@', NULL, '2026-12-29 13:54:53', '2026-12-29 13:54:53', 0.000, NULL, NULL, NULL, 0.000, 0.000, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, false, false);

INSERT INTO public.branch_user (id, user_id, branch_id, created_at, updated_at) VALUES
	(1, 13, 2, '2026-12-29 13:54:52', '2026-12-29 13:54:52');

INSERT INTO public.products (id, business_id, category_id, name, description, sku, barcode, price, cost, quantity, alert_qty, tax, discount, image, active, created_at, updated_at, name_en, deleted_at, published, tracks_stock, boutique_id, is_gift_card, pos_enabled, description_en, description_web_enabled, description_pos_enabled, website_sold_out) VALUES
	(1, 1, NULL, 'ورد أحمر (تجريبي)', NULL, 'T3-ROSE', NULL, 2.500, 1.100, 1000, 0, NULL, 0.00, NULL, true, '2026-12-29 13:54:54', '2026-12-29 13:54:54', NULL, NULL, true, true, NULL, false, true, NULL, true, false, false),
	(2, 1, NULL, 'شريط بالبيسة (تجريبي)', NULL, 'T3-BAISA', NULL, 0.335, 0.111, 5000, 0, NULL, 0.00, NULL, true, '2026-12-29 13:54:54', '2026-12-29 13:54:54', NULL, NULL, true, true, NULL, false, true, NULL, true, false, false),
	(3, 1, NULL, 'باقة مخفّضة (تجريبي)', NULL, 'T3-DISC', NULL, 12.345, 6.789, 500, 0, NULL, 15.00, NULL, true, '2026-12-29 13:54:54', '2026-12-29 13:54:54', NULL, NULL, true, true, NULL, false, true, NULL, true, false, false),
	(4, 1, NULL, 'صنف معفى (تجريبي)', NULL, 'T3-EXEMPT', NULL, 1.000, 0.400, 300, 0, 0.00, 0.00, NULL, true, '2026-12-29 13:54:54', '2026-12-29 13:54:54', NULL, NULL, true, true, NULL, false, true, NULL, true, false, false),
	(5, 1, NULL, 'صنف بنسبة عشرة (تجريبي)', NULL, 'T3-TEN', NULL, 7.777, 3.333, 400, 0, 10.00, 0.00, NULL, true, '2026-12-29 13:54:55', '2026-12-29 13:54:55', NULL, NULL, true, true, NULL, false, true, NULL, true, false, false),
	(6, 1, NULL, 'خدمة بلا مخزون (تجريبي)', NULL, 'T3-SERVICE', NULL, 3.000, 0.000, 0, 0, NULL, 0.00, NULL, true, '2026-12-29 13:54:55', '2026-12-29 13:54:55', NULL, NULL, true, false, NULL, false, true, NULL, true, false, false),
	(7, 1, NULL, 'صنف موقوف (تجريبي)', NULL, 'T3-STOPPED', NULL, 1.000, 0.500, 10, 0, NULL, 0.00, NULL, false, '2026-12-29 13:54:55', '2026-12-29 13:54:55', NULL, NULL, true, true, NULL, false, true, NULL, true, false, false),
	(8, 1, NULL, 'صنف للموقع فقط (تجريبي)', NULL, 'T3-WEBONLY', NULL, 1.000, 0.500, 10, 0, NULL, 0.00, NULL, true, '2026-12-29 13:54:55', '2026-12-29 13:54:55', NULL, NULL, true, true, NULL, false, false, NULL, true, false, false),
	(9, 1, NULL, 'صنف قليل (تجريبي)', NULL, 'T3-LOW', NULL, 4.000, 2.000, 2, 0, NULL, 0.00, NULL, true, '2026-12-29 13:54:55', '2026-12-29 13:54:55', NULL, NULL, true, true, NULL, false, true, NULL, true, false, false),
	(10, 1, NULL, 'ثلث بيسة (تجريبي)', NULL, 'T3-THIRD', NULL, 0.333, 0.167, 5000, 0, 7.50, 33.33, NULL, true, '2026-12-29 13:54:55', '2026-12-29 13:54:55', NULL, NULL, true, true, NULL, false, true, NULL, true, false, false),
	(11, 2, NULL, 'ورد أحمر (تجريبي)', NULL, 'T3-ROSE', NULL, 2.500, 1.100, 1000, 0, NULL, 0.00, NULL, true, '2026-12-29 13:54:55', '2026-12-29 13:54:55', NULL, NULL, true, true, NULL, false, true, NULL, true, false, false),
	(12, 2, NULL, 'شريط بالبيسة (تجريبي)', NULL, 'T3-BAISA', NULL, 0.335, 0.111, 5000, 0, NULL, 0.00, NULL, true, '2026-12-29 13:54:55', '2026-12-29 13:54:55', NULL, NULL, true, true, NULL, false, true, NULL, true, false, false),
	(13, 2, NULL, 'باقة مخفّضة (تجريبي)', NULL, 'T3-DISC', NULL, 12.345, 6.789, 500, 0, NULL, 15.00, NULL, true, '2026-12-29 13:54:55', '2026-12-29 13:54:55', NULL, NULL, true, true, NULL, false, true, NULL, true, false, false),
	(14, 2, NULL, 'صنف معفى (تجريبي)', NULL, 'T3-EXEMPT', NULL, 1.000, 0.400, 300, 0, 0.00, 0.00, NULL, true, '2026-12-29 13:54:55', '2026-12-29 13:54:55', NULL, NULL, true, true, NULL, false, true, NULL, true, false, false),
	(15, 2, NULL, 'صنف بنسبة عشرة (تجريبي)', NULL, 'T3-TEN', NULL, 7.777, 3.333, 400, 0, 10.00, 0.00, NULL, true, '2026-12-29 13:54:55', '2026-12-29 13:54:55', NULL, NULL, true, true, NULL, false, true, NULL, true, false, false),
	(16, 2, NULL, 'خدمة بلا مخزون (تجريبي)', NULL, 'T3-SERVICE', NULL, 3.000, 0.000, 0, 0, NULL, 0.00, NULL, true, '2026-12-29 13:54:55', '2026-12-29 13:54:55', NULL, NULL, true, false, NULL, false, true, NULL, true, false, false),
	(17, 2, NULL, 'صنف موقوف (تجريبي)', NULL, 'T3-STOPPED', NULL, 1.000, 0.500, 10, 0, NULL, 0.00, NULL, false, '2026-12-29 13:54:55', '2026-12-29 13:54:55', NULL, NULL, true, true, NULL, false, true, NULL, true, false, false),
	(18, 2, NULL, 'صنف للموقع فقط (تجريبي)', NULL, 'T3-WEBONLY', NULL, 1.000, 0.500, 10, 0, NULL, 0.00, NULL, true, '2026-12-29 13:54:55', '2026-12-29 13:54:55', NULL, NULL, true, true, NULL, false, false, NULL, true, false, false),
	(19, 2, NULL, 'صنف قليل (تجريبي)', NULL, 'T3-LOW', NULL, 4.000, 2.000, 2, 0, NULL, 0.00, NULL, true, '2026-12-29 13:54:55', '2026-12-29 13:54:55', NULL, NULL, true, true, NULL, false, true, NULL, true, false, false),
	(20, 2, NULL, 'ثلث بيسة (تجريبي)', NULL, 'T3-THIRD', NULL, 0.333, 0.167, 5000, 0, 7.50, 33.33, NULL, true, '2026-12-29 13:54:55', '2026-12-29 13:54:55', NULL, NULL, true, true, NULL, false, true, NULL, true, false, false);

SELECT pg_catalog.setval('public.accounts_id_seq', 100, true);

SELECT pg_catalog.setval('public.branch_user_id_seq', 1, true);

SELECT pg_catalog.setval('public.branches_id_seq', 10, true);

SELECT pg_catalog.setval('public.businesses_id_seq', 5, true);

SELECT pg_catalog.setval('public.plans_id_seq', 1, true);

SELECT pg_catalog.setval('public.products_id_seq', 21, true);

SELECT pg_catalog.setval('public.sectors_id_seq', 1, true);

SELECT pg_catalog.setval('public.users_id_seq', 19, true);
