/**
 * C10 — بريدُ الاستعادة: Mailer::configured، والقالبان من resources/views/emails، وناقلُ SMTP كما يضبطه config/mail.
 * الناقلُ واحدٌ يُحقن (console/mail.ts) فيرسل به الأوامرُ كذلك. ولا يُرسَل شيءٌ ما لم يُضبط `MAIL_MAILER=smtp` ومضيفُه.
 */
import { randomBytes } from 'node:crypto'
import { connect, type Socket } from 'node:net'
import { connect as connectTls } from 'node:tls'
import { esc, type Message, type Transport } from '../console/mail.js'
import { trans } from '../core/validation/translator.js'
import { laravelBase } from '../t4/env.js'
import { env, platform } from './config.js'

const SINKS = ['log', 'array', 'null']
const KEYS: Record<string, string> = { resend: 'RESEND_API_KEY', postmark: 'POSTMARK_API_KEY' }
const driver = () => env('MAIL_MAILER', 'log')!
export function mailConfigured(): boolean {
  const d = driver()
  if (SINKS.includes(d)) return false
  if (d === 'smtp' && !(env('MAIL_HOST', '127.0.0.1') ?? '').trim()) return false
  return !(d in KEYS) || (env(KEYS[d]) ?? '').trim() !== ''
}

// ───── القالبان ─────
type Mail = { subject: string; html: string; plain?: true }
const shell = (locale: string, head: string, body: string) => `<!DOCTYPE html>
<html lang="${locale}" dir="${locale === 'en' ? 'ltr' : 'rtl'}">
<head><meta charset="utf-8"></head>
<body style="font-family: Tahoma, Arial, sans-serif; background:#f3f4f6; margin:0; padding:24px; color:#1f2937;">
    <div style="max-width:560px; margin:0 auto; background:#fff; border-radius:16px; overflow:hidden; border:1px solid #eee;">
        <div style="background:#111; color:#fff; padding:20px 24px;">
${head}
        </div>
${body}
    </div>
</body>
</html>
`
export function recoveryOtpMail(
  locale: string,
  code: string,
  minutes: number,
  isReset: boolean
): Mail {
  const t = (s: string, r?: Record<string, unknown>) => esc(trans(locale, s, r))
  const head = `            <h1 style="margin:0; font-size:18px;">
                ${t(isReset ? 'رمز إعادة تعيين كلمة المرور' : 'رمز التحقق')}
            </h1>
            <p style="margin:6px 0 0; font-size:13px; opacity:.8;">${t('أبعاد')}</p>`
  const why = isReset
    ? 'تلقينا طلبًا لإعادة تعيين كلمة المرور الخاصة بحسابك في أبعاد.'
    : 'تلقينا طلبًا للتحقق من بريد الاستعادة الخاص بحسابك في أبعاد.'
  const body = `
        <div style="padding:24px;">
            <p style="font-size:15px; margin:0 0 16px;">${t('مرحبًا،')}</p>

            <p style="font-size:14px; line-height:1.8; margin:0 0 20px;">
                ${t(why)}
            </p>

            <p style="text-align:center; margin:0 0 20px;">
                <span dir="ltr" style="display:inline-block; font-family:monospace; font-size:32px; font-weight:bold; letter-spacing:10px; background:#f3f4f6; padding:16px 24px; border-radius:12px; color:#111;">${esc(code)}</span>
            </p>

            <p style="font-size:13px; color:#6b7280; line-height:1.8; margin:0 0 8px;">
                ${t('الرمز صالح لمدة :minutes دقائق.', { minutes })}
            </p>
            <p style="font-size:13px; color:#6b7280; line-height:1.8; margin:0;">
                ${t('إذا لم تطلب هذا الإجراء، يمكنك تجاهل الرسالة.')}
            </p>
        </div>

        <div style="background:#fafafa; padding:16px 24px; border-top:1px solid #eee;">
            <p style="margin:0; font-size:12px; color:#9ca3af;">${t('فريق أبعاد')}</p>
        </div>`
  const subject = isReset ? 'رمز إعادة تعيين كلمة المرور - أبعاد' : 'رمز التحقق - أبعاد'
  return { subject: trans(locale, subject), html: shell(locale, head, body) }
}
export function passwordResetMail(
  locale: string,
  name: string,
  loginEmail: string,
  url: string,
  minutes: number
): Mail {
  const t = (s: string, r?: Record<string, unknown>) => esc(trans(locale, s, r))
  const head = `            <h1 style="margin:0; font-size:18px;">🔑 ${t('إعادة تعيين كلمة المرور')}</h1>
            <p style="margin:6px 0 0; font-size:13px; opacity:.8;">Abad POS</p>`
  const body = `        <div style="padding:24px;">
            <p style="font-size:15px; margin:0 0 16px;">${t('مرحبًا :name،', { name })}</p>
            <p style="font-size:14px; line-height:1.8; margin:0 0 20px;">
                ${t('وصلنا طلب لإعادة تعيين كلمة مرور حساب الدخول:')}
                <br>
                <strong dir="ltr" style="display:inline-block; margin-top:6px; font-family:monospace; background:#f3f4f6; padding:4px 8px; border-radius:6px;">${esc(loginEmail)}</strong>
            </p>

            <p style="text-align:center; margin:0 0 20px;">
                <a href="${esc(url)}" style="display:inline-block; background:#111; color:#fff; text-decoration:none; padding:12px 28px; border-radius:10px; font-size:15px; font-weight:bold;">
                    ${t('تعيين كلمة مرور جديدة')}
                </a>
            </p>

            <p style="font-size:13px; color:#6b7280; line-height:1.8; margin:0;">
                ${t('الرابط صالح :minutes دقيقة، ولمرة واحدة.', { minutes })}
                <br>
                ${t('إن لم تطلب هذا، تجاهل الرسالة — لن يتغيّر شيء في حسابك.')}
            </p>

            
            <p style="font-size:11px; color:#9ca3af; word-break:break-all; margin:20px 0 0; padding-top:16px; border-top:1px solid #f3f4f6;" dir="ltr">
                ${esc(url)}
            </p>
        </div>
        <div style="padding:16px 24px; background:#f9fafb; font-size:12px; color:#9ca3af; text-align:center;">
            ${t('رسالة آلية من نظام Abad POS')}
        </div>`
  return {
    subject: trans(locale, 'إعادة تعيين كلمة المرور — Abad POS'),
    html: shell(locale, head, body),
  }
}

