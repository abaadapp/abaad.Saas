// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'

export class InvoiceCorrectionsSwitch {
  static fqcn = 'App\\Support\\InvoiceCorrectionsSwitch'
  static get KEY(): any {
    return R.once(this, 'KEY', () => 'customer_invoice_corrections')
  }

  static pausedReason(): any {
    return F.__(
      'تعديل فواتير العملاء وتصحيحها موقوف مؤقتًا من إدارة المنصّة. ما صدر من فواتير ومستندات تصحيح باقٍ كما هو ويُقرأ، ولا يتغيّر شيء.'
    )
  }
}
R.register(InvoiceCorrectionsSwitch)
