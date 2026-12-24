<?php

// T2 — بيانات اصطناعيّة للدفتر في القاعدة المعزولة وحدها: شجرة حسابات للمتجرين 1 و2 (كما يبذرها Laravel نفسه).
require dirname(__DIR__).'/t4/boot.php';

use App\Models\Account;
use App\Support\Ledger;

foreach ([1, 2] as $bid) {
    $made = Ledger::seedChart($bid);
    foreach (['cash', 'bank', 'other_expenses'] as $key) {
        Ledger::account($bid, $key);
    }
    echo "shop $bid: seeded $made, accounts now ".Account::where('business_id', $bid)->count()."\n";
}
