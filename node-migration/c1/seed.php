<?php
/**
 * C1 — صفوفٌ اصطناعيّة ثابتة المعرّفات لقواعد exists/unique والإغلاقات (في القاعدة المعزولة وحدها).
 *   php c1/seed.php          يزرع (يُعاد بأمان)      php c1/seed.php --clean   يزيل ما زرع
 * لكلّ جدول: 990001 لمتجر 1، و990002 لمتجر 1 محذوفٌ حذفًا ناعمًا (إن كان للجدول deleted_at)، و990003 لمتجر 2.
 */
require_once dirname(__DIR__).'/t4/boot.php';
use Illuminate\Support\Facades\DB;

const C1_TABLES = ['sectors', 'subscription_addons', 'categories', 'boutiques', 'accounts', 'bank_accounts', 'branches', 'customers', 'suppliers', 'products', 'product_variants',
    'addons', 'projects', 'expense_types', 'job_titles', 'platform_document_templates', 'platform_documents', 'purchase_orders', 'supplier_invoices', 'supplier_settlements', 'coupons', 'users'];

function c1_clean(): void
{
    $shops = range(990011, 990016);
    foreach (['product_variants', 'customers', 'products', 'boutiques', 'settings'] as $t) {
        DB::table($t)->whereIn('business_id', $shops)->delete();
    }
    DB::table('businesses')->whereIn('id', $shops)->delete();
    foreach (array_reverse(C1_TABLES) as $t) {
        DB::table($t)->whereIn('id', range(990001, 990009))->delete();
    }
}

function c1_row(string $table, int $id, ?int $bid, array $over): void
{
    static $cols = [];
    $cols[$table] ??= DB::select("select column_name c, data_type t, is_nullable n, column_default d from information_schema.columns where table_schema = 'public' and table_name = ?", [$table]);
    $row = ['id' => $id];
    foreach ($cols[$table] as $c) {
        if ($c->c === 'id') {
            continue;
        }
        if ($c->c === 'business_id') {
            $row['business_id'] = $bid;
        } elseif ($c->n === 'NO' && $c->d === null) {
            $row[$c->c] = match (true) {
                str_contains($c->t, 'int'), $c->t === 'numeric', str_contains($c->t, 'double') => 1,
                $c->t === 'boolean' => false,
                $c->t === 'date' => '2026-01-01',
                str_contains($c->t, 'timestamp') => '2026-01-01 00:00:00',
                str_contains($c->t, 'json') => '[]',
                $c->t === 'uuid' => sprintf('00000000-0000-4000-8000-%012d', $id),
                default => "c1-$id",
            };
        }
    }
    DB::table($table)->insert(array_intersect_key($over + $row, array_flip(array_merge(['id'], array_column($cols[$table], 'c')))));
}

