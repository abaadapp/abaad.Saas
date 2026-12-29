/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { RealAttachment } from '../attachment.js'
import { DbRule } from '../rule.js'
import { type Id, type RuleSet } from '../rule_set.js'

/** Admin\Purchasing\SupplierInvoiceController@store#1 — app/Http/Controllers/Admin/Purchasing/SupplierInvoiceController.php:401
 * في المصدر: $bid، $request->input، $this->natureRules */
export const store = (p: { context: 'default' | 'supplier'; bid: Id; id: Id }): RuleSet => {
  switch (p.context) {
    case 'default':
      return {
        rules: {
          supplier_id: ['required', `exists:suppliers,id,business_id,"${p.bid}"`],
          purchase_order_id: [
            'nullable',
            DbRule.raw(`exists:purchase_orders,id,business_id,"${p.bid}"`, [
              [{ t: 'null', c: 'supplier_id', b: 'and' }],
            ]),
            `unique:supplier_invoices,purchase_order_id,NULL,id,business_id,"${p.bid}"`,
          ],
          supplier_ref: ['required', 'string', 'max:60'],
          issued_at: ['required', 'date'],
          due_at: ['nullable', 'date', 'after_or_equal:issued_at'],
          subtotal: ['required', 'numeric', 'min:0'],
          tax: ['nullable', 'numeric', 'min:0'],
          notes: ['nullable', 'string', 'max:1000'],
          attachment: [
            'nullable',
            'file',
            'max:10240',
            'extensions:jpg,jpeg,png,pdf,webp,heic',
            new RealAttachment(),
          ],
          approve_now: ['nullable', 'boolean'],
          override_reason: ['nullable', 'string', 'max:200'],
          purchase_nature: [
            'nullable',
            'in:"stock","operating","direct_nonstock","boutique","fixed_asset"',
          ],
          expense_type: ['nullable', 'string', 'max:255'],
          branch_id: ['nullable', `exists:branches,id,business_id,"${p.bid}"`],
          product_id: ['nullable', `exists:products,id,business_id,"${p.bid}",deleted_at,"NULL"`],
        },
        messages: {
          ar: {
            'purchase_order_id.exists': 'أمر الشراء ليس لهذا المورّد',
            'purchase_order_id.unique': 'هذا الأمر مفوتَرٌ بسندٍ سابق',
          },
          en: {
            'purchase_order_id.exists': 'This purchase order does not belong to this supplier',
            'purchase_order_id.unique': 'This order is already covered by an earlier invoice',
          },
        },
      }
    case 'supplier':
      return {
        rules: {
          supplier_id: ['required', `exists:suppliers,id,business_id,"${p.bid}"`],
          purchase_order_id: [
            'nullable',
            DbRule.raw(`exists:purchase_orders,id,business_id,"${p.bid}"`, [
              [{ t: 'basic', c: 'supplier_id', o: '=', v: p.id, b: 'and' }],
            ]),
            `unique:supplier_invoices,purchase_order_id,NULL,id,business_id,"${p.bid}"`,
          ],
          supplier_ref: ['required', 'string', 'max:60'],
          issued_at: ['required', 'date'],
          due_at: ['nullable', 'date', 'after_or_equal:issued_at'],
          subtotal: ['required', 'numeric', 'min:0'],
          tax: ['nullable', 'numeric', 'min:0'],
          notes: ['nullable', 'string', 'max:1000'],
          attachment: [
            'nullable',
            'file',
            'max:10240',
            'extensions:jpg,jpeg,png,pdf,webp,heic',
            new RealAttachment(),
          ],
          approve_now: ['nullable', 'boolean'],
          override_reason: ['nullable', 'string', 'max:200'],
          purchase_nature: [
            'nullable',
            'in:"stock","operating","direct_nonstock","boutique","fixed_asset"',
          ],
          expense_type: ['nullable', 'string', 'max:255'],
          branch_id: ['nullable', `exists:branches,id,business_id,"${p.bid}"`],
          product_id: ['nullable', `exists:products,id,business_id,"${p.bid}",deleted_at,"NULL"`],
        },
        messages: {
          ar: {
            'purchase_order_id.exists': 'أمر الشراء ليس لهذا المورّد',
            'purchase_order_id.unique': 'هذا الأمر مفوتَرٌ بسندٍ سابق',
          },
          en: {
            'purchase_order_id.exists': 'This purchase order does not belong to this supplier',
            'purchase_order_id.unique': 'This order is already covered by an earlier invoice',
          },
        },
      }
  }
}

