<?php

/**
 * SYNTHETIC data for tests/ops-backup/run-measure.sh — never real data. Seeds a migrated database through the app's own code
 * (invoices, payments, ledger) so the SQL in ops/readonly-measure is checked against what the app really writes.
 *
 *   APP_ROOT=<a checkout with vendor/ and the migrations> php measure-seed.php <expected-json-path>
 *
 * Shop 5 is the shop measured. Shop 6 has similar data and must never appear in shop 5's numbers.
 * Strings PIIPERSON / 99887766 stand for customer names and phones: they must never be printed by the script.
 */

use App\Models\Account;
use App\Models\Boutique;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\BoutiqueMoney;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\Ledger;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

define('FIVE', 5);   // the measured shop and the other one, named so no test writes a row number by hand
define('SIX', 6);

$root = getenv('APP_ROOT') ?: exit(1);
require $root.'/vendor/autoload.php';
$app = require $root.'/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
$expectedPath = $argv[1] ?? exit(1);

if (config('database.default') !== 'pgsql' || Business::count() > 0) {
    fwrite(STDERR, "refusing: this seeds an EMPTY synthetic PostgreSQL database only\n") && exit(1);
}
config(['boutiques.recognise' => 'issue']);

// shops 1..4 are placeholders so the measured shop really is business_id = 5
for ($i = 1; $i <= 4; $i++) {
    Business::create(['name' => "placeholder $i", 'type' => 'x', 'status' => 'نشط']);
}

