/** C13 — ‎backup:run‎: نسخةُ كلّ متجرٍ حلّ موعدُها، ثمّ كنسُ ما جاوز مدّتَه عدا أحدثِ نسخةٍ لكلّ متجر. الكتابةُ والتحقّقُ عند C10 (shell/backup_service.ts) */
import { existsSync, readdirSync, rmSync, statSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { latestBackup, storeBackup, type Kind } from '../../shell/backup_service.js'
import { DateTime, APP_TZ, now, parse } from '../clock.js'
import { type Ctx } from '../ctx.js'
import { command, FAILED, OK } from '../define.js'
import { diskPath } from '../support/files.js'

const DIR = 'backups', DAY = /^\d{4}-\d{2}-\d{2}$/, NAME = /^abadpos-(backup|safety)-(\d+)-(\d{4}-\d{2}-\d{2}-\d{6})\.json(\.gz(\.enc)?)?$/
const FREQUENCIES = ['daily', 'weekly', 'monthly', 'manual']

export async function frequency(x: Ctx, bid: number): Promise<string> {
  const v = (await x.one(`select value from settings where business_id = $1 and key = 'backup_frequency' limit 1`, [bid]))?.value
  return FREQUENCIES.includes(v) ? v : 'daily'
}
/** BackupService::due */
async function due(x: Ctx, bid: number): Promise<boolean> {
  const f = await frequency(x, bid)
  if (f === 'manual') return false
  if (f === 'daily') return true
  const last = latestBackup(bid)
  if (last === null) return true
  const m = NAME.exec(last.name)![3], day = parse(m.slice(0, 10)).startOf('day'), today = now().startOf('day')
  return day <= (f === 'weekly' ? today.minus({ days: 7 }) : today.minus({ months: 1 }))
}
const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(resolve(dir, e.name)) : [resolve(dir, e.name)]))
/** أحدثُ نسخةٍ لكلّ متجرٍ ونوع لا تُكنس ولو قدمت (protectedPaths) */
function prune(keepDays: number): number {
  const root = diskPath('private', DIR), cutoff = now().minus({ days: keepDays }).startOf('day')
  if (!existsSync(root)) return 0
  const days = readdirSync(root).filter((d) => DAY.test(d) && statSync(resolve(root, d)).isDirectory()).sort()
  const best = new Map<string, { stamp: string; file: string }>()
  for (const d of days) for (const name of readdirSync(resolve(root, d)).sort()) {
    const m = NAME.exec(name), key = m && `${m[2]}:${m[1] as Kind}`
    if (m && (!best.has(key!) || m[3] > best.get(key!)!.stamp)) best.set(key!, { stamp: m[3], file: resolve(root, d, name) })
  }
  const kept = new Set([...best.values()].map((b) => b.file))
  let gone = 0
  for (const d of days) {
    const at = DateTime.fromISO(d, { zone: APP_TZ })
    if (!at.isValid || at >= cutoff) continue
    let held = false
    for (const f of files(resolve(root, d))) if (kept.has(f)) held = true; else rmSync(f)
    if (!held) { rmSync(resolve(root, d), { recursive: true, force: true }); gone++ }
  }
  return gone
}

export default command({
  name: 'backup:run',
  description: 'إنشاء نسخة احتياطية مضغوطة (.json.gz) لبيانات المتاجر التي حان موعدها — مع التحقّق منها',
  options: [{ name: 'business', value: true, description: 'معرّف متجر محدّد (اختياري)' }, { name: 'keep', value: true, description: 'كم يومًا تُحفظ النسخ قبل حذفها' }, { name: 'force', description: 'انسخ كلّ متجرٍ الآن ولو لم يحن موعدُه بحسب تكراره' }],
  async run(x, input) {
    const id = input.value('business'), keep = Math.trunc(Number(input.value('keep') ?? 14)) || 0
    const shops = id && id !== '0' ? await x.q('select id, name from businesses where id = $1', [id]) : await x.q('select id, name from businesses')
    if (!shops.length) { x.warn(x.__('لا توجد متاجر للنسخ.')); return OK }
    let done = 0, skipped = 0
    const failed: Record<string, string> = {}
    for (const b of shops) {
      if (!input.flag('force') && !(await due(x, b.id))) { skipped++; x.line(`  · ${b.name} — ${await frequency(x, b.id)}`); continue }
      try { x.line(`  ✓ ${b.name} → ${(await storeBackup(b.id)).path}`); done++ } catch (e: any) { failed[b.id] = `${b.name}: ${e.message}`; x.line(`  ✗ ${b.name} — ${e.message}`) }
    }
    const pruned = prune(Math.max(1, keep)), stampFile = diskPath('private', DIR + '/last-run.json')
    // القرصُ البعيد لا ناقلَ له في Node (backup_service.ts يسجّل ذلك): لا يُكتب أنّ نسخةً خرجت إليه
    mkdirSync(dirname(stampFile), { recursive: true })
    writeFileSync(stampFile, JSON.stringify({ finished_at: now().toFormat("yyyy-MM-dd'T'HH:mm:ssZZ"), businesses: shops.length, written: done, skipped, failed: Object.keys(failed).length ? failed : [], pruned_days: pruned, offsite_disk: null, offsite_copied: 0 }, null, 4).replace(/\//g, '\\/'))
    x.newLine()
    x.info(x.__('تم إنشاء :count نسخة احتياطية في :path', { count: done, path: diskPath('private', `${DIR}/${now().toFormat('yyyy-MM-dd')}`) }))
    if (pruned) x.line('  ' + x.__('حُذفت :n مجلّدات أقدم من :keep يومًا.', { n: pruned, keep }))
    if (Object.keys(failed).length) { x.error(x.__('فشل :n متجرًا — راجع الأسباب أعلاه.', { n: Object.keys(failed).length })); return FAILED }
    return OK
  },
})
