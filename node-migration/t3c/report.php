<?php

// T3C — تقارير Laravel نفسها (كشف حساب العميل، أعمار الذمم، الرصيد والمطابقة، ميزان المراجعة) على القاعدة الحاليّة → JSON على المخرج.
// تُشغَّل بعد ما يكتبه Laravel وبعد ما يكتبه AdonisJS، ويُثبَت تساوي الناتجين حرفيًّا.
require dirname(__DIR__).'/t4/boot.php';

use App\Models\Customer;
use App\Support\Ledger;
use App\Support\Receivables;
use Illuminate\Support\Carbon;

$out = [];
$from = Carbon::parse('2020-01-01'); $to = Carbon::now(config('app.timezone'))->addDay()->startOfDay();
foreach ([1, 2] as $bid) {
    $rows = [];
    foreach (Customer::withoutGlobalScopes()->where('business_id', $bid)->where('customer_reference', 'like', 'T3C-%')->orderBy('id')->get() as $c) {
        $rows[$c->customer_reference] = [
            'outstanding' => Receivables::customerOutstanding($bid, $c->id),
            'credit' => Receivables::customerCredit($bid, $c->id),
            'statement' => Receivables::statement($bid, $c->id, $from, $to),
        ];
    }
    $out[$bid] = [
        'customers' => $rows,
        'totals' => Receivables::totals($bid),
        'aging' => Receivables::aging($bid),
        'reconcile' => Receivables::reconcile($bid),
        'trial' => Ledger::trialBalance($bid),
        'outstanding' => Receivables::outstanding($bid),
        'credit' => Receivables::credit($bid),
    ];
}
echo json_encode($out, JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION);
