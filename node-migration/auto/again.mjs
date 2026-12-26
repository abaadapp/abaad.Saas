// «منذ 3 دقائق» يصير 4 إن انقضت الدقيقةُ بين الجانبين (فكرةُ C4، مشتركةٌ للمشغّلات): إن كان كلُّ الفرق عمرًا نسبيًّا أُعيد السيناريو كاملًا على الجانبين، مرّتين على الأكثر، ويُطبع ذلك.
// لا قناعَ ولا سماح: خللُ الحساب يبقى في كلّ إعادة فيسقط، وأيُّ فرقٍ آخر معه يُسقطه من المرّة الأولى.
// أو ساعةٌ «22:54:52» تقابلها ثانيةٌ بعدها
const HMS = /^"?(\d\d):(\d\d):(\d\d)"?$/, sec = (v) => { const m = HMS.exec(typeof v === 'string' ? v : ''); return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : NaN }
// أو ختمٌ من تهيئة السيناريو وقع في ثانيةٍ تالية، أو قرّبته الأداةُ في جهةٍ («now-157d») وبقي حرفًا في الأخرى: يُعاد، ولا يُقبل
const ISO = /^"?\d{4}-\d\d-\d\d[T ]\d\d:\d\d(:\d\d)?(\.\d+)?"?$/, at = (v) => Date.parse(String(v).replaceAll('"', '').replace(' ', 'T') + 'Z')
const stamps = (d) => { const [a, b] = [d.laravel, d.node].map((v) => String(v)), named = (v) => /^"?«now[^»]*»"?$/.test(v); return ISO.test(a) && ISO.test(b) ? Math.abs(at(a) - at(b)) <= 3000 : (named(a) && (ISO.test(b) || named(b))) || (named(b) && ISO.test(a)) }
const clock = (d) => stamps(d) || /^ردّ \d+ .*\.(ago|time)$/.test(d.what) || Math.abs(sec(d.laravel) - sec(d.node)) <= 2
export const again = (judge) => async (def, ...rest) => {
  for (let i = 0; ; i++) {
    const r = await judge(def, ...rest)
    if (r.ok || i === 2 || !r.diffs?.length || !r.diffs.every(clock)) return r
    console.log(`# ${def.name}: عقربُ الدقيقة بين الجانبين (${r.diffs.length} عمرًا نسبيًّا وحدها) — إعادةٌ كاملة ${i + 1}`)
  }
}
