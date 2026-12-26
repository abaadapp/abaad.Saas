// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, RuntimeException } from '../../runtime/index.js'

export class WhatsAppOrderPriceChanged extends RuntimeException {
  static fqcn = "App\\Support\\WhatsAppOrderPriceChanged"
  preview: any

  constructor($preview: any) {
super()
void $preview; this.preview = $preview; 
super.__construct("The order total changed since the customer confirmed it.");
  }
}
R.register(WhatsAppOrderPriceChanged)
