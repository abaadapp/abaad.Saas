// C14 — معاملةُ المنتجات تعيد الاتّصالَ إلى المجموعة كما أخذته: بحارسِ الظلّ (t4/read_only) وعلامةِ الانقطاع (t4/db_gone).   (من server) node --import=@poppinss/ts-exec ../c14/pool_guard.mjs
// وُجد بمقارنة الحزمة: الكاشيرُ بعد المدير يصله 500 مرّةً من مرّات، لأنّ اتّصالًا عاد بلا حارسه فبلغت كتابةُ «آخر نشاط» قاعدةً لا تُكتب
process.env.ABAAD_NODE_READ_ONLY = '1'
const { db } = await import('../server/app/t4/env.ts'), { transaction } = await import('../server/app/products/support/db.ts')
let bad = 0; const ok = (n, c) => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}`) }
const touch = (on) => on.query("update sessions set last_activity = 1 where id = 'none'").then((r) => r.command, (e) => e.message)
const own = async () => { const c = await db.connect(), q = c.query; c.release(); return q }
const before = await own(); ok('الحارسُ قائمٌ قبلها', (await touch(db)) === 'READ ONLY')
await transaction({ locale: 'ar' }, (tx) => tx.query('select 1')); ok('وبعد معاملةٍ تمّت', (await own()) === before && (await touch(db)) === 'READ ONLY')
await transaction({ locale: 'ar' }, (tx) => tx.query('select 1/0')).catch(() => 0); ok('وبعد معاملةٍ سقطت', (await own()) === before && (await touch(db)) === 'READ ONLY')
await db.end(); console.log(`C14-POOL ${bad ? 'FAIL ' + bad : 'PASS'}`); process.exit(bad ? 1 : 0)