set_exception_handler(function (Throwable $e) { fwrite(STDERR, 'seed: '.$e->getMessage()."\n"); exit(1); }); // كان الفشل يخرج بصفر
DB::transaction(function () {
    c1_clean();
    if (in_array('--clean', $GLOBALS['argv'] ?? [], true)) {
        return;
    }
    $named = ['sectors' => ['name' => 'c1 قطاع', 'code' => 'c1sector'], 'subscription_addons' => ['name' => 'c1 addon', 'capability' => null]];
    foreach (C1_TABLES as $t) {
        $hasBid = Illuminate\Support\Facades\Schema::hasColumn($t, 'business_id');
        $soft = Illuminate\Support\Facades\Schema::hasColumn($t, 'deleted_at');
        foreach ([[990001, 1, null], [990002, 1, '2026-01-02 00:00:00'], [990003, 2, null]] as [$id, $bid, $del]) {
            if ($del && ! $soft) {
                continue;
            }
            $o = ['name' => "C1 Name $id", 'code' => "C1CODE$id", 'sku' => "C1SKU$id", 'barcode' => "C1BAR$id", 'email' => "c1-$id@example.test", 'phone' => $id === 990001 ? '91234567' : ($id === 990002 ? '+968 92345678' : '93456789'),
                'number' => "C1-$id", 'reference' => "C1-$id", 'type' => $t === 'accounts' ? 'asset' : null, 'status' => null, 'deleted_at' => $del, 'product_id' => in_array($t, ['product_variants']) ? ($bid === 1 ? 990001 : 990003) : null,
                'supplier_id' => $bid === 1 ? 990001 : 990003, 'purchase_order_id' => $t === 'supplier_invoices' ? ($bid === 1 ? 990001 : 990003) : null, 'branch_id' => null, 'account_id' => null, 'capability' => $t === 'subscription_addons' ? "c1cap$id" : null,
                'price' => 5, 'cost' => 1, 'token_hash' => "c1-$id", 'month' => '2026-01'] ;
            $o = array_filter($o, fn ($v) => $v !== null);
            if ($t === 'purchase_orders' && $id === 990001) {
                $o['supplier_id'] = 990001;
            }
            if (in_array($t, ['users'], true)) {
                $o['role'] = 'cashier';
            }
            try {
                DB::transaction(fn () => c1_row($t, $id, $hasBid ? $bid : null, $o));
            } catch (Throwable $e) {
                fwrite(STDERR, "seed $t#$id: ".mb_substr($e->getMessage(), 0, 260)."\n");
            }
        }
    }
    // أصنافُ بوتيك لإغلاق Boutiques::refuseNewLink: مملوكٌ لبوتيك / بمقاسات / بلا سعر
    foreach ([990004 => 5, 990005 => 0, 990006 => 5] as $id => $price) {
        c1_row('products', $id, 1, ['name' => "C1 بوتيك $id", 'sku' => "C1SKU$id", 'barcode' => "C1BAR$id", 'price' => $price, 'cost' => 0, 'boutique_id' => 990001]);
    }
    // مديرُ منصّةٍ ثانٍ للبيئة 2: معرّفُ المستخدم يجب أن يختلف بين البيئتين كي يظهر معاملًا
    c1_row('users', 990009, null, ['name' => 'C1 platform', 'email' => 'c1-990009@example.test', 'role' => App\Support\Roles::PLATFORM[0]]);
    // باركودٌ «0»: ما يصير إليه ‎false‎ حين تُربط مصفوفةٌ فارغة
    c1_row('products', 990007, 1, ['name' => 'C1 صفر', 'sku' => 'C1SKU990007', 'barcode' => '0', 'price' => 1, 'cost' => 0]);
    /*
     * متاجرُ لإغلاقات البوتيك والهاتف (مجموعات ‎@boutique‎ و‎@archived‎ و‎@phone‎ في c1/lib/sets.mjs):
     * 11 السجلّ مفتوحٌ والضريبة «0» · 12 الضريبة «1» · 13 بلا إعدادٍ وأُنشئ قبل الحدّ (مفعّلة) · 14 بلا إعدادٍ وبعد الحدّ (مطفأة) · 15 السجلّ مقفل · 16 إعدادٌ قيمتُه null وقبل الحدّ
     */
    foreach ([11 => ['0', '2026-01-01'], 12 => ['1', '2026-12-01'], 13 => [false, '2026-10-24 23:59:59'], 14 => [false, '2026-10-25'], 15 => ['0', '2026-12-01'], 16 => [null, '2026-01-01']] as $n => [$vat, $at]) {
        $bid = 990000 + $n;
        c1_row('businesses', $bid, null, ['name' => "C1 shop $n", 'boutiques_enabled' => true, 'boutique_components_enabled' => $n !== 15, 'created_at' => $at]);
        if ($vat !== false) {
            DB::table('settings')->insert(['business_id' => $bid, 'key' => 'vat_enabled', 'value' => $vat]);
        }
        c1_row('boutiques', $bid, $bid, ['name' => "بوتيك $n", 'active' => true]);
        foreach ([1 => [5, true, null], 2 => [5, true, null], 3 => [0, true, null], 4 => [5, false, null], 5 => [0, true, '2026-01-02'], 6 => ['0.001', true, null]] as $k => [$price, $owned, $gone]) {
            c1_row('products', $bid * 10 + $k, $bid, ['name' => "صنف $k", 'sku' => "C1S$bid$k", 'price' => $price, 'cost' => 0, 'boutique_id' => $owned ? $bid : null, 'deleted_at' => $gone]);
        }
        c1_row('product_variants', $bid * 10 + 2, $bid, ['name' => 'م', 'product_id' => $bid * 10 + 2, 'sku' => "C1V$bid", 'price' => 5]);
        c1_row('product_variants', $bid * 10 + 6, $bid, ['name' => 'م', 'product_id' => $bid * 10 + 6, 'sku' => "C1V6$bid", 'price' => 5, 'deleted_at' => '2026-01-02']);
    }
    c1_row('boutiques', 990021, 990011, ['name' => 'مؤرشف', 'active' => false]);
    foreach ([[31, 'سعاد', '91234567', null], [32, 'منى', '+968 9234 5678', null], [33, 'تحويلة', '123', null], [34, 'محذوف', '95555555', '2026-01-02'], [35, 'محذوف٢', '00968-96666666', '2026-01-02'], [36, 'فارغ', '', null], [37, 'بلا', null, null], [38, 'دولي', '+971501234567', null]] as [$n, $name, $phone, $gone]) {
        c1_row('customers', 990000 + $n, 990011, ['name' => $name, 'phone' => $phone, 'deleted_at' => $gone]);
    }
    c1_row('product_variants', 990006, 1, ['name' => 'C1 مقاس', 'product_id' => 990006, 'sku' => 'C1VAR990006', 'price' => 5]);
});
echo json_encode(array_combine(C1_TABLES, array_map(fn ($t) => DB::table($t)->where('id', '>=', 990001)->where('id', '<=', 990006)->count(), C1_TABLES))), "\n";
