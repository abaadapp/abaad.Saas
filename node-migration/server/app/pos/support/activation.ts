/** C5 — TillActivation: ربطُ المتصفّح بصندوق — جديدٍ، أو يحلّ محلّ قائم، أو الصندوقِ نفسِه بعد إلغائه */
import { ValidationException } from '../../core/validation/index.js'
import { stamp } from '../../console/clock.js'
import * as P from '../../settings/permissions.js'
import type { Ctx } from '../http.js'
import { C } from '../constants.js'
import { release } from './print_jobs.js'
import { bindCookie, deviceRow, hashEquals, newToken, previousDevice, sha256, type Device } from './terminal.js'
import type { Work } from './work.js'

export type Branch = { id: number; name: string }
export type Choice = { mode?: string | null; replaces?: number | null; version?: string | null; confirm_active?: boolean }
export const version = (d: Pick<Device, 'token_hash' | 'status' | 'branch_id'>) => sha256(`till-version|${d.token_hash}|${d.status}|${d.branch_id}`).slice(0, 16)
export const mayReplace = (u: P.User) => P.allows(u, 'settings')
export const mayActivate = async (x: Work, u: P.User, bid: number): Promise<boolean> =>
  P.allows(u, 'settings') || (P.allows(u, 'pos') && Number((await x.one('select count(*) as n from branches where business_id = $1 and deleted_at is null', [bid]))!.n) === 1)
/** الصندوقُ الذي عليه طابعةٌ في الفرع */
const printerHolder = (x: Work, bid: number, branchId: number) =>
  x.one(`select name from pos_devices d where business_id = $1 and branch_id = $2 and exists (select 1 from pos_peripherals p where p.pos_device_id = d.id and p.type = $3 and p.active = true) order by id limit 1`, [bid, branchId, C.PRINTER])
export const newNeedsSettings = async (x: Work, bid: number, branchId: number, u: P.User) => !mayReplace(u) && (await printerHolder(x, bid, branchId)) !== null
const refuse = (c: Ctx, key: string, text: string, vars?: Record<string, unknown>) => ValidationException.withMessages({ [key]: c.t(text, vars) }, c.locale)

async function guardNew(x: Work, c: Ctx, branch: Branch) {
  if (!(await newNeedsSettings(x, c.bid, branch.id, c.user))) return
  throw refuse(c, 'mode', 'في هذا الفرع صندوق «:name» عليه طابعة. إن كان هذا الجهاز بديله فاطلب من المدير تفعيله بخيار «يحلّ محلّ» ذلك الصندوق ليعمل بطابعته، وإن كان صندوقًا إضافيًّا فالمدير يفعّله.', {
    name: (await printerHolder(x, c.bid, branch.id))?.name ?? '—',
  })
}
const branchName = async (x: Work, id: number | null): Promise<string> => (await x.one('select name from branches where id = $1 and deleted_at is null', [id]))?.name ?? '—'

/** PosTerminal::activate — الرمزُ الخامّ في الكعكة وحدها، وبصمتُه في الصفّ */
async function bind(x: Work, c: Ctx, branch: Branch, name: string, target: Device | null): Promise<Device> {
  const raw = newToken()
  const now = stamp()
  const columns = { business_id: c.bid, branch_id: branch.id, name, token_hash: sha256(raw), status: C.DEVICE_ACTIVE, activated_by: c.user.id, activated_at: now, last_seen_at: now }
  let row
  if (target) {
    row = (await x.one('select * from pos_devices where id = $1', [target.id]))!
    await x.update('pos_devices', row, columns, { activated_at: 'datetime', last_seen_at: 'datetime' })
    await release(x, deviceRow(row))
  } else row = await x.insert('pos_devices', columns)
  bindCookie(c.http, Number(row.id), raw)
  return deviceRow(row)
}
export function run(x: Work, c: Ctx, branch: Branch, name: string, choice: Choice): Promise<{ device: Device; replaced: string | null }> {
  if (Object.hasOwn(c.session, 'impersonator_id'))
    throw refuse(c, 'branch_id', 'لا يُفعَّل جهاز نقطة بيع أثناء الدعم — هذا المتصفّح متصفّحك لا صندوق المتجر.')
  return x.tx(async () => {
    if (choice.mode === C.ACTIVATION.REPLACE) return replace(x, c, branch, name, choice)
    if (choice.mode === C.ACTIVATION.NEW) {
      await guardNew(x, c, branch)
      return { device: await bind(x, c, branch, name, null), replaced: null }
    }
    return sameBrowser(x, c, branch, name)
  })
}
async function replace(x: Work, c: Ctx, branch: Branch, name: string, choice: Choice) {
  if (!mayReplace(c.user)) throw refuse(c, 'replaces', 'استبدال صندوق قائم يحتاج صلاحية الإعدادات — اطلبه من المدير.')
  const row = await x.one('select * from pos_devices where business_id = $1 and id = $2 for update', [c.bid, Math.trunc(Number(choice.replaces ?? 0))])
  if (!row) throw refuse(c, 'replaces', 'هذا الصندوق غير متاح.')
  const target = deviceRow(row)
  if (target.branch_id !== branch.id) throw refuse(c, 'branch_id', 'الاستبدال يُبقي الصندوق في فرعه («:branch»). لنقله إلى فرع آخر عدّله من الإعدادات أوّلًا ثم فعّله.', { branch: await branchName(x, target.branch_id) })
  if (!hashEquals(version(target), String(choice.version ?? ''))) throw refuse(c, 'replaces', 'تغيّر هذا الصندوق منذ فتحت الشاشة — فُعّل أو أُلغي من مكان آخر. حدّث الصفحة وتحقّق قبل الاستبدال.')
  if (target.status === C.DEVICE_ACTIVE && !choice.confirm_active) throw refuse(c, 'confirm_active', 'هذا الصندوق مفعَّل الآن على جهاز آخر — أكّد أنك تريد إيقافه هناك وتشغيله هنا.')
  return { device: await bind(x, c, branch, name, target), replaced: target.name }
}
async function sameBrowser(x: Work, c: Ctx, branch: Branch, name: string) {
  const previous = await previousDevice(c.cookies, c.bid, { query: (s, p) => x.exec(s, p).then((r) => ({ rows: r.rows, rowCount: r.count })) }, true)
  if (previous?.status === C.DEVICE_ACTIVE) throw refuse(c, 'replaces', 'هذا المتصفّح كان صندوق «:name»، وهو مفعَّل الآن على جهاز آخر. اختر «صندوق جديد» أو «يحلّ محلّه».', { name: previous.name })
  if (previous && previous.branch_id !== branch.id)
    throw refuse(c, 'branch_id', 'هذا المتصفّح كان صندوق «:name» في فرع «:branch». اختر «صندوق جديد» لهذا الفرع، أو انقل ذلك الصندوق من الإعدادات أوّلًا.', { name: previous.name, branch: await branchName(x, previous.branch_id) })
  if (!previous) await guardNew(x, c, branch)
  return { device: await bind(x, c, branch, name, previous), replaced: null }
}
