/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { PrinterAddress } from '../app_rules.js'
import { Rule } from '../rule.js'
import { type RuleSet } from '../rule_set.js'

/** Pos\PeripheralController@validated#1 — app/Http/Controllers/Pos/PeripheralController.php:116
 * في المصدر: $request->input */
export const validated = (p: { context: 'default' | 'network-printer' }): RuleSet => {
  switch (p.context) {
    case 'default':
      return {
        rules: {
          name: ['required', 'string', 'max:60'],
          type: ['required', 'in:"طابعة","ماسح باركود","درج نقدي","شاشة عميل","ميزان"'],
          connection: ['required', 'in:"usb","network","bluetooth"'],
          model: ['nullable', 'string', 'max:60'],
          address: [
            'nullable',
            'string',
            'max:100',
            'required_if:connection,network',
            Rule.when(false, [new PrinterAddress()]),
          ],
          port: ['nullable', 'integer', 'min:1', 'max:65535'],
          paper_width: ['nullable', 'in:"58","80"'],
          auto_print: ['boolean'],
          auto_print_website_confirm: ['boolean'],
          auto_print_customer_invoices: ['boolean'],
          is_receipt_printer: ['boolean'],
          notes: ['nullable', 'string', 'max:500'],
          active: ['boolean'],
        },
        attributes: {
          ar: {
            name: 'اسم الجهاز',
            type: 'النوع',
            connection: 'طريقة التوصيل',
            address: 'العنوان',
          },
          en: { name: 'Device name', type: 'Type', connection: 'Connection', address: 'Address' },
        },
      }
    case 'network-printer':
      return {
        rules: {
          name: ['required', 'string', 'max:60'],
          type: ['required', 'in:"طابعة","ماسح باركود","درج نقدي","شاشة عميل","ميزان"'],
          connection: ['required', 'in:"usb","network","bluetooth"'],
          model: ['nullable', 'string', 'max:60'],
          address: [
            'nullable',
            'string',
            'max:100',
            'required_if:connection,network',
            Rule.when(true, [new PrinterAddress()]),
          ],
          port: ['nullable', 'integer', 'min:1', 'max:65535'],
          paper_width: ['nullable', 'in:"58","80"'],
          auto_print: ['boolean'],
          auto_print_website_confirm: ['boolean'],
          auto_print_customer_invoices: ['boolean'],
          is_receipt_printer: ['boolean'],
          notes: ['nullable', 'string', 'max:500'],
          active: ['boolean'],
        },
        attributes: {
          ar: {
            name: 'اسم الجهاز',
            type: 'النوع',
            connection: 'طريقة التوصيل',
            address: 'العنوان',
          },
          en: { name: 'Device name', type: 'Type', connection: 'Connection', address: 'Address' },
        },
      }
  }
}
