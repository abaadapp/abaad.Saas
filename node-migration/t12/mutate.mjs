// T12 — اختبار الطفرات (لوحة المنصّة): عيبٌ صغيرٌ واحد في كود AdonisJS (رصيد الفرع بدل الإجماليّ، إسقاط استثناء الأمانة من القيمة، عتبة الحالة، قلب علامة الصلاحية، ترقيم ينقص صفحة،
// إسقاط مرشّح المستأجر، تجاهل اللغة، قلب اتّجاه الترتيب، إسقاط تطبيع البحث، تجاهل قفل الباقة …) ثمّ يُعاد تشغيل الخادم وتُشغَّل المجموعة المعنيّة فيجب أن تسقط.
// يعاد الملفّ بايتًا ببايت (try/finally وإشارتا SIGINT/SIGTERM) وتُفحص الشجرة بـgit diff في النهاية.
// الاستعمال: ABAAD_POC_DB=abaad_mig node t12/mutate.mjs [--only id1,id2] [--out results/t12-mutation.json]
import './slot.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'

const POC = resolve(import.meta.dirname, '..')
const REPO = resolve(POC, '..')
const APP = 'node-migration/server/app'
const env0 = { ...process.env }
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null
const outFile = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : resolve(POC, 'results/t12-mutation.json')

