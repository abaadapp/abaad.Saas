/** C12 — أقراص Laravel المحلّيّة (local = storage/app/private، public = storage/app/public) لملفّات المنصّة، والمسارُ لا يخرج من جذرها */
import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { storage } from '../../console/support/files.js'
import { sniffMime } from '../../core/validation/mime.js'
export type Disk = 'local' | 'public'
const root = (disk: Disk) => resolve(storage(), disk === 'local' ? 'private' : 'public')
/** null لمسارٍ يخرج من الجذر (Flysystem يرمي PathTraversalDetected) */
function locate(disk: Disk, path: string): string | null {
  const base = root(disk), full = resolve(base, path.replace(/^\/+/, ''))
  return full.startsWith(base + '/') ? full : null
}
export function has(disk: Disk, path: string | null): boolean {
  const f = path ? locate(disk, path) : null
  try { return f !== null && statSync(f).isFile() } catch { return false }
}
export const read = (disk: Disk, path: string | null): Buffer | null => (has(disk, path) ? readFileSync(locate(disk, path!)!) : null)
export const size = (disk: Disk, path: string): number => statSync(locate(disk, path)!).size
export function put(disk: Disk, path: string, bytes: Buffer): void { const f = locate(disk, path); if (!f) throw new Error('path outside the disk'); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, bytes) }
export function remove(disk: Disk, path: string): void { const f = locate(disk, path); if (f) rmSync(f, { force: true }) }
export const mimeOf = (bytes: Buffer): string | null => sniffMime(bytes)
