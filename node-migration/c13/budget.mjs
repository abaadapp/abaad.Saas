// ما يتّسع له الوقت: ‎FAST_SECONDS=90‎ يأخذ السيناريوهات بترتيبٍ يتبدّل كلَّ مرّة حتى ينفد الوقت، فتغطّيها المرّاتُ كلَّها. وبلا المتغيّر: القائمةُ كما هي.
// والبذرةُ تُطبع: ‎FAST_SEED=…‎ يعيد الترتيبَ نفسَه.
export function* budget(list) {
  const seconds = Number(process.env.FAST_SECONDS ?? 0)
  if (!seconds) return yield* list
  let s = Number(process.env.FAST_SEED ?? Date.now() % 1e6)
  const seed = s, next = () => (s = (s * 48271 + 1) % 2147483647) / 2147483647, all = [...list], end = Date.now() + seconds * 1000
  for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [all[i], all[j]] = [all[j], all[i]] }
  let n = 0
  for (const x of all) { if (Date.now() > end) break; n++; yield x }
  console.log(`FAST  ${n} من ${all.length} في ${seconds}ث — FAST_SEED=${seed}`)
}