// [المعرّف، الملفّ، ما يُستبدل (مرّةً واحدة بالضبط)، بديله، المجموعات، وصف العيب]
const M = (id, file, find, repl, groups, what) => ({ id, file: `${APP}/${file}`, find, repl, groups, what })
const MUTANTS = [
  M('m01', 't12/guard.ts', "const roles = kind === 'sales' ? ['platform_sales'] : ['super_admin']", "const roles = kind === 'sales' ? ['platform_sales'] : ['super_admin', 'platform_sales']", ['G'], 'platform_sales may enter super_admin-only routes (role escalation)'),
  M('m02', 't12/guard.ts', "if (user.role !== 'super_admin' && !roles.includes(user.role)) {", "if (!roles.includes(user.role)) {", ['G'], 'super_admin no longer passes role:platform_sales (CheckRole always lets it through)'),
  M('m03', 't12/guard.ts', "if (kind === 'sales' && ctx.request.header('x-inertia')) {", "if (false) {", ['G'], 'a refused Inertia visit to CRM gets 403 instead of the full-reload 409 + X-Inertia-Location'),
  M('m04', 't12/guard.ts', "if (reason) {\n        ctx.response.header('X-T4-Block', reason)", "if (false) {\n        ctx.response.header('X-T4-Block', reason)", ['S'], 'a suspended platform_sales user is not barred from CRM (tenant check dropped)'),
  M('m05', 't12/guard.ts', "if (!user) return { stop: ctx.response.redirect().clearQs().toPath(laravelBase + uri('login')) }", "if (!user) user = { role: 'super_admin', id: 0 } as any", ['G'], 'a guest reaches the platform panel'),
  M('m06', 't12/guard.ts', "if (kind === 'sales') {\n    user.business", "if (false) {\n    user.business", ['S'], 'the tenant middleware is not applied to the CRM group'),
  M('m07', 't12/guard.ts', "isHard(reason) && OWNER === 'laravel') return { stop: resume(ctx, session) }", "isHard(reason) && OWNER === 'laravel') return { stop: ctx.response.status(200).send('ok') }", ['S'], 'a hard block answers 200 instead of ending the session'),
  M('m08', 't12/guard.ts', "if (user.role !== 'super_admin' && (await maintenance()))", "if (false && (await maintenance()))", ['M'], 'maintenance mode no longer reaches platform_sales (501/503 path skipped)'),
  M('m09', 'controllers/t12_controller.ts', 'where b.sector_id = s.id and b.is_demo = false) as businesses_count', 'where b.sector_id = s.id) as businesses_count', ['P'], 'demo businesses are counted in the sector card (real() dropped)'),
  M('m10', 'controllers/t12_controller.ts', "icon: C12.sectorIcons.includes(s.icon) ? s.icon : 'store',", 'icon: s.icon,', ['P'], 'an icon outside the allowed list is shown as stored'),
  M('m11', 'controllers/t12_controller.ts', 'order by s.sort, s.id', 'order by s.id', ['P'], 'sectors are not ordered by sort first'),
  M('m12', 'controllers/t12_controller.ts', 'conversionRate: closed > 0 ? roundN((won / closed) * 100, 1) : null,', 'conversionRate: closed > 0 ? roundN((won / closed) * 100, 2) : null,', ['P'], 'conversion rate rounded to 2 decimals instead of 1'),
  M('m13', 'controllers/t12_controller.ts', "active: await one('select count(*) c from crm_leads where status = $1', [ACTIVE]),", "active: await one('select count(*) c from crm_leads'),", ['P'], 'active leads counts every lead'),
  M('m14', 'controllers/t12_controller.ts', "overdueTasks: await one(`select count(*) c from crm_tasks where status = 'open' and due_at < ${nowLocal}`),", "overdueTasks: await one(`select count(*) c from crm_tasks where due_at < ${nowLocal}`),", ['P'], 'overdue tasks count completed tasks'),
  M('m15', 'controllers/t12_controller.ts', "from crm_leads where status = $1 and assigned_to = $2', [ACTIVE, user.id]),", "from crm_leads where status = $1 and $2::int > 0', [ACTIVE, user.id]),", ['P'], 'my-leads counts everyone\'s leads'),
  M('m16', 'controllers/t12_controller.ts', "from crm_leads where status = $1 and assigned_to is null', [ACTIVE]),", "from crm_leads where assigned_to is null', [ACTIVE].slice(1)),", ['P'], 'unassigned counts closed leads too'),
  M('m17', 'controllers/t12_controller.ts', "next_follow_up_at is not null and next_follow_up_at < ${nowLocal}`, [ACTIVE]),", "next_follow_up_at is not null and next_follow_up_at < ${nowLocal} + interval '9999 days'`, [ACTIVE]),", ['P'], 'follow-up overdue threshold is wrong'),
  M('m18', 'controllers/t12_controller.ts', "const tail = ctx.request.url().endsWith('/edit') ? '/edit' : ''", "const tail = ''", ['P'], 'flower-shops edit redirect loses /edit'),
  M('m19', 'controllers/t12_controller.ts', "?type=${rawurlencode('محل ورود')}", "?type=${rawurlencode('محل')}", ['G'], 'flower-shops index redirect carries the wrong type filter'),
  M('m20', 'controllers/t12_controller.ts', "return ctx.response.redirect().clearQs().status(302).toPath(`${base}/create`)", "return ctx.response.redirect().clearQs().status(301).toPath(`${base}/create`)", ['G'], 'flower-shops create redirect is permanent (301)'),
  M('m21', '../start/routes_t12.ts', ".as('t12.flower.show').where('id', /^[0-9]+$/)", ".as('t12.flower.show')", ['P'], 'the global numeric id constraint is dropped (non-numeric ids redirect instead of 404)'),
  M('m22', 't12/shared.ts', 'out[PLAN.POS] = true', 'out[PLAN.POS] = false', ['G'], 'planFeatures.pos is false for users without a business'),
  M('m23', 't12/shared.ts', "{ ...(await currencyOf(0, {})), is_base: true }", "{ ...(await currencyOf(0, {})), is_base: false }", ['G'], 'platform currency is_base flag wrong'),
  M('m24', 't12/guard.ts', "if (!user) return { stop: ctx.response.redirect().clearQs().toPath(", "if (!user) return { stop: ctx.response.redirect().toPath(", ['Q'], 'a guest redirect to login forwards the query string (Adonis forwardQueryString)'),
  M('m25', 'controllers/t12_controller.ts', "if (id !== undefined) return ctx.response.redirect().clearQs().status(302)", "if (id !== undefined) return ctx.response.redirect().clearQs().status(303)", ['G'], 'flower-shops show/edit redirect uses 303'),
  M('m26', 'controllers/t12_controller.ts', "`t.status = 'open' and ${late}` :", "`t.status = 'open'` :", ['P'], 'the overdue scope lists tasks not yet due'),
  M('m27', 'controllers/t12_controller.ts', "`t.status = 'open' and t.assigned_to = $1`", "`t.status = 'open'`", ['P'], 'the mine scope lists everyone\'s tasks'),
  M('m28', 'controllers/t12_controller.ts', 'where ${where} order by t.due_at limit', 'where ${where} order by t.id desc limit', ['P'], 'tasks are not ordered by due date'),
  M('m29', 'controllers/t12_controller.ts', 'const perPage = 20', 'const perPage = 10', ['P'], 'tasks page size is 10 instead of 20'),
  M('m30', 'controllers/t12_controller.ts', "done: await one(\"select count(*) c from crm_tasks where status = 'done'\"),", "done: await one(\"select count(*) c from crm_tasks\"),", ['P'], 'the done counter counts every task'),
  M('m31', 'controllers/t12_controller.ts', "assignee: t.assignee_name ?? null,", "assignee: null,", ['P'], 'the task assignee is not shown'),
  M('m32', 'controllers/t12_controller.ts', "stage: tr(locale, C12.crm.stageLabel[t.l_stage] ?? t.l_stage)", "stage: t.l_stage", ['P'], 'the task lead stage label is not translated/labelled'),
  M('m33', 'controllers/t12_controller.ts', "'l.stage = $1 and l.assigned_to = $2'", "'l.stage = $1 and $2::int > 0'", ['P'], 'the pipeline mine filter lists everyone\'s leads'),
  M('m34', 'controllers/t12_controller.ts', "'l.stage = $1 and l.assigned_to is null'", "'l.stage = $1'", ['P'], 'the pipeline unassigned filter is dropped'),
  M('m35', 'controllers/t12_controller.ts', 'order by l.last_contact_at desc, l.id desc limit 50', 'order by l.id asc limit 50', ['P'], 'pipeline cards are not ordered by last contact'),
  M('m36', 'controllers/t12_controller.ts', 'expectedValue: l.expected_value !== null ? Number(l.expected_value) : null,', 'expectedValue: null,', ['P'], 'the expected value is not shown on cards'),
  M('m37', 'controllers/t12_controller.ts', '[...C12.crm.boardStages, C12.crmStages.won].map', '[...C12.crm.boardStages].map', ['P'], 'the funnel drops the won stage'),
  M('m38', 'controllers/t12_controller.ts', "and lead_id in (select lead_id from crm_stage_events where to_stage = $2)', [C12.crmStages.won, C12.crmStages.trial]", "and $2::text <> \\'\\'', [C12.crmStages.won, C12.crmStages.trial]", ['P'], 'trial-to-paid counts won leads that never had a trial'),
  M('m39', 'controllers/t12_controller.ts', "where role in ('super_admin', 'platform_sales') and deleted_at is null order by name", "where role in ('super_admin') and deleted_at is null order by name", ['P'], 'the staff report omits platform_sales staff'),
  M('m40', 'controllers/t12_controller.ts', 'where lost_reason is not null group by lost_reason order by n desc', 'where lost_reason is not null group by lost_reason order by n asc', ['P'], 'lost reasons are sorted ascending'),
  M('m41', 'controllers/t12_controller.ts', "const where = assignment === 'mine' ?", "const where = assignment === 'mine1' ?", ['P'], 'the assignment filter is ignored'),
  M('m42', 't12/query.ts', 'list.sort((x, y) => ksortCmp(x[0], y[0]))', 'list.sort(() => 0)', ['Q'], 'the page url keeps the query keys unsorted'),
  M('m43', 't12/query.ts', 'const ints = list.map((e) => e[0]).filter(isInt).map(Number)', 'const ints = list.map((e) => e[0]).filter(() => false).map(Number)', ['Q'], 'a[] appends always at index 0'),
  M('m44', 't12/guard.ts', "ctx.response.status(503)\n        return { stop: await renderShell", "ctx.response.status(200)\n        return { stop: await renderShell", ['M'], 'the maintenance page answers 200 instead of 503'),
  M('m45', 't12/guard.ts', 'return (ajax && !pjax && anyType) || wantsJson', 'return (ajax && !pjax && anyType)', ['M'], 'a JSON client gets the HTML maintenance page'),
  M('m46', 'controllers/t12_controller.ts', "if (sc === 'array') throw new Error('Array to string conversion')", '', ['Q'], 'an array scope no longer fails like Laravel (500)'),
  M('m47', 't12/shared.ts', "buildQuery(bag, null, ['page'])", 'buildQuery(bag, null, [])', ['Q'], 'pagination links keep the old page parameter'),
  M('m48', 't12/query.ts', "(t === '' ? null : t))(laravelTrim(v as string))", "(t === '' ? null : t))(v as string)", ['P'], 'query values are not trimmed (TrimStrings)'),
  M('m49', 't12/query.ts', ".replace(/[. ]/g, '_') : b < 0 ? k : k.slice(0, b)", ": b < 0 ? k : k.slice(0, b)", ['Q'], 'dots/spaces in a bag key name are not turned into underscores'),
  M('m50', 't12/query.ts', "if (path.length > 1) { rest = ''; break }", "if (path.length > 1) { path.push(rest.slice(1)); rest = ''; break }", ['Q'], 'an unmatched bracket after a segment adds a segment instead of being ignored'),
  M('m52', 'controllers/t12_controller.ts', "ctx.response.redirect().clearQs().status(302).toPath(`${base}/create`)", "ctx.response.redirect().status(302).toPath(`${base}/create`)", ['Q'], 'flower-shops redirects forward the query string'),
  M('m63', 'controllers/t12_controller.ts', "const truthy = (v: string | null) => v !== null && v !== '' && v !== '0'", "const truthy = (v: string | null) => v !== null && v !== ''", ['D'], 'sectors/{id}: type=0 is applied as a filter (PHP treats "0" as empty)'),
  M('m64', 'controllers/t12_controller.ts', "subscribed: `${notDisabled} and ${running} and ${paid}`, trial: `${notDisabled} and ${running} and not ${paid}`", "subscribed: `${notDisabled} and ${running} and not ${paid}`, trial: `${notDisabled} and ${running} and ${paid}`", ['D'], 'sectors/{id}: subscribed and trial filters swapped'),
  M('m65', 'controllers/t12_controller.ts', "expired: `${notDisabled} and b.ends_at < (${nowLocal})::date`", "expired: `b.ends_at < (${nowLocal})::date`", ['D'], 'sectors/{id}: the expired filter includes disabled/awaiting businesses'),
  M('m66', 'controllers/t12_controller.ts', "const order = Object.hasOwn(SORTS, sortKey) ? `b.${SORTS[sortKey]} ${scalarOf(bag, 'dir') === 'asc' ? 'asc' : 'desc'}, b.id desc`", "const order = Object.hasOwn(SORTS, sortKey) ? `b.${SORTS[sortKey]} ${scalarOf(bag, 'dir') === 'asc' ? 'desc' : 'asc'}, b.id desc`", ['D'], 'sectors/{id}: the sort direction is inverted'),
  M('m67', 'controllers/t12_controller.ts', "const perPage = 15\n      const pg = scalarOf(bag, 'page')\n      const pageNo = resolvePage(pg === 'array' || pg === null ? undefined : pg)\n      const rows = (await db.query(\n        `select b.*, pl.name", "const perPage = 20\n      const pg = scalarOf(bag, 'page')\n      const pageNo = resolvePage(pg === 'array' || pg === null ? undefined : pg)\n      const rows = (await db.query(\n        `select b.*, pl.name", ['D'], 'sectors/{id}: 20 businesses per page instead of 15'),
  M('m68', 'controllers/t12_controller.ts', "'select * from plans where sector_id = $1 order by monthly_price, id'", "'select * from plans where sector_id = $1 order by id'", ['D'], 'sectors/{id}: plans are not ordered by monthly price'),
  M('m69', 'controllers/t12_controller.ts', "tab: tabQ === 'plans' || tabQ === 'businesses' || tabQ === 'system' ? tabQ : 'plans'", "tab: tabQ === 'plans' || tabQ === 'businesses' ? tabQ : 'plans'", ['D'], 'sectors/{id}: the system tab is not accepted'),
  M('m70', 'controllers/t12_controller.ts', "and (b.ends_at is null or b.ends_at >= (${nowLocal})::date)) as live`, [id])).rows[0]", "and true) as live`, [id])).rows[0]", ['D'], 'sectors/{id}: expired businesses are counted as live'),
  M('m71', 'controllers/t12_controller.ts', "b.ends_at !== null && Number(b.days_left) < 0 ? 'expired'", "b.ends_at !== null && Number(b.days_left) <= 0 ? 'expired'", ['D'], 'sectors/{id}: a business that expires today is shown as expired'),
  M('m72', 'controllers/t12_controller.ts', "if (term) { params.push(`%${term}%`)", "if (term && false) { params.push(`%${term}%`)", ['D'], 'sectors/{id}: the search term is ignored'),
  M('m73', 't12/human.ts', "else if (r.d >= 7) { unit = 'week'", "else if (r.d >= 8) { unit = 'week'", ['H'], 'diffForHumans: 7 days is shown as days instead of a week'),
  M('m74', 't12/human.ts', "const word = n === 1 ? f[0] : n === 2 ? f[1] :", "const word = n === 1 ? f[0] : n === 3 ? f[1] :", ['H'], 'diffForHumans: the Arabic dual form is wrong'),
  M('m75', 't12/human.ts', "while (m > 0 && at(m) > epoch(b)) m--", "while (m > 0 && false) m--", ['H'], 'diffForHumans: months not reduced when month-end overflow passes the later date'),
  M('m76', 't12/human.ts', "const body = n === 1 || n === 2 ? word : `${n} ${word}`", "const body = n === 1 ? word : `${n} ${word}`", ['H'], 'diffForHumans: Arabic dual printed with a digit'),
  M('m77', 't12/panel_props.ts', "const ROWS = 6", "const ROWS = 5", ['B'], 'bell: five rows instead of six'),
  M('m78', 't12/panel_props.ts', "const add = (key: string, item: Omit<Item, 'key'>) => { if (!dismissed.has(key)) items.push({ key, ...item }) }", "const add = (key: string, item: Omit<Item, 'key'>) => { items.push({ key, ...item }) }", ['B'], 'bell: dismissed keys still shown'),
  M('m79', 't12/panel_props.ts', "if (at !== null && at > nowMs - 36 * 3600 * 1000) return null", "if (at !== null && at > nowMs - 35 * 3600 * 1000) return null", ['B'], 'backup: stale threshold 35h instead of 36h'),
  M('m80', 't12/panel_props.ts', "if (status.startsWith('OK ')) return null\n    const m = /(\\d{4}", "if (false) return null\n    const m = /(\\d{4}", ['B'], 'backup docs: an OK status is reported as a problem'),
  M('m81', 't12/panel_props.ts', "where c.status = any($2) and (c.assigned_to = $1 or c.assigned_to is null)", "where c.status = any($2)", ['B'], 'bell: conversations assigned to another admin are shown'),
  M('m82', 't12/panel_props.ts', "if ((said.get(Number(c.id)) ?? 0) <= (reads.get(Number(c.id)) ?? 0)) continue", "", ['B'], 'bell: already-read conversations are shown'),
  M('m83', 't12/panel_props.ts', "and n.id > coalesce((select r.last_read_note_id from crm_website_inquiry_reads r where r.lead_id = n.lead_id and r.user_id = $4), 0)", "", ['B'], 'badge: read website inquiries still counted'),
  M('m84', 't12/panel_props.ts', "const unread = latest.filter((r: any) => Number(r.latest) > (read.get(Number(r.lead_id)) ?? 0))", "const unread = latest", ['B'], 'bell: read website inquiries are shown'),
  M('m85', 't12/panel_props.ts', "s.ends_at <= (${nowSql})::date + 30", "s.ends_at <= (${nowSql})::date + 31", ['B'], 'bell: subscriptions window 31 days'),
  M('m86', 't12/panel_props.ts', "b.created_at >= ${nowSql} - interval '7 days'", "b.created_at >= ${nowSql} - interval '8 days'", ['B'], 'bell: self-signups window 8 days'),
  M('m87', 't12/panel_props.ts', "d.signed_at >= ${nowSql} - interval '7 days'", "d.signed_at >= ${nowSql} - interval '8 days'", ['B'], 'bell: signed documents window 8 days'),
  M('m88', 't12/panel_props.ts', "['support-reply-', 'info', 'auto'], ['support-', 'info', 'auto'],", "['support-reply-', 'info', 'auto'], ['support-', 'task', 'auto'],", ['B'], 'bell: support items classified as tasks'),
  M('m89', 't12/panel_props.ts', "const door = user.role === 'super_admin' ? '/super-admin/notifications' : '/super-admin/crm/notifications'", "const door = '/super-admin/notifications'", ['B'], 'bell: sales door is the admin one'),
  M('m90', 't12/panel_props.ts', "where c.status = any($2)\n       and exists (select 1 from support_messages m where m.conversation_id = c.id and m.sender_scope = 'business'", "where true\n       and exists (select 1 from support_messages m where m.conversation_id = c.id and m.sender_scope = 'business'", ['B'], 'support badge counts resolved conversations'),
  M('m91', 't12/panel_props.ts', "supportBadge: user.role === 'platform_sales' ? 0 : await supportBadge(user),", "supportBadge: await supportBadge(user),", ['B'], 'support badge shown to sales staff'),
  M('m92', 't12/panel_props.ts', "const reads = (user.role === 'super_admin' || user.role === 'platform_sales') && (await blockReason(user)) === null", "const reads = (user.role === 'super_admin' || user.role === 'platform_sales')", ['B', 'F'], 'bell/badges shown without the readsCrm blockReason check (equivalent unless a blocked user reaches a page)'),
  M('m94', 't12/trend.ts', "if (prev <= 0) return", "if (prev < 0) return", ['E'], "trend: أساس صفر يُعامَل كموجب"),
  M('m95', 't12/trend.ts', "const up = pct >= 0", "const up = pct > 0", ['E'], "trend: صفر% صاعد"),
  M('m96', 't12/trend.ts', "Math.round(Math.abs(pct))", "Math.floor(Math.abs(pct))", ['E'], "trend: تقريب النسبة"),
  M('m97', 't12/dashboard.ts', "const BLOCKED = `('معطل', 'معطّل')`", "const BLOCKED = `('معطل')`", ['E'], "الحالة المعطّلة بالتشكيل الثاني تُسقَط"),
  M('m98', 't12/dashboard.ts', "(b.ends_at is null or b.ends_at >= ${TODAY})`", "(b.ends_at is null or b.ends_at > ${TODAY})`", ['E'], "live: ينتهي اليوم لا يُعدّ ساريًا"),
  M('m99', 't12/dashboard.ts', "not exists (select 1 from businesses b where b.id = u.business_id and b.is_demo = true)", "true", ['E'], "المستخدمون: موظّفو المتجر التجريبيّ يُعدّون"),
  M('m100', 't12/dashboard.ts', "count('users u', `u.deleted_at is null and", "count('users u', `true and", ['E'], "المستخدمون: المحذوفون يُعدّون"),
  M('m101', 't12/dashboard.ts', "Math.max(1, roundN(num(r.days) / 30, 0))", "Math.floor(num(r.days) / 30) || 1", ['E'], "MRR: تقريب الأشهر قصّ لا تقريب"),
  M('m102', 't12/dashboard.ts', "Math.max(1, roundN(num(r.days) / 30, 0))", "roundN(num(r.days) / 30, 0)", ['E'], "MRR: بلا حدّ أدنى شهرًا"),
  M('m103', 't12/dashboard.ts', "const mrrLast = await mrrAt(`(${M_START} - interval '1 month')::date`)", "const mrrLast = await mrrAt(TODAY)", ['E'], "MRR الشهر الماضي عند اليوم"),
  M('m104', 't12/dashboard.ts', "b.updated_at >= ${M_START}`", "b.updated_at >= ${LM_START}`", ['E'], "الفاقد: نافذة updated_at أوسع"),
  M('m105', 't12/dashboard.ts', "b.ends_at < ${TODAY}) and b.updated_at", "b.ends_at <= ${TODAY}) and b.updated_at", ['E'], "الفاقد: ينتهي اليوم"),
  M('m106', 't12/dashboard.ts', "i.issued_at between ${LY_START} and ${Y_START}", "i.issued_at >= ${LY_START} and i.issued_at < ${Y_START}", ['E'], "السنوية السابقة: حدّ البداية يُستثنى"),
  M('m107', 't12/dashboard.ts', "and i.issued_at <= ${moment})`)", "and i.issued_at < ${moment})`)", ['E'], "التجربة سابقًا: فاتورة يوم الحدّ"),
  M('m108', 't12/dashboard.ts', "const to = `((${Y_START}) + interval '1 year' - interval '1 day')::date`", "const to = `((${Y_START}) + interval '1 year')::date`", ['E'], "السلسلة: يوم 1 يناير التالي يدخل"),
  M('m109', 't12/dashboard.ts', "data.push(mo > cur.m ? null", "data.push(mo > cur.m + 1 ? null", ['E'], "السلسلة: شهر المستقبل"),
  M('m110', 't12/dashboard.ts', "isMoney ? roundN(v, 3) : Math.trunc(v)", "isMoney ? Math.trunc(v) : Math.trunc(v)", ['E'], "السلسلة: تقريب المبالغ"),
  M('m111', 't12/dashboard.ts', "where is_demo = false and starts_at between", "where starts_at between", ['E'], "النموّ: المتاجر التجريبيّة تُعدّ"),
  M('m112', 't12/dashboard.ts', "from invoices where status = '${PAID}' and issued_at between", "from invoices where issued_at between", ['E'], "الإيراد: الفواتير غير المدفوعة تُعدّ"),
  M('m113', 't12/dashboard.ts', "order by a.id desc limit ${limit}", "order by a.id asc limit ${limit}", ['E'], "الأنشطة: الأقدم أوّلًا"),
  M('m114', 't12/dashboard.ts', "where a.user_id not in (select id from users where role = 'super_admin' and deleted_at is null)", "where a.user_id is null or a.user_id not in (select id from users where role = 'super_admin' and deleted_at is null)", ['E'], "الأنشطة: صفوف بلا مستخدم تظهر"),
  M('m115', 't12/dashboard.ts', "where a.user_id not in (select id from users where role = 'super_admin' and deleted_at is null)", "where true", ['E'], "الأنشطة: أفعال المدير تظهر"),
  M('m116', 't12/dashboard.ts', "(a.impersonator_name ? ' (' + tr(locale, 'عبر الدعم') + ')' : '')", "''", ['E'], "الأنشطة: لاحقة عبر الدعم تسقط"),
  M('m117', 't12/dashboard.ts', "(a.user_name ?? '')", "(a.user_name ?? '—')", ['E'], "الأنشطة: اسم غائب"),
  M('m118', 't12/dashboard.ts', "where b.is_demo = false order by b.id desc", "where true order by b.id desc", ['E'], "أحدث المتاجر: التجريبيّة تظهر"),
  M('m119', 't12/dashboard.ts', "if (v.startsWith('http')) return v", "if (v.startsWith('https')) return v", ['E'], "الشعار: http بلا s"),
  M('m120', 't12/dashboard.ts', "p.replace('/public/', '/')", "p", ['E'], "الشعار: بادئة public"),
  M('m121', 't12/dashboard.ts', "order by s.id desc", "order by s.id asc", ['E'], "الاشتراكات: الأقدم أوّلًا"),
  M('m122', 't12/dashboard.ts', "b.pricing_policy === 'addons_v1' || b.status === C12.awaitingPayment", "b.pricing_policy === 'addons_v1'", ['E'], "المنحة: بانتظار السداد"),
  M('m123', 't12/dashboard.ts', "b.pricing_policy === 'addons_v1' || b.status === C12.awaitingPayment", "b.status === C12.awaitingPayment", ['E'], "المنحة: سياسة الإضافات"),
  M('m124', 't12/dashboard.ts', "end: dateStr(s.ends_at)", "end: dateStr(s.starts_at)", ['E'], "الاشتراكات: تاريخ النهاية"),
  M('m125', 'controllers/t12_controller.ts', "'HH24:MI:SS') n`)).rows[0].n }", "'HH24:MI') n`)).rows[0].n }", ['E'], "stats: صيغة updated_at"),
  M('m126', 't12/guard.ts', "if (expectsJson(ctx)) return { stop: ctx.response.status(403)", "if (false) return { stop: ctx.response.status(403)", ['E'], 'abort(403) لمن يتوقّع JSON يردّ نصًّا لا JSON'),
  M('m127', "t12/businesses.ts", "b.name ilike $${n} or b.owner_name ilike $${n} or b.email ilike $${n} or exists", "b.name ilike $${n} or b.owner_name ilike $${n} or exists", ['I'], "بحث الشركات: البريد يسقط"),
  M('m128', "t12/businesses.ts", "and u.role = 'admin' and u.email ilike $${n}))`)", "and u.email ilike $${n}))`)", ['I'], "بحث الشركات: دور المالك في بريد المدير"),
  M('m129', "t12/businesses.ts", "and u.deleted_at is null and u.role = 'admin' and u.email ilike", "and u.role = 'admin' and u.email ilike", ['I'], "بحث الشركات: المحذوف يطابق بريد المدير"),
  M('m130', "t12/businesses.ts", ".replaceAll('%', '').trim()", ".trim()", ['I'], "بحث الشركات: % لا تُزال"),
  M('m131', "t12/businesses.ts", "if (truthy(sc)) { params.push(sc); where.push(`${col} = $${params.length}`) }", "if (sc) { params.push(sc); where.push(`${col} = $${params.length}`) }", ['I'], "النوع: \"0\" مرشّح"),
  M('m132', "t12/businesses.ts", "else if (truthy(planQ))", "else if (planQ)", ['I'], "الباقة: \"0\" مرشّح"),
  M('m133', "t12/businesses.ts", "else if (truthy(st)) { params.push(st); where.push(`b.status", "else if (st) { params.push(st); where.push(`b.status", ['I'], "الحالة: \"0\" مرشّح"),
  M('m134', "t12/businesses.ts", "if (sector) {", "if (false) {", ['I'], "مرشّح القطاع يسقط"),
  M('m135', "t12/businesses.ts", "sc === 'array' ? 1 : sc === null ? 0 : phpInt(sc)", "sc === 'array' ? 0 : sc === null ? 0 : phpInt(sc)", ['I'], "القطاع: المصفوفة تساوي 1"),
  M('m136', "t12/businesses.ts", "const dir = scalarOf(bag, 'dir') === 'asc' ? 'asc' : 'desc'\n  const order", "const dir = 'asc'\n  const order", ['I'], "الاتجاه: asc دائمًا"),
  M('m137', "t12/businesses.ts", ": 'b.id desc, b.id desc'", ": 'b.id asc'", ['I'], "الترتيب الافتراضيّ تصاعديّ"),
  M('m138', "t12/businesses.ts", "order by u.id limit 1)`\nconst lastSale", "order by u.id desc limit 1)`\nconst lastSale", ['I'], "المالك الأوّل: الأحدث"),
  M('m139', "t12/businesses.ts", "u.role = 'admin' and u.deleted_at is null order by u.id limit 1)`\nconst lastSale", "u.role = 'admin' order by u.id limit 1)`\nconst lastSale", ['I'], "المالك: المحذوف يُحسب"),
  M('m140', "t12/businesses.ts", "where o.business_id = b.id and o.is_held = false and o.status <> '${K.ORDER_CANCELLED}')`\n\nconst dateOf", "where o.business_id = b.id and o.status <> '${K.ORDER_CANCELLED}')`\n\nconst dateOf", ['I'], "آخر بيعة: المعلّقة تُحسب"),
  M('m141', "t12/businesses.ts", "where o.business_id = b.id and o.is_held = false and o.status <> '${K.ORDER_CANCELLED}')`\n\nconst dateOf", "where o.business_id = b.id and o.is_held = false)`\n\nconst dateOf", ['I'], "آخر بيعة: الملغاة تُحسب"),
  M('m142', "t12/businesses.ts", "silentDays: b.last_sale_d ? num(b.silent_days) : null", "silentDays: b.last_sale_d ? Math.abs(num(b.silent_days)) : null", ['I'], "أيّام الصمت: القيمة المطلقة"),
  M('m143', "t12/businesses.ts", "daysLeft: b.ends_at === null ? null : num(b.days_left), branches", "daysLeft: b.ends_at === null ? null : Math.abs(num(b.days_left)), branches", ['I'], "daysLeft: القيمة المطلقة"),
  M('m144', "t12/businesses.ts", "export function purgeEnabled(): boolean {", "export function purgeEnabled(): boolean {\n  return true", ['I'], "مفتاح الحذف دائمًا مفتوح"),
  M('m145', "t12/businesses.ts", "const SELF = `b.is_demo = false and", "const SELF = `true and", ['I'], "التسجيلات الذاتيّة: التجريبيّ يُعدّ"),
  M('m146', "t12/businesses.ts", "and ${EXPIRED_UNPAID}", "and true", ['I'], "التسجيلات الذاتيّة: المنتهي بلا شرط"),
  M('m147', "t12/businesses.ts", "subscribed: await c(`and ${LIVE} and ${HAS_PAID}`)", "subscribed: await c(`and ${HAS_PAID}`)", ['I'], "المشتركون الذاتيّون: بلا شرط السريان"),
  M('m148', "t12/businesses.ts", "order by b.created_at desc, b.id desc limit ${limit}", "order by b.created_at asc, b.id desc limit ${limit}", ['I'], "الأحدث تسجيلًا: الأقدم أوّلًا"),
  M('m149', "t12/businesses.ts", "and p.deleted_at is null) as products_count", "and true) as products_count", ['I'], "المنتجات: المحذوف يُعدّ"),
  M('m150', "t12/businesses.ts", "s.key = 'team_size'", "s.key = 'team_sizes'", ['I'], "حجم الفريق: مفتاح خاطئ"),
  M('m151', "t12/businesses.ts", "const state = b.is_live && b.paid ? 'subscribed' : b.is_live ? 'trialing' :", "const state = b.is_live && b.paid ? 'trialing' : b.is_live ? 'trialing' :", ['I'], "الحالة: المشترك يُقرأ تجربة"),
  M('m152', "t12/businesses.ts", "types: [...new Set([...BUSINESS_TYPES, ...types])]", "types: BUSINESS_TYPES", ['I'], "الخيارات: أنواع القاعدة تسقط"),
  M('m153', "t12/businesses.ts", "where is_demo = false and type is not null order by type", "where type is not null order by type", ['I'], "الخيارات: أنواع التجريبيّ"),
  M('m154', "t12/users.ts", "where.push(status === TRASHED ? 'u.deleted_at is not null' : 'u.deleted_at is null')", "where.push('u.deleted_at is null')", ['U'], "المستخدمون: «محذوف» لا يعرض المحذوفين"),
  M('m155', "t12/users.ts", "where.push(status === TRASHED ? 'u.deleted_at is not null' : 'u.deleted_at is null')", "where.push(status === TRASHED ? 'u.deleted_at is not null' : 'true')", ['U'], "المستخدمون: المحذوفون يظهرون دائمًا"),
  M('m156', "t12/users.ts", "`not exists (select 1 from businesses b where b.id = u.business_id and b.is_demo = true)`", "`true`", ['U'], "المستخدمون: موظّفو التجريبيّ يظهرون"),
  M('m157', "t12/users.ts", "(u.name ilike $${n} or u.email ilike $${n} or u.phone ilike $${n})", "(u.name ilike $${n} or u.email ilike $${n})", ['U'], "بحث المستخدمين: الهاتف يسقط"),
  M('m158', "t12/users.ts", "else if (truthy(role))", "else if (role)", ['U'], "الدور: \"0\" مرشّح"),
  M('m159', "t12/users.ts", "truthy(status) && status !== TRASHED", "truthy(status)", ['U'], "الحالة: «محذوف» مرشّح حالة"),
  M('m160', "t12/users.ts", ": 'u.id desc' }", ": 'u.id asc' }", ['U'], "المستخدمون: الترتيب الافتراضيّ تصاعديّ"),
  M('m161', "t12/users.ts", "if (u.email === null || String(u.email).trim() === '')", "if (false)", ['U'], "blocked: بلا بريد لا يُحجب"),
  M('m162', "t12/users.ts", "if (!PLATFORM_ROLES.includes(u.role) && !u.business_id)", "if (!u.business_id)", ['U'], "blocked: حساب المنصّة بلا متجر يُحجب"),
  M('m163', "t12/users.ts", "blocked: u.deleted_at ? null : blockedReason(locale, u)", "blocked: blockedReason(locale, u)", ['U'], "blocked: المحذوف يُحجب"),
  M('m164', "t12/users.ts", "if (u.deleted_at) return true\n  if (u.role === 'super_admin') return true", "if (u.role === 'super_admin') return true", ['U'], "refusal: المحذوف يُدخَل إليه"),
  M('m165', "t12/users.ts", "if (u.role === 'super_admin') return true\n  u.business", "u.business", ['U'], "refusal: مدير المنصّة يُدخَل باسمه"),
  M('m166', "t12/users.ts", "if (why === 'user_suspended' || why === 'user_removed') return true", "if (why === 'user_removed') return true", ['U'], "refusal: الموقوف يُدخَل إليه"),
  M('m167', "t12/users.ts", "if (!u.business_id || !u.business) return true", "if (!u.business_id) return true", ['U'], "refusal: بلا متجر قائم"),
  M('m168', "t12/users.ts", "if (home === route('login')) return true", "if (false) return true", ['U'], "refusal: بلا شاشة"),
  M('m169', "t12/users.ts", "(await supportBranchId(u)) === null &&", "false &&", ['U'], "refusal: بلا فرع"),
  M('m170', "t12/users.ts", "if (allows(u, 'pos')) return route('pos.index')", "if (allows(u, 'pos')) return route('admin.dashboard')", ['U'], "homeFor: الصندوق يُقرأ لوحة"),
  M('m171', "t12/users.ts", "if (sections && allows(u, 'dashboard')) return route('admin.dashboard')", "if (allows(u, 'dashboard')) return route('admin.dashboard')", ['U'], "homeFor: بلا شرط أقسام اللوحة"),
  M('m172', "t12/users.ts", "boutiquesHold: u.business ? await holdsBoutiques(num(u.business_id), u.business) : false }\n  try {\n    const sections", "boutiquesHold: false }\n  try {\n    const sections", ['U'], "homeFor: متجر البوتيك يُهمَل"),
  M('m173', "t12/users.ts", "if (allowed.includes(branchId)) return true", "if (false) return true", ['U'], "worksAt: الفرع المسنَد"),
  M('m174', "t12/users.ts", "return num((await db.query('select count(*) c from branch_user bu join branches b on b.id = bu.branch_id where bu.user_id = $1', [u.id])).rows[0].c) === 0", "return false", ['U'], "worksAt: بلا تقييد = كلّ الفروع"),
  M('m175', "t12/users.ts", "join branches b on b.id = bu.branch_id and b.deleted_at is null where bu.user_id", "join branches b on b.id = bu.branch_id where bu.user_id", ['U'], "worksAt: الفرع المحذوف مسنَد"),
  M('m176', "t12/users.ts", "granted: allows(u, s)", "granted: true", ['W'], "الصلاحيات: كلّها ممنوحة"),
  M('m177', "t12/users.ts", "from activity_logs a where a.user_id = $1 order by a.id desc limit ${limit}", "from activity_logs a where a.user_id = $1 order by a.id asc limit ${limit}", ['W'], "أنشطة المستخدم: الأقدم"),
  M('m51', 't12/query.ts', "path[0] = phpBag ? `${path[0]}_${rest.slice(1)}` : `${path[0]}[${rest.slice(1)}`", "path[0] = `${path[0]}[${rest.slice(1)}`", ['Q'], 'the bag keeps an unmatched bracket instead of an underscore'),
  M('m54', 't4/tenancy.ts', "BLOCKED_USER.includes(String(u.status)) ? 'user_suspended' : null", "false ? 'user_suspended' : null", ['F'], 'PR470: a suspended super_admin is no longer refused'),
  M('m55', 't4/tenancy.ts', "if (typeof fp !== 'string') return 'user_suspended'", "if (typeof fp !== 'string') return null", ['F'], 'PR470: a support session without impersonator_fp is accepted'),
  M('m56', 't4/tenancy.ts', "return want.length === got.length && timingSafeEqual(want, got) ? null : 'user_suspended'", "return null", ['F'], 'PR470: the support fingerprint is never compared'),
  M('m57', 't4/tenancy.ts', "`${id}|${rememberToken ?? ''}`", "`${id}|`", ['F'], 'PR470: the remember_token is left out of the fingerprint'),
  M('m58', 't4/tenancy.ts', "if (reason !== null) return reason\n  const fp", "const fp", ['F'], 'PR470: the impersonating admin suspension is not checked'),
  M('m59', 't4/tenancy.ts', "if (!admin) return 'user_removed'", "if (!admin) return null", ['F'], 'PR470: a missing impersonating admin does not end the support session'),
  M('m60', 'controllers/t4_controller.ts', "const why = await supportRefusal(session)", "const why = null as string | null", ['F'], 'PR470: the T4 guard no longer checks support sessions'),
  M('m61', 't12/guard.ts', "if (!user && expectsJson(ctx))", "if (false as boolean)", ['G'], 'a guest asking for JSON on super-admin gets a redirect instead of 401'),
]

