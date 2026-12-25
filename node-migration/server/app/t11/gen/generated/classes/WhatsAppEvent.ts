// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { OrderStatus } from './OrderStatus.js'
import { R, F } from '../../runtime/index.js'

export class WhatsAppEvent {
  static fqcn = "App\\Support\\WhatsAppEvent"
  static get INVOICE_OVERDUE(): any { return R.once(this, 'INVOICE_OVERDUE', () => "invoice_overdue") }
  static get INVOICE_DUE_SOON(): any { return R.once(this, 'INVOICE_DUE_SOON', () => "invoice_due_soon") }
  static get SETTING_KEYS(): any { return R.once(this, 'SETTING_KEYS', () => R.m([WhatsAppEvent.ORDER_RECEIVED, "wa_on_received"], [WhatsAppEvent.ORDER_CONFIRMED, "wa_on_order"], [WhatsAppEvent.ORDER_READY, "wa_on_ready"], [WhatsAppEvent.ORDER_OUT_FOR_DELIVERY, "wa_on_out_for_delivery"], [WhatsAppEvent.ORDER_DELIVERED, "wa_on_delivered"], [WhatsAppEvent.INVOICE_DUE_SOON, "wa_on_invoice_due_soon"], [WhatsAppEvent.INVOICE_OVERDUE, "wa_on_invoice_overdue"], [WhatsAppEvent.INVOICE_PAID, "wa_on_invoice_paid"])) }
  static get INVOICE_PAID(): any { return R.once(this, 'INVOICE_PAID', () => "invoice_paid") }
  static get GUIDED_ORDER(): any { return R.once(this, 'GUIDED_ORDER', () => R.l(WhatsAppEvent.ORDER_PAYMENT_LINK, WhatsAppEvent.ORDER_PAID)) }
  static get ORDER_STATUS_EVENTS(): any { return R.once(this, 'ORDER_STATUS_EVENTS', () => R.l(WhatsAppEvent.ORDER_RECEIVED, WhatsAppEvent.ORDER_CONFIRMED, WhatsAppEvent.ORDER_READY, WhatsAppEvent.ORDER_OUT_FOR_DELIVERY, WhatsAppEvent.ORDER_DELIVERED)) }
  static get INVOICE_SEND(): any { return R.once(this, 'INVOICE_SEND', () => "invoice_send") }
  static get ALL(): any { return R.once(this, 'ALL', () => R.l(WhatsAppEvent.ORDER_RECEIVED, WhatsAppEvent.ORDER_CONFIRMED, WhatsAppEvent.ORDER_READY, WhatsAppEvent.ORDER_OUT_FOR_DELIVERY, WhatsAppEvent.ORDER_DELIVERED, WhatsAppEvent.INVOICE_DUE_SOON, WhatsAppEvent.INVOICE_OVERDUE, WhatsAppEvent.INVOICE_PAID)) }
  static get MANUAL(): any { return R.once(this, 'MANUAL', () => R.l(WhatsAppEvent.INVOICE_SEND)) }
  static get ORDER_CONFIRMED(): any { return R.once(this, 'ORDER_CONFIRMED', () => "order_confirmed") }
  static get ORDER_RECEIVED(): any { return R.once(this, 'ORDER_RECEIVED', () => "order_received") }
  static get ORDER_READY(): any { return R.once(this, 'ORDER_READY', () => "order_ready") }
  static get ORDER_OUT_FOR_DELIVERY(): any { return R.once(this, 'ORDER_OUT_FOR_DELIVERY', () => "order_out_for_delivery") }
  static get ORDER_DELIVERED(): any { return R.once(this, 'ORDER_DELIVERED', () => "order_delivered") }
  static get ORDER_PAYMENT_LINK(): any { return R.once(this, 'ORDER_PAYMENT_LINK', () => "wa_order_payment_link") }
  static get ORDER_PAID(): any { return R.once(this, 'ORDER_PAID', () => "wa_order_paid") }
  static get RIBBON_EVENTS(): any { return R.once(this, 'RIBBON_EVENTS', () => R.l(WhatsAppEvent.ORDER_RECEIVED, WhatsAppEvent.ORDER_CONFIRMED, WhatsAppEvent.ORDER_READY, WhatsAppEvent.ORDER_OUT_FOR_DELIVERY)) }
  static get DEFAULT_EVENTS(): any { return R.once(this, 'DEFAULT_EVENTS', () => R.l(WhatsAppEvent.ORDER_CONFIRMED, WhatsAppEvent.ORDER_READY, WhatsAppEvent.ORDER_OUT_FOR_DELIVERY, WhatsAppEvent.ORDER_DELIVERED, WhatsAppEvent.INVOICE_DUE_SOON, WhatsAppEvent.INVOICE_OVERDUE, WhatsAppEvent.INVOICE_PAID)) }
  static get LABELS(): any { return R.once(this, 'LABELS', () => R.m([WhatsAppEvent.ORDER_RECEIVED, "استلام الطلب"], [WhatsAppEvent.ORDER_CONFIRMED, "تأكيد الطلب"], [WhatsAppEvent.ORDER_READY, "جاهزية الطلب"], [WhatsAppEvent.ORDER_OUT_FOR_DELIVERY, "خروج الطلب للتوصيل"], [WhatsAppEvent.ORDER_DELIVERED, "تسليم الطلب"], [WhatsAppEvent.INVOICE_DUE_SOON, "اقتراب استحقاق فاتورة"], [WhatsAppEvent.INVOICE_OVERDUE, "تأخّر سداد فاتورة"], [WhatsAppEvent.INVOICE_PAID, "إرسال الفاتورة بعد دفعها برابط الدفع"], [WhatsAppEvent.INVOICE_SEND, "إرسال الفاتورة عبر واتساب"], [WhatsAppEvent.ORDER_PAYMENT_LINK, "رابط دفع طلب واتساب"], [WhatsAppEvent.ORDER_PAID, "تأكيد دفع طلب واتساب"])) }
  static get RIBBON_TEMPLATES(): any { return R.once(this, 'RIBBON_TEMPLATES', () => R.m([WhatsAppEvent.ORDER_RECEIVED, "ribbon_order_received"], [WhatsAppEvent.ORDER_CONFIRMED, "ribbon_order_confirmed"], [WhatsAppEvent.ORDER_READY, "ribbon_order_ready"], [WhatsAppEvent.ORDER_OUT_FOR_DELIVERY, "ribbon_order_out_for_delivery"])) }
  static get DEFAULT_TEMPLATES(): any { return R.once(this, 'DEFAULT_TEMPLATES', () => R.m([WhatsAppEvent.ORDER_RECEIVED, "abaad_order_received"], [WhatsAppEvent.ORDER_CONFIRMED, "abaad_order_confirmed"], [WhatsAppEvent.ORDER_READY, "abaad_order_ready"], [WhatsAppEvent.ORDER_OUT_FOR_DELIVERY, "abaad_order_out_for_delivery"], [WhatsAppEvent.ORDER_DELIVERED, "abaad_order_delivered"], [WhatsAppEvent.INVOICE_DUE_SOON, "abaad_invoice_due_soon"], [WhatsAppEvent.INVOICE_OVERDUE, "abaad_invoice_overdue"], [WhatsAppEvent.INVOICE_PAID, "abaad_invoice_paid"])) }
  static get RIBBON_LANGUAGE_TEMPLATES(): any { return R.once(this, 'RIBBON_LANGUAGE_TEMPLATES', () => R.m([WhatsAppEvent.ORDER_RECEIVED, R.m(["en", "ribbon_order_received_en"])])) }
  static get INVOICE_SEND_TEMPLATE(): any { return R.once(this, 'INVOICE_SEND_TEMPLATE', () => "abaad_customer_invoice") }
  static get ON_APPROVAL(): any { return R.once(this, 'ON_APPROVAL', () => R.l(WhatsAppEvent.INVOICE_PAID)) }
  static get RIBBON_GUIDED_TEMPLATES(): any { return R.once(this, 'RIBBON_GUIDED_TEMPLATES', () => R.m([WhatsAppEvent.ORDER_PAYMENT_LINK, "ribbon_payment_link"], [WhatsAppEvent.ORDER_PAID, "ribbon_order_paid"])) }
  static get GUIDED_TEMPLATES(): any { return R.once(this, 'GUIDED_TEMPLATES', () => R.m([WhatsAppEvent.ORDER_PAYMENT_LINK, "abaad_order_payment_link"], [WhatsAppEvent.ORDER_PAID, "abaad_order_paid"])) }

