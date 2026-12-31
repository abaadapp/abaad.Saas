// حُرّر بيدٍ لقسم «صفحة الروابط» (bio) على Node وحده: لا يُعاد توليدُه، فتُمحى (.claude/rules/node.md)
/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type RuleSet } from '../rule_set.js'

/** Admin\CustomAlertController@validated#1 — app/Http/Controllers/Admin/CustomAlertController.php:79
 * في المصدر: $rules */
export const validated = (p: { context: 'rule' | 'reminder' }): RuleSet => {
  switch (p.context) {
    case 'rule':
      return {
        rules: {
          type: ['required', 'in:"rule","reminder"'],
          message: ['required', 'string', 'max:255'],
          section: [
            'required',
            'in:"dashboard","customers","products","orders","marketing","inventory","finance","expenses","settings","website","bio","integrations","suppliers","purchases","employees","pos","reports","preparation"',
          ],
          color: ['nullable', 'in:"warning","danger","info","success"'],
          metric: [
            'required',
            'in:"daily_sales","monthly_expenses","pending_orders","low_stock_products","dormant_customers","open_purchase_orders","today_profit"',
          ],
          operator: ['required', 'in:">","<"'],
          threshold: ['required', 'numeric'],
        },
      }
    case 'reminder':
      return {
        rules: {
          type: ['required', 'in:"rule","reminder"'],
          message: ['required', 'string', 'max:255'],
          section: [
            'required',
            'in:"dashboard","customers","products","orders","marketing","inventory","finance","expenses","settings","website","bio","integrations","suppliers","purchases","employees","pos","reports","preparation"',
          ],
          color: ['nullable', 'in:"warning","danger","info","success"'],
          due_at: ['required', 'date'],
        },
      }
  }
}