const originals = new Map()
const restore = () => { for (const [file, buf] of originals) writeFileSync(resolve(REPO, file), buf) }
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { restore(); process.exit(130) })
process.on('exit', restore)
const sh = (cmd, args, opts = {}) => spawnSync(cmd, args, { cwd: POC, env: { ...env0, ...(opts.env ?? {}) }, encoding: 'utf8', timeout: opts.timeout ?? 600000, maxBuffer: 64 * 1024 * 1024 })
const restartNode = () => sh('bash', ['servers.sh', 'restart-node'], { env: { T4_SESSION_OWNER: 'laravel' }, timeout: 120000 })
const healthy = async () => { for (let i = 0; i < 20; i++) { try { const r = await fetch(`http://127.0.0.1:${process.env.ABAAD_NODE_PORT ?? 3333}/super-admin/crm`, { redirect: 'manual', signal: AbortSignal.timeout(4000) }); if (r.status < 600) return true } catch {} await new Promise((r) => setTimeout(r, 1500)) } return false }

const dirty = sh('git', ['diff', '--quiet', '--', APP, 'node-migration/server/start'], { timeout: 20000 }); if (dirty.status !== 0) { console.error('server/app has uncommitted changes — commit first so the mutants can be restored from git'); process.exit(2) }
const results = []
try {
  for (const m of MUTANTS) {
    if (only && !only.includes(m.id)) continue
    const path = resolve(REPO, m.file); const src = readFileSync(path)
    originals.set(m.file, src)
    const text = src.toString('utf8'); const count = text.split(m.find).length - 1
    if (count !== 1) { results.push({ id: m.id, what: m.what, status: 'invalid', note: `target occurs ${count} times` }); console.log(m.id, 'INVALID (target ×' + count + ')'); originals.delete(m.file); continue }
    writeFileSync(path, text.replace(m.find, () => m.repl))
    let status = 'survived'; let by = null; const t = Date.now()
    try {
      restartNode()
      if (!(await healthy())) { status = 'invalid'; by = 'server did not boot' } else {
        for (const g of m.groups) {
          const r = sh('node', ['t12/run.mjs'], { env: { T12_GROUPS: g, MUTATE_FAILFAST: '1', T12_OUT: 't12-mutant.json' }, timeout: 900000 })
          const out = (r.stdout ?? '') + (r.stderr ?? '')
          const hit = /Error: KILLED_BY (.*)/.exec(out)
          if (hit) { status = 'killed'; by = `${g}: ${hit[1].slice(0, 160)}`; break }
          if (r.error?.code === 'ETIMEDOUT') { status = 'killed'; by = `${g}: timeout (hang)`; break }
          const total = /TOTAL (\d+) PASS (\d+) FAIL (\d+)/.exec(out)
          if (total && Number(total[3]) > 0) { status = 'killed'; by = `${g}: ${total[3]} failed checks`; break }
          if (!total) { status = 'invalid'; by = `${g}: no summary (${out.slice(-200).replace(/\s+/g, ' ')})`; break }
        }
      }
    } finally { writeFileSync(path, src); originals.delete(m.file) }
    results.push({ id: m.id, file: m.file, what: m.what, groups: m.groups, status, by, seconds: Math.round((Date.now() - t) / 1000) })
    console.log(m.id, status.toUpperCase(), by ?? '', `(${Math.round((Date.now() - t) / 1000)}s)`)
    writeFileSync(outFile, JSON.stringify({ results }, null, 1))
  }
} finally {
  restore()
  try { restartNode() } catch {}
}
const tally = (s) => results.filter((r) => r.status === s).length
const summary = { total: results.length, killed: tally('killed'), survived: tally('survived'), invalid: tally('invalid') }
writeFileSync(outFile, JSON.stringify({ summary, results }, null, 1))
console.log(JSON.stringify(summary))
const clean = sh('git', ['diff', '--exit-code', '--', APP, 'node-migration/server/start'], { timeout: 20000 })
if (clean.status !== 0) { console.error('TREE NOT CLEAN after mutation run!\n' + clean.stdout.slice(0, 500)); process.exit(4) }
console.log('git diff --exit-code -- ' + APP + ': clean')
process.exit(summary.survived || summary.invalid ? 1 : 0)