  static allowedForBusiness($businessId: any, $event: any): any {
$businessId = R.int($businessId); $event = R.s($event); 
return F.in_array($event, WhatsAppEvent.eventsForBusiness($businessId), true);
  }

  static eventsForBusiness($businessId: any): any {
$businessId = R.int($businessId); 
return (R.t(WhatsAppEvent.isRibbonBusiness($businessId)) ? WhatsAppEvent.RIBBON_EVENTS : WhatsAppEvent.DEFAULT_EVENTS);
  }

  static forBusinessStatus($businessId: any, $status: any): any {
let _t1: any; $businessId = R.int($businessId); if ($status != null) $status = R.s($status); 
if (!R.t(WhatsAppEvent.isRibbonBusiness($businessId))) {
return WhatsAppEvent.forStatus($status);
}
return (_t1 = $status, (R.same(_t1, OrderStatus.PENDING)) ? WhatsAppEvent.ORDER_RECEIVED : (R.same(_t1, OrderStatus.CONFIRMED)) ? WhatsAppEvent.ORDER_CONFIRMED : (R.same(_t1, OrderStatus.READY)) ? WhatsAppEvent.ORDER_READY : (R.same(_t1, OrderStatus.OUT_FOR_DELIVERY)) ? WhatsAppEvent.ORDER_OUT_FOR_DELIVERY : null);
  }

