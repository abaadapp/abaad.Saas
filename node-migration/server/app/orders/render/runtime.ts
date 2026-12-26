/** C8 — مكتبةُ الأفعال المولَّدة: ما عند C6 (‎invoices/render/runtime.ts‎) وما تزيده أفعالُ القسم */
import { Redirect } from '../../invoices/render/runtime.js'
import { R } from '../../pdf/runtime/index.js'
import './eloquent.js'
export * from '../../invoices/render/runtime.js'
/** علبةُ المعامل بالمرجع (c8/gen.php) */
export class Box {
  constructor(public v: any = null) {}
}
/** ‎ValidationException::status‎ */
export const WithStatus = { status: (e: any, code: any) => Object.assign(e, { status: Number(code) }) }
/** ‎with([...])‎: خريطةٌ كلُّ مفتاحٍ فيها وميض */
const { with: flash } = Redirect.prototype
Redirect.prototype.with = function (key: any, value?: any) {
  if (!(key instanceof R.PArr)) return flash.call(this, key, value)
  for (const [k, v] of key) flash.call(this, k, v)
  return this
}
