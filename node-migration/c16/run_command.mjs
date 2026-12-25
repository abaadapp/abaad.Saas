// C13 — سطرُ أمرٍ كما في الجدول يعمل في هذه العمليّة بشيفرة Node نفسِها (console/state.ts وserve_schedule.ts › inputOf)
import './ts.mjs'
const { commands } = await import('../server/app/console/state.js'), { inputOf } = await import('../server/app/console/serve_schedule.js'), { withCtx } = await import('../server/app/console/ctx.js'), all = await commands()
export async function runCommand(argv) {
  const def = all.find((d) => d.name === argv[0]); if (!def) throw new Error(`لا أمرَ ${argv[0]} في Node`)
  return withCtx((x) => def.run(x, inputOf(def, argv.join(' '))))
}
