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
/** Flysystem: ما لا تدلّ عليه البايتات يُؤخذ نوعُه من امتداده */
const BY_EXTENSION: Record<string, string> = {
  jpeg: 'image/jpeg',
  jpg: 'image/jpeg',
  json: 'application/json',
  pdf: 'application/pdf',
  png: 'image/png',
  txt: 'text/plain',
  webp: 'image/webp',
  zip: 'application/zip',
}
const VAGUE = ['application/x-empty', 'text/plain', 'application/octet-stream', 'inode/x-empty']
function mimeOf(path: string, bytes: Buffer): string {
  const sniffed = sniffMime(bytes)
  if (sniffed && !VAGUE.includes(sniffed)) return sniffed
  const extension = path.split('.').at(-1)!.toLowerCase()
  return BY_EXTENSION[extension] ?? sniffed ?? 'application/octet-stream'
}
export function diskDownload(path: string, name: string): Reply {
  const bytes = readDisk(path)
  return attachment(bytes, mimeOf(path, bytes), name)
}
/** ‎$file->store($dir, 'local')‎ — اسمٌ عشوائيٌّ وامتدادٌ من البايتات */
export function storeUpload(file: UploadedFile, dir: string): string {
  const extension = file.guessExtension()
  const path = `${dir}/${randomToken(40)}${extension ? '.' + extension : ''}`
  writeDisk(path, file.bytes())
  return path
}
