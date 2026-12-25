import { existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { addDays, day, now, parse } from '../clock.js'
import { type Ctx, env, num } from '../ctx.js'
import { FAILED, OK, command } from '../define.js'
import { diskPath } from '../support/files.js'

const DIR = 'backups', STAMP = 'backups/last-run.json', DAY = /^\d{4}-\d{2}-\d{2}$/
const NAME = /^abadpos-(backup|safety)-(\d+)-(\d{4}-\d{2}-\d{2})-(\d{6})\.json(\.gz(\.enc)?)?$/
/** config('filesystems.disks') — قرصٌ بعيدٌ لا يُعرَّف فيه ليس قرصًا */
const REMOTE = ['s3', 'spaces']
type File = { path: string; bid: number; kind: string; stamp: string; day: string }

const folders = () => { const root = diskPath('private', DIR); return existsSync(root) ? readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort() : [] }
/** BackupService::scan */
function scan(): File[] {
  const out: File[] = []
  for (const d of folders()) if (DAY.test(d)) for (const f of readdirSync(diskPath('private', `${DIR}/${d}`)).sort()) { const m = NAME.exec(f); if (m && statSync(diskPath('private', `${DIR}/${d}/${f}`)).isFile()) out.push({ path: `${DIR}/${d}/${f}`, kind: m[1], bid: Number(m[2]), stamp: `${m[3]}-${m[4]}`, day: m[3] }) }
  return out
}
const newest = (list: File[]) => list.reduce<File | null>((b, f) => (b === null || f.stamp > b.stamp ? f : b), null)
async function frequency(x: Ctx, bid: number): Promise<string> {
  const v = (await x.one("select value from settings where business_id = $1 and key = 'backup_frequency' limit 1", [bid]))?.value
  return ['daily', 'weekly', 'monthly', 'manual'].includes(v) ? v : 'daily'
}
/** BackupService::due — بالأيّام لا بالساعات: نسخةُ الثانية وخمسٍ لا تؤجّل نسخةَ الثانية */
async function due(x: Ctx, bid: number): Promise<boolean> {
  const f = await frequency(x, bid)
  if (f === 'manual') return false
  if (f === 'daily') return true
  const last = newest(scan().filter((v) => v.bid === bid && v.kind === 'backup'))
  if (last === null) return true
  return parse(last.day) <= (f === 'weekly' ? addDays(now().startOf('day'), -7) : now().startOf('day').minus({ months: 1 }))
}
/** Policy::backupRemoteEnabled */
async function remote(x: Ctx): Promise<string | null> {
  const s = Object.fromEntries((await x.q("select key, value from settings where business_id is null and key in ('archive_remote_disk', 'backup_remote_enabled')")).map((r) => [r.key, r.value]))
  const disk = String(s.archive_remote_disk ?? '').trim()
  return disk !== '' && REMOTE.includes(disk) && /^\s*(1|true|on|yes)\s*$/i.test(s.backup_remote_enabled ?? '') ? disk : null
}
/** مجلّداتُ الأيّام الأقدم من المدّة، إلّا آخرَ نسخةٍ لكلّ متجرٍ ونوع */
function prune(days: number): number {
  const cutoff = addDays(now().startOf('day'), -days), best = new Map<string, File>(); let gone = 0
  for (const f of scan()) { const k = f.bid + ':' + f.kind, b = best.get(k); if (!b || f.stamp > b.stamp) best.set(k, f) }
  const keep = new Set([...best.values()].map((f) => f.path))
  for (const d of folders()) {
    if (!DAY.test(d)) continue
    let at; try { at = parse(d) } catch { continue }
    if (at >= cutoff) continue
    let held = false
    const walk = (dir: string) => { for (const f of readdirSync(diskPath('private', dir), { withFileTypes: true })) { const p = `${dir}/${f.name}`; if (f.isDirectory()) walk(p); else if (keep.has(p)) held = true; else rmSync(diskPath('private', p)) } }
    walk(`${DIR}/${d}`)
    if (!held) { rmSync(diskPath('private', `${DIR}/${d}`), { recursive: true, force: true }); gone++ }
  }
  return gone
}
/** BackupCipher: مفتاحٌ مضبوطٌ غيرُ صالح (أو هو APP_KEY) يُسقط النسخةَ بنصّ Laravel — وشيفرةُ C10 تُسقطها بنصٍّ أقصر */
function keyProblem(x: Ctx): string | null {
  const raw = env('BACKUP_ENCRYPTION_KEY') ?? ''
  if (raw === '') return null
  const bytes = (s: string) => { const b = s.replace(/^base64:/, '').replace(/\s+/g, ''); return /^[A-Za-z0-9+/]*={0,2}$/.test(b) ? Buffer.from(b, 'base64') : Buffer.alloc(0) }, key = bytes(raw)
  if (key.length !== 32) return x.__('مفتاح تشفير النسخ غير صالح — يجب أن يكون ٣٢ بايتًا بترميز base64.')
  return key.equals(bytes(env('APP_KEY') ?? '')) ? x.__('مفتاح تشفير النسخ هو APP_KEY نفسه — ولا بدّ من مفتاحٍ مستقلّ.') : null
}
/** json_encode(…, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT) لما في البصمة: المصفوفةُ الفارغة [] والمتاجرُ الساقطة كائنٌ بمعرّفاتها */
const pretty = (v: unknown) => JSON.stringify(v, null, 4).replace(/\//g, '\\/')

/** BackupRun — النسخةُ والتحقّقُ منها والتعميةُ شيفرةُ C10 (shell/backup_service.ts)، وهي نفسُها تحت زرّ «إنشاء نسخة الآن» */
export default command({
  name: 'backup:run',
  description: 'إنشاء نسخة احتياطية مضغوطة (.json.gz) لبيانات المتاجر التي حان موعدها — مع التحقّق منها',
  options: [{ name: 'business', value: true, description: 'معرّف متجر محدّد (اختياري)' }, { name: 'keep', value: true, description: 'كم يومًا تُحفظ النسخ قبل حذفها' }, { name: 'force', description: 'انسخ كلّ متجرٍ الآن ولو لم يحن موعدُه بحسب تكراره' }],
  async run(x, input) {
    const c10 = '../../shell/backup_service.js', { storeBackup } = await import(c10)
    const only = input.value('business'), keep = input.value('keep') === null ? 14 : Math.trunc(num(input.value('keep')))
    const all = only !== null && only !== '' && only !== '0' ? await x.q('select id, name from businesses where id = $1', [only]) : await x.q('select id, name from businesses')
    if (!all.length) { x.warn(x.__('لا توجد متاجر للنسخ.')); return OK }
    const disk = await remote(x), failed: [number, string][] = []; let done = 0, skipped = 0
    for (const b of all) {
      const bid = Number(b.id)
      if (!input.flag('force') && !(await due(x, bid))) { skipped++; x.line(`  · ${b.name} — ${await frequency(x, bid)}`); continue }
      try {
        const why = keyProblem(x); if (why) throw new Error(why)
        const { path } = await storeBackup(bid)
        x.line(`  ✓ ${b.name} → ${path}`); done++
        if (disk) x.line('  ! ' + x.__('تعذّر النسخ إلى القرص البعيد — والنسخة المحلّية سليمة.')) // لا ناقلَ إلى قرصٍ بعيد في Node
      } catch (e: any) { failed.push([bid, `${b.name}: ${e.message}`]); x.line(`  ✗ ${b.name} — ${e.message}`) }
    }
    const pruned = prune(Math.max(1, keep)), stamp = diskPath('private', STAMP)
    mkdirSync(dirname(stamp), { recursive: true })
    writeFileSync(stamp, pretty({ finished_at: now().toFormat("yyyy-MM-dd'T'HH:mm:ssZZ"), businesses: all.length, written: done, skipped, failed: failed.length ? Object.fromEntries(failed) : [], pruned_days: pruned, offsite_disk: disk, offsite_copied: 0 }))
    x.newLine(); x.info(x.__('تم إنشاء :count نسخة احتياطية في :path', { count: done, path: diskPath('private', `${DIR}/${day(now())}`) }))
    if (pruned) x.line('  ' + x.__('حُذفت :n مجلّدات أقدم من :keep يومًا.', { n: pruned, keep }))
    if (failed.length) { x.error(x.__('فشل :n متجرًا — راجع الأسباب أعلاه.', { n: failed.length })); return FAILED }
    return OK
  },
})
