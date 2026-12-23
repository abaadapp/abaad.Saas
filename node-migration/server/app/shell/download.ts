/** C10 — ‎Storage::disk('local')->download()‎: الملفُّ واسمُه كما يعلنهما Laravel (makeDisposition باسمٍ بديلٍ لاتينيّ) */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { diskPath } from '../console/support/files.js'
import { sniffMime } from '../core/validation/mime.js'
import type { UploadedFile } from '../core/validation/files.js'
import { rawurlencode } from '../settings/php.js'
import { randomToken } from '../settings/activity.js'
import { S } from './constants.js'
import type { Reply } from './web.js'

const table = S.ASCII as Record<string, string>
/** ‎Str::ascii()‎ */
export const ascii = (s: string): string =>
  [...s].map((c) => (c <= '\x7f' ? c : (table[c] ?? ''))).join('')
const quoted = (s: string) =>
  /^[a-z0-9!#$%&'*.^_`|~-]+$/i.test(s) ? s : `"${s.replace(/["\\]/g, '\\$&')}"`
export function disposition(name: string): string {
  const fallback = ascii(name).replaceAll('%', '')
  const extended = fallback === name ? '' : `; filename*=utf-8''${rawurlencode(name)}`
  return `attachment; filename=${quoted(fallback)}${extended}`
}
export const attachment = (body: string | Buffer, type: string, name: string): Reply => ({
  raw: body,
  headers: { 'content-type': type, 'content-disposition': disposition(name) },
})
export const onDisk = (path: string): boolean => existsSync(diskPath('private', path))
export const readDisk = (path: string): Buffer => readFileSync(diskPath('private', path))
export function writeDisk(path: string, bytes: Buffer): void {
  const full = diskPath('private', path)
  mkdirSync(dirname(full), { recursive: true })
  writeFileSync(full, bytes)
}
export function diskDownload(path: string, name: string): Reply {
  const bytes = readDisk(path)
  return attachment(bytes, sniffMime(bytes) ?? 'application/octet-stream', name)
}
/** ‎$file->store($dir, 'local')‎ — اسمٌ عشوائيٌّ وامتدادٌ من البايتات */
export function storeUpload(file: UploadedFile, dir: string): string {
  const extension = file.guessExtension()
  const path = `${dir}/${randomToken(40)}${extension ? '.' + extension : ''}`
  writeDisk(path, file.bytes())
  return path
}
