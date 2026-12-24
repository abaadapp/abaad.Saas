/** C8 — أحداثُ الطلب: ‎Order::booted‎ (متى غادر المحلّ)، و‎OrderObserver‎ ومستمعُه ‎SendWhatsAppOnOrderStatus‎ بعد التثبيت. الرسالةُ صفٌّ ومهمّةٌ في الطابور؛ لا إرسالَ من هنا */
import { Order } from '../generated/classes/Order.js'
import { OrderStatus } from '../generated/classes/OrderStatus.js'
import { SendWhatsAppOnOrderStatus } from '../generated/classes/SendWhatsAppOnOrderStatus.js'
import { OrderLineRemoval } from '../generated/classes/OrderLineRemoval.js'
import { OrderLineRemovalLink } from '../generated/classes/OrderLineRemovalLink.js'
import { DB, F, R, RuntimeException } from './runtime.js'

export class OrderStatusChanged {
  static fqcn = 'App\\Events\\OrderStatusChanged'
  constructor(
    public order: any,
    public from: any,
    public to: any
  ) {}
  static dispatch = async (order: any, from: any, to: any): Promise<void> => void (await new SendWhatsAppOnOrderStatus().handle(new OrderStatusChanged(order, from, to)))
}
const { save } = Order.prototype
Order.eventsSafe = true
Order.prototype.save = async function (this: any): Promise<boolean> {
  const existed = this.exists, from = existed ? this.getOriginal('status') : null, moves = !existed || this.isDirty('status')
  if (moves && R.prop(this, 'left_shop_at') === null && R.t(OrderStatus.leftShop(R.prop(this, 'status')))) this.setAttribute('left_shop_at', F.now())
  const done = await save.call(this)
  if (moves && !R.t(R.prop(this, 'is_held'))) await DB.afterCommit(() => OrderStatusChanged.dispatch(this, from, R.s(R.prop(this, 'status'))))
  return done
}

/** ‎OrderLineRemoval‎ وروابطُه (booted): سجلٌّ يُكتب مرّةً، لا يُعدَّل ولا يُحذف وحده */
for (const [Model, changed, deleted] of [
  [OrderLineRemoval, 'An order line removal record is written once and never changed.', 'An order line removal record is never deleted on its own — it goes only with its shop.'],
  [OrderLineRemovalLink, 'An order line removal link is written once and never changed.', 'An order line removal link is never deleted on its own.'],
] as [any, string, string][]) {
  const write = Model.prototype.save
  Model.eventsSafe = true
  Model.prototype.save = function (this: any): Promise<boolean> {
    if (this.exists && this.isDirty()) throw new RuntimeException(changed)
    return write.call(this)
  }
  Model.prototype.delete = () => {
    throw new RuntimeException(deleted)
  }
}
