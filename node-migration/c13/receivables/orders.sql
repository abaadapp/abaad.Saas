begin;
create temp table o as select id, row_number() over(order by id) g from orders where business_id=1 order by id limit 1200;
update orders set business_id=case when g%3=0 then 5 when g%3=1 then 6 else 1 end, customer_id=(select id from customers c where c.business_id=(case when g%3=0 then 5 when g%3=1 then 6 else 1 end) and c.name like 'عميل %' order by id offset g%25 limit 1),
 payment_status=case when g%4=0 then 'غير مدفوع' else payment_status end, balance_due=case when g%4=1 and g%5=0 then 3.215 else 0 end from o where o.id=orders.id;
insert into customer_invoice_orders(customer_invoice_id,order_id,created_at,updated_at) select (select min(id) from customer_invoices i where i.business_id=x.business_id and i.status='صادرة'), x.id, now(), now() from orders x join o on o.id=x.id where g%16=0;
commit;
