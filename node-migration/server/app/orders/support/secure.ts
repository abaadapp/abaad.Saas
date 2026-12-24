/**
 * C8 — ترويساتُ الأمان على ما يُكتب خارج سلسلة لوحة التاجر (`merchant` تكتبها بنفسها): بوّابةُ العميل، وردُّ «تغيّر المتجر» قبل التصدير.
 * نصُّها واحدٌ في `settings/headers.ts` (C4).
 */
import type { HttpContext } from '@adonisjs/core/http'
import { securityHeaders } from '../../settings/headers.js'

export function secureHeaders({ request, response }: HttpContext): void {
  const policy = String(response.getHeader('content-security-policy') ?? '')
  for (const [name, value] of Object.entries(securityHeaders(request.secure(), policy))) response.header(name, value)
}
export function bareHeaders({ response }: HttpContext): void {
  for (const name of Object.keys(securityHeaders(true, ''))) response.removeHeader(name)
}