function shop(string $name, string $email): array
{
    $shop = Business::create(['name' => $name, 'type' => 'محل ورد', 'status' => 'نشط', 'boutiques_enabled' => true]);
    Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
    Ledger::seedChart($shop->id);
    $branch = Branch::create(['business_id' => $shop->id, 'name' => 'Main']);
    Setting::create(['business_id' => $shop->id, 'key' => 'vat_enabled', 'value' => '0']);
    $owner = User::create(['business_id' => $shop->id, 'name' => 'Owner', 'email' => $email, 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
    $customer = Customer::create(['language' => 'ar', 'business_id' => $shop->id, 'name' => 'PIIPERSON '.$shop->id, 'phone' => '99887766', 'allow_credit_sales' => true, 'payment_terms_days' => 30]);

    return [$shop, $owner, $branch, $customer];
}

function product(Business $shop, Branch $branch, string $name, float $price, ?int $boutique): Product
{
    $p = Product::create(['business_id' => $shop->id, 'name' => $name, 'price' => $price, 'cost' => 0, 'quantity' => 100, 'alert_qty' => 1, 'active' => true, 'published' => true, 'boutique_id' => $boutique]);
    BranchStock::create(['business_id' => $shop->id, 'branch_id' => $branch->id, 'product_id' => $p->id, 'quantity' => 50]);

    return $p;
}

function invoice(string $day, array $lines, Business $shop, User $owner, Branch $branch, Customer $customer, bool $pay = true): CustomerInvoice
{
    Carbon::setTestNow($day.' 11:00:00');
    auth()->setUser($owner);
    $inv = CustomerInvoices::issue(CustomerInvoices::create($shop->id, $customer, ['branch_id' => $branch->id], array_map(
        fn (array $l) => ['product_id' => $l[0]->id, 'description' => $l[0]->name, 'quantity' => $l[1] ?? 1, 'unit_price' => (float) $l[0]->price, 'discount' => $l[2] ?? 0], $lines,
    ), $owner->id), $owner->id);
    if ($pay) {
        CustomerPayments::record($shop->id, $customer, (float) $inv->fresh()->total, ['method' => 'نقدي'], [$inv->id => (float) $inv->fresh()->total], $owner->id);
    }

    return $inv->fresh();
}

[$s5, $o5, $b5, $c5] = shop('synthetic shop five', 'five@example.test');
[$s6, $o6, $b6, $c6] = shop('synthetic shop six', 'six@example.test');
assert($s5->id === 5, 'the measured shop must be 5');

$lama = Boutique::create(['business_id' => FIVE, 'name' => 'Lama', 'commission_rate' => 10, 'active' => true]);
$reem = Boutique::create(['business_id' => FIVE, 'name' => 'Reem', 'commission_rate' => 20, 'active' => true]);
$zayn = Boutique::create(['business_id' => FIVE, 'name' => 'Zayn', 'commission_rate' => 15, 'active' => true]);
$other = Boutique::create(['business_id' => SIX, 'name' => 'Lama', 'commission_rate' => 10, 'active' => true]);
// classification: Lama and Zayn agents since long ago; Reem has none (the plan must show it BLOCKS)
foreach ([$lama, $zayn, $other] as $b) {
    DB::table('boutiques')->where('id', $b->id)->update(['accrual_class' => 'agent']);
    DB::table('boutique_classifications')->insert(['business_id' => $b->business_id, 'boutique_id' => $b->id, 'accrual_class' => 'agent', 'answers' => '{}',
        'contract_reference' => 'SYNTH-1', 'effective_from' => '2000-01-01', 'created_at' => '2026-11-01', 'updated_at' => '2026-11-01']);
}
DB::table('boutiques')->update(['updated_at' => '2026-11-01 09:00:00']);

$pL7 = product($s5, $b5, 'Lama bundle', 7.0, $lama->id);
$pL10 = product($s5, $b5, 'Lama box', 10.0, $lama->id);
$pR12 = product($s5, $b5, 'Reem candle', 12.0, $reem->id);
$pZ20 = product($s5, $b5, 'Zayn vase', 20.0, $zayn->id);
$own = product($s5, $b5, 'Shop flowers', 5.0, null);
$pO9 = product($s6, $b6, 'Other shop item', 9.0, $other->id);

$iA = invoice('2026-12-02', [[$pL7]], $s5, $o5, $b5, $c5);
$iB = invoice('2026-12-03', [[$pL10, 1, 2.0]], $s5, $o5, $b5, $c5);                 // line discount 2.000
$iC = invoice('2026-12-04', [[$pR12, 1, 1.0], [$own]], $s5, $o5, $b5, $c5);          // Reem (unclassified) + own item, discount 1.000
$iD = invoice('2026-12-05', [[$pZ20, 3]], $s5, $o5, $b5, $c5);                      // Zayn: card edited AFTER this invoice
$iE = invoice('2026-12-06', [[$pL7]], $s5, $o5, $b5, $c5, false);                   // not collected
$iF = invoice('2026-12-07', [[$pL7]], $s5, $o5, $b5, $c5, false);
CustomerInvoices::cancel($iF, 'synthetic', $o5->id);                                // cancelled
$iG = invoice('2026-12-08', [[$pL7], [$pL7]], $s5, $o5, $b5, $c5);
CustomerInvoices::creditNote($iG->fresh(), 2.0, 0.0, 'synthetic', $o5->id, basis: CustomerCreditNote::DISCOUNT);   // credit note
$iX = invoice('2026-12-02', [[$pO9]], $s6, $o6, $b6, $c6);                          // the other shop
Carbon::setTestNow('2026-12-12 10:00:00');
DB::table('boutiques')->where('id', $zayn->id)->update(['updated_at' => '2026-12-10 09:00:00']);   // Zayn's card edited after its invoice

// manual ledger entries (shop 5): one that mentions an invoice, one unrelated, one with PII text and a near amount
auth()->setUser($o5);
$acc = fn (string $code) => Account::where('business_id', 5)->where('code', $code)->first();
$manual = fn (string $text, float $amount, string $date) => Ledger::post(5, $text, [
    ['account' => $acc('4190'), 'debit' => $amount], ['account' => $acc('2160'), 'credit' => $amount],
], Carbon::parse($date), 'يدوي');
$mA = $manual('manual dues for '.$iA->number, 6.3, '2026-12-20');
$mU = $manual('unrelated adjustment', 250.0, '2026-12-21');
$mP = $manual('PIIPERSON paid in cash', 17.1, '2026-12-22');       // near Zayn/other totals? see expected
Ledger::post(6, 'manual in shop six for '.$iA->number, [
    ['account' => Account::where('business_id', 6)->where('code', '4190')->first(), 'debit' => 6.3], ['account' => Account::where('business_id', 6)->where('code', '2160')->first(), 'credit' => 6.3],
], Carbon::parse('2026-12-20'), 'يدوي');

// POS / web orders of shop 5 with boutique lines and order-level discounts (coupon and points)
$orderRows = [];
$makeOrder = function (string $day, float $discount, float $coupon, array $items, string $status = 'مكتمل', bool $held = false) use (&$orderRows) {
    $sub = array_sum(array_map(fn ($i) => $i[1], $items));
    $id = DB::table('orders')->insertGetId(['business_id' => FIVE, 'number' => 'SYN-'.(DB::table('orders')->count() + 1), 'status' => $status, 'is_held' => $held,
        'subtotal' => $sub, 'discount' => $discount, 'coupon_discount' => $coupon, 'total' => $sub - $discount, 'ordered_at' => $day.' 12:00:00', 'created_at' => $day.' 12:00:00', 'updated_at' => $day.' 12:00:00']);
    foreach ($items as [$boutique, $total, $rate]) {
        DB::table('order_items')->insert(['order_id' => $id, 'name' => 'syn', 'price' => $total, 'quantity' => 1, 'total' => $total,
            'boutique_id' => $boutique, 'boutique_rate' => $rate, 'created_at' => $day.' 12:00:00', 'updated_at' => $day.' 12:00:00']);
        $orderRows[] = ['boutique' => $boutique, 'total' => $total, 'rate' => $rate, 'order' => $id, 'discount' => $discount, 'status' => $status, 'held' => $held];
    }

    return $id;
};
$makeOrder('2026-11-10', 8.0, 8.0, [[$lama->id, 40.0, 10.0], [null, 40.0, null]]);                 // coupon 8 of 80: half to the boutique line
$makeOrder('2026-11-12', 0.0, 0.0, [[$reem->id, 50.0, 20.0]]);                                      // no discount
$makeOrder('2026-12-01', 5.0, 0.0, [[$zayn->id, 30.0, 15.0], [$lama->id, 20.0, 10.0]]);            // points 5 of 50
$makeOrder('2026-12-02', 10.0, 10.0, [[$lama->id, 100.0, 10.0]], 'ملغي');                           // cancelled: excluded
$makeOrder('2026-12-03', 10.0, 10.0, [[$lama->id, 100.0, 10.0]], 'مكتمل', true);                    // held: excluded
DB::table('orders')->insert(['business_id' => SIX, 'number' => 'SYN-OTHER', 'status' => 'مكتمل', 'is_held' => false, 'subtotal' => 100, 'discount' => 50, 'coupon_discount' => 50, 'total' => 50, 'ordered_at' => '2026-12-01 12:00:00', 'created_at' => '2026-12-01', 'updated_at' => '2026-12-01']);
$oid = DB::table('orders')->where('number', 'SYN-OTHER')->value('id');
DB::table('order_items')->insert(['order_id' => $oid, 'name' => 'syn', 'price' => 100, 'quantity' => 1, 'total' => 100, 'boutique_id' => $other->id, 'boutique_rate' => 10, 'created_at' => '2026-12-01', 'updated_at' => '2026-12-01']);

// the expected Q-13 numbers, computed independently of the SQL with the app's own money code
$orderTotals = [];
foreach ($orderRows as $r) {
    $orderTotals[$r['order']] = ($orderTotals[$r['order']] ?? 0) + $r['total'];
}
$before = $after = $alloc = 0;
$lines = 0;
$disc = 0;
foreach ($orderRows as $r) {
    if ($r['boutique'] === null || $r['status'] === 'ملغي' || $r['held']) {
        continue;
    }
    $g = BoutiqueMoney::baisa($r['total']);
    $a = (int) floor(($r['discount'] * 1000 * $g + intdiv(BoutiqueMoney::baisa($orderTotals[$r['order']]), 2)) / BoutiqueMoney::baisa($orderTotals[$r['order']]));
    $rh = BoutiqueMoney::rate($r['rate']);
    $before += BoutiqueMoney::split($g, $rh)['net'];
    $after += BoutiqueMoney::split($g - $a, $rh)['net'];
    $alloc += $a;
    $lines++;
    $disc += $r['discount'] > 0 ? 1 : 0;
}
file_put_contents($expectedPath, json_encode([
    'orders' => ['lines' => $lines, 'discounted' => $disc, 'before' => $before / 1000, 'after' => $after / 1000, 'alloc' => $alloc / 1000, 'difference' => ($before - $after) / 1000],
    'invoices' => ['numbers' => ['A' => $iA->number, 'B' => $iB->number, 'C' => $iC->number, 'D' => $iD->number, 'E' => $iE->number, 'F' => $iF->number, 'G' => $iG->number, 'X' => $iX->number]],
    'manual' => ['mentions_invoice_A' => $mA->id, 'unrelated' => $mU->id, 'pii_text' => $mP->id],
], JSON_PRETTY_PRINT));
echo "seeded\n";
