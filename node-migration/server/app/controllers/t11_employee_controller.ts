/**
 * T11 — POST /admin/employees/whatsapp-inbox (Laravel: EmployeeController::inboxAccess) — منح مستوى محادثات واتساب لعدّة موظّفين بحفظةٍ واحدة.
 * سطرًا بسطر: available ⇒ 404 | grantsInbox ⇒ 403 | validate | الرفض بالترتيب (غريب، نفسي، مالك، أعلى منّي) | معاملة: تحديث + سجلّ نشاط | back()->with(toast).
 */
import type { HttpContext } from '@adonisjs/core/http'
import { db, K, laravelBase } from '../t4/env.js'
import { flash } from '../t4/session_write.js'
import { guard, localeFor } from './t4_controller.js'
import * as P from '../t4/permissions.js'
import * as I from '../t11/inbox.js'
import { NotPorted, numeralsToAscii, laravelTrim } from '../t11/php.js'
import { tr } from '../t5/lang.js'
import { STAMP } from '../t3/sale.js'
import { NotPorted as PlanNotPorted } from '../t3/sale.js'
import { expectsJson, jsonOut, notFound, notPorted } from './t11_inbox_controller.js'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pocRoot } from '../t4/env.js'

const V = JSON.parse(readFileSync(resolve(pocRoot, 't11/data/constants.json'), 'utf8')).VALIDATION as Record<string, Record<string, any>>
const LEVELS = ['view', 'reply']
type U = Record<string, any>

/** Permissions::isOwner */
const isOwner = (u: U) => u.role === 'admin' && !Array.isArray(u.permissions)
/** Permissions::inboxMay */
function inboxMay(u: U, action: string) {
  if (isOwner(u)) return true
  if (action === K.INBOX_VIEW) return LEVELS.includes(u.whatsapp_inbox)
  if (action === K.INBOX_REPLY) return u.whatsapp_inbox === 'reply'
  return false
}
const grantsInbox = (a: U) => isOwner(a) || (a.business_id !== null && ['admin', 'manager'].includes(a.role) && P.allows(a as any, 'employees') && inboxMay(a, K.INBOX_REPLY))
/** Permissions::beyond — ما يملكه الموظّف ولا يملكه الفاعل */
function beyond(actor: U, emp: U): string[] {
  if (isOwner(actor) || actor.id === emp.id) return []
  const out: string[] = []
  for (const s of K.SECTIONS) if (P.allows(emp as any, s) && !P.allows(actor as any, s)) out.push(s)
  for (const a of Object.keys(K.ACTIONS)) if (P.may(emp as any, a) && !P.may(actor as any, a)) out.push(a)
  for (const a of K.INBOX_ACTIONS) if (P.may(emp as any, a) && !P.may(actor as any, a)) out.push(a)
  return out
}

/** TrimStrings + ConvertEmptyStringsToNull + NormalizeNumbers على قيمٍ متداخلة */
const clean = (v: any, key = ''): any => {
  if (typeof v === 'string') { const t = laravelTrim(v); return t === '' ? null : /password|secret|token/i.test(key) ? t : numeralsToAscii(t) }
  if (Array.isArray(v)) return v.map((x) => clean(x, key))
  if (v !== null && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clean(x, k)]))
  return v
}
const say = (loc: string, rule: string, attribute: string, extra: Record<string, string | number> = {}) => {
  let m: string = V[loc][rule]
  for (const [k, v] of Object.entries({ attribute, ...extra })) m = m.replaceAll(':' + k, String(v))
  return m
}

