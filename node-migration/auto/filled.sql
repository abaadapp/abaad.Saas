-- أعمدةُ الملفّات المرفوعة مملوءةٌ كما يكتبها الرفع. البذرةُ تتركها فارغةً، فلم يُرَ أنّ شعارَ المتجر خرج من Node مسارًا لا رابطًا (كشفته مقارنةُ الظلّ على الخادم، 28 ديسمبر 2026)
update businesses set logo = 'logos/fill' || id || '.png' where coalesce(logo, '') = '';
update users set avatar = 'avatars/fill' || id || '.png' where coalesce(avatar, '') = '' and id % 2 = 0;
update products set image = 'products/fill' || id || '.png' where coalesce(image, '') = '' and id % 2 = 0;
update categories set card_image = '/storage/categories/fill' || id || '.png' where coalesce(card_image, '') = '' and id % 2 = 0;
update expenses set attachment = 'expenses/fill' || id || '.pdf', attachment_name = 'فاتورة ' || id || '.pdf' where coalesce(attachment, '') = '' and id % 2 = 0;
update orders set card_file = 'cards/fill' || id || '.png', card_file_name = 'بطاقة ' || id || '.png' where coalesce(card_file, '') = '' and id % 3 = 0;
update purchase_orders set attachment = 'purchases/fill' || id || '.pdf', attachment_name = 'عرض ' || id || '.pdf' where coalesce(attachment, '') = '' and id % 2 = 0;
update purchase_orders set receipt = 'purchases/r' || id || '.pdf', receipt_name = 'إيصال ' || id || '.pdf' where coalesce(receipt, '') = '' and id % 2 = 0;
update supplier_invoices set attachment = 'supplier-invoices/fill' || id || '.pdf', attachment_name = 'مورد ' || id || '.pdf' where coalesce(attachment, '') = '' and id % 2 = 0;
update goods_receipt_notes set attachment = 'receipts/fill' || id || '.pdf', attachment_name = 'سند ' || id || '.pdf' where coalesce(attachment, '') = '' and id % 2 = 0;
update instagram_connections set profile_picture_url = 'https://cdn.example.test/' || id || '.jpg' where coalesce(profile_picture_url, '') = '';
insert into product_images (business_id, product_id, path, created_at, updated_at) select business_id, id, 'products/extra' || id || '.png', now(), now() from products p where id % 2 = 0 and not exists (select 1 from product_images i where i.product_id = p.id);
