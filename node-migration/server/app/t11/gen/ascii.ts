/** C16 — ‎Str::ascii()‎ (جدولُها مولَّدٌ من PHP: c16/gen-constants.php) وترويسةُ التنزيل كما يبنيها ‎HeaderUtils::makeDisposition‎ */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { rawurlencode } from '../../settings/php.js'
const table = JSON.parse(readFileSync(resolve(import.meta.dirname, 'ascii.json'), 'utf8')) as Record<string, string>
export const ascii = (s: string): string => [...s].map((c) => (c <= '\x7f' ? c : (table[c] ?? ''))).join('')
const quoted = (s: string) => (/^[a-z0-9!#$%&'*.^_`|~-]+$/i.test(s) ? s : `"${s.replace(/["\\]/g, '\\$&')}"`)
export function disposition(name: string, kind = 'attachment'): string {
  const fallback = ascii(name).replaceAll('%', '')
  // Symfony يرفض الشرطتين في الاسم ⇒ 500 كما في Laravel
  if (/[/\\]/.test(name) || /[/\\]/.test(fallback)) throw new Error('The filename and the fallback cannot contain the "/" and "\\" characters.')
  return `${kind}; filename=${quoted(fallback)}${fallback === name ? '' : `; filename*=utf-8''${rawurlencode(name)}`}`
}
