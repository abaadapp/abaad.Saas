/**
 * C13 — المجدولُ والعاملُ على خادم اختبار لا يخرجان من الجهاز: كلُّ وصلةٍ إلى غير ‎127.0.0.1‎ تُرفض قبل أن تُفتح، ولا سؤالَ DNS.
 * الأصلُ مغلق؛ يُفتح بـ‎NODE_OUTBOUND=allow‎ وحدها — قرارٌ للمالك ساعةَ التحويل، لا إعدادُ اختبار.
 */
import net from 'node:net'
import { setResolver } from './commands/domains_check.js'

const LOCAL = /^(127\.\d+\.\d+\.\d+|::1|::ffff:127\.\d+\.\d+\.\d+|localhost)$/i
export const outboundAllowed = () => process.env.NODE_OUTBOUND === 'allow'
export function localOnly(): void {
  if (outboundAllowed()) return
  const connect = net.Socket.prototype.connect
  net.Socket.prototype.connect = function (this: net.Socket, ...args: any[]) {
    const o = Array.isArray(args[0]) ? args[0][0] : args[0], to = typeof o === 'object' && o !== null ? o : { port: o, host: typeof args[1] === 'string' ? args[1] : undefined }
    if (!to.path && to.host !== undefined && !LOCAL.test(String(to.host))) {
      process.stderr.write(JSON.stringify({ level: 'warning', message: 'outbound refused', host: String(to.host), port: to.port ?? null }) + '\n')
      process.nextTick(() => this.destroy(Object.assign(new Error(`outbound refused: ${to.host}`), { code: 'ECONNREFUSED' })))
      return this
    }
    return (connect as any).apply(this, args)
  } as any
  setResolver(async () => { throw new Error('outbound refused: DNS') })
}
