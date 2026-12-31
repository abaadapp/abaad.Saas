<?php

/**
 * SYNTHETIC data for tests/ops-backup/run-measure-boutique-all.sh — never real data. Runs AFTER measure-seed.php on the same database:
 *   shop 5  boutiques + manual invoices (from measure-seed.php)      -> must appear
 *   shop 6  one boutique + one manual invoice (measure-seed.php)      -> must appear
 *   shop 7  boutiques, orders, sheets, NO invoices (this file)       -> must appear
 *   shop 8  NO boutiques at all (this file)                          -> must NOT appear
 * PIIPERSON / 99887766 stand for customer data and free text: they must never be printed.
 */

use App\Models\Account;
use App\Models\Boutique;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\Setting;
use App\Models\User;
use App\Support\Ledger;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

define('SEVEN', 7);   // named so no test writes a row number by hand
define('EIGHT', 8);

$root = getenv('APP_ROOT') ?: exit(1);
require $root.'/vendor/autoload.php';
$app = require $root.'/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

if (config('database.default') !== 'pgsql' || Business::count() !== 6) {
    fwrite(STDERR, "refusing: run measure-seed.php first, on an empty synthetic PostgreSQL database\n") && exit(1);
}

function shop2(string $name, string $email): array
{
    $shop = Business::create(['name' => $name, 'type' => 'محل ورد', 'status' => 'نشط', 'boutiques_enabled' => str_contains($name, 'seven')]);
    Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
    Ledger::seedChart($shop->id);
    Branch::create(['business_id' => $shop->id, 'name' => 'Main']);
    Setting::create(['business_id' => $shop->id, 'key' => 'vat_enabled', 'value' => '0']);
    $owner = User::create(['business_id' => $shop->id, 'name' => 'Owner', 'email' => $email, 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
    Customer::create(['language' => 'ar', 'business_id' => $shop->id, 'name' => 'PIIPERSON '.$shop->id, 'phone' => '99887766']);

    return [$shop, $owner];
}

[$s7, $o7] = shop2('synthetic shop seven', 'seven@example.test');
[$s8, $o8] = shop2('synthetic shop eight', 'eight@example.test');
assert($s7->id === 7 && $s8->id === 8);

$nora = Boutique::create(['business_id' => SEVEN, 'name' => 'Nora', 'commission_rate' => 25, 'active' => true]);
$omar = Boutique::create(['business_id' => SEVEN, 'name' => 'Omar', 'commission_rate' => 10, 'active' => true]);
DB::table('boutiques')->whereIn('id', [$nora->id, $omar->id])->update(['created_at' => '2026-09-01 09:00:00', 'updated_at' => '2026-11-01 09:00:00']);
DB::table('boutiques')->where('id', $omar->id)->update(['accrual_class' => 'principal']);
DB::table('boutique_classifications')->insert(['business_id' => SEVEN, 'boutique_id' => $omar->id, 'accrual_class' => 'principal', 'answers' => '{}',
    'contract_reference' => 'SYNTH-2', 'effective_from' => '2000-01-01', 'created_at' => '2026-11-01', 'updated_at' => '2026-11-01']);

// settings of shop 7: one policy row, to be shown; a closed period
foreach (['accounting_policy.boutique_invoice_dues' => '2026-12-01T00:00:00+00:00', 'books_closed_through' => '2026-10-31'] as $k => $v) {
    Setting::create(['business_id' => SEVEN, 'key' => $k, 'value' => $v]);
}

$order = function (int $biz, string $day, float $discount, float $coupon, array $items) {
    $sub = array_sum(array_map(fn ($i) => $i[1], $items));
    $id = DB::table('orders')->insertGetId(['business_id' => $biz, 'number' => 'SYN7-'.(DB::table('orders')->count() + 1), 'status' => 'مكتمل', 'is_held' => false,
        'subtotal' => $sub, 'discount' => $discount, 'coupon_discount' => $coupon, 'total' => $sub - $discount, 'ordered_at' => $day.' 12:00:00', 'created_at' => $day.' 12:00:00', 'updated_at' => $day.' 12:00:00']);
    foreach ($items as [$boutique, $total, $rate, $sheet]) {
        DB::table('order_items')->insert(['order_id' => $id, 'name' => 'syn', 'price' => $total, 'quantity' => 1, 'total' => $total,
            'boutique_id' => $boutique, 'boutique_rate' => $rate, 'boutique_settlement_id' => $sheet, 'created_at' => $day.' 12:00:00', 'updated_at' => $day.' 12:00:00']);
    }
};

// sheets: Nora paid (expense paid), Omar issued and unpaid
$expPaid = DB::table('expenses')->insertGetId(['business_id' => SEVEN, 'type' => 'x', 'description' => 'PIIPERSON sheet text', 'amount' => 30, 'status' => 'مدفوع', 'spent_at' => '2026-12-03', 'created_at' => '2026-12-03', 'updated_at' => '2026-12-03']);
$expOpen = DB::table('expenses')->insertGetId(['business_id' => SEVEN, 'type' => 'x', 'description' => 'x', 'amount' => 20, 'status' => 'غير مدفوع', 'spent_at' => '2026-12-05', 'created_at' => '2026-12-05', 'updated_at' => '2026-12-05']);
$sheet1 = DB::table('boutique_settlements')->insertGetId(['business_id' => SEVEN, 'boutique_id' => $nora->id, 'number' => 'SYNS-1', 'period' => '2026-12', 'gross' => 40, 'commission' => 10, 'net' => 30,
    'lines_count' => 1, 'expense_id' => $expPaid, 'issued_at' => '2026-12-03 10:00:00', 'created_at' => '2026-12-03', 'updated_at' => '2026-12-03', 'kind' => 'settlement']);
DB::table('boutique_settlements')->insert(['business_id' => SEVEN, 'boutique_id' => $omar->id, 'number' => 'SYNS-2', 'period' => '2026-12', 'gross' => 22, 'commission' => 2, 'net' => 20,
    'lines_count' => 1, 'expense_id' => $expOpen, 'issued_at' => '2026-12-05 10:00:00', 'created_at' => '2026-12-05', 'updated_at' => '2026-12-05', 'kind' => 'settlement']);

$order(7, '2026-11-05', 0, 0, [[$nora->id, 100.0, 25.0, null]]);                         // open, share 75.000
$order(7, '2026-11-20', 6.0, 6.0, [[$omar->id, 60.0, 10.0, null]]);                      // open, discounted order: share 54.000 -> 48.600
$order(7, '2026-12-02', 0, 0, [[$nora->id, 40.0, 25.0, $sheet1]]);                       // already on sheet 1

// the ledger of shop 7: sheet 1 approved and paid, sheet 2 approved; one manual entry that names a boutique (outside payment), one unrelated
auth()->setUser($o7);
$acc = fn (string $code) => Account::where('business_id', 7)->where('code', $code)->first();
Ledger::post(7, 'sheet 1', [['account' => $acc('5900'), 'debit' => 30.0], ['account' => $acc('2160'), 'credit' => 30.0]], Carbon::parse('2026-12-03'), 'ورقة بوتيك');
Ledger::post(7, 'sheet 1 paid', [['account' => $acc('2160'), 'debit' => 30.0], ['account' => $acc('1100'), 'credit' => 30.0]], Carbon::parse('2026-12-04'), 'ورقة بوتيك');
Ledger::post(7, 'sheet 2', [['account' => $acc('5900'), 'debit' => 20.0], ['account' => $acc('2160'), 'credit' => 20.0]], Carbon::parse('2026-12-05'), 'ورقة بوتيك');
Ledger::post(7, 'PIIPERSON paid Nora in cash', [['account' => $acc('5900'), 'debit' => 12.345], ['account' => $acc('1100'), 'credit' => 12.345]], Carbon::parse('2026-12-10'), 'يدوي');
Ledger::post(7, 'office rent', [['account' => $acc('5900'), 'debit' => 333.0], ['account' => $acc('1100'), 'credit' => 333.0]], Carbon::parse('2026-12-11'), 'يدوي');

// shop 8: no boutique anywhere — an order and a plain product only
$order(8, '2026-12-01', 0, 0, [[null, 50.0, null, null]]);
echo "seeded 7 and 8\n";
