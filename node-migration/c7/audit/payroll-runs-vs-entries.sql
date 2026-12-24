-- تدقيقٌ للقراءة فقط: هل كلُّ مسيرة رواتبٍ معتمدة تطابق قيدَها؟ (ج٧-١، abaadapp/abaad.saas#487)
--
-- ما فيه: جملتا SELECT لا غير. لا جدولَ مؤقّتًا، ولا قفلَ، ولا دالّةَ تكتب.
-- ما يطبعه: أرقامُ المتاجر والمسيرات والقيود والمبالغ. لا اسمَ موظّفٍ ولا اسمَ متجرٍ ولا ملاحظةً حرّة.
-- المتاجرُ التجريبيّة (is_demo) خارجه: بذرتُها تكتب قيدَ الصرف بلا مستند.
-- المقارنةُ على numeric بثلاث خانات، أي بالبيسة تامّةً بلا سماحيّة.
\pset null '-'

\echo
\echo ===== 1. ما الذي فُحص =====
select r.status as "الحال", count(*) as "المسيرات", count(distinct r.business_id) as "المتاجر",
       to_char(min(r.period), 'YYYY-MM') as "من", to_char(max(r.period), 'YYYY-MM') as "إلى", sum(r.net) as "الصافي"
  from payroll_runs r join businesses b on b.id = r.business_id
 where not b.is_demo
 group by r.status order by r.status;

\echo
\echo ===== 2. ما لا يطابق — لا صفوف = كلُّ المسيرات سليمة =====
with runs as (
  select r.*, r.status <> 'مسودة' as approved
    from payroll_runs r join businesses b on b.id = r.business_id
   where not b.is_demo
), lines as (
  select l.payroll_run_id as run_id, count(*) as n, sum(l.net) as net,
         sum(l.basic + l.allowances + l.overtime) as gross,
         count(*) filter (where l.net <> l.basic + l.allowances + l.overtime - l.deductions - coalesce(l.sp_employee, 0)) as broken,
         count(*) filter (where l.created_at > r.approved_at) as late,
         coalesce(sum(l.net) filter (where l.created_at > r.approved_at), 0) as late_net,
         sum(case when l.paid then l.net else coalesce(l.paid_amount, 0) end) as paid
    from payroll_lines l join runs r on r.id = l.payroll_run_id
   group by l.payroll_run_id
), cut as ( -- غيابٌ وتأخيرٌ يُنقصان مصروفَ الرواتب نفسَه إن شُغّلت سياستُهما
  select l.payroll_run_id as run_id, sum(d.amount) as amount
    from payroll_deductions d join payroll_lines l on l.id = d.payroll_line_id
   where d.type in ('absence', 'lateness') group by l.payroll_run_id
), entries as (
  select e.id, e.business_id, e.number, e.source, e.sourceable_id as run_id, e.reversed_at is not null as undone, e.posted,
         coalesce(sum(j.debit), 0) as debit, coalesce(sum(j.credit), 0) as credit,
         coalesce(sum(j.debit) filter (where a.system_key = 'salaries'), 0) as cost,
         coalesce(sum(j.credit) filter (where a.system_key = 'salaries_payable'), 0) as owed,
         coalesce(sum(j.debit) filter (where a.system_key = 'salaries_payable'), 0) as settled
    from journal_entries e
    left join journal_lines j on j.journal_entry_id = e.id
    left join accounts a on a.id = j.account_id
   where e.sourceable_type = 'App' || chr(92) || 'Models' || chr(92) || 'PayrollRun' and e.reverses_id is null
   group by e.id
), booked as (
  select run_id,
         count(*) filter (where source = 'رواتب') as accruals,
         string_agg(number, ' ' order by id) filter (where source = 'رواتب') as numbers,
         bool_or(undone or not posted) filter (where source = 'رواتب') as inactive,
         bool_or(debit <> credit) as unbalanced,
         coalesce(sum(owed) filter (where source = 'رواتب'), 0) as owed,
         coalesce(sum(cost) filter (where source = 'رواتب'), 0) as cost,
         coalesce(sum(settled) filter (where source <> 'رواتب' and not undone), 0) as settled
    from entries group by run_id
), judged as (
  select r.business_id, r.id as run_id, r.number, r.period, r.status, r.approved_at, b.numbers,
         r.net as run_net, coalesce(l.net, 0) as lines_net, b.owed as entry_net, coalesce(l.late, 0) as late, coalesce(l.late_net, 0) as late_net,
         array_remove(array[
           case when not r.approved and b.run_id is not null then 'مسودةٌ لها قيد' end,
           case when r.approved and coalesce(b.accruals, 0) = 0 then 'معتمدةٌ بلا قيد استحقاق' end,
           case when b.accruals > 1 then 'أكثرُ من قيد استحقاق' end,
           case when b.inactive then 'قيدُ الاستحقاق معكوسٌ أو غيرُ مرحَّل' end,
           case when b.unbalanced then 'قيدٌ غيرُ متوازن' end,
           case when r.approved and b.accruals = 1 and b.owed <> r.net then 'المستحقُّ في القيد غيرُ صافي المسيرة' end,
           case when r.approved and b.accruals = 1 and b.owed <> coalesce(l.net, 0) then 'المستحقُّ في القيد غيرُ صافي السطور' end,
           case when r.approved and b.accruals = 1 and b.cost not in (coalesce(l.gross, 0), coalesce(l.gross, 0) - coalesce(c.amount, 0)) then 'مصروفُ القيد غيرُ مستحقّ السطور' end,
           case when r.approved and r.net <> coalesce(l.net, 0) then 'صافي المسيرة غيرُ مجموع سطورها' end,
           case when l.broken > 0 then 'سطرٌ صافيه غيرُ أجزائه' end,
           case when r.approved and l.late > 0 then 'سطرٌ أُضيف بعد الاعتماد' end,
           case when r.approved and coalesce(b.settled, 0) <> coalesce(l.paid, 0) then 'المصروفُ في القيود غيرُ المدفوع في السطور' end
         ], null) as findings
    from runs r
    left join lines l on l.run_id = r.id
    left join cut c on c.run_id = r.id
    left join booked b on b.run_id = r.id
  union all -- مسيرةٌ حُذفت وبقي قيدُها
  select e.business_id, e.run_id, null, null, 'محذوفة', null, string_agg(e.number, ' ' order by e.id),
         0, 0, sum(e.owed), 0, 0, array['قيدٌ بلا مسيرة']
    from entries e join businesses b on b.id = e.business_id
   where not b.is_demo and not exists (select 1 from payroll_runs r where r.id = e.run_id)
   group by e.business_id, e.run_id
)
select business_id as "المتجر", run_id as "المسيرة", number as "رقمها", to_char(period, 'YYYY-MM') as "الشهر", status as "الحال",
       numbers as "قيدُ الاستحقاق", run_net as "صافي المسيرة", lines_net as "صافي السطور", entry_net as "المستحقُّ في القيد",
       lines_net - coalesce(entry_net, 0) as "الفرق", late as "سطورٌ بعد الاعتماد", late_net as "صافيها",
       array_to_string(findings, '، ') as "الملاحظة"
  from judged
 where cardinality(findings) > 0
 order by business_id, period, run_id;
