/** C10 — BackupService: نسخةُ المتجر (كلُّ جداوله) كتابةً وتحقّقًا وقراءةً، وأين تقع على القرص وما آخرُها */
import { existsSync, readdirSync, rmSync, statSync } from 'node:fs'
import { constants, gunzipSync, gzipSync } from 'node:zlib'
import { diskPath } from '../console/support/files.js'
import { appNow } from '../reports/context.js'
import { iso8601, his, ymd } from '../reports/php.js'
import type { Queryable } from '../settings/business.js'
import { avatarUrl } from '../settings/http.js'
import { db } from '../t4/env.js'
import {
  BackupDecryptionFailed,
  cipherEnabled,
  decryptBackup,
  encryptBackup,
  isEncrypted,
} from './backup_cipher.js'
import { platform } from './config.js'
import { S } from './constants.js'
import { onDisk, readDisk, writeDisk } from './download.js'
import { columnsIn, owned, rawRows, TABLES } from './tenant_tables.js'

export { BackupDecryptionFailed }
export class BackupTooLarge extends Error {}
export type Backup = Record<string, any>
export type Kind = 'backup' | 'safety'
const { VERSION, MAX_JSON_BYTES, FIELDS } = S.BACKUP
const DIR = 'backups'
const NAME = /^abadpos-(backup|safety)-(\d+)-(\d{4}-\d{2}-\d{2}-\d{6})\.json(\.gz(\.enc)?)?$/

