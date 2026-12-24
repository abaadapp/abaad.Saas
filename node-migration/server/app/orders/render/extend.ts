/** C8 — يضمّ إلى صنفٍ في شجرة C6 ما لم تطلبه أفعالُها من دوالّه: الصنفُ واحدٌ لا نسختان. وما صار عندها لا يُستبدل */
export function extend(Base: any, More: any): any {
  for (const [to, from] of [[Base, More], [Base.prototype, More.prototype]])
    for (const name of Object.getOwnPropertyNames(from))
      if (!['length', 'name', 'prototype', 'constructor'].includes(name) && !Object.hasOwn(to, name))
        Object.defineProperty(to, name, { ...Object.getOwnPropertyDescriptor(from, name)!, configurable: true })
  return Base
}