// ───── SMTP ─────
const b64 = (s: string) => Buffer.from(s, 'utf8').toString('base64')
/** RFC 2047 — كلُّ كلمةٍ معمّاة ≤ 75 حرفًا، ولا يُشقّ حرفٌ بين كلمتين */
function encodedWords(s: string): string {
  if (/^[\x20-\x7e]*$/.test(s)) return s
  const words: string[] = []
  let word = ''
  for (const c of s) {
    if (Buffer.byteLength(word + c) > 45) {
      words.push(word)
      word = ''
    }
    word += c
  }
  return [...words, word].map((w) => `=?utf-8?B?${b64(w)}?=`).join('\r\n ')
}
const oneLine = (s: string) => s.replace(/[\r\n]+/g, ' ')
const mime = (m: Message): string =>
  [
    `From: ${encodedWords(oneLine(m.from.name))} <${oneLine(m.from.address)}>`,
    `To: ${oneLine(m.to)}`,
    ...(m.replyTo ? [`Reply-To: ${encodedWords(oneLine(m.replyTo.name))} <${oneLine(m.replyTo.address)}>`] : []),
    `Subject: ${encodedWords(oneLine(m.subject))}`,
    `Message-ID: <${randomBytes(16).toString('hex')}@${m.from.address.split('@').at(-1)}>`,
    `Date: ${new Date().toUTCString().replace('GMT', '+0000')}`,
    'MIME-Version: 1.0',
    `Content-Type: text/${m.plain ? 'plain' : 'html'}; charset=utf-8`,
    'Content-Transfer-Encoding: base64',
    '',
    b64(m.html).replace(/.{76}/g, '$&\r\n'),
  ].join('\r\n')

