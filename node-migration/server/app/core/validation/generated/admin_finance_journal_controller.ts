/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type Id, type RuleSet } from '../rule_set.js'

/** Admin\Finance\JournalController@store#1 — app/Http/Controllers/Admin/Finance/JournalController.php:131
 * في المصدر: $bid */
export const store = (p: { bid: Id }): RuleSet => ({
  rules: {
    'entry_date': ['required', 'date'],
    'description': ['required', 'string', 'max:255'],
    'lines': ['required', 'array', 'min:2'],
    'lines.*.account_id': ['required', `exists:accounts,id,business_id,"${p.bid}"`],
    'lines.*.debit': ['nullable', 'numeric', 'min:0'],
    'lines.*.credit': ['nullable', 'numeric', 'min:0'],
    'lines.*.memo': ['nullable', 'string', 'max:255'],
  },
})

/** Admin\Finance\JournalController@reverse#1 — app/Http/Controllers/Admin/Finance/JournalController.php:231 */
export const reverse = (): RuleSet => ({
  rules: {
    reason: ['nullable', 'string', 'max:200'],
  },
})
