// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Business } from './Business.js'
import { R } from '../../runtime/index.js'

export class CustomerInvoicePreparations {
  static fqcn = "App\\Support\\CustomerInvoicePreparations"

  static async on($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return R.t((await R.call(Business.query().whereKey($businessId), "value", ["customer_invoice_preparation_enabled"])));
  }
}
R.register(CustomerInvoicePreparations)
