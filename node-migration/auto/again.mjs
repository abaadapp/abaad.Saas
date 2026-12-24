// «منذ 3 دقائق» يصير 4 إن انقضت الدقيقةُ بين الجانبين (فكرةُ C4، مشتركةٌ للمشغّلات): إن كان كلُّ الفرق عمرًا نسبيًّا أُعيد السيناريو كاملًا على الجانبين، مرّتين على الأكثر، ويُطبع ذلك.
// لا قناعَ ولا سماح: خللُ الحساب يبقى في كلّ إعادة فيسقط، وأيُّ فرقٍ آخر معه يُسقطه من المرّة الأولى.
// أو ساعةٌ «22:54:52» تقابلها ثانيةٌ بعدها
const HMS = /^"?(\d\d):(\d\d):(\d\d)"?$/, sec = (v) => { const m = HMS.exec(typeof v === 'string' ? v : ''); return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : NaN }
const clock = (d) => /^ردّ \d+ .*\.(ago|time)$/.test(d.what) || Math.abs(sec(d.laravel) - sec(d.node)) <= 2
export const again = (judge) => async (def, ...rest) => {
  for (let i = 0; ; i++) {
    const r = await judge(def, ...rest)
    if (r.ok || i === 2 || !r.diffs?.length || !r.diffs.every(clock)) return r
    console.log(`# ${def.name}: عقربُ الدقيقة بين الجانبين (${r.diffs.length} عمرًا نسبيًّا وحدها) — إعادةٌ كاملة ${i + 1}`)
  }
}
