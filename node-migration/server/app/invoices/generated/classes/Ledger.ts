// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Account } from './Account.js'
import { Demo } from './Demo.js'
import { LedgerRefused } from './LedgerRefused.js'
import { Business } from './Business.js'
import { BooksPeriod } from './BooksPeriod.js'
import { JournalEntry } from './JournalEntry.js'
import { JournalLine } from './JournalLine.js'
import { Bank } from './Bank.js'
import { R, F, Schema, RuntimeException, DB } from '../../render/runtime.js'

export class Ledger {
  static fqcn = 'App\\Support\\Ledger'
  static get REVENUE_TYPE(): any {
    return R.once(this, 'REVENUE_TYPE', () => 'إيراد')
  }
  static get EXPENSE_TYPE(): any {
    return R.once(this, 'EXPENSE_TYPE', () => 'مصروف')
  }
  static get DEFAULT_CHART(): any {
    return R.once(this, 'DEFAULT_CHART', () =>
      R.l(
        R.l(
          '1',
          'الأصول',
          'أصل',
          'debit',
          null,
          R.l(
            R.l('1100', 'الصندوق', 'أصل', 'debit', 'cash'),
            R.l('1200', 'البنك', 'أصل', 'debit', 'bank'),
            R.l('1250', 'ضريبة المدخلات', 'أصل', 'debit', 'tax_input'),
            R.l('1300', 'ذمم العملاء', 'أصل', 'debit', 'receivable'),
            R.l('1350', 'شيكات تحت التحصيل', 'أصل', 'debit', 'cheques_receivable'),
            R.l('1360', 'Paymob تحت التسوية', 'أصل', 'debit', 'paymob_clearing'),
            R.l('1370', 'مستحقّ على البوتيكات', 'أصل', 'debit', 'boutique_receivable'),
            R.l('1400', 'المخزون', 'أصل', 'debit', 'inventory'),
            R.l('1450', 'سلف الموظفين', 'أصل', 'debit', 'employee_advances'),
            R.l('1460', 'مصروفات مدفوعة مقدّمًا', 'أصل', 'debit', 'prepaid_expenses'),
            R.l('1500', 'الأصول الثابتة', 'أصل', 'debit', 'fixed_assets'),
            R.l('1590', 'مجمّع الإهلاك', 'أصل', 'credit', 'accumulated_depreciation')
          )
        ),
        R.l(
          '2',
          'الخصوم',
          'خصم',
          'credit',
          null,
          R.l(
            R.l('2100', 'ذمم الموردين', 'خصم', 'credit', 'payable'),
            R.l('2200', 'رواتب مستحقّة', 'خصم', 'credit', 'salaries_payable'),
            R.l('2210', 'مصروفات مستحقّة', 'خصم', 'credit', 'accrued_expenses'),
            R.l('2220', 'تأمينات اجتماعية مستحقة', 'خصم', 'credit', 'social_protection_payable'),
            R.l('2230', 'غرامات محتجزة (التزام مؤقت)', 'خصم', 'credit', 'penalties_held'),
            R.l('2250', 'مخصص مكافأة نهاية الخدمة', 'خصم', 'credit', 'eosb_provision'),
            R.l('2300', 'ضريبة مستحقّة', 'خصم', 'credit', 'tax_payable'),
            R.l('2150', 'بضاعة مستلمة بلا فاتورة', 'خصم', 'credit', 'goods_received_not_invoiced'),
            R.l('2160', 'مستحقّات البوتيكات', 'خصم', 'credit', 'boutique_payable')
          )
        ),
        R.l(
          '3',
          'حقوق الملكية',
          'حقوق ملكية',
          'credit',
          null,
          R.l(
            R.l('3100', 'رأس المال', 'حقوق ملكية', 'credit', 'capital'),
            R.l('3200', 'الأرباح المحتجزة', 'حقوق ملكية', 'credit', 'retained_earnings'),
            R.l('3150', 'أرصدة افتتاحيّة', 'حقوق ملكية', 'credit', 'opening_balance_equity'),
            R.l('3300', 'مسحوبات المالك', 'حقوق ملكية', 'debit', 'drawings')
          )
        ),
        R.l(
          '4',
          'الإيرادات',
          'إيراد',
          'credit',
          null,
          R.l(
            R.l('4100', 'إيراد المبيعات', 'إيراد', 'credit', 'sales'),
            R.l('4150', 'مبيعات الموقع الإلكتروني', 'إيراد', 'credit', 'sales_website'),
            R.l('4800', 'إيرادات أخرى', 'إيراد', 'credit', 'other_income'),
            R.l('4900', 'مردودات المبيعات', 'إيراد', 'debit', 'sales_returns'),
            R.l('4190', 'حصص البوتيك (مقابل إيراد)', 'إيراد', 'debit', 'boutique_shares')
          )
        ),
        R.l(
          '5',
          'المصروفات',
          'مصروف',
          'debit',
          null,
          R.l(
            R.l('5100', 'تكلفة البضاعة المباعة', 'مصروف', 'debit', 'cogs'),
            R.l('5110', 'تكلفة بضاعة الأمانة', 'مصروف', 'debit', 'consigned_cogs'),
            R.l('5200', 'الرواتب والأجور', 'مصروف', 'debit', 'salaries'),
            R.l('5210', 'مصروف مكافأة نهاية الخدمة', 'مصروف', 'debit', 'eosb_expense'),
            R.l('5220', 'مصروف تأمينات اجتماعية', 'مصروف', 'debit', 'social_protection_expense'),
            R.l('5300', 'الإيجار', 'مصروف', 'debit', 'rent'),
            R.l('5400', 'مصروف الإهلاك', 'مصروف', 'debit', 'depreciation'),
            R.l('5500', 'الكهرباء والماء', 'مصروف', 'debit', 'utilities'),
            R.l('5600', 'التسويق والإعلان', 'مصروف', 'debit', 'marketing'),
            R.l('5700', 'الصيانة', 'مصروف', 'debit', 'maintenance'),
            R.l('5800', 'النقل والتوصيل', 'مصروف', 'debit', 'transport'),
            R.l('5150', 'مشتريات مباشرة', 'مصروف', 'debit', 'direct_purchases'),
            R.l('5120', 'فاقد وتلف', 'مصروف', 'debit', 'stock_loss'),
            R.l('5850', 'رسوم بوابات الدفع', 'مصروف', 'debit', 'payment_gateway_fees'),
            R.l('5900', 'مصروفات أخرى', 'مصروف', 'debit', 'other_expenses')
          )
        )
      )
    )
  }

