/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Pos\OrderEditController@update#1 — app/Http/Controllers/Pos/OrderEditController.php:86
 * في المصدر: $this->piecesRules، $this->settleRules */
export const update = (): RuleSet => ({
  rules: {
    'quantity': ['required', 'integer', 'min:0', 'max:9999'],
    'reason': ['required', 'string', 'min:3', 'max:255'],
    'pieces': ['nullable', 'array:sellable,damaged,lost'],
    'pieces.sellable': ['nullable', 'integer', 'min:0', 'max:9999'],
    'pieces.damaged': ['nullable', 'integer', 'min:0', 'max:9999'],
    'pieces.lost': ['nullable', 'integer', 'min:0', 'max:9999'],
    'settle': ['nullable', 'in:"collected","due","refunded"'],
    'payment_method': ['nullable', 'string', 'max:50', 'required_if:settle,collected,refunded'],
  },
  messages: {
    ar: {
      'reason.required': 'اكتب سبب التعديل — بدونه لا يُعرف لماذا تغيّرت الفاتورة.',
      'reason.min': 'السبب قصير جدًّا — اكتب ما يفهمه من يقرأ الفاتورة لاحقًا.',
    },
    en: {
      'reason.required':
        'State why you are editing it — without that no one knows why the invoice changed.',
      'reason.min':
        'The reason is too short — write what someone reading the invoice later will understand.',
    },
  },
})

/** Pos\OrderEditController@addon#1 — app/Http/Controllers/Pos/OrderEditController.php:134
 * في المصدر: $this->settleRules */
export const addon = (): RuleSet => ({
  rules: {
    quantity: ['required', 'integer', 'min:0', 'max:9999'],
    reason: ['required', 'string', 'min:3', 'max:255'],
    settle: ['nullable', 'in:"collected","due","refunded"'],
    payment_method: ['nullable', 'string', 'max:50', 'required_if:settle,collected,refunded'],
  },
  messages: {
    ar: {
      'reason.required': 'اكتب سبب التعديل — بدونه لا يُعرف لماذا تغيّرت الفاتورة.',
      'reason.min': 'السبب قصير جدًّا — اكتب ما يفهمه من يقرأ الفاتورة لاحقًا.',
    },
    en: {
      'reason.required':
        'State why you are editing it — without that no one knows why the invoice changed.',
      'reason.min':
        'The reason is too short — write what someone reading the invoice later will understand.',
    },
  },
})

/** Pos\OrderEditController@payment#1 — app/Http/Controllers/Pos/OrderEditController.php:174 */
export const payment = (): RuleSet => ({
  rules: {
    payment_method: ['required', 'string', 'max:50'],
    reason: ['required', 'string', 'min:3', 'max:255'],
  },
  messages: {
    ar: {
      'reason.required': 'اكتب سبب التصحيح — بدونه لا يُعرف لماذا تغيّرت الفاتورة.',
      'reason.min': 'السبب قصير جدًّا — اكتب ما يفهمه من يقرأ الفاتورة لاحقًا.',
    },
    en: {
      'reason.required':
        'State why you are correcting it — without that no one knows why the invoice changed.',
      'reason.min':
        'The reason is too short — write what someone reading the invoice later will understand.',
    },
  },
})

/** Pos\OrderEditController@store#1 — app/Http/Controllers/Pos/OrderEditController.php:284
 * في المصدر: $this->lineRules، $this->reasonMessages */
export const store = (): RuleSet => ({
  rules: {
    'product_id': ['required', 'integer'],
    'variant_id': ['nullable', 'integer'],
    'qty': ['required', 'integer', 'min:1', 'max:9999'],
    'addons': ['nullable', 'array', 'max:20'],
    'addons.*.addon_id': ['required', 'integer'],
    'addons.*.qty': ['required', 'integer', 'min:0', 'max:99'],
    'note': ['nullable', 'string', 'max:500'],
    'reason': ['required', 'string', 'min:3', 'max:255'],
    'settle': ['nullable', 'in:"collected","due","refunded"'],
    'payment_method': ['nullable', 'string', 'max:50', 'required_if:settle,collected,refunded'],
  },
  messages: {
    ar: {
      'reason.required': 'اكتب سبب التعديل — بدونه لا يُعرف لماذا تغيّرت الفاتورة.',
      'reason.min': 'السبب قصير جدًّا — اكتب ما يفهمه من يقرأ الفاتورة لاحقًا.',
    },
    en: {
      'reason.required':
        'State why you are editing it — without that no one knows why the invoice changed.',
      'reason.min':
        'The reason is too short — write what someone reading the invoice later will understand.',
    },
  },
})