export default class T11EmployeeController {
  async inboxAccess(ctx: HttpContext) {
    try {
      const g: any = await guard(ctx, 'admin.employees.inboxAccess', true)
      if ('stop' in g) return g.stop
      const { user, session, sid } = g
      const json = expectsJson(ctx)
      if (Object.hasOwn(session, 'impersonator_id')) return notPorted(ctx, 'support session (Activity impersonator columns)')
      const locale = await localeFor(user, session)
      const loc = locale === 'en' ? 'en' : 'ar'
      if (!(await I.available(user.business))) return notFound(ctx, json)
      if (!grantsInbox(user)) {
        const m = tr(locale, 'صلاحيات محادثات واتساب يمنحها صاحب النشاط، أو مديرٌ منحه هو الردّ على المحادثات.')
        return json ? jsonOut(ctx, 403, { message: m }) : ctx.response.abort(m, 403)
      }
      const raw = ctx.request.all() as Record<string, any>
      const input = clean(raw)
      const errors: Record<string, string[]> = {}
      const levels = Object.hasOwn(input, 'levels') ? input.levels : undefined
      const attr = V[loc].attributes
      const A = attr['levels'] ?? 'levels', AE = attr['levels.*'] ?? 'levels.*'
      const isArr = levels !== null && typeof levels === 'object'
      if (levels === undefined || levels === null || (isArr && Object.keys(levels).length === 0)) (errors.levels ??= []).push(say(loc, 'required', A))
      else if (!isArr) (errors.levels ??= []).push(say(loc, 'array', A))
      else if (Object.keys(levels).length > 500) (errors.levels ??= []).push(say(loc, 'max.array', A, { max: 500 }))
      if (isArr) {
        for (const [k, v] of Object.entries(levels as Record<string, any>)) {
          const key = `levels.${k}`
          if (v === null || v === undefined) { (errors[key] ??= []).push(say(loc, 'required', AE)); continue }
          if (typeof v !== 'string') (errors[key] ??= []).push(say(loc, 'string', AE))
          if (typeof v !== 'string' || !['none', ...LEVELS].includes(v)) (errors[key] ??= []).push(say(loc, 'in', AE))
        }
      }
      const back = ctx.request.header('referer') ?? session._previous?.url ?? laravelBase + '/'
      const redirect = () => ctx.response.redirect().status(302).toPath(back)
      const invalid = async (errs: Record<string, string[]>) => {
        if (json) return jsonOut(ctx, 422, { message: Object.values(errs)[0][0] + (Object.keys(errs).length > 1 ? ` (and ${Object.values(errs).flat().length - 1} more error${Object.values(errs).flat().length - 1 > 1 ? 's' : ''})` : ''), errors: errs })
        if (sid) await flash(sid, { errors: { default: { format: ':message', messages: errs } }, _old_input: raw })
        return redirect()
      }
      if (Object.keys(errors).length) {
        if (json && (Object.values(errors).flat().length > 1)) return notPorted(ctx, 'JSON validation summary with several errors (":count more errors" pluralisation)')
        return invalid(errors)
      }
      // mapWithKeys((int) $id => level)
      const wanted = new Map<number, string | null>()
      for (const [k, v] of Object.entries(levels as Record<string, string>)) wanted.set(Number.parseInt(k, 10) || 0, v === 'none' ? null : v)
      const ids = [...wanted.keys()]
      const staff = new Map<number, U>()
      const rows = ids.length ? (await db.query('select * from users where business_id = $1 and id = any($2::bigint[]) and deleted_at is null order by id', [user.business_id, ids])).rows : []
      for (const r of rows) staff.set(Number(r.id), r)
      let refusal: string | null = null
      if (ids.some((id) => !staff.has(id))) refusal = tr(locale, 'موظفٌ ليس في متجرك.')
      else if (wanted.has(Number(user.id))) refusal = tr(locale, 'لا يمكنك تعديل صلاحيات حسابك الخاص.')
      else if ([...staff.values()].some(isOwner)) refusal = tr(locale, 'صاحب النشاط يملك محادثات واتساب بدوره — لا تُعدَّل صلاحيته.')
      else {
        const above = [...staff.values()].find((u) => beyond(user, u).length > 0)
        if (above) refusal = tr(locale, 'حساب :name يفتح ما لا تفتحه — لا يُمسّ إلا ممّن يملكه.').replace(':name', above.name)
      }
      if (refusal !== null) return invalid({ levels: [refusal] })

      const client = await db.connect()
      let changed = 0
      try {
        await client.query('begin')
        for (const emp of staff.values()) {
          const before = emp.whatsapp_inbox || null
          const after = wanted.get(Number(emp.id)) ?? null
          if (before === after) continue
          await client.query(`update users set whatsapp_inbox = $2, updated_at = ${STAMP} where id = $1`, [emp.id, after])
          const lab = (l: string | null) => (l === 'reply' ? 'مشاهدة ورد' : l === 'view' ? 'مشاهدة فقط' : 'بدون صلاحية')
          const desc = `محادثات واتساب لـ«${emp.name}»: ${lab(before)} ← ${lab(after)}`
          await client.query(
            `insert into activity_logs (business_id, user_id, user_name, impersonator_id, impersonator_name, action, subject_type, subject_id, description, icon, color, ip, created_at, updated_at)
             values ($1,$2,$3,null,null,'updated',null,$4,$5,'pencil','info',$6,${STAMP},${STAMP})`, [user.business_id, user.id, user.name, emp.id, [...desc].slice(0, 255).join(''), ctx.request.ip()])
          changed++
        }
        await client.query('commit')
      } catch (e) { await client.query('rollback'); throw e } finally { client.release() }
      const toast = changed === 0
        ? { msg: tr(locale, 'لم يتغيّر شيء في صلاحيات محادثات واتساب'), type: 'info' }
        : { msg: tr(locale, 'حُدّثت صلاحيات محادثات واتساب لـ:n موظف').replace(':n', String(changed)), type: 'success' }
      if (json) return ctx.response.status(302).header('location', back).send('')
      if (sid) await flash(sid, { toast })
      return redirect()
    } catch (e) {
      if (e instanceof NotPorted || e instanceof PlanNotPorted) return notPorted(ctx, (e as Error).message)
      throw e
    }
  }
}