class Smtp {
  private buffer = ''
  private waiting: { done: (s: string) => void; fail: (e: Error) => void } | null = null
  constructor(private socket: Socket) {
    this.listen()
  }
  private listen(): void {
    this.socket.setEncoding('utf8')
    this.socket.setTimeout(30000, () => this.socket.destroy(new Error('smtp: timeout')))
    this.socket.on('data', (d) => {
      this.buffer += d
      this.settle()
    })
    this.socket.on('error', (e) => this.waiting?.fail(e))
    this.socket.on('close', () => this.waiting?.fail(new Error('smtp: connection closed')))
  }
  private settle(): void {
    const m = /^(?:\d{3}-[^\n]*\n)*\d{3}(?: [^\n]*)?\n/.exec(this.buffer)
    if (!m || !this.waiting) return
    this.buffer = this.buffer.slice(m[0].length)
    const { done } = this.waiting
    this.waiting = null
    done(m[0])
  }
  /** يرسل أمرًا وينتظر ردًّا يبدأ بـ`want` */
  async say(line: string | null, want: string): Promise<string> {
    const reply = await new Promise<string>((done, fail) => {
      this.waiting = { done, fail }
      if (line !== null) this.socket.write(line + '\r\n')
      this.settle()
    })
    if (!reply.startsWith(want)) throw new Error(`smtp: expected ${want}, got ${reply.trim()}`)
    return reply
  }
  async secure(host: string): Promise<void> {
    this.socket.removeAllListeners()
    const socket = connectTls({ socket: this.socket, servername: host })
    await new Promise((done, fail) => socket.once('secureConnect', done).once('error', fail))
    this.socket = socket
    this.listen()
  }
  end(): void {
    this.socket.end()
  }
}
/** config/mail: ‎smtps‎ أو المنفذ 465 تعميةٌ من أوّل الاتّصال؛ وغيرُه يُعمَّى متى عرض الخادمُ STARTTLS (كما في Symfony) */
export const smtp: Transport = async (m) => {
  if (driver() !== 'smtp') throw new Error(`mail transport «${driver()}» is not ported`)
  const host = env('MAIL_HOST', '127.0.0.1')!
  const port = Number(env('MAIL_PORT', '2525'))
  const implicit = env('MAIL_SCHEME') === 'smtps' || port === 465
  const socket = implicit ? connectTls({ host, port, servername: host }) : connect({ host, port })
  const s = new Smtp(socket)
  try {
    await s.say(null, '220')
    const hello = `EHLO ${env('MAIL_EHLO_DOMAIN', new URL(laravelBase).hostname)}`
    let can = await s.say(hello, '250')
    if (!implicit && /^250[ -]STARTTLS\s*$/im.test(can)) {
      await s.say('STARTTLS', '220')
      await s.secure(host)
      can = await s.say(hello, '250')
    }
    const user = env('MAIL_USERNAME')
    if (user && /^250[ -]AUTH\b/im.test(can)) {
      await s.say('AUTH LOGIN', '334')
      await s.say(b64(user), '334')
      await s.say(b64(env('MAIL_PASSWORD') ?? ''), '235')
    }
    const address = (a: string) => a.replace(/[<>\r\n]/g, '')
    await s.say(`MAIL FROM:<${address(m.from.address)}>`, '250')
    await s.say(`RCPT TO:<${address(m.to)}>`, '25')
    await s.say('DATA', '354')
    await s.say(mime(m).replace(/^\./gm, '..') + '\r\n.', '250')
    await s.say('QUIT', '221')
  } finally {
    s.end()
  }
}
export async function sendMail(to: string, mail: Mail): Promise<void> {
  const setting = async (key: string) => ((await platform(key)) ?? '').trim()
  await smtp({
    to,
    ...mail,
    from: {
      address: (await setting('from_address')) || env('MAIL_FROM_ADDRESS', 'hello@example.com')!,
      name: (await setting('from_name')) || env('MAIL_FROM_NAME', env('APP_NAME', 'Laravel'))!,
    },
  })
}
