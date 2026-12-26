// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Transaction } from './Transaction.js'
import { ExpenseType } from './ExpenseType.js'
import { BoutiqueSaleAccrual } from './BoutiqueSaleAccrual.js'
import { JournalEntry } from './JournalEntry.js'
import { R, F } from '../../render/runtime.js'

export class Books {
  static fqcn = 'App\\Support\\Books'
  static get MOVEMENTS(): any {
    return R.once(this, 'MOVEMENTS', () =>
      R.m(
        [
          'expense',
          R.m(
            ['label', 'مصروف'],
            ['hint', 'مالٌ خرج مقابل شيءٍ للمتجر — إيجار، كهرباء، صيانة'],
            ['direction', 'مصروف'],
            ['asks', 'من أين خرج المال؟'],
            ['debit', '@expense'],
            ['credit', '@side']
          ),
        ],
        [
          'other_income',
          R.m(
            ['label', 'دخل آخر (غير المبيعات)'],
            ['hint', 'مالٌ دخل من غير البيع — تعويض، إيجار محلٍّ تملكه، فرق عملة'],
            ['direction', 'دخل'],
            ['asks', 'أين دخل المال؟'],
            ['debit', '@side'],
            ['credit', 'other_income']
          ),
        ],
        [
          'owner_deposit',
          R.m(
            ['label', 'إيداع نقدي من المالك'],
            ['hint', 'مالٌ وضعه المالك في المتجر — ليس بيعًا ولا دخلًا'],
            ['direction', 'دخل'],
            ['asks', 'أين وُضع المال؟'],
            ['debit', '@side'],
            ['credit', 'capital']
          ),
        ],
        [
          'owner_withdrawal',
          R.m(
            ['label', 'سحب مال للمالك'],
            ['hint', 'مالٌ أخذه المالك لنفسه — لا يُنقص ربح المتجر'],
            ['direction', 'مصروف'],
            ['asks', 'من أين أُخذ المال؟'],
            ['debit', 'drawings'],
            ['credit', '@side']
          ),
        ],
        [
          'cash_to_bank',
          R.m(
            ['label', 'تحويل من الصندوق إلى البنك'],
            ['hint', 'المال ينتقل ولا يدخل ولا يخرج — لا يمسّ الربح'],
            ['direction', 'تحويل'],
            ['asks', null],
            ['debit', 'bank'],
            ['credit', 'cash']
          ),
        ],
        [
          'bank_to_cash',
          R.m(
            ['label', 'تحويل من البنك إلى الصندوق'],
            ['hint', 'المال ينتقل ولا يدخل ولا يخرج — لا يمسّ الربح'],
            ['direction', 'تحويل'],
            ['asks', null],
            ['debit', 'cash'],
            ['credit', 'bank']
          ),
        ]
      )
    )
  }
  static get AUTOMATIC(): any {
    return R.once(this, 'AUTOMATIC', () =>
      R.m(
        [Transaction.SALE, 'مبيعات نقطة البيع'],
        [Transaction.WEB_SALE, 'مبيعات الموقع الإلكتروني'],
        [Transaction.ORDER_BALANCE, 'تحصيل متبقّي فاتورة'],
        [Transaction.CUSTOMER_COLLECTION, 'تحصيل فاتورة عميل'],
        [Transaction.SUPPLIER_PAYMENT, 'سداد سند مورّد'],
        [Transaction.ORDER_REFUND, 'ردّ فرق فاتورة'],
        [Transaction.BOUTIQUE_SHEET, 'سداد ورقة بوتيك'],
        [Transaction.BOUTIQUE_PIECES, 'سداد قطع بوتيك'],
        [Transaction.BOUTIQUE_REFUND, 'استرداد رصيد من بوتيك'],
        [Transaction.BOUTIQUE_CLAIM, 'تحصيل مطالبة من بوتيك'],
        [Transaction.BOUTIQUE_HELD, 'سداد معلّق لبوتيك']
      )
    )
  }
  static get EXPENSE_ACCOUNTS(): any {
    return R.once(this, 'EXPENSE_ACCOUNTS', () =>
      R.l(
        'rent',
        'utilities',
        'marketing',
        'maintenance',
        'transport',
        'direct_purchases',
        'other_expenses'
      )
    )
  }
  static get TYPE_ACCOUNTS(): any {
    return R.once(this, 'TYPE_ACCOUNTS', () =>
      R.m(
        ['إيجار', 'rent'],
        ['كهرباء وماء', 'utilities'],
        ['تسويق', 'marketing'],
        ['صيانة', 'maintenance'],
        ['نقل وتوصيل', 'transport'],
        ['مواد خام', 'direct_purchases']
      )
    )
  }
  static get SALE(): any {
    return R.once(this, 'SALE', () => 'مبيعات')
  }

  static async expenseAccount($type: any, $businessId: any = null): Promise<any> {
    let $name: any, $chosen: any
    if ($type != null) $type = R.s($type)
    if ($businessId != null) $businessId = R.int($businessId)
    $name = F.trim(R.s($type))
    if ($businessId != null && $name !== '') {
      $chosen = await R.call(
        R.call(ExpenseType.query().where('business_id', $businessId), 'where', ['name', $name]),
        'value',
        ['account_key']
      )
      if (F.in_array($chosen, Books.EXPENSE_ACCOUNTS, true)) {
        return $chosen
      }
    }
    return R.at(Books.TYPE_ACCOUNTS, $name) ?? 'other_expenses'
  }

  static label($kind: any): any {
    if ($kind != null) $kind = R.s($kind)
    if (R.at(Books.MOVEMENTS, $kind) != null) {
      return F.__(R.at(R.at(Books.MOVEMENTS, $kind), 'label'))
    }
    return R.at(Books.AUTOMATIC, $kind) != null ? F.__(R.at(Books.AUTOMATIC, $kind)) : F.__('حركة')
  }

  static async liveEntriesFor($model: any): Promise<any> {
    return await R.call(
      R.call(
        R.call(
          R.call(
            R.call(
              R.call(JournalEntry.query().where('sourceable_type', R.cls($model)), 'where', [
                'sourceable_id',
                R.prop($model, 'id'),
              ]),
              'whereNull',
              ['reversed_at']
            ),
            'whereNull',
            ['reverses_id']
          ),
          'when',
          [
            R.isA($model, 'App\\Models\\Order'),
            ($q: any): any => R.call($q, 'where', ['source', '<>', BoutiqueSaleAccrual.SOURCE]),
          ]
        ),
        'orderBy',
        ['id']
      ),
      'get',
      []
    )
  }
}
R.register(Books)