/** Admin\Purchasing\SupplierInvoiceController@storeStock#1 — app/Http/Controllers/Admin/Purchasing/SupplierInvoiceController.php:542 */
export const storeStock = (): RuleSet => ({
  rules: {
    'supplier_id': ['required', 'integer'],
    'branch_id': ['required', 'integer'],
    'supplier_ref': ['required', 'string', 'max:60'],
    'issued_at': ['required', 'date'],
    'due_at': ['nullable', 'date', 'after_or_equal:issued_at'],
    'tax_rate': ['nullable', 'numeric', 'min:0', 'max:100'],
    'notes': ['nullable', 'string', 'max:1000'],
    'items': ['required', 'array', 'min:1', 'max:200'],
    'items.*.product_id': ['required', 'integer'],
    'items.*.quantity': ['required', 'integer', 'min:1'],
    'items.*.cost': ['required', 'numeric', 'min:0.001'],
    'items.*.discount': ['nullable', 'numeric', 'min:0'],
  },
  messages: {
    ar: {
      'items.required': 'أضف صنفًا واحدًا على الأقل',
      'items.min': 'أضف صنفًا واحدًا على الأقل',
      'items.*.quantity.min': 'الكمية يجب أن تكون أكبر من صفر',
    },
    en: {
      'items.required': 'Add at least one item',
      'items.min': 'Add at least one item',
      'items.*.quantity.min': 'Quantity must be greater than zero',
    },
  },
  attributes: {
    ar: {
      'items.*.quantity': 'الكمية',
      'items.*.cost': 'تكلفة الوحدة',
      'items.*.discount': 'خصم البند',
    },
    en: {
      'items.*.quantity': 'Quantity',
      'items.*.cost': 'Unit cost',
      'items.*.discount': 'Line discount',
    },
  },
})

/** Admin\Purchasing\SupplierInvoiceController@approve#1 — app/Http/Controllers/Admin/Purchasing/SupplierInvoiceController.php:629
 * في المصدر: $this->natureRules */
export const approve = (p: { bid: Id }): RuleSet => ({
  rules: {
    override_reason: ['nullable', 'string', 'max:200'],
    purchase_nature: [
      'nullable',
      'in:"stock","operating","direct_nonstock","boutique","fixed_asset"',
    ],
    expense_type: ['nullable', 'string', 'max:255'],
    branch_id: ['nullable', `exists:branches,id,business_id,"${p.bid}"`],
    product_id: ['nullable', `exists:products,id,business_id,"${p.bid}",deleted_at,"NULL"`],
  },
})

/** Admin\Purchasing\SupplierInvoiceController@reject#1 — app/Http/Controllers/Admin/Purchasing/SupplierInvoiceController.php:703 */
export const reject = (): RuleSet => ({
  rules: {
    reason: ['required', 'string', 'max:200'],
  },
  attributes: {
    ar: { reason: 'سبب الرفض' },
    en: { reason: 'Rejection reason' },
  },
})

/** Admin\Purchasing\SupplierInvoiceController@cancel#1 — app/Http/Controllers/Admin/Purchasing/SupplierInvoiceController.php:725 */
export const cancel = (): RuleSet => ({
  rules: {
    reason: ['required', 'string', 'max:200'],
  },
  attributes: {
    ar: { reason: 'سبب الإلغاء' },
    en: { reason: 'Cancellation reason' },
  },
})

/** Admin\Purchasing\SupplierInvoiceController@pay#1 — app/Http/Controllers/Admin/Purchasing/SupplierInvoiceController.php:784 */
export const pay = (): RuleSet => ({
  rules: {
    amount: ['required', 'numeric', 'min:0.001'],
    paid_at: ['required', 'date'],
    from: ['required', 'in:"cash","bank"'],
    request_key: ['required', 'string', 'max:64'],
  },
  messages: {
    ar: { 'request_key.required': 'حدّث الصفحة ثم أعد تسجيل السداد.' },
    en: { 'request_key.required': 'Refresh the page, then record the payment again.' },
  },
})

/** Admin\Purchasing\SupplierInvoiceController@pay#2 — app/Http/Controllers/Admin/Purchasing/SupplierInvoiceController.php:807 */
export const pay2 = (): RuleSet => ({
  rules: {
    bank_account_id: ['nullable', 'integer'],
  },
})

/** Admin\Purchasing\SupplierInvoiceController@reversePayment#1 — app/Http/Controllers/Admin/Purchasing/SupplierInvoiceController.php:980 */
export const reversePayment = (): RuleSet => ({
  rules: {
    reason: ['required', 'string', 'max:200'],
  },
  attributes: {
    ar: { reason: 'سبب العكس' },
    en: { reason: 'Reason for reversal' },
  },
})

/** Admin\Purchasing\SupplierInvoiceController@saudPayAtApproval#1 — app/Http/Controllers/Admin/Purchasing/SupplierInvoiceController.php:1002 */
export const saudPayAtApproval = (): RuleSet => ({
  rules: {
    pay_now: ['nullable', 'boolean'],
    pay_from: ['nullable', 'in:"cash","bank"'],
    bank_account_id: ['nullable', 'integer'],
    pay_amount: ['nullable', 'numeric', 'min:0.001'],
    request_key: ['nullable', 'string', 'max:64'],
    pay_at: ['nullable', 'date'],
  },
})
