-- T5A — يعيد ما تغيّره فحوص t5a مؤقّتًا إلى حاله الأساس (يُشغَّل قبل كلّ طفرة بعد php t5/seed.php). كلّه على القاعدة المعزولة.
update users set locale = 'ar' where email in ('admin_a@poc.test', 'admin_b@poc.test');
update businesses set boutiques_enabled = (id = 6), boutique_components_enabled = false;
delete from settings where business_id = 1 and key in ('currency', 'decimals', 'symbol_pos', 'pos_addons_layout', 'vat_rate');
delete from settings where business_id = 6 and key = 'vat_enabled';
delete from settings where business_id is null and key = 'vat_rate';
delete from currencies where business_id = 1;
delete from inventory_movements where business_id = 1 and employee_name in ('x', 'y', 'z');
delete from order_items where order_id in (select id from orders where number like 'T5-R-%');
delete from orders where number like 'T5-R-%';
delete from products where business_id in (1, 5) and (sku like 'T5-E-%' or sku like 'T5-DUP-%');
delete from categories where business_id = 5 and name = 'T5 قسم هـ';
delete from branches where business_id = 1 and name = 'فرع محذوف (T5)';
delete from product_images where business_id = 1 and path like 'products/t5-%';
update users set permissions = '[]'::json where email = 'manualempty_a@poc.test';
