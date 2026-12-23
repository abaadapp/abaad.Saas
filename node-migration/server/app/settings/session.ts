/**
 * C4 — كتابةُ المتحكّم في جلسة Laravel: الوميض وما يُحفظ (`session([...])`) أو يُنسى، في معاملةٍ واحدة على صفٍّ مقفل.
 * لا تمرّ بـjsonb فيبقى ترتيبُ المفاتيح كما كتبه PHP (كما في flashInvalid)، ولا تضيع كتابةٌ بين القراءة والكتابة.
 */
import {
  fromJs,
  isArr,
  jsonDecode,
  jsonEncode,
  PhpArray,
  type PhpValue,
} from '../core/validation/php.js'
import { db } from '../t4/env.js'

export type Amend = {
  flash?: Record<string, unknown>
  put?: Record<string, unknown>
  forget?: string[]
}
export async function amendSession(
  sid: string,
  { flash = {}, put = {}, forget = [] }: Amend
): Promise<void> {
  const c = await db.connect()
  try {
    await c.query('begin')
    const { rows } = await c.query('select payload from sessions where id = $1 for update', [sid])
    if (rows.length) {
      const decoded = jsonDecode(Buffer.from(rows[0].payload, 'base64').toString('utf8'))
      const s = isArr(decoded) ? decoded : new PhpArray()
      for (const k of forget) s.delete(k)
      for (const [k, v] of Object.entries({ ...put, ...flash })) s.set(k, fromJs(v))
      const names = Object.keys(flash)
      if (names.length) {
        const f = s.get('_flash')
        const old = isArr(f) && isArr(f.get('old')) ? (f.get('old') as PhpArray).values() : []
        // حالُه «بعد التعمير»: يُقرأ في الطلب التالي مرّةً واحدة
        const kept = old.filter((k: PhpValue) => !names.includes(k as string))
        s.set(
          '_flash',
          PhpArray.of([
            ['old', PhpArray.list([...kept, ...names])],
            ['new', new PhpArray()],
          ])
        )
      }
      await c.query('update sessions set payload = $2, last_activity = $3 where id = $1', [
        sid,
        Buffer.from(jsonEncode(s)).toString('base64'),
        Math.floor(Date.now() / 1000),
      ])
    }
    await c.query('commit')
  } catch (e) {
    await c.query('rollback')
    throw e
  } finally {
    c.release()
  }
}
