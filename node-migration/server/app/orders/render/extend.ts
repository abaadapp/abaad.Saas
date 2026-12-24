/** C8 — يضمّ إلى صنفٍ في الشجرة الأساس (C6 أو C9) ما لم تطلبه أفعالُها من دوالّه: الصنفُ واحدٌ لا نسختان. وما صار عندها لا يُستبدل */
export function extend(Base: any, More: any): any {
  for (const [to, from] of [[Base, More], [Base.prototype, More.prototype]])
    for (const key of Object.getOwnPropertyNames(from)) {
      const member = Object.getOwnPropertyDescriptor(from, key)!
      // لكلّ دالّةٍ في JS ‎name‎ و‎length‎ من عندها، وقد يسمّي PHP دالّةً ثابتةً بأحدهما
      const own = ['name', 'length'].includes(key) ? typeof member.value === 'function' && typeof to[key] !== 'function' : !['prototype', 'constructor'].includes(key) && !Object.hasOwn(to, key)
      if (own) Object.defineProperty(to, key, { ...member, configurable: true })
    }
  return Base
}