  static async account($businessId: any, $systemKey: any): Promise<any> {
    let $account: any
    $businessId = R.int($businessId)
    $systemKey = R.s($systemKey)
    $account = await R.call(
      R.call(Account.query().where('business_id', $businessId), 'where', [
        'system_key',
        $systemKey,
      ]),
      'first',
      []
    )
    if (R.t($account)) {
      return $account
    }
    await Ledger.ensureSystemAccounts($businessId)
    return await R.call(
      R.call(Account.query().where('business_id', $businessId), 'where', [
        'system_key',
        $systemKey,
      ]),
      'first',
      []
    )
  }

  static async assertOwnSource($businessId: any, $sourceable: any): Promise<any> {
    let $owner: any
    $businessId = R.int($businessId)
    if ($sourceable == null) {
      return null
    }
    $owner = null
    if (
      R.isA($sourceable, 'Illuminate\\Database\\Eloquent\\Model') &&
      R.t(R.prop($sourceable, 'exists')) &&
      R.call($sourceable, 'getKey', []) != null
    ) {
      $owner = F.array_key_exists('business_id', R.call($sourceable, 'getAttributes', []))
        ? R.call($sourceable, 'getAttribute', ['business_id'])
        : R.t(await Schema.hasColumn(R.call($sourceable, 'getTable', []), 'business_id'))
          ? await R.call(
              R.call(R.call($sourceable, 'newQueryWithoutScopes', []), 'whereKey', [
                R.call($sourceable, 'getKey', []),
              ]),
              'value',
              ['business_id']
            )
          : null
    }
    if ($owner == null || !R.same(R.int($owner), $businessId)) {
      R.raise(new RuntimeException(F.__('مرجعُ هذا القيد لا يتبع هذا النشاط، فلم يُكتب القيد.')))
    }
  }

  static boutiqueShareLines(
    $businessId: any,
    $start: any = null,
    $end: any = null,
    $branchId: any = null
  ): any {
    $businessId = R.int($businessId)
    if ($branchId != null) $branchId = R.int($branchId)
    return R.call(Ledger.postedLines($businessId, $start, $end, $branchId), 'where', [
      'accounts.system_key',
      'boutique_shares',
    ])
  }

