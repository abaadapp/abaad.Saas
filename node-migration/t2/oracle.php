<?php

// T2 — ثوابت عمليّة المصروف تُولَّد من شيفرة Laravel نفسها (لا تُنسخ يدويًّا) → t2/data/constants.json
require dirname(__DIR__).'/t4/boot.php';

use App\Models\Expense;
use App\Support\Books;
use App\Support\BooksPeriod;
use App\Support\ExpenseScope;
use App\Support\PaymentMethods;

$messages = [];
foreach (['ar', 'en'] as $locale) {
    app()->setLocale($locale);
    $messages[$locale] = [
        'saved' => __('تم تسجيل المصروف بنجاح'),
        'entry_prefix' => __('مصروف: '),
        'scope' => __('اختر نطاق المصروف.'),
        'branch' => __('اختر فرعًا من فروع متجرك.'),
        'failed' => __('تعذّر ترحيل المصروف إلى الدفتر — لم يُسجَّل شيء.'),
        'replayed' => __('هذا المصروف سُجّل من قبل (:n) — ولم يُكتب ثانيةً.'),
        'replayed_deleted' => __('هذا المصروف سُجّل من قبل (:n) ثمّ حُذف — ولم يُكتب ثانيةً.'),
        'key_reused' => __('مفتاح هذا المصروف استُعمل لمصروفٍ بتفاصيل أخرى — لم يُكتب شيء. افتح نافذة المصروف من جديد.'),
    ];
}

$out = [
    'TYPE_ACCOUNTS' => Books::TYPE_ACCOUNTS,
    'EXPENSE_ACCOUNTS' => Books::EXPENSE_ACCOUNTS,
    'BANK_METHODS' => PaymentMethods::BANK_METHODS,
    'SOURCE' => Books::EXPENSE,
    'PAID' => Expense::PAID,
    'CLOSED_SETTING' => BooksPeriod::SETTING,
    'SCOPES' => ExpenseScope::ALL,
    'SCOPE_BUSINESS' => ExpenseScope::BUSINESS,
    'SCOPE_BRANCH' => ExpenseScope::BRANCH,
    'SOURCEABLE' => Expense::class,
    'POLICY_KEYS' => [Books::PREPAID_KEY, Books::BANK_CHOICE_KEY, Books::ACCRUAL_KEY],
    'MESSAGES' => $messages,
    'SUPPLIER_APPROVED' => \App\Support\SupplierInvoices::APPROVED,
    'SAUD_BUSINESSES' => array_map('intval', (array) config('storefront.saud_purchases_expense_link_businesses', [])),
    'NUMBER_FIELDS' => \App\Http\Middleware\NormalizeNumbers::FIELDS,
    'NUMBER_UNTOUCHED' => (new ReflectionClassConstant(\App\Http\Middleware\NormalizeNumbers::class, 'UNTOUCHED'))->getValue(),
    'DIGIT_MAP' => (new ReflectionClassConstant(\App\Support\Numerals::class, 'MAP'))->getValue(),
    'FINGERPRINT' => array_map(fn ($f) => substr(hash_file('sha256', base_path($f)), 0, 16), [
        'ExpenseController' => 'app/Http/Controllers/Admin/ExpenseController.php',
        'Books' => 'app/Support/Books.php',
        'Ledger' => 'app/Support/Ledger.php',
        'ExpenseScope' => 'app/Support/ExpenseScope.php',
        'BooksPeriod' => 'app/Support/BooksPeriod.php',
        'NormalizeNumbers' => 'app/Http/Middleware/NormalizeNumbers.php',
        'Numerals' => 'app/Support/Numerals.php',
    ]),
];
@mkdir(__DIR__.'/data');
file_put_contents(__DIR__.'/data/constants.json', json_encode($out, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));
echo 'written: '.count($out)." keys\n";
