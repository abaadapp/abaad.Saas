begin; select setseed(0.42);
insert into businesses(id,name,status,created_at,updated_at) select g, 'متجر '||g, 'نشط', now(), now() from generate_series(6,8) g;
create temp table vol(b int, n int); insert into vol values (1,200),(2,40),(3,0),(4,5),(5,420),(6,1500),(7,60),(8,1);
insert into branches(business_id,name,created_at,updated_at) select b,'فرع '||k,now(),now() from vol, generate_series(1,2) k;
insert into customers(business_id,name,created_at,updated_at) select b,'عميل '||b||'-'||k,now(),now() from vol, generate_series(1,25) k;
create temp table cu as select id,business_id,row_number() over(partition by business_id order by id desc)-1 k from customers where name like 'عميل %-%';
create temp table br as select id,business_id,row_number() over(partition by business_id order by id desc)-1 k from branches where name like 'فرع %';
insert into customer_invoices(business_id,customer_id,branch_id,number,status,issued_at,due_at,currency,subtotal,total,revision,loyalty_points,document_snapshot,created_at,updated_at)
select v.b, (select id from cu where business_id=v.b and k=(g*7)%25), case when g%9=0 then null else (select id from br where business_id=v.b and k=g%2) end, 'R-'||v.b||'-'||g,
 case when g%23=0 then 'مسودة' when g%19=0 then 'ملغاة' else 'صادرة' end, current_date-(g%200), case when g%11=0 then null when g%13=0 then current_date else current_date-(g%200)+30 end, 'OMR', t, t, 0, 0, json_build_object('x',repeat('ب',1500)), now(), now()
from vol v, generate_series(1,v.n) g, lateral (select round((random()*300+0.005)::numeric + g*0,3) t) z;
create temp table iv as select id,business_id,customer_id,total,status,row_number() over(partition by business_id order by id) g from customer_invoices where number like 'R-%';
-- دفعة لكلّ فاتورة في 7 من 10، بحالاتها
insert into customer_payments(business_id,customer_id,number,amount,method,occurred_at,cancelled_at,cheque_status,created_at,updated_at)
select business_id,customer_id,'P-'||id, case g%10 when 0 then total when 1 then total when 2 then round(total/2,3) when 3 then round(total/3,3) when 4 then total+5.125 when 5 then total else total end,
 case when g%10 in (5,6) then 'شيك' else 'نقدي' end, now()-((g%90)||' days')::interval, case when g%17=0 then now() end, case g%10 when 5 then 'مرتجع' when 6 then 'تحت التحصيل' end, now(), now() from iv where g%10<7 and status<>'مسودة';
insert into customer_payment_allocations(customer_payment_id,customer_invoice_id,amount,created_at,updated_at)
select p.id, i.id, least(p.amount,i.total),now(),now() from iv i join customer_payments p on p.number='P-'||i.id where g%29<>0;
-- دفعةٌ ثانية على بعضها، ومقدّمةٌ بلا تخصيص
insert into customer_payments(business_id,customer_id,number,amount,method,occurred_at,created_at,updated_at) select business_id,customer_id,'Q-'||id,round(total/7,3),'نقدي',now(),now(),now() from iv where g%10=3 and status='صادرة' and round(total/7,3)>0;
insert into customer_payment_allocations(customer_payment_id,customer_invoice_id,amount,created_at,updated_at) select p.id,i.id,p.amount,now(),now() from iv i join customer_payments p on p.number='Q-'||i.id where g%2=1;
insert into customer_credit_notes(business_id,customer_invoice_id,number,amount,issued_at,created_at,updated_at) select business_id,id,'C-'||id||'-'||k,round(total/6,3),current_date,now(),now() from iv, generate_series(1,2) k where (g%8=0 or g%10=1) and status='صادرة' and (k=1 or g%16=0);
insert into customer_debit_notes(business_id,customer_invoice_id,number,amount,issued_at,created_at,updated_at) select business_id,id,'D-'||id,7.777,current_date,now(),now() from iv where (g%12=0 or g%31=0) and status='صادرة';
commit;
select business_id, count(*) filter(where status='صادرة') issued from customer_invoices group by 1 order by 1;
