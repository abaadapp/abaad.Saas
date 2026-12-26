/**
 * C3 — سياجٌ حول مهمّةٍ جاوزت مهلتَها. Laravel يقتل العمليّةَ كلَّها (Worker::kill) فلا يكمل العملُ من ورائها؛ وفي عمليّةٍ يعمل فيها المجدولُ كذلك
 * لا تُقتل: كلُّ وصلةٍ أخذتها المهمّةُ من القاعدة تُقطع (فتسقط معاملتُها المفتوحة وأقفالُها)، وكلُّ وصلةٍ أو نداءٍ أو سؤالٍ بعدها يُرفض. فلا تكتب ولا ترسل بعد مهلتها.
 * ما لا يبلغه السياج: ملفٌّ تكتبه على القرص، وحسابٌ لا يترك المعالج (وهذا لا يقطعه منبّهُ Node في أيّ عمليّة).
 */
import { AsyncLocalStorage } from 'node:async_hooks'
import net from 'node:net'
import { db } from './ctx.js'

export class Cut extends Error { constructor() { super('the job was cut: it passed its time limit') } }
type Fence = { cut: boolean; clients: Set<any>; sockets: Set<net.Socket>; abort: AbortController }
const at = new AsyncLocalStorage<Fence>()
/** خارج أيّ سياج: ما يُكتب عن المهمّة بعد قطعها */
export const outside = <T>(work: () => T): T => at.exit(work)

let installed = false
function install(): void {
  if (installed) return
  installed = true
  const pool = db as any, connect = pool.connect.bind(pool), dial = net.Socket.prototype.connect, ask = globalThis.fetch
  const held = (f: Fence, c: any) => {
    const release = c.release, quiet = () => {}
    f.clients.add(c); c.on('error', quiet)
    c.release = (e?: any) => { f.clients.delete(c); c.off('error', quiet); c.release = release; release.call(c, e) }
    return c
  }
  // الوصلةُ تُنشأ خارج السياج: تعود إلى المجموعة ويأخذها غيرُ المهمّة
  const take = async (f: Fence) => {
    const c = await at.exit(() => connect())
    if (f.cut) { c.release(true); throw new Cut() }
    return held(f, c)
  }
  pool.connect = (cb?: (e: any, c?: any, r?: any) => void) => {
    const f = at.getStore()
    if (!f) return cb ? connect(cb) : connect()
    const p = take(f)
    if (!cb) return p
    p.then((c) => cb(undefined, c, c.release), (e) => cb(e))
  }
  net.Socket.prototype.connect = function (this: net.Socket, ...args: any[]) {
    const f = at.getStore()
    if (f?.cut) { process.nextTick(() => this.destroy(new Cut())); return this }
    if (f) { f.sockets.add(this); this.once('close', () => f.sockets.delete(this)) }
    return (dial as any).apply(this, args)
  } as any
  // مآخذُ fetch مشتركةٌ بين النداءات: يُقطع النداءُ لا المأخذ. وإشارةٌ أُطلقت من قبل ترفض ما يبدأ بعدها
  globalThis.fetch = ((input: any, init: any = {}) => {
    const f = at.getStore()
    if (!f) return ask(input, init)
    const signal = init.signal ? AbortSignal.any([init.signal, f.abort.signal]) : f.abort.signal
    return at.exit(() => ask(input, { ...init, signal }))
  }) as typeof fetch
}
/** يُجري `work` داخل سياج. و`cut` يقطعه: لا يُنتظر بعده أن ينتهي العمل */
export function fenced<T>(work: (cut: () => void) => Promise<T>): Promise<T> {
  install()
  const f: Fence = { cut: false, clients: new Set(), sockets: new Set(), abort: new AbortController() }
  const cut = () => {
    f.cut = true; f.abort.abort(new Cut())
    for (const c of [...f.clients]) { c.release(true); c.release = () => {}; c.on('error', () => {}) }
    for (const s of f.sockets) s.destroy(new Cut())
  }
  return at.run(f, () => work(cut))
}
