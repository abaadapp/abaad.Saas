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
    foreach (array_reverse(C1_TABLES) as $t) {
        DB::table($t)->whereIn('id', [990001, 990002, 990003, 990004, 990005, 990006])->delete();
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
    c1_row('product_variants', 990006, 1, ['name' => 'C1 مقاس', 'product_id' => 990006, 'sku' => 'C1VAR990006', 'price' => 5]);
});
echo json_encode(array_combine(C1_TABLES, array_map(fn ($t) => DB::table($t)->where('id', '>=', 990001)->where('id', '<=', 990006)->count(), C1_TABLES))), "\n";