  static async boutiqueShares(
    $businessId: any,
    $start: any = null,
    $end: any = null,
    $branchId: any = null
  ): Promise<any> {
    $businessId = R.int($businessId)
    if ($branchId != null) $branchId = R.int($branchId)
    return F.round(
      R.num(
        await R.call(Ledger.boutiqueShareLines($businessId, $start, $end, $branchId), 'sum', [
          DB.raw('journal_lines.debit - journal_lines.credit'),
        ])
      ),
      3
    )
  }

  static consignedCostLines(
    $businessId: any,
    $start: any = null,
    $end: any = null,
    $branchId: any = null
  ): any {
    $businessId = R.int($businessId)
    if ($branchId != null) $branchId = R.int($branchId)
    return R.call(Ledger.postedLines($businessId, $start, $end, $branchId), 'where', [
      'accounts.system_key',
      'consigned_cogs',
    ])
  }

  static async creditByBucket($lines: any, $unit: any): Promise<any> {
    let $bucket: any
    $unit = R.s($unit)
    if ($unit === 'hour') {
      R.call($lines, 'leftJoin', [
        'orders',
        ($j: any): any =>
          R.call(R.call($j, 'on', ['orders.id', '=', 'journal_entries.sourceable_id']), 'where', [
            'journal_entries.sourceable_type',
            'App\\Models\\Order',
          ]),
      ])
      $bucket =
        'COALESCE(' +
        R.s(Demo.bucketSql('COALESCE(orders.ordered_at, orders.created_at)', 'hour')) +
        ", '00')"
    } else {
      $bucket = Demo.bucketSql('journal_entries.entry_date', $unit)
    }
    return R.call(
      R.call(
        await R.call(
          R.call(
            R.call($lines, 'selectRaw', [
              '' +
                R.s($bucket) +
                ' as bucket, SUM(journal_lines.credit - journal_lines.debit) as v',
            ]),
            'groupBy',
            ['bucket']
          ),
          'get',
          []
        ),
        'mapWithKeys',
        [($r: any): any => R.m([R.s(R.prop($r, 'bucket')), R.num(R.prop($r, 'v'))])]
      ),
      'all',
      []
    )
  }

  static async ensureSystemAccounts($businessId: any): Promise<any> {
    let $existing: any,
      $added: any,
      $code: any,
      $name: any,
      $type: any,
      $side: any,
      $key: any,
      $children: any,
      $ccode: any,
      $cname: any,
      $ctype: any,
      $cside: any,
      $ckey: any,
      $parent: any
    $businessId = R.int($businessId)
    if (!R.t(await R.call(Account.query().where('business_id', $businessId), 'exists', []))) {
      return await Ledger.seedChart($businessId)
    }
    $existing = R.call(
      R.call(
        await R.call(Account.query().where('business_id', $businessId), 'pluck', ['system_key']),
        'filter',
        []
      ),
      'all',
      []
    )
    $added = 0
    L1: for (const [, v1] of R.each(Ledger.DEFAULT_CHART)) {
      $code = R.at(v1, 0)
      $name = R.at(v1, 1)
      $type = R.at(v1, 2)
      $side = R.at(v1, 3)
      $key = R.at(v1, 4)
      $children = R.at(v1, 5)
      L2: for (const [, v2] of R.each($children)) {
        $ccode = R.at(v2, 0)
        $cname = R.at(v2, 1)
        $ctype = R.at(v2, 2)
        $cside = R.at(v2, 3)
        $ckey = R.at(v2, 4)
        if (F.in_array($ckey, $existing, true)) {
          continue L2
        }
        $parent = await Account.query().firstOrCreate(
          R.m(['business_id', $businessId], ['code', $code]),
          R.m(['name', $name], ['type', $type], ['normal_side', $side], ['system_key', $key])
        )
        await Account.query().create(
          R.m(
            ['business_id', $businessId],
            ['parent_id', R.prop($parent, 'id')],
            ['code', await Ledger.freeCode($businessId, $ccode)],
            ['name', $cname],
            ['type', $ctype],
            ['normal_side', $cside],
            ['system_key', $ckey]
          )
        )
        ;($added = R.num($added) + 1) - 1
      }
    }
    return $added
  }

  static async freeCode($businessId: any, $wanted: any): Promise<any> {
    let $code: any, $n: any
    $businessId = R.int($businessId)
    $wanted = R.s($wanted)
    $code = $wanted
    $n = 0
    L3: while (
      R.t(
        await R.call(
          R.call(Account.query().where('business_id', $businessId), 'where', ['code', $code]),
          'exists',
          []
        )
      )
    ) {
      $code = R.s($wanted) + '-' + R.s(($n = R.num($n) + 1))
    }
    return $code
  }

