/** C3 — ما يملكه Node وما يستدركه، بلا تشغيل (tests/after-laravel.test.mjs). المعامل: ساعةُ البدء، والدقائق */
import { parse } from './clock.js'
import { db } from './ctx.js'
import { missedBefore } from './schedule.js'
import { ownership } from './serve_schedule.js'
try {
  const { owned, refused } = await ownership(true)
  console.log(JSON.stringify({ owned: owned.map((e) => e.command), refused, late: missedBefore(parse(process.argv[2]), Number(process.argv[3]), owned).map((v) => [v.entry.command, v.due.toFormat('HH:mm')]) }))
} catch (e: any) { console.log(JSON.stringify({ error: e.message })) }
await db.end()
