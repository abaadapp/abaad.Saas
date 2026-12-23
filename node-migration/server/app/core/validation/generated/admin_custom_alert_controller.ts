/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\CustomAlertController@validated#1 — app/Http/Controllers/Admin/CustomAlertController.php:79
 * في المصدر: $rules */
export const validated = (): RuleSet => ({
  rules: {
    type: ['required', 'in:"rule","reminder"'],
    message: ['required', 'string', 'max:255'],
    section: [
      'required',
      'in:"dashboard","customers","products","orders","marketing","inventory","finance","expenses","settings","website","integrations","suppliers","purchases","employees","pos","reports","preparation"',
    ],
    color: ['nullable', 'in:"warning","danger","info","success"'],
    due_at: ['required', 'date'],
  },
})