  static async netRevenue(
    $businessId: any,
    $start: any = null,
    $end: any = null,
    $branchId: any = null
  ): Promise<any> {
    $businessId = R.int($businessId)
    if ($branchId != null) $branchId = R.int($branchId)
    return F.round(
      R.num(
        await R.call(Ledger.revenueLines($businessId, $start, $end, $branchId), 'sum', [
          DB.raw('journal_lines.credit - journal_lines.debit'),
        ])
      ),
      3
    )
  }

  static operatingExpenseLines(
    $businessId: any,
    $start: any = null,
    $end: any = null,
    $branchId: any = null
  ): any {
    $businessId = R.int($businessId)
    if ($branchId != null) $branchId = R.int($branchId)
    return R.call(
      R.call(Ledger.postedLines($businessId, $start, $end, $branchId), 'where', [
        'accounts.type',
        Ledger.EXPENSE_TYPE,
      ]),
      'where',
      [
        ($q: any): any =>
          R.call(R.call($q, 'whereNull', ['accounts.system_key']), 'orWhereNotIn', [
            'accounts.system_key',
            R.l('cogs', 'consigned_cogs'),
          ]),
      ]
    )
  }

  static async operatingExpenses(
    $businessId: any,
    $start: any = null,
    $end: any = null,
    $branchId: any = null
  ): Promise<any> {
    $businessId = R.int($businessId)
    if ($branchId != null) $branchId = R.int($branchId)
    return F.round(
      R.num(
        await R.call(Ledger.operatingExpenseLines($businessId, $start, $end, $branchId), 'sum', [
          DB.raw('journal_lines.debit - journal_lines.credit'),
        ])
      ),
      3
    )
  }

  static async outputTax(
    $businessId: any,
    $start: any = null,
    $end: any = null,
    $branchId: any = null
  ): Promise<any> {
    $businessId = R.int($businessId)
    if ($branchId != null) $branchId = R.int($branchId)
    return F.round(
      R.num(
        await R.call(Ledger.outputTaxLines($businessId, $start, $end, $branchId), 'sum', [
          DB.raw('journal_lines.credit - journal_lines.debit'),
        ])
      ),
      3
    )
  }

  static outputTaxLines(
    $businessId: any,
    $start: any = null,
    $end: any = null,
    $branchId: any = null
  ): any {
    $businessId = R.int($businessId)
    if ($branchId != null) $branchId = R.int($branchId)
    return R.call(
      R.call(Ledger.postedLines($businessId, $start, $end, $branchId), 'where', [
        'accounts.system_key',
        'tax_payable',
      ]),
      'whereExists',
      [
        ($q: any): any =>
          R.call(
            R.call(
              R.call(
                R.call(R.call($q, 'selectRaw', ['1']), 'from', ['journal_lines as rl']),
                'join',
                ['accounts as ra', 'ra.id', '=', 'rl.account_id']
              ),
              'whereColumn',
              ['rl.journal_entry_id', 'journal_entries.id']
            ),
            'where',
            ['ra.type', Ledger.REVENUE_TYPE]
          ),
      ]
    )
  }

