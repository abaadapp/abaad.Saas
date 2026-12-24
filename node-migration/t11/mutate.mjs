// T11 — اختبار الطفرات: عيبٌ صغيرٌ واحد في كود AdonisJS (توقيعٌ يُقبل دائمًا، حارس صلاحية/باقة/متجر مُسقَط، خنقٌ مُعطَّل أو غير مشترك…) ثمّ يُعاد إقلاع Node
// وتُشغَّل المجموعة المعنيّة فيجب أن تسقط. يُعاد الملفّ بايتًا ببايت (try/finally وإشارتا SIGINT/SIGTERM) وتُفحص الشجرة بـgit diff في النهاية.
// الاستعمال: ABAAD_POC_DB=abaad_t11 ABAAD_LARAVEL_PORT=8011 ABAAD_NODE_PORT=3411 node t11/mutate.mjs [--only id1,id2] [--out results/t11-mutation.json]
// غير مُطفَّر عمدًا: المقارنة بزمنٍ ثابت (hashEquals) — لا يكشفها اختبارٌ وظيفيّ (توقيتيّة)؛ وحارس «السرّ الفارغ» تغطّيه المجموعة E في t11/run.sh (خادمان بمتغيّراتٍ فارغة) ولا تُشغَّل هنا.
import { readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'

const POC = resolve(import.meta.dirname, '..')
const REPO = resolve(POC, '..')
const APP = 'node-migration/server/app'
const T11ENV = { META_WHATSAPP_APP_SECRET: 't11-synthetic-platform-app-secret', META_WHATSAPP_VERIFY_TOKEN: 't11-synthetic-verify-token', META_GRAPH_URL: 'http://127.0.0.1:9', QUEUE_CONNECTION: 'database', T4_SESSION_OWNER: 'laravel' }
const env0 = { ...process.env, ABAAD_POC_DB: process.env.ABAAD_POC_DB ?? 'abaad_t11', ...T11ENV }
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null
const outFile = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : resolve(POC, 'results/t11-mutation.json')

const M = (id, file, find, repl, groups, what, equiv = null) => ({ id, file: `${APP}/${file}`, find, repl, groups, what, equiv })
const W = 't11/webhook.ts', C = 'controllers/t11_controller.ts', IC = 'controllers/t11_inbox_controller.ts', IN = 't11/inbox.ts', TH = 't11/throttle.ts', IG = 'controllers/t11_instagram_controller.ts', EN = 't11/entitlements.ts', EC = 'controllers/t11_employee_controller.ts', NC = 'controllers/t11_integrations_controller.ts'
const MUTANTS = [
  M('w01', W, 'return hashEquals(expected, header)', 'return true', ['S'], 'the WhatsApp signature check accepts anything'),
  M('w02', W, 'return hashEquals(expected, header)', 'return hashEquals(expected, header.toLowerCase())', ['S'], 'the signature hex is compared case-insensitively'),
  M('w03', W, "if (conn && conn.link_type === 'own_app') continue", 'if (false) continue', ['P', 'T'], 'an own-app connection is processed on the public address'),
  M('w04', W, 'if (String(pinned.phone_number_id) !== String(pid)) continue', '', ['P'], "a foreign number on a link's private address is processed"),
  M('w05', W, "select * from whatsapp_messages where provider_message_id = $1 and whatsapp_connection_id = $2 limit 1", "select * from whatsapp_messages where provider_message_id = $1 and $2::bigint > 0 limit 1", ['T', 'P'], 'a status updates a message of another connection (tenant isolation)'),
  M('w06', W, '(RANK[state] ?? 0) > (RANK[m.status] ?? -1)', 'true', ['T', 'C'], 'a status can move backwards (delivered after read)'),
  M('w07', W, 'if (m[column] === null) sets.push(', 'if (true) sets.push(', ['T', 'C'], 'the first status timestamp is overwritten by later ones'),
  M('w08', W, 'if (messages.length) throw new NotPorted(', 'if (false) throw new NotPorted(', ['T'], 'inbound messages are silently dropped instead of 501'),
  M('w09', W, "for (const pid of plan.unmatched) await cacheAddOnce('whatsapp.webhook_unmatched.' + pid, 3600)", "for (const pid of plan.unmatched) await db.query(\"delete from cache where key like '%webhook_unmatched.\" + pid + \"'\")", ['T', 'C'], 'the unmatched-number marker is not written'),
  M('h01', C, 'if (!hashEquals(token, given ?? \'\')) return Promise.resolve(empty(ctx, 403))', '', ['H', 'O'], 'the verify token is not compared'),
  M('h02', C, "mode !== 'subscribe') return Promise.resolve(empty(ctx, 403))", "false) return Promise.resolve(empty(ctx, 403))", ['H', 'O'], 'the hub.mode is not checked'),
  M('i01', IC, 'if (!P.may(user, K.INBOX_VIEW)) return', 'if (false) return', ['A'], 'may:whatsapp.inbox.view check inside enter() is dropped', 'equivalent: guard() (shared, t4_controller) already enforces it via the ability map admin.whatsappInbox.* => whatsapp.inbox.view before enter() reaches that line; the line is defence in depth'),
  M('i02', IC, 'if (o.reply && !P.may(user, K.INBOX_REPLY)) return', 'if (false) return', ['A'], 'may:whatsapp.inbox.reply is not enforced'),
  M('i03', IC, "allowed = await ENT.allows(business, 'whatsapp')", 'allowed = true', ['A'], 'the plan gate (whatsapp feature) is not enforced'),
  M('i04', IC, 'if (!(await I.available(e.business))) return', 'if (false) return', ['A'], 'the inbox opens for a shop whose WhatsApp is switched off'),
  M('i05', IN, "from whatsapp_chats where business_id = $1 and id = $2', [bid, id])", "from whatsapp_chats where $1::int > 0 and id = $2', [bid, id])", ['I', 'A'], "a chat of another shop opens (tenant isolation)"),
  M('i06', IN, "from whatsapp_chat_attachments where business_id = $1 and id = $2'", "from whatsapp_chat_attachments where $1::int > 0 and id = $2'", ['I'], 'an attachment of another shop is served'),
  M('i07', IC, "if (!I.guidedOrdersAllowed(Number(found.business_id))) return", "if (false) return", ['A'], 'guided-orders routes are reachable when not allowed for the shop'),
  M('d01', IN, '(arrived.length === 0 || (!recovered && isOurs(last!.error_code)))', '(arrived.length === 0)', ['D'], 'delivery: an Abaad-side failure with some arrivals is not "failing"'),
  M('d02', IN, 'const recovered = last !== null && arrived.some((r) => at(r) > at(last))', 'const recovered = last !== null && arrived.some((r) => at(r) < at(last))', ['D'], 'delivery: "recovered" compares the wrong direction'),
  M('d03', IN, "&& at(r) > at(list[list.length - 1]))", "&& true)", ['D'], 'delivery: a later arrival does not clear the customer from the failure list'),
  M('d04', IN, "export const isOurs = (code: string | null) => code !== null && OURS.includes(phpTrim(String(code)))", "export const isOurs = (code: string | null) => false", ['D'], 'delivery: no failure is attributed to Abaad'),
  M('d05', IN, "created_at >= ${NOW} - interval '24 hours' and status in ('sent','delivered','read','failed') order by id", "created_at >= ${NOW} - interval '72 hours' and status in ('sent','delivered','read','failed') order by id", ['D'], 'delivery: the 24-hour window is widened'),
  M('d06', IN, "error: failed ? m.error_message : null, ours: failed ? isOurs(m.error_code ?? null) : null,", "error: m.error_message, ours: isOurs(m.error_code ?? null),", ['D'], 'notice bubble: error/ours shown for non-failed notices'),
  M('d07', IN, "reason: skip ?? (failed && !isOurs(m.error_code ?? null) ? explain(locale, m.error_code ?? null) : null),", "reason: null,", ['D'], 'notice bubble: the failure explanation is dropped'),
  M('t01', TH, 'if (attempts >= maxAttempts) {', 'if (false) {', ['R', 'G'], 'the throttle never limits'),
  M('t02', TH, 'const key = CACHE_PREFIX + prefix +', "const key = CACHE_PREFIX + 'node-' + prefix +", ['R', 'G'], 'the throttle counter is private to Node (not shared with Laravel)'),
  M('g01', IG, 'return secrets().some(', 'return true || secrets().some(', ['G'], 'the Instagram signature check accepts anything'),
  M('g02', IG, "hashEquals(verifyToken(), (tok as string | null) ?? '')", 'true', ['G'], 'the Instagram verify token is not compared'),
  M('g03', IG, "String(data.algorithm ?? '').toUpperCase() === 'HMAC-SHA256'", 'true', ['G'], 'signed_request algorithm is not checked'),
  // جولة 3: الباقة/الاتفاق (PL)، قفل الفوترة (BL)، الموظّفون (WE)، التكاملات (WI)
  M('p01', EN, 'and ba.cancelled_at is null and', 'and', ['PL'], 'an add-on cancelled still entitles'),
  M('p02', EN, "(ba.ends_at is null or ba.ends_at::date >= ${today})", "(ba.ends_at is null or ba.ends_at::date > ${today})", ['PL'], 'an add-on ending today stops one day early'),
  M('p03', EN, 'where p.plan_id = $1 and p.mode = $2', 'where $1::int > 0 and p.mode = $2', ['PL'], 'an add-on included in ANY plan counts as included'),
  M('p04', EN, "terms?.sources?.[key] === C.AGREEMENT.PLAN ? C.AGREEMENT.PLAN : 'custom'", "'custom'", ['PL'], 'an agreement sourced from the plan is treated as custom'),
  M('p05', EN, 'if (agreed !== null) return agreed || (sold && (await active(b, key)))', 'if (agreed !== null) return agreed', ['PL'], 'an active add-on no longer rescues an agreement that denies'),
  M('p06', EN, 'if (sold && b && isAddons(b)) return has(b, key)', 'if (false) return has(b, key)', ['PL'], 'the addons_v1 policy is ignored'),
  M('b01', IN, "export const lockApplies = (c: R | null) => c !== null && c.owner_type === 'business' && !isOwnApp(c) && !c.billing_exempt", "export const lockApplies = (c: R | null) => c !== null && c.owner_type === 'business' && !isOwnApp(c)", ['BL'], 'the billing-exempt flag is ignored'),
  M('b02', IN, "if (row?.state === 'proven') return null", "if (false) return null", ['BL'], 'a proven billing does not lift the lock'),
  M('b03', IN, "return Number(trial.messages_used) < Number(trial.message_limit) ? null : BILLING.TRIAL_SPENT", "return null", ['BL'], 'a spent trial still lets messages through'),
  M('b04', IN, "if (LINK_BROKEN.includes(c!.link_problem)) return BILLING.LINK_LOST", "", ['BL'], 'a broken link is not reported as lock reason'),
  M('b05', IN, "const holdsOwnApp = (c: R | null) => isOwnApp(c) && c!.status !== 'inactive'", "const holdsOwnApp = (c: R | null) => isOwnApp(c)", ['BL'], 'an inactive own-app connection still holds the account'),
  M('e01', EC, 'if (isOwner(actor) || actor.id === emp.id) return []', 'return []', ['WB'], 'an employee may grant what the actor does not hold (beyond check dropped)'),
  M('e02', EC, "['admin', 'manager'].includes(a.role) && P.allows(a as any, 'employees')", "['admin', 'manager'].includes(a.role)", ['WE'], 'a manager without the employees section may grant inbox access', 'equivalent: route middleware `ability` (employees section) already refuses any actor without the employees section before the controller (laravel-ref route:list: web,auth,export.tenant,tenant,business,panel,ability,plan; proven by B-beyond last case on both systems)'),
  M('n01', NC, 'else if (row.value !== value) await db.query(', 'else await db.query(', ['WI'], 'a setting is rewritten even when unchanged'),
  M('n02', NC, "if (!(await ENT.allows(business, 'whatsapp'))) {", "if (false) {", ['WI'], 'the whatsapp plan gate on integrations is dropped'),
  M('n03', NC, "if (!(await I.isUsable(c))) return false", "", ['WI'], 'a number that is not usable may be switched to own mode', 'equivalent: the only caller (mode action) refuses `!isUsable(own)` right before calling mayOwn, so the inner isUsable inside proven() is unreachable-as-false'),
]

const originals = new Map()
const restore = () => { for (const [file, buf] of originals) writeFileSync(resolve(REPO, file), buf) }
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { restore(); process.exit(130) })
process.on('exit', restore)
const sh = (cmd, args, opts = {}) => spawnSync(cmd, args, { cwd: POC, env: { ...env0, ...(opts.env ?? {}) }, encoding: 'utf8', timeout: opts.timeout ?? 600000, maxBuffer: 64 * 1024 * 1024 })
const healthy = async () => { for (let i = 0; i < 20; i++) { try { const r = await fetch(`http://127.0.0.1:${process.env.ABAAD_NODE_PORT ?? 3333}/webhooks/instagram`, { signal: AbortSignal.timeout(4000) }); if (r.status < 600) return true } catch {} await new Promise((r) => setTimeout(r, 1500)) } return false }

