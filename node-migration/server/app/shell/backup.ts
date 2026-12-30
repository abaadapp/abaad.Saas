/** C10 — BackupController: تصديرُ بيانات المتجر، وتكرارُ النسخ، وإنشاءُ نسخةٍ وتنزيلُها، والاستعادةُ (محوٌ ثمّ إدراجٌ في معاملةٍ واحدة) */
import { pruneVatReturns } from '../finance/support/vat_returns.js'
import type { PoolClient } from 'pg'
import * as rules from '../core/validation/generated/backup_controller.js'
import { ValidationException } from '../core/validation/index.js'
import { NOW, randomToken } from '../settings/activity.js'
import { hashPassword } from '../settings/password.js'
import * as P from '../settings/permissions.js'
import { scalar, transaction } from '../settings/rows.js'
import { db } from '../t4/env.js'
import {
  backupJson,
  backupName,
  BackupDecryptionFailed,
  BackupTooLarge,
  latestBackup,
  readBackup,
  readStored,
  storeBackup,
  type Backup,
} from './backup_service.js'
import { decryptBackup } from './backup_cipher.js'
import { S } from './constants.js'
import { phpJson } from '../t5/php.js'
import { attachment, readDisk } from './download.js'
import { permissionList } from './permission_list.js'
import {
  assertParents,
  assertReferences,
  cleanRow,
  columnsIn,
  filled,
  owned,
  ownedNow,
  rawRows,
  RestoreCrossesTenant,
  tablesNow,
  COMING,
} from './tenant_tables.js'
import { revokeTickets } from './till.js'
import { abort, type Handler, type Reply, type Web } from './web.js'

type Row = Record<string, any>
const { FIELDS, VERSION } = S.BACKUP
const { DEFERRED, USER_FIELDS, PLATFORM_ROLE } = S.TENANT
const toast = (msg: string, type = 'danger'): Reply => ({ back: true, toast: { msg, type } })
const report = (w: Web, e: unknown) => w.http.logger.error({ err: e }, 'backup')
const quoted = (name: string) => `attachment; filename="${name}"`

export const download: Handler = async (w) => {
  await w.log('backup', 'صدّر نسخة احتياطية للمتجر')
  return {
    raw: await backupJson(w.bid),
    headers: {
      'content-type': 'application/json; charset=UTF-8',
      'content-disposition': quoted(backupName(w.bid)),
    },
  }
}
export const frequency: Handler = async (w) => {
  const { frequency: value } = await w.request.validateSet(rules.frequency())
  const key = [w.bid, S.BACKUP.FREQUENCY]
  const id = await scalar('select id from settings where business_id = $1 and key = $2 limit 1', key)
  if (id === null)
    await db.query(
      `insert into settings (business_id, key, value, created_at, updated_at) values ($1, $2, $3, ${NOW}, ${NOW})`,
      [...key, value]
    )
  else
    await db.query(
      `update settings set value = $2, updated_at = ${NOW} where id = $1 and value is distinct from $2`,
      [id, value]
    )
  w.wrote()
  await w.log('backup', `غيّر تكرار النسخ الاحتياطي التلقائي إلى: ${value}`)
  return toast(w.t('حُفظ تكرار النسخ الاحتياطي'), 'success')
}
export const create: Handler = async (w) => {
  try {
    const { name } = await storeBackup(w.bid)
    await w.log('backup', `أنشأ نسخة احتياطية على الخادم: ${name}`)
    return toast(w.t('أُنشئت النسخة الاحتياطية وتُحقّق منها'), 'success')
  } catch (e) {
    report(w, e)
    return toast(w.t('تعذّر إنشاء النسخة الاحتياطية — لم يُحفظ شيء.'))
  }
}
const NONE = 'لا توجد نسخة احتياطية محفوظة بعد'
export const downloadLatest: Handler = async (w) => {
  const latest = latestBackup(w.bid)
  if (!latest) return toast(w.t(NONE))
  await w.log('backup', `نزّل آخر نسخة احتياطية: ${latest.name}`)
  const bytes = readDisk(latest.path)
  if (!latest.encrypted) {
    const type = latest.compressed ? 'application/gzip' : 'application/json; charset=UTF-8'
    return attachment(bytes, type, latest.name)
  }
  try {
    return {
      raw: decryptBackup(bytes),
      headers: {
        'content-type': 'application/gzip',
        'content-disposition': quoted(latest.name.replace(/\.enc$/, '')),
      },
    }
  } catch (e) {
    if (!(e instanceof BackupDecryptionFailed)) throw e
    report(w, e)
    return toast(w.t('تعذّر فكّ تشفير النسخة — لم يُنزَّل شيء.'))
  }
}