  static async post(
    $businessId: any,
    $description: any,
    $lines: any,
    $date: any = null,
    $source: any = 'يدوي',
    $branchId: any = null,
    $userId: any = null,
    $sourceable: any = null,
    $unwinding: any = false
  ): Promise<any> {
    $businessId = R.int($businessId)
    $description = R.s($description)
    $source = R.s($source)
    if ($branchId != null) $branchId = R.int($branchId)
    if ($userId != null) $userId = R.int($userId)
    $unwinding = R.t($unwinding)
    if (F.count($lines) < 2) {
      R.raise(new LedgerRefused(F.__('القيد يحتاج سطرين على الأقل: مدين ودائن')))
    }
    await Ledger.assertOwnSource($businessId, $sourceable)
    return await DB.transaction(async () => {
      let $entry: any,
        $sides: any,
        $line: any,
        $account: any,
        $debit: any,
        $credit: any,
        $side: any,
        $seen: any
      await R.call(R.call(Business.query().whereKey($businessId), 'lockForUpdate', []), 'first', [])
      await BooksPeriod.assertOpen($businessId, $date ?? F.now())
      $entry = await JournalEntry.query().create(
        R.m(
          ['business_id', $businessId],
          ['branch_id', $branchId],
          ['number', await JournalEntry.nextNumber($businessId)],
          ['entry_date', R.call($date ?? F.now(), 'toDateString', [])],
          ['description', $description],
          ['source', $source],
          ['sourceable_type', R.t($sourceable) ? R.cls($sourceable) : null],
          ['sourceable_id', R.prop($sourceable, 'id')],
          ['created_by', $userId]
        )
      )
      $sides = R.l()
      L4: for (const [, v4] of R.each($lines)) {
        $line = v4
        $account = R.isA(R.at($line, 'account'), 'App\\Models\\Account')
          ? R.at($line, 'account')
          : await Ledger.resolve($businessId, R.s(R.at($line, 'account')))
        if (!R.t($account)) {
          R.raise(
            new LedgerRefused(
              F.__('حسابٌ غير موجود في الشجرة: :key', R.m(['key', R.s(R.at($line, 'account'))]))
            )
          )
        }
        if (!R.t($unwinding) && !R.t(await R.call($account, 'isPostable', []))) {
          R.raise(
            new LedgerRefused(
              F.__(
                'لا يُرحَّل إلى «:name»: حسابٌ مغلق أو له حسابات فرعية',
                R.m(['name', R.prop($account, 'name')])
              )
            )
          )
        }
        $debit = F.round(R.num(R.at($line, 'debit') ?? 0), 3)
        $credit = F.round(R.num(R.at($line, 'credit') ?? 0), 3)
        if (R.same(R.cmp($debit, 0) > 0, R.cmp($credit, 0) > 0)) {
          R.raise(new LedgerRefused(F.__('كل سطر إمّا مدينٌ وإمّا دائن — لا كلاهما ولا واحدَ منهما')))
        }
        $side = R.cmp($debit, 0) > 0 ? 'd' : 'c'
        $seen = R.at($sides, R.prop($account, 'id')) ?? null
        if ($seen != null && !R.same($seen, $side)) {
          R.raise(
            new LedgerRefused(
              F.__(
                '«:name» في طرفي القيد معًا — مدينًا ودائنًا: قيدٌ يُلغي نفسه ولا يحرّك رصيدًا.',
                R.m(['name', R.prop($account, 'name')])
              )
            )
          )
        }
        $sides = R.put($sides, [R.prop($account, 'id')], R.cp($side))
        await JournalLine.query().create(
          R.m(
            ['journal_entry_id', R.prop($entry, 'id')],
            ['account_id', R.prop($account, 'id')],
            ['debit', $debit],
            ['credit', $credit],
            ['memo', R.at($line, 'memo') ?? null]
          )
        )
      }
      await R.call($entry, 'post', [])
      return await R.call($entry, 'fresh', ['lines'])
    })
  }

  static postedLines($businessId: any, $start: any, $end: any, $branchId: any): any {
    $businessId = R.int($businessId)
    if ($branchId != null) $branchId = R.int($branchId)
    return R.call(
      R.call(
        R.call(
          R.call(
            R.call(
              R.call(
                R.call(
                  R.call(DB.table('journal_lines'), 'join', [
                    'journal_entries',
                    'journal_entries.id',
                    '=',
                    'journal_lines.journal_entry_id',
                  ]),
                  'join',
                  ['accounts', 'accounts.id', '=', 'journal_lines.account_id']
                ),
                'where',
                ['journal_entries.business_id', $businessId]
              ),
              'where',
              ['accounts.business_id', $businessId]
            ),
            'where',
            ['journal_entries.posted', true]
          ),
          'when',
          [
            $start,
            ($q: any): any =>
              R.call($q, 'where', [
                'journal_entries.entry_date',
                '>=',
                R.call($start, 'toDateString', []),
              ]),
          ]
        ),
        'when',
        [
          $end,
          ($q: any): any =>
            R.call($q, 'where', [
              'journal_entries.entry_date',
              '<',
              R.call($end, 'toDateString', []),
            ]),
        ]
      ),
      'when',
      [
        $branchId != null,
        ($q: any): any => R.call($q, 'where', ['journal_entries.branch_id', $branchId]),
      ]
    )
  }

