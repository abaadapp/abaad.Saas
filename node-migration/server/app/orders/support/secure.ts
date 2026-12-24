/** C8 — وسيطُ SecurityHeaders: على كلّ ردّ، الصفحةِ والملفِّ والمنع */
import type { HttpContext } from '@adonisjs/core/http'

export function secureHeaders({ request, response }: HttpContext): void {
  response.header('X-Content-Type-Options', 'nosniff')
  response.header('Referrer-Policy', 'strict-origin-when-cross-origin')
  if (!String(response.getHeader('content-security-policy') ?? '').includes('frame-ancestors')) response.header('X-Frame-Options', 'SAMEORIGIN')
  if (request.secure()) response.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
}
/** ما يردّه وسيطا المصادقة وCSRF قبله (زائرٌ إلى صفحة الدخول، و419) لا يحملها */
export function unlessBefore({ response }: HttpContext): void {
  const login = /:\/\/[^/]+\/(login)?$/.test(String(response.getHeader('location') ?? ''))
  if (login || response.getStatus() === 419) for (const h of ['X-Content-Type-Options', 'Referrer-Policy', 'X-Frame-Options', 'Strict-Transport-Security']) response.removeHeader(h)
}
