/**
 * C4 — قسمُ «النسخ الاحتياطيّ» من صفحة الإعدادات: BackupController::panel وBusinessArchiveController::panel. قراءةٌ وحدها.
 * الملفّاتُ والفتراتُ وحجبُ الأوراق من خدمات C10 (shell/)؛ وما هو غيرُ مصدَّرٍ منها مذكورٌ في PROGRESS-C4 §7.
 */
import { statSync } from 'node:fs'
import { DateTime } from 'luxon'
import { diskPath } from '../console/support/files.js'
import type { Locale } from '../reports/php.js'
import { periodKey, periodLabel, periodOf, zipEntry, type Period } from '../shell/archives.js'
import { latestBackup } from '../shell/backup_service.js'
import { platform } from '../shell/config.js'
import { S } from '../shell/constants.js'
import { onDisk, readDisk } from '../shell/download.js'
import { NotPorted } from '../t3/sale.js'
import { toInt } from '../core/validation/php.js'
import { C } from './constants.js'
import type { Ctx } from './http.js'
import * as P from './permissions.js'
import { all, column } from './rows.js'
import { readSetting } from './settings.js'

type Type = Period['type']
const { SHOWN, OFFERED, RETENTION, FREQUENCIES, FREQUENCY, FREQUENCY_DEFAULT, DISKS } = C.BACKUP
/** ‎Policy::flag‎: الفارغُ كالغائب */
async function flag(key: string, dflt: boolean): Promise<boolean> {
  const value = await platform(key)
  return value === null || value === ''
    ? dflt
    : /^[ \t\n\r\v\f]*(1|true|on|yes)[ \t\n\r\v\f]*$/i.test(value)
}
async function retention(key: string, dflt: number): Promise<number> {
  const value = await platform(key)
  return value === null || value === '' ? dflt : Math.max(0, Number(toInt(value)))
}

// ───── النسخ ─────
export async function backups(c: Ctx) {
  const frequency = await readSetting(c.bid, FREQUENCY)
  const remote = ((await platform('archive_remote_disk')) ?? '').trim()
  const latest = latestBackup(c.bid)
  return {
    frequency: (FREQUENCIES as string[]).includes(frequency!) ? frequency : FREQUENCY_DEFAULT,
    frequencies: FREQUENCIES,
    offsite_enabled:
      !['', 'local', 'public'].includes(remote) &&
      (DISKS as string[]).includes(remote) &&
      (await flag('backup_remote_enabled', false)),
    can_restore: P.isOwner(c.user),
    can_download: P.may(c.user, C.PERMISSIONS.BUSINESS_EXPORT),
    latest: latest && {
      name: latest.name,
      created_at: writtenAt(latest.name),
      bytes: statSync(diskPath('private', latest.path)).size,
      offsite: offsite(c.bid, latest.path),
      compressed: latest.compressed,
    },
  }
}
/** لحظةُ الكتابة من اسم الملفّ: ‎…-2026-12-24-061722.json.gz‎ */
const writtenAt = (name: string): string =>
  name.replace(/^.*?-(\d{4}-\d{2}-\d{2})-(\d{2})(\d{2})\d{2}\.json.*$/, '$1 $2:$3')
/** أبلغت القرصَ البعيد؟ null حين لا يُعرف: ملفُّ الحال يصف نسخةً أخرى */
function offsite(bid: number, path: string): boolean | null {
  try {
    const known = JSON.parse(readDisk(`backups/state/${bid}.json`).toString('utf8'))?.backup
    return known?.path === path ? Boolean(known.offsite ?? false) : null
  } catch {
    return null
  }
}

// ───── الأرشيف ─────
const { STATUS, GATED, FILES } = S.ARCHIVE
export async function archives(c: Ctx) {
  const enabled = await flag('archive_enabled', true)
  const weekly = enabled && (await flag('archive_weekly_enabled', true))
  const may = P.may(c.user, C.PERMISSIONS.BUSINESS_EXPORT)
  return {
    enabled,
    weekly_enabled: weekly,
    may_generate: (await flag('archive_manual_enabled', true)) && may,
    may_download: may,
    retention_months: await retention('archive_retention_months', RETENTION.monthly),
    retention_weeks: await retention('archive_weekly_retention_weeks', RETENTION.weekly),
    monthly: await rows(c, 'monthly'),
    weekly: weekly ? await rows(c, 'weekly') : [],
    offer_monthly: await offered(c, 'monthly'),
    offer_weekly: weekly ? await offered(c, 'weekly') : [],
  }
}
async function rows(c: Ctx, type: Type) {
  const found = await all(
    `select *, period_start::text as from_day, to_char(coalesce(completed_at, created_at), 'YYYY-MM-DD') as day,
            coalesce(expires_at < now() at time zone '${C.APP_TZ}', false) as gone
       from business_archives where business_id = $1 and archive_type = $2 order by period_start desc limit $3`,
    [c.bid, type, SHOWN[type]]
  )
  return found.map((a) => {
    const period = periodOf(type, a.from_day)
    const ready = a.status === STATUS.READY && a.storage_path !== null && !a.gone
    const why = ready ? withheld(c, a) : null
    return {
      id: Number(a.id),
      period: periodKey(period),
      label: periodLabel(c.locale as Locale, period),
      status: a.status,
      created_at: a.day,
      size_mb: Number(a.file_size) ? Math.round((Number(a.file_size) / 1048576) * 10) / 10 : null,
      downloadable: ready && why === null,
      withheld: why,
      failure_reason: a.failure_reason,
    }
  })
}
/** ‎BusinessArchive::withheldFrom‎: في الملفّ ورقةٌ لا يقرؤها هذا المستخدم */
function withheld(c: Ctx, a: Record<string, any>): string | null {
  const gated = GATED as Record<string, string>
  const lacking = Object.keys(gated).filter((sheet) => !P.may(c.user, gated[sheet]))
  if (!lacking.length) return null
  if ((a.storage_disk ?? 'local') !== 'local')
    throw new NotPorted(`archive disk «${a.storage_disk}»`)
  const sheet = sheets(a.storage_path).find((s) => lacking.includes(s))
  if (sheet === undefined) return null
  return c.t('يحوي :sheet — يُنزّله من يملك «:action».', {
    sheet: c.t((FILES as Record<string, string>)[sheet] ?? sheet),
    action: P.actionLabels(c.locale)[gated[sheet]] ?? gated[sheet],
  })
}
function sheets(path: string): string[] {
  if (!onDisk(path)) return []
  try {
    const manifest = JSON.parse(String(zipEntry(readDisk(path), 'manifest.json')))
    return Object.keys(manifest?.sections ?? {})
  } catch {
    return []
  }
}
/** الفتراتُ المنتهية التي لا أرشيفَ لها بعد */
async function offered(c: Ctx, type: Type) {
  const taken = new Set(
    await column(
      'select period_start::text from business_archives where business_id = $1 and archive_type = $2',
      [c.bid, type]
    )
  )
  const step = type === 'weekly' ? { weeks: 1 } : { months: 1 }
  const now = periodOf(type, DateTime.now().setZone(C.APP_TZ).toISODate()!)
  return Array.from({ length: OFFERED[type] }, (_, i) => {
    let { start } = now
    for (let n = 0; n <= i; n++) start = start.minus(step)
    return { value: start.toISODate()!, label: periodLabel(c.locale as Locale, { type, start }) }
  }).filter(({ value }) => !taken.has(value))
}