  static async resolve($businessId: any, $key: any): Promise<any> {
    $businessId = R.int($businessId)
    $key = R.s($key)
    if ($key === 'bank') {
      return (await Bank.leaf($businessId)) ?? (await Ledger.account($businessId, 'bank'))
    }
    return await Ledger.account($businessId, $key)
  }

  static revenueLines(
    $businessId: any,
    $start: any = null,
    $end: any = null,
    $branchId: any = null
  ): any {
    $businessId = R.int($businessId)
    if ($branchId != null) $branchId = R.int($branchId)
    return R.call(Ledger.postedLines($businessId, $start, $end, $branchId), 'where', [
      'accounts.type',
      Ledger.REVENUE_TYPE,
    ])
  }

  static async reverse(
    $entry: any,
    $date: any = null,
    $userId: any = null,
    $reason: any = null
  ): Promise<any> {
    if ($userId != null) $userId = R.int($userId)
    if ($reason != null) $reason = R.s($reason)
    return await DB.transaction(async () => {
      let $original: any, $lines: any, $tail: any, $reversal: any
      $original = await R.call(
        R.call(JournalEntry.query().whereKey(R.prop($entry, 'id')), 'lockForUpdate', []),
        'first',
        []
      )
      if (!R.t($original) || R.t(R.prop($original, 'reversed_at'))) {
        return null
      }
      $lines = R.call(
        await R.call(
          await R.call(R.call(R.call($original, 'lines', []), 'with', ['account']), 'get', []),
          'map',
          [
            async ($line: any) =>
              R.m(
                ['account', await R.prop($line, 'account')],
                ['debit', R.num(R.prop($line, 'credit'))],
                ['credit', R.num(R.prop($line, 'debit'))],
                ['memo', R.prop($line, 'memo')]
              ),
          ]
        ),
        'all',
        []
      )
      if (F.count($lines) < 2) {
        return null
      }
      $tail = R.t($reason) ? ' — ' + R.s($reason) : ''
      $reversal = await Ledger.post(
        R.prop($original, 'business_id'),
        F.mb_substr(
          F.mb_substr(
            R.s(F.__('عكس: ')) + R.s(R.prop($original, 'description')),
            0,
            F.max(0, 255 - F.mb_strlen($tail))
          ) + R.s($tail),
          0,
          255
        ),
        $lines,
        $date ?? F.now(),
        F.mb_substr(R.s(F.__('عكس ')) + R.s(R.prop($original, 'source')), 0, 30),
        R.prop($original, 'branch_id'),
        $userId,
        await R.prop($original, 'sourceable'),
        true
      )
      await R.call($reversal, 'update', [R.m(['reverses_id', R.prop($original, 'id')])])
      await R.call($original, 'update', [R.m(['reversed_at', F.now()])])
      return $reversal
    })
  }

  static async seedChart($businessId: any): Promise<any> {
    let $created: any
    $businessId = R.int($businessId)
    if (R.t(await R.call(Account.query().where('business_id', $businessId), 'exists', []))) {
      return 0
    }
    $created = 0
    await DB.transaction(async () => {
      let $code: any,
        $name: any,
        $type: any,
        $side: any,
        $key: any,
        $children: any,
        $parent: any,
        $ccode: any,
        $cname: any,
        $ctype: any,
        $cside: any,
        $ckey: any
      L5: for (const [, v5] of R.each(Ledger.DEFAULT_CHART)) {
        $code = R.at(v5, 0)
        $name = R.at(v5, 1)
        $type = R.at(v5, 2)
        $side = R.at(v5, 3)
        $key = R.at(v5, 4)
        $children = R.at(v5, 5)
        $parent = await Account.query().create(
          R.m(
            ['business_id', $businessId],
            ['code', $code],
            ['name', $name],
            ['type', $type],
            ['normal_side', $side],
            ['system_key', $key]
          )
        )
        ;($created = R.num($created) + 1) - 1
        L6: for (const [, v6] of R.each($children)) {
          $ccode = R.at(v6, 0)
          $cname = R.at(v6, 1)
          $ctype = R.at(v6, 2)
          $cside = R.at(v6, 3)
          $ckey = R.at(v6, 4)
          await Account.query().create(
            R.m(
              ['business_id', $businessId],
              ['parent_id', R.prop($parent, 'id')],
              ['code', $ccode],
              ['name', $cname],
              ['type', $ctype],
              ['normal_side', $cside],
              ['system_key', $ckey]
            )
          )
          ;($created = R.num($created) + 1) - 1
        }
      }
    })
    return $created
  }
}
R.register(Ledger)
