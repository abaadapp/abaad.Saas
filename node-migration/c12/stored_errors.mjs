// C12 — PurgeBusiness::failed في عامل Node: سببُ السقوط يُحفظ بلا نصّ القاعدة (الصفُّ تعرضه لوحةُ المنصّة).   node c12/stored_errors.mjs
import { q, state, world } from './world.mjs'
import '../c16/ts.mjs'
const { HANDLERS } = await import('../server/app/console/job_handlers.js'), { withCtx } = await import('../server/app/console/ctx.js')
const SAID = 'تعذّر إتمام العمليّة الآن — أعد المحاولة، وإن تكرّر ذلك فتواصل مع الدعم.'
let bad = 0
await world([], async () => {
  for (const [name, e, want] of [['من القاعدة', Object.assign(new Error('relation "secret" does not exist'), { code: '42P01' }), null], ['من غيرها', new Error('انتهت المهلة'), 'انتهت المهلة']]) {
    await state.restoreBaseline()
    const [{ id }] = await q("insert into business_purges (business_id, business_name, status, stage, created_at, updated_at) values (4, 'م', 'running', 'archiving', now(), now()) returning id")
    let said = want
    await withCtx(async (x) => { said ??= x.__(SAID); await HANDLERS['App\\Jobs\\PurgeBusiness'].failed(x, { command: { get: () => id } }, e); return 0 })
    const [row] = await q('select status, error from business_purges where id = $1', [id]); if (row.status !== 'failed' || row.error !== said || row.error.includes('secret')) { bad++; console.log('FAIL', name, row) }
  }
})
console.log(`${bad ? 'FAIL' : 'PASS'}  [c12] سببُ سقوط الحذف — حالتان، ${bad} ساقطة`); process.exit(bad ? 1 : 0)
