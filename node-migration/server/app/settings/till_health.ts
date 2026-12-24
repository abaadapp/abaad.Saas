/** C4 — app/Support/TillHealth.php: ما في أجهزة البيع وطابعاتها من خللٍ مؤكَّد أو مظنون. دالّةٌ نقيّة */
import { printerAddress } from '../core/validation/custom_rules.js'
import { lower, trim } from '../core/validation/php.js'
import { C } from './constants.js'

type Row = Record<string, any>
export type Issue = { code: string; level: string; peripheral: number | null }
type Note = (code: string, peripheral?: number) => void
const LEVELS = C.TILL_HEALTH.LEVELS as Record<string, string>
const PRINTER_PORT = 9100
const plain = (v: unknown) => lower(trim(String(v ?? '')))
const isActive = (d: Row) => d.status === C.DEVICE_ACTIVE

/** الأجهزةُ بترتيب عرضها، والملحقاتُ لها؛ التواريخُ نصٌّ ‎YYYY-MM-DD HH:MM:SS */
export function assess(devices: Row[], peripherals: Row[]): Map<number, Issue[]> {
  const printers = (id: number) =>
    peripherals
      .filter((p) => p.pos_device_id === id && p.type === C.PERIPHERALS.PRINTER)
      .sort((a, b) => a.id - b.id)
  const working = (id: number) => printers(id).filter((p) => p.active)
  const found = new Map<number, Issue[]>()
  for (const d of devices.filter(isActive)) {
    const issues: Issue[] = []
    const note: Note = (code, peripheral) =>
      issues.push({ code, level: LEVELS[code], peripheral: peripheral ?? null })
    const on = working(d.id)
    const named = printers(d.id).find((p) => p.is_receipt_printer)
    if (named && !named.active) note('receipt_disabled', named.id)
    const chosen = on.find((p) => p.is_receipt_printer)
    if (on.length > 1 && !chosen) note('ambiguous_receipt')
    const receipt = chosen ?? on[0]
    for (const p of on) {
      if (p.connection === 'network' && !printerAddress(p.address ?? ''))
        note('invalid_address', p.id)
      if (p.auto_print && p !== receipt) note('auto_print_elsewhere', p.id)
    }
    duplicates(on, note)
    if (!on.length) printerElsewhere(d, devices, (id) => working(id).length > 0, note)
    if (issues.length) found.set(d.id, issues)
  }
  return found
}
/** طابعتان بالعنوان نفسه، أو بالاسم والتوصيل نفسيهما */
function duplicates(printers: Row[], note: Note) {
  const seen = new Set<string>()
  for (const p of printers) {
    const name = `name:${p.connection}:${plain(p.name)}`
    const address = p.connection === 'network' ? plain(p.address) : ''
    const net = address === '' ? null : `net:${address}:${p.port || PRINTER_PORT}`
    if (net !== null && seen.has(net)) note('duplicate_printer', p.id)
    else if (seen.has(name)) note('same_name_printer', p.id)
    seen.add(name)
    if (net !== null) seen.add(net)
  }
}
/** صندوقٌ بلا طابعة وفي فرعه من يحملها: ملغى، أو أقدمُ منه ولم يُستعمل منذ فُعّل */
function printerElsewhere(d: Row, devices: Row[], hasPrinter: (id: number) => boolean, note: Note) {
  for (const o of devices) {
    if (o.id === d.id || o.branch_id !== d.branch_id || !hasPrinter(o.id)) continue
    if (!isActive(o)) return note('printer_on_revoked_till')
    if (d.activated_at && o.id < d.id && (!o.last_seen_at || o.last_seen_at < d.activated_at))
      return note('stale_till_holds_printer')
  }
}
/** طابعةُ الإيصال: المعيَّنةُ إن عملت، وإلّا أقدمُ طابعةٍ مفعّلة */
export function receiptPrinter(peripherals: Row[]): Row | null {
  const on = peripherals
    .filter((p) => p.active && p.type === C.PERIPHERALS.PRINTER)
    .sort((a, b) => a.id - b.id)
  return on.find((p) => p.is_receipt_printer) ?? on[0] ?? null
}
