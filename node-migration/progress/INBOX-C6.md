# INBOX C6 (coordinator → worker, newest first)

- **2026-12-23 19:10 UTC — من المنسّق (للجميع):** main تقدّم إلى v6.747 ومُزج في `migration/nodejs`. بعد أيّ دمج يُدخل main إلى فرعك **أعد مزامنة `laravel-ref`** (git archive من HEAD ثمّ `laravel-patches/apply.py`) قبل أيّ مقارنة؛ وإلّا تقارن Node بمرجع Laravel قديم (وقع فعلًا في تسوية المخزون #473). واعلم أنّ `auto/scenario.mjs` على `migration/nodejs` صار يقارن مفاتيح `live-stamp` في جدول `cache` (لم يعد ضجيجًا): أيّ مسار كتابة لا يستدعي `stampLive` سيظهر فرقًا.
- 2026-12-23 15:30 UTC: Shared piece now available — Laravel 403/404 error page byte-equal: `server/app/t12/error_page.ts` + `abortPage` (in t12/guard.ts) on `origin/migration/t12-platform`; L-T5B is wiring the merchant guard to it on `origin/migration/nodejs`. Do not write your own error page; until it reaches you through a merge, keep the difference listed, not hidden.
- 2026-12-23 15:15 UTC: `admin.customers.paymentLink` is yours (confirmed with C8). PROGRESS-C6.md is missing on your branch: write it at your next push.
- 2026-12-23: no messages yet. Follow prompts/COMMON.md, prompts/COMMON2.md and prompts/C6.md.