// ───── الاستعادة ─────
const ownerOnly = (w: Web) => {
  if (!P.isOwner(w.user!)) abort(403, w.t('استعادة النسخ الاحتياطية لصاحب النشاط وحده.'))
}
export const restoreLatest: Handler = async (w) => {
  ownerOnly(w)
  await w.request.validateSet(rules.restoreLatest())
  const latest = latestBackup(w.bid)
  if (!latest) return toast(w.t(NONE))
  const data = readOrRefuse(w, () => readStored(latest.path))
  return guardedRestore(w, data, `استعاد آخر نسخة احتياطية (${latest.name})`)
}
export const restore: Handler = async (w) => {
  ownerOnly(w)
  await w.request.validateSet(rules.restore())
  const data = readOrRefuse(w, () => readBackup(w.request.file('backup')!.bytes()))
  return guardedRestore(w, data, 'استعاد بيانات المتجر من نسخة احتياطية')
}
function readOrRefuse(w: Web, read: () => Backup | null): Backup | null {
  const refuse = (text: string) =>
    ValidationException.withMessages({ backup: w.t(text) }, w.locale)
  try {
    return read()
  } catch (e) {
    if (e instanceof BackupTooLarge)
      throw refuse('النسخة بعد فكّ ضغطها أكبر من 50 ميجابايت — لا تُستعاد من هنا.')
    if (!(e instanceof BackupDecryptionFailed)) throw e
    report(w, e)
    throw refuse(
      'تعذّر فكّ تشفير النسخة — مفتاحُ التشفير مفقودٌ أو لا يطابقها أو الملفُّ مُبدَّل. لم يتغيّر شيء.'
    )
  }
}
const int = (v: unknown) => Math.trunc(Number(v)) || 0
function refusal(data: Backup | null, bid: number): string | null {
  const meta = data?.meta
  if (meta?.app !== 'AbadPOS') return 'ملف النسخة الاحتياطية غير صالح'
  if (int(meta.version) < VERSION)
    return 'هذه نسخةٌ بصيغةٍ قديمة لا تحمل كلّ جداول المتجر — استعادتُها تمحو ما لا تُعيد. خُذ نسخةً جديدة واستعِد منها.'
  return int(meta.business_id) === bid ? null : 'هذه نسخةُ متجرٍ آخر — لا تُستعاد في متجرك.'
}
/** نسخةُ أمانٍ لحال المتجر أوّلًا؛ فإن لم تُكتب لم يبدأ شيء */
async function guardedRestore(w: Web, data: Backup | null, what: string): Promise<Reply> {
  const refused = refusal(data, w.bid)
  if (refused) return toast(w.t(refused))
  let safety
  try {
    safety = await storeBackup(w.bid, 'safety')
  } catch (e) {
    report(w, e)
    return toast(
      w.t('تعذّر أخذ نسخة أمان لحال متجرك الآن — فلم تبدأ الاستعادة، ولم يتغيّر شيء.')
    )
  }
  try {
    await transaction((tx) => apply(tx, data!, w.bid, w.user!.id))
  } catch (e) {
    if (!(e instanceof RestoreCrossesTenant)) throw e
    report(w, e)
    return toast(w.t('هذه النسخة تُشير إلى بياناتٍ ليست لمتجرك — لم تُستعد، ولم يتغيّر شيء.'))
  }
  w.wrote()
  await w.log('restore', `${what} بعد نسخة أمان: ${safety.name}`)
  return toast(w.t('تمت استعادة البيانات بنجاح'), 'success')
}
async function apply(tx: PoolClient, data: Backup, bid: number, me: number): Promise<void> {
  const mine = await ownedNow(tx, bid)
  const tables = (await tablesNow(tx)).filter((t) => t !== 'users')
  // جدولٌ لا تعرفه النسخةُ أصلًا (أُخذت بنظامٍ أقدم): لا يُمحى بما ليس فيها
  const unknown = tables.filter((t) => COMING.includes(t) && !Object.hasOwn(data, t))
  for (const table of [...tables].reverse().filter((t) => !unknown.includes(t)))
    await tx.query(`delete from "${table}" where ${owned(table)}`, [bid])
  await restoreBusiness(tx, data.business, bid, mine.paths)
  await insertAll(tx, data, tables, bid, mine)
  if (unknown.includes('vat_returns')) await pruneVatReturns((sql, v) => tx.query(sql, v), bid)
  await restoreUsers(tx, Object.values(data.users ?? []), bid, me, mine.paths)
  await assertReferences(tx, bid)
}
async function restoreBusiness(tx: PoolClient, given: any, bid: number, paths: Set<string>) {
  if (given === null || typeof given !== 'object') return
  const fields = FIELDS.filter((f) => Object.hasOwn(given, f)).filter(
    (f) => f !== 'logo' || !filled(given.logo) || paths.has(String(given.logo))
  )
  if (!fields.length) return
  await tx.query(
    `update businesses set ${fields.map((f, i) => `"${f}" = $${i + 2}`).join(', ')}, updated_at = ${NOW} where id = $1`,
    [bid, ...fields.map((f) => scalarValue(given[f]))]
  )
}
/** ما يُكتب في عمود: قيمةٌ مفردة. ومصفوفةٌ من ملفٍّ عُبث به تُسقط الاستعادةَ كلَّها */
function scalarValue(v: unknown): unknown {
  if (v !== null && typeof v === 'object') throw new Error('backup: nested value')
  return v ?? null
}
const COLUMNS =
  "select table_name as t, column_name as c from information_schema.columns where table_schema = 'public'"
