-- صفحاتٌ كتبها الأحدث: الوسيطُ يعرضها، وما قبله يُفسدها. فراغٌ: لا شيء منها
select string_agg(n || ' pages written by the newer release', '') from (select count(distinct business_id) n from (select business_id from bio_pages where draft::jsonb ? 'v' union all select business_id from bio_versions where payload::jsonb ? 'v') x) y where n > 0;
