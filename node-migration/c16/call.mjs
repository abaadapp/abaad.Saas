// C16 — مقابلُ call.php: الدالّةُ المولَّدة نفسُها في سياق أمرٍ بلا مستخدم
import './ts.mjs'
import { hand } from './mut_global.mjs'
import { appendFileSync } from 'node:fs'
const { call } = await import('../server/app/t11/gen/jobs.js'), { db } = await import('../server/app/t4/env.js'), core = process.env.C16_MUT && !process.env.C16_HAND ? await import('../server/app/t11/gen/runtime/core.js') : null
if (process.env.C16_HAND) hand.id = Number(process.env.C16_MUT); core?.setMut(Number(process.env.C16_MUT))
const { PArr, fromJs } = await import('../server/app/t11/gen/runtime/core.js'), { ValidationException } = await import('../server/app/t11/gen/runtime/ext.js'), { RuntimeException } = await import('../server/app/t11/gen/runtime/facades.js'), { R, F } = await import('../server/app/t11/gen/runtime/index.js')
const { fn, args, new: made } = JSON.parse(process.argv[2]), [c, m] = fn.split('::'), r = await call(c.includes('\\') ? c : `App\\Support\\${c}`, m, args.map((a) => (a?.php ? () => fromJs(a.php) : a?.invalid ? () => ValidationException.withMessages(fromJs(a.invalid)) : a?.runtime ? () => new RuntimeException(a.runtime) : a)), made)
if (process.env.C16_MUT) appendFileSync(process.env.C16_HITS, [...(core?.hits ?? hand.hits)].join(',') + ',')
console.log(JSON.stringify(typeof r === 'string' ? { text: r } : r instanceof PArr || ['number', 'boolean'].includes(typeof r) ? { value: JSON.parse(F.json_encode(r)) } : r ? { id: Number(R.prop(r, 'id')), status: R.prop(r, 'status') ?? null, code: R.prop(r, 'error_code') ?? null } : { id: null, status: null, code: null })); await db.end(); process.exit(0)