/** Pos\OrderEditController@replace#1 — app/Http/Controllers/Pos/OrderEditController.php:305
 * في المصدر: $this->lineRules، $this->piecesRules، $this->reasonMessages */
export const replace = (): RuleSet => ({
  rules: {
    'product_id': ['required', 'integer'],
    'variant_id': ['nullable', 'integer'],
    'qty': ['required', 'integer', 'min:1', 'max:9999'],
    'addons': ['nullable', 'array', 'max:20'],
    'addons.*.addon_id': ['required', 'integer'],
    'addons.*.qty': ['required', 'integer', 'min:0', 'max:99'],
    'note': ['nullable', 'string', 'max:500'],
    'reason': ['required', 'string', 'min:3', 'max:255'],
    'settle': ['nullable', 'in:"collected","due","refunded"'],
    'payment_method': ['nullable', 'string', 'max:50', 'required_if:settle,collected,refunded'],
    'pieces': ['nullable', 'array:sellable,damaged,lost'],
    'pieces.sellable': ['nullable', 'integer', 'min:0', 'max:9999'],
    'pieces.damaged': ['nullable', 'integer', 'min:0', 'max:9999'],
    'pieces.lost': ['nullable', 'integer', 'min:0', 'max:9999'],
  },
  messages: {
    ar: {
      'reason.required': 'اكتب سبب التعديل — بدونه لا يُعرف لماذا تغيّرت الفاتورة.',
      'reason.min': 'السبب قصير جدًّا — اكتب ما يفهمه من يقرأ الفاتورة لاحقًا.',
    },
    en: {
      'reason.required':
        'State why you are editing it — without that no one knows why the invoice changed.',
      'reason.min':
        'The reason is too short — write what someone reading the invoice later will understand.',
    },
  },
})

/** Pos\OrderEditController@note#1 — app/Http/Controllers/Pos/OrderEditController.php:327
 * في المصدر: $this->reasonMessages */
export const note = (): RuleSet => ({
  rules: {
    note: ['nullable', 'string', 'max:500'],
    reason: ['required', 'string', 'min:3', 'max:255'],
  },
  messages: {
    ar: {
      'reason.required': 'اكتب سبب التعديل — بدونه لا يُعرف لماذا تغيّرت الفاتورة.',
      'reason.min': 'السبب قصير جدًّا — اكتب ما يفهمه من يقرأ الفاتورة لاحقًا.',
    },
    en: {
      'reason.required':
        'State why you are editing it — without that no one knows why the invoice changed.',
      'reason.min':
        'The reason is too short — write what someone reading the invoice later will understand.',
    },
  },
})

/** Pos\OrderEditController@collect#1 — app/Http/Controllers/Pos/OrderEditController.php:352
 * في المصدر: $this->reasonMessages */
export const collect = (): RuleSet => ({
  rules: {
    payment_method: ['required', 'string', 'max:50'],
    reason: ['required', 'string', 'min:3', 'max:255'],
  },
  messages: {
    ar: {
      'reason.required': 'اكتب سبب التعديل — بدونه لا يُعرف لماذا تغيّرت الفاتورة.',
      'reason.min': 'السبب قصير جدًّا — اكتب ما يفهمه من يقرأ الفاتورة لاحقًا.',
    },
    en: {
      'reason.required':
        'State why you are editing it — without that no one knows why the invoice changed.',
      'reason.min':
        'The reason is too short — write what someone reading the invoice later will understand.',
    },
  },
})