async function insertAll(
  tx: PoolClient,
  data: Backup,
  tables: string[],
  bid: number,
  mine: Parameters<typeof cleanRow>[2]
): Promise<void> {
  const known = new Map<string, Set<string>>()
  for (const { t, c } of (await tx.query(COLUMNS)).rows)
    known.set(t, (known.get(t) ?? new Set()).add(c))
  const later: [table: string, id: unknown, column: string, value: unknown][] = []
  for (const table of tables) {
    const columns = known.get(table)!
    const clean: Row[] = []
    for (const given of Object.values((data[table] ?? []) as Row[])) {
      if (given === null || typeof given !== 'object') continue
      const kept = Object.fromEntries(Object.entries(given).filter(([k]) => columns.has(k)))
      if (columns.has('business_id')) kept.business_id = bid
      const row = cleanRow(table, kept, mine)
      if (!row) continue
      // مرجعٌ إلى جدولٍ يُدرَج بعده: يُكتب في الآخر
      for (const c of columnsIn(DEFERRED, table))
        if (filled(row[c])) {
          later.push([table, row.id, c, row[c]])
          row[c] = null
        }
      clean.push(row)
    }
    await assertParents(tx, table, clean, bid)
    for (let at = 0; at < clean.length; at += 500)
      await insertChunk(tx, table, clean.slice(at, at + 500))
  }
  for (const [table, id, column, value] of later)
    await tx.query(`update "${table}" set "${column}" = $2 where id = $1`, [id, value])
}
async function insertChunk(tx: PoolClient, table: string, rows: Row[]): Promise<void> {
  const keys = Object.keys(rows[0]).sort()
  if (rows.some((r) => Object.keys(r).length !== keys.length || keys.some((k) => !(k in r))))
    throw new Error(`backup: ${table} rows differ in shape`)
  // حدُّ PostgreSQL: ‏65535 معاملًا في الجملة
  const size = Math.max(1, Math.floor(60000 / keys.length))
  for (let at = 0; at < rows.length; at += size) {
    const part = rows.slice(at, at + size)
    const values = part.map(
      (_, i) => `(${keys.map((_k, j) => `$${i * keys.length + j + 1}`).join(', ')})`
    )
    await tx.query(
      `insert into "${table}" (${keys.map((k) => `"${k}"`).join(', ')}) values ${values.join(', ')}`,
      part.flatMap((r) => keys.map((k) => scalarValue(r[k])))
    )
  }
}
/** الحساباتُ لا تُمحى: تُحدَّث بحقولٍ آمنة، ومن غاب يُنشأ بكلمةٍ عشوائيّة. ولا يُمسّ الداخلُ ولا حسابُ متجرٍ آخر ولا يُمنح دورُ المنصّة */
async function restoreUsers(
  tx: PoolClient,
  rows: Row[],
  bid: number,
  me: number,
  paths: Set<string>
): Promise<void> {
  for (const row of rows) {
    if (row === null || typeof row !== 'object' || !row.email || row.email === '0') continue
    const email = String(row.email)
    const [old] = await rawRows(tx, 'select * from users where email = $1 limit 1', [email])
    if (old && old.business_id !== bid) continue
    const fields = Object.fromEntries(
      USER_FIELDS.filter((f) => Object.hasOwn(row, f)).map((f) => [f, f === 'permissions' ? null : scalarValue(row[f])])
    )
    if (fields.role === PLATFORM_ROLE) delete fields.role
    if (filled(fields.avatar) && !paths.has(String(fields.avatar))) fields.avatar = null
    if ('permissions' in fields) {
      const list = permissionList(row.permissions)
      fields.permissions = list && phpJson(list)
    }
    if (!old) {
      const made: Row = {
        ...fields,
        email,
        business_id: bid,
        role: fields.role ?? 'cashier',
        password: await hashPassword(randomToken(40)),
      }
      const keys = Object.keys(made)
      await tx.query(
        `insert into users (${keys.join(', ')}, created_at, updated_at) values (${keys.map((_, i) => `$${i + 1}`).join(', ')}, ${NOW}, ${NOW})`,
        Object.values(made)
      )
      continue
    }
    if (old.id === me) continue
    const set = Object.entries(fields).filter(([k, v]) => String(v) !== String(old[k]))
    if (!set.length) continue
    await tx.query(
      `update users set ${set.map(([k], i) => `${k} = $${i + 2}`).join(', ')}, updated_at = ${NOW} where id = $1`,
      [old.id, ...set.map(([, v]) => v)]
    )
    const changed = new Set(set.map(([k]) => k))
    const off = old.status === 'نشط' && changed.has('status')
    if (off || changed.has('role') || changed.has('permissions'))
      await revokeTickets(old.id, off ? 'disabled' : 'permissions', tx)
  }
}
