/** للاختبار وحده: عمليّةٌ تبقى وتشغّل الأوامرَ واحدًا بعد واحد، كلٌّ بساعته — سطرُ ‎{now, args}‎ يدخل وسطرُ ‎{code, out}‎ يخرج. فلا يُقلَع المشروعُ لكلّ دقيقةٍ يمرّ بها الاختبار */
import { createInterface } from 'node:readline'
import { freeze } from './clock.js'
import { db, withCtx } from './ctx.js'
import { commands } from './state.js'

for await (const line of createInterface({ input: process.stdin })) {
  const { now, args: [name, ...flags] } = JSON.parse(line), def = (await commands()).find((d) => d.name === name)
  freeze(now)
  let out = '', code = 1
  try { code = def ? await withCtx((x) => def.run(x, { flag: (n) => flags.includes('--' + n), value: () => null, arg: () => null }), (s) => { out += s }) : 1 } catch (e) { out += (e as Error).stack }
  process.stdout.write('\n@@' + JSON.stringify({ code, out }) + '\n')
}
await db.end()