/** ‎json_encode‎ بـUNESCAPED_UNICODE، ومنسَّقًا بأربع مسافات متى طُلب */
export function phpEncode(v: any, pretty: boolean, pad = ''): string {
  if (typeof v === 'string')
    return JSON.stringify(v)
      .replaceAll('/', '\\/')
      .replaceAll('\u2028', '\\u2028')
      .replaceAll('\u2029', '\\u2029')
  if (v === null || typeof v !== 'object') return JSON.stringify(v)
  const list = Array.isArray(v)
  const inner = pad + '    '
  const items = list
    ? v.map((x) => phpEncode(x, pretty, inner))
    : Object.entries(v).map(
        ([k, x]) => phpEncode(k, pretty) + (pretty ? ': ' : ':') + phpEncode(x, pretty, inner)
      )
  const [open, close] = list ? '[]' : '{}'
  if (!items.length) return open + close
  return pretty
    ? `${open}\n${inner}${items.join(`,\n${inner}`)}\n${pad}${close}`
    : open + items.join(',') + close
}
async function payload(bid: number, on: Queryable = db): Promise<Backup> {
  const [business] = await rawRows(
    on,
    `select ${FIELDS.map((f) => (f === 'identity_confirmed_at' ? `to_char(${f} - interval '4 hours', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as ${f}` : f)).join(', ')} from businesses where id = $1`,
    [bid]
  )
  const data: Backup = {
    meta: {
      app: 'AbadPOS',
      version: VERSION,
      business_id: bid,
      exported_at: iso8601(appNow()),
      tables: TABLES,
    },
    // الشعارُ برابطه لا بمساره: كما يقرؤه النموذج
    business: business && { ...business, logo: avatarUrl(business.logo) || null },
  }
  for (const table of TABLES) {
    const rows = await rawRows(on, `select * from "${table}" where ${owned(table)} order by id`, [bid])
    for (const secret of columnsIn(S.TENANT.SECRETS, table)) for (const r of rows) delete r[secret]
    data[table] = rows
  }
  return data
}
export const backupJson = async (bid: number): Promise<string> =>
  phpEncode(await payload(bid), true)

/** يفكّ التعمية ثمّ الضغطَ بسقفٍ على الناتج. ‏null لما ليس JSON */
export function readBackup(given: Buffer, max: number = MAX_JSON_BYTES): Backup | null {
  let bytes = given
  if (isEncrypted(bytes)) {
    if (bytes.length > max + 4096) throw new BackupTooLarge()
    bytes = decryptBackup(bytes)
  }
  if (bytes[0] === 0x1f && bytes[1] === 0x8b)
    try {
      bytes = gunzipSync(bytes, { maxOutputLength: max, finishFlush: constants.Z_SYNC_FLUSH })
    } catch (e: any) {
      if (e.code === 'ERR_BUFFER_TOO_LARGE') throw new BackupTooLarge()
      return null
    }
  if (bytes.length > max) throw new BackupTooLarge()
  try {
    const data = JSON.parse(bytes.toString('utf8'))
    return data !== null && typeof data === 'object' ? data : null
  } catch {
    return null
  }
}
export function backupName(bid: number, kind: Kind = 'backup', suffix = ''): string {
  const now = appNow()
  return `abadpos-${kind}-${bid}-${ymd(now)}-${his(now).replaceAll(':', '')}.json${suffix}`
}

// ───── القرص ─────
const stateFile = (bid: number) => `${DIR}/state/${bid}.json`
function state(bid: number): Record<string, any> {
  try {
    const v = JSON.parse(readDisk(stateFile(bid)).toString('utf8'))
    return v !== null && typeof v === 'object' ? v : {}
  } catch {
    return {}
  }
}
/** نسخةٌ إلى قرصٍ بعيد: ناقلُه غيرُ منقول، فيُسجَّل ويبقى «لم تخرج» كما يفعل Laravel حين يسقط */
async function copyOffsite(): Promise<boolean> {
  const disk = ((await platform('archive_remote_disk')) ?? '').trim()
  const on = /^\s*(1|true|on|yes)\s*$/i.test((await platform('backup_remote_enabled', '0'))!)
  if (on && disk !== '' && !['local', 'public'].includes(disk))
    console.error(JSON.stringify({ level: 'error', message: `backup disk not reachable: ${disk}` }))
  return false
}
/** صفوفُ المتجر وأعدادُها من لحظةٍ واحدة: البيعُ لا يقف أثناء النسخ، فلو عُدّت بعده لظُنّت النسخةُ ناقصةً ومُحيت */
async function takeAtOnce(bid: number): Promise<{ data: Backup; counts: Record<string, number> }> {
  const tx = await db.connect()
  try {
    await tx.query('begin isolation level repeatable read, read only')
    const data = await payload(bid, tx)
    const counts: Record<string, number> = {}
    for (const table of TABLES)
      counts[table] = (await tx.query(`select count(*)::int as n from "${table}" where ${owned(table)}`, [bid])).rows[0].n
    await tx.query('commit')
    return { data, counts }
  } catch (e) {
    await tx.query('rollback').catch(() => {})
    throw e
  } finally {
    tx.release()
  }
}
/** يكتب ثمّ يقرأ ما كتبه ويعدّ صفوفَ كلّ جدول؛ وما لا يطابق يُمحى ولا يُدّعى */
export async function storeBackup(bid: number, kind: Kind = 'backup') {
  const encrypted = cipherEnabled()
  const name = backupName(bid, kind, encrypted ? '.gz.enc' : '.gz')
  const path = `${DIR}/${ymd(appNow())}/${name}`
  try {
    const { data, counts } = await takeAtOnce(bid)
    const zipped = gzipSync(phpEncode(data, false), { level: 6 })
    writeDisk(path, encrypted ? encryptBackup(zipped) : zipped)
    await verify(path, bid, counts)
  } catch (e) {
    rmSync(diskPath('private', path), { force: true })
    throw e
  }
  const offsite = await copyOffsite()
  writeDisk(
    stateFile(bid),
    Buffer.from(phpEncode({ ...state(bid), [kind]: { path, offsite } }, false))
  )
  return { path, name }
}
async function verify(path: string, bid: number, counts: Record<string, number>): Promise<void> {
  const data = readBackup(readDisk(path), Number.MAX_SAFE_INTEGER)
  if (data?.meta?.business_id !== bid) throw new Error('الملف مكتوب لكنه لا يُقرأ.')
  for (const table of TABLES) {
    const expected = counts[table]
    if (data[table]?.length !== expected)
      throw new Error(`النسخة لا تطابق المتجر في ${table}: ${data[table]?.length} من ${expected}.`)
  }
}
export type Stored = { path: string; name: string; compressed: boolean; encrypted: boolean }
export function latestBackup(bid: number, kind: Kind = 'backup'): Stored | null {
  const root = diskPath('private', DIR)
  let best: (Stored & { stamp: string }) | null = null
  const days = existsSync(root) ? readdirSync(root).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)) : []
  for (const day of days.filter((d) => statSync(`${root}/${d}`).isDirectory()).sort())
    for (const name of readdirSync(`${root}/${day}`).sort()) {
      const m = NAME.exec(name)
      if (!m || m[1] !== kind || Number(m[2]) !== bid || (best && m[3] <= best.stamp)) continue
      const suffix = m[4] ?? ''
      best = {
        path: `${DIR}/${day}/${name}`,
        name,
        stamp: m[3],
        compressed: suffix !== '',
        encrypted: suffix === '.gz.enc',
      }
    }
  return best
}
export const readStored = (path: string): Backup | null =>
  onDisk(path) ? readBackup(readDisk(path)) : null