const dirty = sh('git', ['diff', '--quiet', '--', APP], { timeout: 20000 }); if (dirty.status !== 0) { console.error('server/app has uncommitted changes — commit first so the mutants can be restored from git'); process.exit(2) }
sh('bash', ['servers.sh', 'stop-keep-db'], { timeout: 60000 }); sh('bash', ['servers.sh', 'start'], { timeout: 120000 })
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
      sh('php', ['t11/seed.php'])
      sh('bash', ['servers.sh', 'restart-node'], { timeout: 120000 })
      if (!(await healthy())) { status = 'invalid'; by = 'server did not boot' } else {
        for (const g of m.groups) {
          const r = g[0] === 'W' ? sh('node', ['t11/runw.mjs'], { env: { T11W_GROUPS: g.slice(1), MUTATE_FAILFAST: '1', T11_OUT: 't11-mutant.json' }, timeout: 900000 }) : sh('node', ['t11/run.mjs'], { env: { T11_GROUPS: g, MUTATE_FAILFAST: '1', T11_OUT: 't11-mutant.json' }, timeout: 900000 })
          const out = (r.stdout ?? '') + (r.stderr ?? '')
          const hit = /(?:Error: )?KILLED_BY (.*)/.exec(out)
          if (hit) { status = 'killed'; by = `${g}: ${hit[1].slice(0, 160)}`; break }
          if (r.error?.code === 'ETIMEDOUT') { status = 'killed'; by = `${g}: timeout (hang)`; break }
          const total = /TOTAL (\d+) PASS (\d+) FAIL (\d+)/.exec(out) ?? (() => { const w = /"total":(\d+),"passed":(\d+),"failed":(\d+)/.exec(out); return w })()
          if (total && Number(total[3]) > 0) { status = 'killed'; by = `${g}: ${total[3]} failed checks`; break }
          if (!total) { status = 'invalid'; by = `${g}: no summary (${out.slice(-200).replace(/\s+/g, ' ')})`; break }
        }
      }
    } finally { writeFileSync(path, src); originals.delete(m.file) }
    if (status === 'survived' && m.equiv) status = 'survived-equivalent'
    results.push({ id: m.id, file: m.file, what: m.what, groups: m.groups, status, by: by ?? m.equiv, seconds: Math.round((Date.now() - t) / 1000) })
    console.log(m.id, status.toUpperCase(), by ?? '', `(${Math.round((Date.now() - t) / 1000)}s)`)
    writeFileSync(outFile, JSON.stringify({ results }, null, 1))
  }
} finally {
  restore()
  sh('php', ['t11/seed.php', '--clean'])
  sh('bash', ['servers.sh', 'stop-keep-db'], { timeout: 60000 })
  const clean = { ...env0 }; for (const k of Object.keys(T11ENV)) delete clean[k]
  spawnSync('bash', ['servers.sh', 'start'], { cwd: POC, env: { ...clean, T4_SESSION_OWNER: 'laravel' }, timeout: 120000 })
}
const tally = (s) => results.filter((r) => r.status === s).length
const summary = { total: results.length, killed: tally('killed'), survived: tally('survived'), survivedEquivalent: tally('survived-equivalent'), invalid: tally('invalid') }
writeFileSync(outFile, JSON.stringify({ summary, results }, null, 1))
console.log(JSON.stringify(summary))
const clean = sh('git', ['diff', '--exit-code', '--', APP], { timeout: 20000 })
if (clean.status !== 0) { console.error('TREE NOT CLEAN after mutation run!\n' + clean.stdout.slice(0, 500)); process.exit(4) }
console.log('git diff --exit-code -- ' + APP + ': clean')
process.exit(summary.survived || summary.invalid ? 1 : 0)
