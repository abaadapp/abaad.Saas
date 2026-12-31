/** كسبٌ بشراءٍ أو سداد. وتكتب ‎earn‎ أيضًا لما رُدّ من نقاطٍ مستبدلةٍ عند الإرجاع والإلغاء، ولتصحيح الفواتير، ولأرصدة ملفٍّ مستورد: لا شيءَ منها كسب */
export const EARNED = `(t.order_id is not null and t.source_key is null and coalesce(t.note, '') not like 'تصحيح%' or t.source_key like 'link:%')
      and not exists (select 1 from point_transactions e where e.order_id = t.order_id and e.type = 'earn' and e.id < t.id)`
