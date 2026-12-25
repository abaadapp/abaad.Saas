/**
 * C3 — بريدُ الأوامر: المرسِل كما يضبطه Laravel (PlatformConfig فوق config/mail)، والمتنُ يُبنى في mail_templates.ts، والتسليمُ ناقلٌ يُحقن.
 * لا ناقلَ حقيقيًّا هنا: لا مكتبةَ SMTP في المشروع، وبريدُ الإنتاج قرارٌ للمالك. فبلا ناقلٍ يسقط الإرسالُ بصوت، والاختبارُ يحقن ملفًّا يلتقط.
 */
import type { Ctx } from './ctx.js'
import { env } from './ctx.js'

export type Message = { to: string; from: { address: string; name: string }; subject: string; html: string; /** ‎Mail::raw‎: المتنُ نصٌّ لا HTML */ plain?: true; replyTo?: { address: string; name: string } }
export type Transport = (m: Message) => Promise<void>
let transport: Transport = async () => { throw new Error('no mail transport is configured in Node') }
export const setTransport = (t: Transport) => { transport = t }
/** ناقلُ العمليّة التي تعمل حتّى تُوقَف (guard.ts يرفض قبلها ما يصل إلى الخارج): log وarray وnull لا تُسلّم شيئًا، وsmtp ناقلُ C10 حيث توجد شيفرتُه */
export async function useConfiguredTransport(): Promise<string> {
  const mailer = env('MAIL_MAILER', 'log') || 'log'
  if (mailer === 'smtp') { const c10 = '../shell/mail.js'; setTransport((await import(c10)).smtp) }
  else if (mailer === 'log') setTransport(async (m) => void process.stderr.write(JSON.stringify({ level: 'debug', message: 'mail (log transport, not delivered)', to: m.to, subject: m.subject, bytes: m.html.length }) + '\n'))
  else if (mailer === 'array' || mailer === 'null') setTransport(async () => {})
  else throw new Error(`mail transport «${mailer}» is not ported`)
  return mailer
}

/** e() في Blade */
export const esc = (v: unknown) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;')

export async function send(x: Ctx, to: string, subject: string, html: string, more: Pick<Message, 'replyTo'> = {}): Promise<void> {
  const s: Record<string, string> = {}
  for (const r of await x.q(`select key, value from settings where business_id is null and key in ('from_address', 'from_name')`)) s[r.key] = (r.value ?? '').trim()
  await transport({ to, subject, html, ...more, from: { address: s.from_address || env('MAIL_FROM_ADDRESS', 'hello@example.com')!, name: s.from_name || env('MAIL_FROM_NAME', env('APP_NAME', 'Laravel'))! } })
}
