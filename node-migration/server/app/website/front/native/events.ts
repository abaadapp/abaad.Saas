/** C9 — App\Events\OrderStatusChanged ومستمعُه الوحيد (AppServiceProvider): رسالةُ واتساب للحدث، تُدرج في الطابور ولا تُرسل من هنا */
import { SendWhatsAppOnOrderStatus } from '../generated/classes/SendWhatsAppOnOrderStatus.js'
export class OrderStatusChanged {
  static fqcn = 'App\\Events\\OrderStatusChanged'
  constructor(public order: any, public from: any, public to: any) {}
  static async dispatch(order: any, from: any, to: any) { await new SendWhatsAppOnOrderStatus().handle(new OrderStatusChanged(order, from, to)) }
}