  static forBusinessTransition($businessId: any, $from: any, $to: any): any {
$businessId = R.int($businessId); if ($from != null) $from = R.s($from); if ($to != null) $to = R.s($to); 
if (((R.t(WhatsAppEvent.isRibbonBusiness($businessId)) && R.same($from, OrderStatus.PENDING)) && R.same($to, OrderStatus.PREPARING))) {
return WhatsAppEvent.ORDER_CONFIRMED;
}
return WhatsAppEvent.forBusinessStatus($businessId, $to);
  }

  static forStatus($status: any): any {
if ($status != null) $status = R.s($status); 
return (R.at(WhatsAppEvent.statusMap(), $status) ?? null);
  }

  static guidedTemplateName($businessId: any, $event: any): any {
$businessId = R.int($businessId); $event = R.s($event); 
return (R.at((R.t(WhatsAppEvent.isRibbonBusiness($businessId)) ? WhatsAppEvent.RIBBON_GUIDED_TEMPLATES : WhatsAppEvent.GUIDED_TEMPLATES), $event) ?? $event);
  }

  static isRibbonBusiness($businessId: any): any {
$businessId = R.int($businessId); 
return F.in_array($businessId, F.array_map("intval", R.arr(F.config("whatsapp.ribbon_businesses", R.l()))), true);
  }

  static label($event: any): any {
$event = R.s($event); 
return F.__((R.at(WhatsAppEvent.LABELS, $event) ?? $event));
  }

  static statusMap(): any {

return R.m([OrderStatus.CONFIRMED, WhatsAppEvent.ORDER_CONFIRMED], [OrderStatus.READY, WhatsAppEvent.ORDER_READY], [OrderStatus.OUT_FOR_DELIVERY, WhatsAppEvent.ORDER_OUT_FOR_DELIVERY], [OrderStatus.DELIVERED, WhatsAppEvent.ORDER_DELIVERED]);
  }

  static templateNameForBusiness($businessId: any, $event: any): any {
$businessId = R.int($businessId); $event = R.s($event); 
if ((R.t(WhatsAppEvent.isRibbonBusiness($businessId)) && (R.at(WhatsAppEvent.RIBBON_TEMPLATES, $event) != null))) {
return R.at(WhatsAppEvent.RIBBON_TEMPLATES, $event);
}
return (R.at(WhatsAppEvent.DEFAULT_TEMPLATES, $event) ?? $event);
  }

  static templateNameForBusinessLanguage($businessId: any, $event: any, $language: any): any {
let $english: any; $businessId = R.int($businessId); $event = R.s($event); if ($language != null) $language = R.s($language); 
$language = F.strtolower(R.s($language));
if ((R.t(WhatsAppEvent.isRibbonBusiness($businessId)) && F.str_starts_with($language, "en"))) {
$english = (R.at(R.at(WhatsAppEvent.RIBBON_LANGUAGE_TEMPLATES, $event), "en") ?? null);
if (($english != null)) {
return $english;
}
}
return WhatsAppEvent.templateNameForBusiness($businessId, $event);
  }
}
R.register(WhatsAppEvent)
