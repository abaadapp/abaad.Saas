// T5B — اختبار الطفرات: عيبٌ صغيرٌ واحد في كود AdonisJS (إسقاط فحص صلاحيّة أو عزل متجر/فرع، إشارة التلف، حارس الصرف الزائد، ترتيب الأقفال، حسابات القيد،
// تقريب القيمة، رقم SA، مفتاح الحذف …) ثمّ يُعاد تشغيل الخادم وتُشغَّل المجموعة المعنيّة فيجب أن تسقط. يُعاد الملفّ بايتًا ببايت ويُفحص git diff في النهاية.
// الاستعمال: ABAAD_POC_DB=abaad_mig node t5b/mutate.mjs [--only id1,id2] [--out results/t5b-mutation.json]
import '../slot.mjs' // حارس الفتحة: ‎.slot‎ (يملأ ABAAD_POC_DB… ويرفض المخالِف)
import { readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'

const POC = resolve(import.meta.dirname, '..')
const REPO = resolve(POC, '..')
const APP = 'node-migration/server/app'
const env0 = { ...process.env, ABAAD_POC_DB: process.env.ABAAD_POC_DB ?? 'abaad_mig' }
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null
const outFile = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : resolve(POC, 'results/t5b-mutation.json')

// [المعرّف، الملفّ، ما يُستبدل (مرّةً واحدة بالضبط)، بديله، المجموعات، وصف العيب]
const M = (id, file, find, repl, groups, what) => ({ id, file: `${APP}/${file}`, find, repl, groups, what })
const MUTANTS = [
  // ── #466 (تكلفة البيع بعد قفل الرفّ) ──
  M('f01', 't3/sale.ts', "for (const l of lines) l.cost = f(fresh.get(Number(l.product.id)) ?? l.product.cost)", "for (const l of lines) l.cost = f(l.product.cost)", ['K'], 'the sale cost is not re-read after the shelf lock (#466)'),
  // ── #464 (مفتاح النموذج للمصروف) — حزمة T2 ──
  M('k01', 't2/expense.ts', "if (fp !== null && r.request_fingerprint !== null && r.request_fingerprint !== fp) throw new KeyReused('key reused for other details')", "", ['T2'], 'a key reused with other details is not refused (#464)'),
  M('k02', 't2/expense.ts', "    const earlier = await written(client, bid, input.request_key, input.fingerprint)\n    if (earlier) return { replayed: earlier }\n", "", ['T2'], 'the replay check under the shop lock is dropped (parallel double submit writes twice) (#464)'),
  M('k03', 't2/expense.ts', "deleted_at is not null as deleted from expenses where business_id = $1 and request_key = $2 limit 1", "deleted_at is not null as deleted from expenses where business_id = $1 and request_key = $2 and deleted_at is null limit 1", ['T2'], 'a deleted expense can be written again with its key (#464)'),
  M('k04', 't2/expense.ts', "amount: baisa(Number(b.amount)), method: text(b.method)", "amount: Number(b.amount), method: text(b.method)", ['T2'], 'the fingerprint amount is not in baisa — Laravel and Node disagree on the same request (#464)'),
  M('k05', 't2/expense.ts', "!/^[A-Za-z0-9_-]+$/.test(b.request_key)", "!/^[A-Za-z0-9_.-]+$/.test(b.request_key)", ['T2'], 'the request key accepts dots (#464)'),
  M('k06', 't2/expense.ts', "business: Number(user.business_id), type: text(b.type)", "business: String(user.business_id), type: text(b.type)", ['T2'], 'the fingerprint business is text instead of a number — the two systems disagree (#464)'),
  // ── تنبيه التداخل مع سندات الموردين (يقتلها سيناريو expense-overlap) ──
  M('o01', 'controllers/t2_controller.ts', "if (!['1', 'true', 'on', 'yes'].includes(String(body.acknowledge_overlap ?? '').toLowerCase())) {", "if (false) {", ['SCN:expense-overlap'], 'the overlap warning is never shown: the expense is written without acknowledgement'),
  M('o02', 'controllers/t2_controller.ts', "      await stampLive(db, user.business_id as number) // كتابةُ activity_logs", "      // (mutant) // كتابةُ activity_logs", ['SCN:expense-overlap'], 'the failure-log live stamp is dropped'),
  M('o03', 'controllers/t2_controller.ts', "    await stampLive(db, user.business_id as number) // LiveStamp::flush", "    // (mutant) // LiveStamp::flush", ['SCN:expense-overlap'], 'the live stamp after the expense is dropped'),
  M('o04', 'controllers/t2_controller.ts', "input.overlap_ack = phpJson(", "input.overlap_ack = null; void phpJson(", ['SCN:expense-overlap'], 'the acknowledgement is not recorded on the expense'),
  M('o05', 'controllers/t2_controller.ts', "    if (overlapIds) {\n      // أرقامُ", "    if (false as boolean && overlapIds) {\n      // أرقامُ", ['SCN:expense-overlap'], 'the extra activity log of the acknowledgement is dropped'),
  M('x01', 't2/expense.ts', "debit: amount, memo: input.description }", "debit: amount, memo: null }", ['T2'], 'the expense debit line loses its memo (shared Ledger::post call)'),
  // ── بوّابة الباقة (CheckPlanFeature) وطلبات التزويد ──
  M('pg01', 't5f/controller.ts', "if (!featureAllowed(c.shop ?? null, key))", "if (false as boolean)", ['SCN:transfers::بلا باقة', 'SCN:supply::store بلا باقة', 'SCN:supply::approve بلا باقة'], 'plan gate (enterprise_transfers / enterprise_replenishment) no longer refuses'),
  M('sp01', 't5f/supply.ts', "if (r.status !== PENDING) return c.t('الطلب ليس بانتظار المراجعة.')", "if (false as boolean) return c.t('الطلب ليس بانتظار المراجعة.')", ['SCN:supply::approve غير معلّق', 'SCN:supply::reject غير معلّق'], 'a decided supply request can be decided again'),
  M('sp02', 't5f/supply.ts', "if (!(await TR.covers(x.q, user, source))) throw new TR.TransferRefused(x.c.t('لست مُسنَدًا إلى الفرع المزوِّد.'))", "if (false as boolean) throw new TR.TransferRefused(x.c.t('لست مُسنَدًا إلى الفرع المزوِّد.'))", ['SCN:supply::approve مدير بصلاحيّة ومقيَّد'], 'approval from a source branch the user does not cover'),
  M('sp03', 't5f/supply.ts', "if (self) await TR.upd(x, 'branch_transfers', transfer, { self_approved: true })", "if (false as boolean) await TR.upd(x, 'branch_transfers', transfer, { self_approved: true })", ['SCN:supply::approve صاحبُه بنفسه بتأكيد'], 'a self-approved supply transfer is not flagged'),
  M('sp04', 't5f/supply.ts', "const user = x.c.user\n  const locked = (await x.q.query('select * from branch_supply_requests where id = $1 and business_id = $2 for update'", "const user = x.c.user\n  const locked = (await x.q.query('select * from branch_supply_requests where id = $1 and business_id = $2'", ['SCN:supply::قفل: الاعتماد يعيد'], 'the request row is not locked before it is re-read (approve)'),
  // ── لغة المصروف ونصوص رفضه (يقتلها سيناريو expense-lang) ──
  M('el01', 't2/expense.ts', "E.MESSAGES[input.locale === 'en' ? 'en' : 'ar']", "E.MESSAGES.ar", ['SCN:expense-lang'], 'the journal description of an expense is Arabic for an English user'),
  M('el02', 't2/expense.ts', "validationResult(expenseRules.store(), b, locale)", "validationResult(expenseRules.store(), b, 'ar')", ['SCN:expense-lang'], 'expense refusal texts ignore the user language'),
  M('el03', 'controllers/t2_controller.ts', "if (expectsJson(ctx)) {\n        const message = summary", "if (false as boolean) {\n        const message = summary", ['SCN:expense-lang'], 'a JSON client gets a redirect instead of a 422 for an invalid expense'),
  // ── الجرد المعتمد كما يُشحن (404 للستّة؛ التبويب والتسمية مخفيّان) ──
  M('c01', 't5b/stockcount.ts', "if (!shop?.stockScreenOpen) return json ?", "if (false) return json ?", ['SCN:stockcount'], 'the closed stock-count screen is not answered 404'),
  // c03 (نصّ flash في الجرد): غيرُ قابلٍ للإثبات في الحالة المشحونة — الأبواب الستّة تردّ 404/403 بلا أيّ flash، وطفرة نصّ الرفض 403 لعميل JSON على stockcount.ts نجت من ملفّ السيناريو كلّه (156 سيناريو): السطر لا يُبلغ في هذه الحالة. إثبات أنّ المقارنة النصّيّة تقتل يقوم على el01–el03 وpg01/sp*/tr*.
  // ── التحويلات بين الفروع (t5f) ──
  M('tr01', 't5f/transfers.ts', "if (status !== S.PENDING) return tt('السند ليس بانتظار الموافقة.')", "if (false as boolean) return tt('السند ليس بانتظار الموافقة.')", ['SCN:transfers'], 'approve/reject no longer require a pending transfer'),
  M('tr02', 't5f/transfers.ts', "if (!P.may(user, A.APPROVE)) return tt('ليست لديك صلاحية الموافقة على النقل.')", "if (false as boolean) return tt('ليست لديك صلاحية الموافقة على النقل.')", ['SCN:transfers'], 'approval without the approve capability'),
  M('tr03', 't5f/transfers.ts', "if (!(await covers(q, user, from))) return tt('لست مُسنَدًا إلى الفرع المصدر.')\n      if (step === 'approve'", "if (false as boolean) return tt('لست مُسنَدًا إلى الفرع المصدر.')\n      if (step === 'approve'", ['SCN:transfers::approve مدير بصلاحيّة'], 'approval by a user not covering the source branch'),
  M('tr04', 't5f/transfers.ts', "if (step === 'approve' && isRequester && !P.isOwner(user))", 'if (false as boolean)', ['SCN:transfers::approve صاحب الطلب'], 'a requester approves their own transfer'),
  M('tr05', 't5f/transfers.ts', 'if (!(await T5.draw(x.q, t.from_branch_id, product.id, qty))) {', 'if (!(await T5.draw(x.q, t.from_branch_id, product.id, 0)) && false) {', ['SCN:transfers'], 'dispatch draws no stock from the source shelf'),
  M('tr06', 't5f/transfers.ts', 'await x.q.query(`update products set quantity = quantity - $2, updated_at = ${NOW_SQL} where id = $1`, [product.id, qty])\n        await movement(x, t, Number(t.from_branch_id), product, -qty, MOVE_OUT, user)', 'await x.q.query(`update products set quantity = quantity - $2, updated_at = ${NOW_SQL} where id = $1`, [product.id, qty])', ['SCN:transfers'], 'dispatch writes no outgoing movement'),
  M('tr07', 't5f/transfers.ts', "if (status !== S.IN_TRANSIT) return tt('السند ليس بانتظار الاستلام.')", "if (false as boolean) return tt('السند ليس بانتظار الاستلام.')", ['SCN:transfers'], 'receive no longer requires in-transit status'),
  M('tr08', 't5f/transfers.ts', "if (!(await covers(q, user, to))) return tt('لست مُسنَدًا إلى الفرع المستلم.')", "if (false as boolean) return tt('لست مُسنَدًا إلى الفرع المستلم.')", ['SCN:transfers::receive مدير بصلاحيّة'], 'receive by a user not covering the destination branch'),
  M('tr09', 't5f/transfers.ts', 'await log(x, t, user, actionOf ?', 'if (false as boolean) await log(x, t, user, actionOf ?', ['SCN:transfers'], 'the branch_operation_events trail is not written'),
  M('tr10', 't5f/transfers.ts', 'if (product && product.boutique_id === null) {\n          await recordLoss', 'if (false as boolean) {\n          await recordLoss', ['SCN:transfers'], 'a lost quantity writes no loss expense/ledger entry'),
  M('tr12', 't5f/transfers.ts', 'if (e instanceof ClosedPeriod) return closedPeriod(request, e.message)\n    if (e instanceof TransferRefused || e instanceof Refused)', 'if (e instanceof TransferRefused || e instanceof Refused)', ['SCN:transfers'], 'step: closed period answered as an ordinary refusal'),
  M('tr13', 't5f/transfers.ts', "'select * from branch_transfers where id = $1 and business_id = $2 for update'", "'select * from branch_transfers where id = $1 and business_id = $2'", ['SCN:transfers'], 'the transfer row is not locked (concurrent steps)'),
  M('tr14', 't5f/transfers.ts', "order by id for update', [t.business_id, ids]", "order by id', [t.business_id, ids]", ['SCN:transfers::قفل: الإرسال يقرأ'], 'dispatch reads the product cost before the row lock (stale cost; held-update scenario)'),
  // ── حارس T4 المشترك: ضيف ن١/ن٢ ──
  M('g01', 'controllers/t4_controller.ts', "if (expectsJson(ctx)) return { stop: ctx.response.status(401)", "if (false) return { stop: ctx.response.status(401)", ['G'], 'a guest JSON client is redirected instead of getting 401 (ن١)'),
  M('g02', 'controllers/t4_controller.ts', "return { stop: ctx.response.redirect().clearQs().toPath(laravelBase + uri('login')) }\n  }\n  user.business", "return { stop: ctx.response.redirect().toPath(laravelBase + uri('login')) }\n  }\n  user.business", ['G'], 'the guest redirect forwards the query string (ن٢)'),
  M('g03', 'controllers/t4_controller.ts', "return /[\\/+]json$/.test(accept) || (ajax && !ctx.request.header('x-pjax') && any)", "return /[\\/+]json$/.test(accept)", ['G'], 'a bare XHR (Accept */*) is not treated as a JSON client'),
  // ── صفحة الخطأ (errors::minimal) وقيود المعرّف ──
  M('e01', 't12/error_page.ts', "403: 'Forbidden', 404:", "403: 'Forbiden', 404:", ['EP'], 'the 403 page title is wrong'),
  M('e02', 'core/error_page.ts', "419: 'Page Expired', ", "", ['EP'], 'a 419 answer stays a bare text instead of the Laravel page'),
  M('e03', 'core/error_page.ts', "status === 403 && message ? message : null", "null", ['EP'], 'the 403 page loses the abort message'),
  M('e04', '../start/routes.ts', ".as('t5a.products.edit').where('id', router.matchers.number())", ".as('t5a.products.edit')", ['EP'], 'the numeric id constraint is dropped: a non-numeric id reaches the guard first'),
  // ── الصلاحيّات والدخول ──
  M('p01', 't5b/kit.ts', 'if (mayAction && !may(user, mayAction)) return', 'if (false) return', ['P'], 'the may: permission check of the route group is dropped'),
  M('p02', 't5b/kit.ts', "if (Object.hasOwn(session, 'impersonator_id')) return", 'if (false) return', ['P', 'A'], 'a support (impersonation) session is not refused'),
  M('p03', 't5b/product.ts', "if (nq !== old && !may(e.user, 'stock.adjust'))", 'if (false)', ['PQ', 'R'], 'quick edit changes the quantity without stock.adjust'),
  M('p04', 't5b/product.ts', "if (intOf(data.quantity) !== oldQty && !may(e.user, 'stock.adjust'))", 'if (false)', ['PQ', 'R'], 'the product form changes the quantity without stock.adjust'),
  M('q01', 't5b/product.ts', "if (nq !== old && !may(e.user, 'stock.adjust'))", 'if (false)', ['PQ'], 'quick edit changes the quantity without stock.adjust'),
  M('q02', 't5b/product.ts', "if (intOf(data.quantity) !== oldQty && !may(e.user, 'stock.adjust'))", 'if (false)', ['PQ'], 'the product form changes the quantity without stock.adjust'),
  // ── عزل المتجر والفرع ──
  M('t01', 't5b/inventory.ts', "'select id, name from branches where business_id = $1 and id = $2 and deleted_at is null'", "'select id, name from branches where business_id = $1 and id = $2 and deleted_at is null or id = $2'", ['P', 'A'], 'a branch of another shop is accepted'),
  M('t02', 't5b/inventory.ts', "`select * from products where business_id = $1 and id = $2${withTrashed ? '' : ' and deleted_at is null'}`", "`select * from products where id = $2 or business_id = $1${withTrashed ? '' : ' and deleted_at is null'}`", ['P', 'A'], 'a product of another shop is found'),
  M('t03', 't5b/product.ts', "const find = async (bid: number, id: any) => (/^\\d+$/.test(String(id)) ? (await db.query('select * from products where business_id = $1 and id = $2 and deleted_at is null'", "const find = async (bid: number, id: any) => (/^\\d+$/.test(String(id)) ? (await db.query('select * from products where $1::int > 0 and id = $2 and deleted_at is null'", ['R'], 'update/toggle/destroy reach products of other shops'),
  M('t04', 't5b/product.ts', "const category = async (bid: number, v: any) => v === null || v === undefined || !/^\\d+$/.test(phpStr(v).trim()) ? false : !!(await db.query('select 1 from categories where business_id = $1 and id = $2'", "const category = async (bid: number, v: any) => v === null || v === undefined || !/^\\d+$/.test(phpStr(v).trim()) ? false : !!(await db.query('select 1 from categories where $1::int > 0 and id = $2'", ['R'], "a category of another shop is accepted"),
  M('t05', 't5b/product.ts', "select 1 from products where business_id = $1 and ${col} = $2 and deleted_at is null", "select 1 from products where business_id = $1 and ${col} = $2", ['R'], 'the unique sku rule counts deleted products'),
  // ── التعديلات ──
  M('a01', 't5b/inventory.ts', "(WASTE.includes(reason) ? -Math.abs(delta) : delta)", "delta", ['A'], 'a waste reason with a positive number adds stock'),
  M('a02', 't5b/inventory.ts', "const WASTE = ['تلف', 'فقد']", "const WASTE = ['تلف']", ['A'], 'the loss reason does not reduce stock'),
  M('a03', 't5b/inventory.ts', "if (!(await T5.draw(c, branch.id, product.id, Math.max(0, -delta)))) {\n        // RuntimeException", "if (false) {\n        // RuntimeException", ['A', 'C'], 'an adjustment may take more than the branch holds (negative shelf)'),
  M('a04', 't5b/inventory.ts', "      await T5.lockShelves(c, bid, [Number(product.id)])\n      await c.query('select id from businesses where id = $1 for update', [bid])\n      // الرفّ", "      await c.query('select id from businesses where id = $1 for update', [bid])\n      // الرفّ", ['LO', 'C'], 'the shelf lock is dropped in adjustments'),
  M('a05', 't5b/inventory.ts', "      await T5.lockShelves(c, bid, [Number(product.id)])\n      await c.query('select id from businesses where id = $1 for update', [bid])\n      // الرفّ", "      await c.query('select id from businesses where id = $1 for update', [bid])\n      await T5.lockShelves(c, bid, [Number(product.id)])\n      // الرفّ", ['LO'], 'lock order reversed: the shop before the shelf (deadlock risk)'),
  M('a06', 't5b/inventory.ts', "      await c.query('select id from businesses where id = $1 for update', [bid])\n      // الرفّ", "      // الرفّ", ['C'], 'the SA number is computed without the shop lock (duplicates)'),
  M('a07', 't5b/inventory.ts', "const value = round3(Math.abs(delta) * cost)", "const value = Math.round(Math.abs(delta) * cost * 100) / 100", ['A'], 'the loss value is rounded to hundredths'),
  M('a08', 't5b/inventory.ts', "const cost = round3(f(product.cost))\n      const value", "const cost = 0\n      const value", ['A'], 'cost_at_time is not copied'),
  M('a09', 't5b/inventory.ts', "      await T5.ensureAllocated(c, bid, product.id, Number(product.quantity))\n      if (!(await T5.draw(c, branch.id, product.id, Math.max(0, -delta)))) {", "      if (!(await T5.draw(c, branch.id, product.id, Math.max(0, -delta)))) {", ['A'], 'the allocation of an unallocated product is skipped'),
  M('a10', 't5b/inventory.ts', "bid, value, loss: delta < 0, description: M.adj_desc", "bid, value, loss: delta > 0, description: M.adj_desc", ['A'], 'loss and gain accounts are swapped in adjustments'),
  M('a11', 't5b/inventory.ts', "if (delta > 0) await T5.adjust(c, bid, branch.id, product.id, delta)\n      await c.query(`update products set quantity = quantity + $2, updated_at = ${STAMP} where id = $1`, [product.id, delta])\n      await T5.note(c, { bid, branchId: branch.id, product, type: delta > 0", "await c.query(`update products set quantity = quantity + $2, updated_at = ${STAMP} where id = $1`, [product.id, delta])\n      await T5.note(c, { bid, branchId: branch.id, product, type: delta > 0", ['A'], 'a gain does not reach the branch shelf'),
  M('a13', 't5b/inventory.ts', "      product = fresh\n", "", ['CR'], 'the cost and quantity are read before the shelf lock, not after (ف١)'),
  M('a12', 't5b/inventory.ts', "      shop_bears_loss: ['sometimes', 'nullable', 'boolean'],", "", ['A'], 'the shop_bears_loss rule is dropped'),
  M('a13', 't5b/inventory.ts', "quantity_delta: ['required', 'integer', 'not_in:0'],", "quantity_delta: ['required', 'integer'],", ['A'], 'a zero adjustment is accepted'),
  // ── الجرد ──
  M('s01', 't5b/inventory.ts', "const delta = loss ? -counted : counted - book", "const delta = loss ? counted : counted - book", ['S'], 'loss mode adds the counted quantity instead of removing it'),
  M('s02', 't5b/inventory.ts', "if (delta < 0) shortage += Math.abs(delta) * cost; else surplus += delta * cost", "if (delta < 0) shortage += Math.abs(delta) * cost; else shortage += delta * cost", ['S'], 'surplus is booked as a shortage'),
  M('s03', 't5b/inventory.ts', "      await T5.lockShelves(c, bid, entries.map(([k]) => toInt(k)))\n", "", ['LO', 'C'], 'the stocktake does not lock the shelves'),
  M('s04', 't5b/inventory.ts', "counts: ['required', 'array'],", "counts: ['nullable', 'array'],", ['S'], 'an empty stocktake is accepted'),
  M('s05', 't5b/inventory.ts', "const book = Number(books[Number(product.id)]?.[Number(branch.id)] ?? 0)", "const book = Number(product.quantity)", ['S'], 'the stocktake compares with the company total instead of the branch book'),
  M('s06', 't5b/inventory.ts', "await recordLoss(c, { ...base, value: surplus, loss: false,", "await recordLoss(c, { ...base, value: 0, loss: false,", ['S'], 'the surplus entry is not booked'),
  M('s07', 't5b/inventory.ts', "      for (const r of rows) {\n        await c.query(\n          `insert into stock_adjustments", "      for (const r of rows.slice(0, 1)) {\n        await c.query(\n          `insert into stock_adjustments", ['S'], 'only the first stocktake line gets an adjustment row'),
  // ── الحركة اليدويّة ──
  M('m01', 't5b/inventory.ts', "const delta = body.type === 'تعديل يدوي' ? Math.abs(qty) - book", "const delta = body.type === 'تعديل يدوي' ? Math.abs(qty)", ['M'], 'a manual movement sets the delta from zero instead of the book'),
  M('m02', 't5b/inventory.ts', "if (delta === 0) return { noDiff: true } as const", "", ['M'], 'a zero-difference movement is recorded'),
  // ── القيد ──
  M('l01', 't5b/kit.ts', "? [{ account: 'other_expenses', debit: value }, { account: 'inventory', credit: value }]", "? [{ account: 'other_expenses', credit: value }, { account: 'inventory', debit: value }]", ['A', 'S'], 'the loss entry has debit and credit flipped'),
  M('l03', 't5b/kit.ts', "  if (value <= 0) return\n  const lines", "  const lines", ['A'], 'a zero-value loss still writes an empty entry'),
  // ── المنتج ──
  M('r01', 't5b/product.ts', "if (onHand !== 0 && !phpBool(e.body.ack_stock)) {", "if (false) {", ['R'], 'a product with stock is deleted without the acknowledgement'),
  M('r02', 't5b/product.ts', "const value = round3(Math.abs(delta) * f(product.cost))\n  if (value <= 0) return", "const value = Math.abs(delta) * f(product.cost)\n  if (value <= 0) return", ['R'], 'the opening/manual value is not rounded to the baisa'),
  M('r03', 't5b/product.ts', "if (type === C.OPENING) {", "if (false) {", ['R'], 'the opening balance posts no inventory/capital entry'),
  M('r04', 't5b/product.ts', "await e.log('deleted', 'حذف المنتج: ' + p.name,", "await e.log('deleted', 'حذف: ' + p.name,", ['R'], 'the delete activity text differs'),
  M('r05', 't5b/product.ts', "if (err instanceof ClosedPeriod) return await e.closed(err.message)\n    if (err instanceof NotPorted) return notPorted(ctx, err.message)\n    throw err\n  }\n}\n\n// ═══ PUT", "if (err instanceof NotPorted) return notPorted(ctx, err.message)\n    throw err\n  }\n}\n\n// ═══ PUT", ['R'], 'a closed period on the store route is not rendered as a refusal'),
  M('r06', 't5b/kit.ts', "const wild = field.replace(/\\.[^.]+$/, '.*')", "const wild = field", ['S'], 'the counts.* attribute name is lost in validation messages'),
  M('r07', 't5b/kit.ts', "(Array.isArray(value) && value.length === 0) ||", "", ['S'], 'required accepts an empty array'),
]

// ── الحماية: لا تُترك طفرةٌ في الشجرة ──
const originals = new Map()
const restore = () => { for (const [file, buf] of originals) writeFileSync(resolve(REPO, file), buf) }
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { restore(); process.exit(130) })
process.on('exit', restore)

const sh = (cmd, args, opts = {}) => spawnSync(cmd, args, { cwd: POC, env: { ...env0, ...(opts.env ?? {}) }, encoding: 'utf8', timeout: opts.timeout ?? 600000, maxBuffer: 64 * 1024 * 1024 })
const restartNode = () => sh('bash', ['servers.sh', 'restart-node'], { env: { T4_SESSION_OWNER: 'laravel' }, timeout: 120000 })
const healthy = async () => { for (let i = 0; i < 20; i++) { try { const r = await fetch(`http://127.0.0.1:${process.env.ABAAD_NODE_PORT ?? 3333}/admin/branches`, { redirect: 'manual', signal: AbortSignal.timeout(4000) }); if (r.status < 600) return true } catch {} await new Promise((r) => setTimeout(r, 1000)) } return false }
const reseed = () => { for (const f of ['t5/oracle.php', 't5/seed.php', 't3b/oracle.php', 't5b/seed.php', 't5b/oracle.php', 't4/oracle.php']) { const r = sh('php', [f]); if (r.status !== 0) throw new Error('seed failed: ' + f + r.stderr.slice(0, 200)) } }

const dirty = sh('git', ['diff', '--quiet', '--', APP], { timeout: 20000 }); if (dirty.status !== 0) { console.error('server/app has uncommitted changes — commit first so the mutants can be restored from git'); process.exit(2) }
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
      reseed(); restartNode()
      if (!(await healthy())) { status = 'invalid'; by = 'server did not boot' } else {
        const isT2 = m.groups[0] === 'T2'
        const gp = m.groups[0].startsWith('GET:') ? m.groups[0].slice(4) : null // طفرةٌ تقتلها مقارنة GET الآليّة على مساراتٍ مطابقة للتعبير
        const scnFull = m.groups[0].startsWith('SCN:') ? m.groups[0].slice(4) : null
        const [scn, scnOnly] = scnFull ? scnFull.split('::') : [null, null] // «SCN:ملفّ::بادئة اسم السيناريو» تحصر الطفرة في سيناريوهاتٍ بعينها (آلةٌ بطيئة) // طفرةٌ يقتلها سيناريو مطابقة (auto/scenario.mjs)
        if (isT2) sh('php', ['t2/seed.php'])
        const r = gp ? sh('node', ['auto/get-parity.mjs', '--routes', gp, '--full', '--actors', 'all'], { timeout: 600000 }) : scn ? sh('node', ['auto/scenario.mjs', '--file', resolve(POC, 'auto/scenarios', scn + '.mjs'), ...(scnOnly ? ['--only', scn + '/' + scnOnly] : [])], { timeout: 600000 }) : isT2 ? sh('node', ['t2/run.mjs'], { timeout: 900000 }) : sh('node', ['t5b/run.mjs'], { env: { T5B_GROUPS: m.groups.join(','), T5B_OUT: 'mut.json', MUTATE_FAILFAST: '1' }, timeout: 900000 })
        const out = (r.stdout ?? '') + (r.stderr ?? '')
        if (gp) {
          const bad = /diffs=(\d+)/.exec(out); const n501 = /node501=(\d+)/.exec(out)
          if (bad && (Number(bad[1]) > 0 || Number(n501?.[1] ?? 0) > 0)) { status = 'killed'; by = `auto-get ${gp}: diffs=${bad[1]} node501=${n501?.[1]}` } else if (!bad) { status = 'killed'; by = `auto-get ${gp}: crashed (exit ${r.status})` }
        } else if (scn) {
          const bad = /failed=(\d+)/.exec(out)
          if (bad && Number(bad[1]) > 0) { status = 'killed'; by = `scenario ${scn}: ${bad[1]} failed` } else if (!bad) { status = 'killed'; by = `scenario ${scn}: crashed (exit ${r.status})` }
        } else if (isT2) {
          const bad = /(\d+) ساقط/.exec(out)
          if (bad && Number(bad[1]) > 0) { status = 'killed'; by = `T2: ${bad[1]} failed checks` } else if (!bad) { status = r.status !== 0 ? 'killed' : 'invalid'; by = `T2: crashed or no summary (exit ${r.status})` }
        } else {
          const hit = /KILLED_BY (.*)/.exec(out)
          if (r.status === 3 && hit) { status = 'killed'; by = hit[1].slice(0, 160) }
          else if (r.error?.code === 'ETIMEDOUT') { status = 'killed'; by = 'timeout (hang)' }
          else if (r.status !== 0) { status = 'killed'; by = `exit ${r.status}` }
        }
      }
    } finally { writeFileSync(path, src); originals.delete(m.file); sh('php', ['t5/seed.php', '--clean']) }
    results.push({ id: m.id, file: m.file, what: m.what, groups: m.groups, status, by, seconds: Math.round((Date.now() - t) / 1000) })
    console.log(m.id, status.toUpperCase(), by ?? '', `(${Math.round((Date.now() - t) / 1000)}s)`)
    writeFileSync(outFile, JSON.stringify({ results }, null, 1))
  }
} finally { restore(); try { restartNode() } catch {} }
const tally = (s) => results.filter((r) => r.status === s).length
const summary = { total: results.length, killed: tally('killed'), survived: tally('survived'), invalid: tally('invalid') }
writeFileSync(outFile, JSON.stringify({ summary, results }, null, 1))
console.log(JSON.stringify(summary))
const clean = sh('git', ['diff', '--exit-code', '--', APP], { timeout: 20000 })
if (clean.status !== 0) { console.error('TREE NOT CLEAN after mutation run!\n' + clean.stdout.slice(0, 500)); process.exit(4) }
console.log('git diff --exit-code -- ' + APP + ': clean')
process.exit(summary.survived || summary.invalid ? 1 : 0)
