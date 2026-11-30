<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\BoutiqueSettlement;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\RecipeItem;
use App\Models\Setting;
use App\Models\User;
use App\Support\Boutiques;
use App\Support\CustomerInvoices;
use App\Support\Ledger;
use App\Support\OrderCorrection;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use PHPUnit\Framework\Attributes\DataProvider;
use RuntimeException;
use Tests\TestCase;

/**
 * ‏لا تراجعَ عن هجرةٍ من السلسلة يمحو ما كُتب (الموجز S).
 *
 * لكلّ عمودٍ وجدولٍ يُسقطه `down()` شاهدٌ باسمه يكتب قيمةً غيرَ قيمته الأولى — ثمّ يُردّ التراجعُ
 * برسالةٍ تسمّيه، قبل أن يمسّ شيئًا: القاعدةُ بعد الرفض هي هي. والأساسُ متجرٌ بوتيكيٌّ والسياساتُ
 * مطفأة: بيعٌ بباقةٍ فيها قطعة، وتصحيحُ بند، وفاتورةُ عميلٍ بإشعار، وورقةٌ ومرتجعٌ بعدها.
 *
 * جدولُ ما يُسقطه كلُّ تراجعٍ وحارسُه:
 * - 12_20: order_edits.boutique_id / boutique_item_id / boutique_share، boutique_settlements.transaction_id،
 *   boutique_return_recoveries.transaction_id.
 * - 12_21_09: boutique_invoice_lines، boutique_invoice_returns، customer_credit_notes.items،
 *   boutique_settlements.accrued_at_sale.
 * - 12_21_10: boutique_sheet_holds. — 12_21_11: boutique_sheet_payments (وورقةٌ تحمل بندَ فاتورة).
 * - 12_22: boutique_settlements.rounding / vat، order_items.boutique_vat_rate، boutique_returns.rounding.
 * - 12_23: أعمدةُ بند الفاتورة الثمانية (kind، source، recipe_item_id، addon_id، parent_name، unit_quantity،
 *   asked_quantity، lost_quantity)، boutiques.bundle_commission_rate.
 * - 12_24: boutique_price_agreements، order_items.boutique_policy / boutique_agreed_price،
 *   boutique_invoice_lines.agreed_price، boutique_component_dues.waits، boutique_settlements.adjustment /
 *   reads_collection / components_read_at، boutique_sheet_holds (طلب) / order_item_id / boutique_component_due_id.
 */
class NoChainRollbackDropsWhatWasWrittenTest extends TestCase
{
    use RefreshDatabase;

    private const M20 = '2026_12_20_090000_a_boutique_movement_names_its_documents';

    private const M21A = '2026_12_21_090000_a_customer_invoice_line_owes_its_boutique';

    private const M21B = '2026_12_21_100000_a_sheet_is_paid_without_what_was_not_collected';

    private const M21C = '2026_12_21_110000_a_sheet_with_invoice_money_is_paid_only_by_code_that_read_its_holds';

    private const M22 = '2026_12_22_090000_a_boutique_line_is_rounded_once';

    private const M23 = '2026_12_23_090000_a_customer_invoice_owes_the_pieces_inside_its_bundles';

    private const M24 = '2026_12_24_090000_a_boutique_share_follows_the_agreed_price_and_waits_for_its_collection';

    /** @var array<string, Migration> */
    private static array $migrations = [];

    private Business $shop;

    private User $owner;

    private Boutique $boutique;

    private Product $ring;

    private int $invoiceId;

    private int $invoiceItemId;

    private int $sheetId;

    private int $returnId;

    /** الشاهدُ ← [الهجرة، ما تقوله رسالةُ رفضها] */
    public static function witnesses(): array
    {
        $w = [
            'edits_boutique_id' => [self::M20, 'order_edits.boutique_id'],
            'edits_boutique_item_id' => [self::M20, 'order_edits.boutique_item_id'],
            'edits_boutique_share' => [self::M20, 'order_edits.boutique_share'],
            'sheet_transaction_id' => [self::M20, 'boutique_settlements.transaction_id'],
            'recovery_transaction_id' => [self::M20, 'boutique_return_recoveries.transaction_id'],
            'invoice_line_row' => [self::M21A, 'boutique_invoice_lines'],
            'invoice_return_row' => [self::M21A, 'boutique_invoice_returns'],
            'note_items' => [self::M21A, 'customer_credit_notes.items'],
            'sheet_accrued_at_sale' => [self::M21A, 'boutique_settlements.accrued_at_sale'],
            'hold_row' => [self::M21B, 'صفًّا'],
            'sheet_payment_row' => [self::M21C, 'تحمل فواتير'],
            'sheet_rounding' => [self::M22, 'boutique_settlements.rounding'],
            'item_vat_rate' => [self::M22, 'order_items.boutique_vat_rate'],
            'return_rounding' => [self::M22, 'boutique_returns.rounding'],
            'sheet_vat' => [self::M22, 'boutique_settlements.vat'],
            'line_kind_piece' => [self::M23, 'boutique_invoice_lines (pieces)'],
            'line_source' => [self::M23, 'boutique_invoice_lines.source'],
            'line_recipe_item_id' => [self::M23, 'boutique_invoice_lines.recipe_item_id'],
            'line_addon_id' => [self::M23, 'boutique_invoice_lines.addon_id'],
            'line_parent_name' => [self::M23, 'boutique_invoice_lines.parent_name'],
            'line_unit_quantity' => [self::M23, 'boutique_invoice_lines.unit_quantity'],
            'line_asked_quantity' => [self::M23, 'boutique_invoice_lines.asked_quantity'],
            'line_lost_quantity' => [self::M23, 'boutique_invoice_lines.lost_quantity'],
            'bundle_commission_rate' => [self::M23, 'boutiques.bundle_commission_rate'],
            'agreement_row' => [self::M24, 'boutique_price_agreements'],
            'item_policy' => [self::M24, 'order_items.boutique_policy'],
            'item_agreed_price' => [self::M24, 'order_items.boutique_agreed_price'],
            'line_agreed_price' => [self::M24, 'boutique_invoice_lines.agreed_price'],
            'due_waits' => [self::M24, 'boutique_component_dues.waits'],
            'sheet_adjustment' => [self::M24, 'boutique_settlements.adjustment'],
            'sheet_reads_collection' => [self::M24, 'boutique_settlements.reads_collection'],
            'sheet_components_read_at' => [self::M24, 'boutique_settlements.components_read_at'],
            'order_hold' => [self::M24, 'boutique_sheet_holds (orders)'],
            'line_hold_order_item' => [self::M24, 'boutique_sheet_holds.order_item_id'],
            'line_hold_piece_due' => [self::M24, 'boutique_sheet_holds.boutique_component_due_id'],
        ];

        return array_combine(array_keys($w), array_map(fn ($k, $v) => [$k, ...$v], array_keys($w), $w));
    }

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');
        $this->shop = Business::create(['name' => 'متجر الشهود', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true, 'boutique_components_enabled' => true, 'order_notes_and_edits_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        Ledger::seedChart($this->shop->id);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'witness@chain.test', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->actingAs($this->owner);
        $this->boutique = Boutique::create(['business_id' => $this->shop->id, 'name' => 'لمى', 'commission_rate' => 20, 'active' => true]);
        $this->ring = Product::create(['business_id' => $this->shop->id, 'name' => 'خاتم', 'price' => 12, 'cost' => 0, 'quantity' => 100, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $this->boutique->id]);
        $bundle = Product::create(['business_id' => $this->shop->id, 'name' => 'باقة', 'price' => 40, 'cost' => 1, 'quantity' => 100, 'alert_qty' => 0, 'active' => true, 'published' => true]);
        RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $bundle->id, 'component_product_id' => $this->ring->id, 'quantity' => 1, 'wastage_percent' => 0]);

        // البيعُ وتصحيحُ بندٍ قبل ورقته (صفُّ تصحيح)، والباقةُ بقطعتها (مستحقُّ قطعة)
        foreach ([[$this->ring, 2], [$bundle, 1]] as [$p, $q]) {
            $this->postJson('/pos/checkout', ['items' => [['id' => $p->id, 'name' => $p->name, 'qty' => $q, 'price' => (float) $p->price]], 'payment_method' => 'نقدي', 'client_uuid' => uniqid('w', true)])->assertOk();
        }
        $order = Order::where('business_id', $this->shop->id)->orderBy('id')->firstOrFail();
        OrderCorrection::setQuantity($order->fresh(), OrderItem::where('order_id', $order->id)->firstOrFail(), 1, 'نقص', 'refunded', 'نقدي');

        // فاتورةُ عميلٍ وإشعارُها
        $company = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة', 'allow_credit_sales' => true]);
        $invoice = CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $company, [], [['product_id' => $this->ring->id, 'description' => 'خاتم', 'quantity' => 1, 'unit_price' => 12]], $this->owner->id), $this->owner->id);
        CustomerInvoices::creditNote($invoice->fresh(), 2.0, 0.0, 'خصم', $this->owner->id, basis: \App\Models\CustomerCreditNote::RETURN);
        $this->invoiceId = (int) $invoice->id;
        $this->invoiceItemId = (int) $invoice->items()->value('id');

        // الورقةُ ومرتجعٌ بعدها واستردادُه
        Carbon::setTestNow('2027-03-02 10:00:00');
        $this->sheetId = (int) Boutiques::settle($this->shop->fresh(), $this->boutique, '2027-02')->id;
        $this->returnId = (int) DB::table('boutique_returns')->insertGetId([
            'business_id' => $this->shop->id, 'boutique_id' => $this->boutique->id, 'boutique_settlement_id' => $this->sheetId,
            'order_id' => $order->id, 'source' => 'cancel', 'name' => 'خاتم', 'rate' => 20, 'unit_price' => 12, 'quantity' => 1,
            'gross' => 12, 'amount' => 9.6, 'returned_at' => now(), 'condition' => 'sellable', 'status' => 'claim', 'created_at' => now(), 'updated_at' => now(),
        ]);
        DB::table('boutique_return_recoveries')->insert([
            'business_id' => $this->shop->id, 'boutique_id' => $this->boutique->id, 'boutique_return_id' => $this->returnId,
            'kind' => 'receipt', 'amount' => 1, 'created_at' => now(), 'updated_at' => now(),
        ]);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function migration(string $name): Migration
    {
        return self::$migrations[$name] ??= require database_path("migrations/{$name}.php");
    }

    private function invoiceLine(array $extra = []): int
    {
        return (int) DB::table('boutique_invoice_lines')->insertGetId($extra + [
            'business_id' => $this->shop->id, 'boutique_id' => $this->boutique->id, 'boutique_name' => 'لمى',
            'customer_invoice_id' => $this->invoiceId, 'customer_invoice_item_id' => $this->invoiceItemId, 'piece_key' => 'w'.uniqid(),
            'name' => 'خاتم', 'quantity' => 1, 'unit_price' => 12, 'gross' => 12, 'rule' => 'as_recorded', 'base' => 12, 'rate' => 20,
            'commission' => 2.4, 'net' => 9.6, 'issued_at' => now(), 'created_at' => now(), 'updated_at' => now(),
        ]);
    }

    private function hold(array $extra): void
    {
        DB::table('boutique_sheet_holds')->insert($extra + [
            'business_id' => $this->shop->id, 'boutique_id' => $this->boutique->id, 'boutique_settlement_id' => $this->sheetId,
            'amount' => 3, 'why' => 'شاهد', 'live_key' => 'w'.uniqid(), 'opened_at' => now(), 'created_at' => now(), 'updated_at' => now(),
        ]);
    }

    private function first(string $table): int
    {
        return (int) DB::table($table)->min('id');
    }

    /** يكتب الشاهدُ قيمةً واحدةً غيرَ قيمتها الأولى */
    private function write(string $witness): void
    {
        $item = $this->first('order_items');
        match ($witness) {
            'edits_boutique_id' => DB::table('order_edits')->where('id', $this->first('order_edits'))->update(['boutique_id' => $this->boutique->id]),
            'edits_boutique_item_id' => DB::table('order_edits')->where('id', $this->first('order_edits'))->update(['boutique_item_id' => $item]),
            'edits_boutique_share' => DB::table('order_edits')->where('id', $this->first('order_edits'))->update(['boutique_share' => 1.5]),
            'sheet_transaction_id' => DB::table('boutique_settlements')->where('id', $this->sheetId)->update(['transaction_id' => $this->first('transactions')]),
            'recovery_transaction_id' => DB::table('boutique_return_recoveries')->update(['transaction_id' => $this->first('transactions')]),
            'invoice_line_row' => $this->invoiceLine(),
            'invoice_return_row' => DB::table('boutique_invoice_returns')->insert(['business_id' => $this->shop->id, 'boutique_invoice_line_id' => $this->invoiceLine(), 'quantity' => 1, 'gross' => 12, 'commission' => 2.4, 'net' => 9.6, 'created_at' => now(), 'updated_at' => now()]),
            'note_items' => DB::table('customer_credit_notes')->where('id', $this->first('customer_credit_notes'))->update(['items' => json_encode([['item' => $this->invoiceItemId, 'quantity' => 1]])]),
            'sheet_accrued_at_sale' => DB::table('boutique_settlements')->where('id', $this->sheetId)->update(['accrued_at_sale' => 2.5]),
            'hold_row' => $this->hold(['boutique_invoice_line_id' => $this->invoiceLine()]),
            'sheet_payment_row' => DB::table('boutique_sheet_payments')->insert(['business_id' => $this->shop->id, 'boutique_settlement_id' => $this->sheetId, 'expense_id' => $this->first('expenses'), 'amount' => 1, 'created_at' => now(), 'updated_at' => now()]),
            'sheet_rounding' => DB::table('boutique_settlements')->where('id', $this->sheetId)->update(['rounding' => 'line']),
            'item_vat_rate' => DB::table('order_items')->where('id', $item)->update(['boutique_vat_rate' => 5]),
            'return_rounding' => DB::table('boutique_returns')->where('id', $this->returnId)->update(['rounding' => 'line']),
            'sheet_vat' => DB::table('boutique_settlements')->where('id', $this->sheetId)->update(['vat' => 0.5]),
            'line_kind_piece' => $this->invoiceLine(['kind' => 'piece']),
            'line_source' => $this->invoiceLine(['source' => 'recipe']),
            'line_recipe_item_id' => $this->invoiceLine(['recipe_item_id' => $this->first('recipe_items')]),
            'line_addon_id' => $this->invoiceLine(['addon_id' => 1]),
            'line_parent_name' => $this->invoiceLine(['parent_name' => 'باقة']),
            'line_unit_quantity' => $this->invoiceLine(['unit_quantity' => 1]),
            'line_asked_quantity' => $this->invoiceLine(['asked_quantity' => 1]),
            'line_lost_quantity' => $this->invoiceLine(['lost_quantity' => 1]),
            'bundle_commission_rate' => DB::table('boutiques')->where('id', $this->boutique->id)->update(['bundle_commission_rate' => 5]),
            'agreement_row' => DB::table('boutique_price_agreements')->insert(['business_id' => $this->shop->id, 'boutique_id' => $this->boutique->id, 'product_id' => $this->ring->id, 'price' => 10, 'starts_on' => '2027-02-01', 'reference' => 'شاهد', 'created_at' => now(), 'updated_at' => now()]),
            'item_policy' => DB::table('order_items')->where('id', $item)->update(['boutique_policy' => 'collected']),
            'item_agreed_price' => DB::table('order_items')->where('id', $item)->update(['boutique_agreed_price' => 9.5]),
            'line_agreed_price' => $this->invoiceLine(['agreed_price' => 9.5]),
            'due_waits' => DB::table('boutique_component_dues')->where('id', $this->first('boutique_component_dues'))->update(['waits' => true]),
            'sheet_adjustment' => DB::table('boutique_settlements')->where('id', $this->sheetId)->update(['adjustment' => 2.5]),
            'sheet_reads_collection' => DB::table('boutique_settlements')->where('id', $this->sheetId)->update(['reads_collection' => true]),
            'sheet_components_read_at' => DB::table('boutique_settlements')->where('id', $this->sheetId)->update(['components_read_at' => now()]),
            'order_hold' => $this->hold(['order_item_id' => $item]),
            'line_hold_order_item' => $this->hold(['boutique_invoice_line_id' => $this->invoiceLine(), 'order_item_id' => $item]),
            'line_hold_piece_due' => $this->hold(['boutique_invoice_line_id' => $this->invoiceLine(), 'boutique_component_due_id' => $this->first('boutique_component_dues')]),
        };
    }

    /** القاعدةُ كلُّها: كلُّ جدولٍ بأعمدته وصفوفه */
    private function picture(): array
    {
        $out = [];
        foreach (Schema::getTableListing() as $table) {
            $name = str_contains($table, '.') ? substr($table, strrpos($table, '.') + 1) : $table;
            if (in_array($name, ['migrations', 'sessions', 'cache', 'cache_locks', 'jobs'], true)) {
                continue;
            }
            $out[$name] = [Schema::getColumnListing($name), md5((string) json_encode(DB::table($name)->get()))];
        }
        ksort($out);

        return $out;
    }

    #[DataProvider('witnesses')]
    public function test_a_rollback_refuses_before_dropping_what_its_witness_wrote(string $witness, string $migration, string $names): void
    {
        $this->assertSame(BoutiqueSettlement::SETTLEMENT, DB::table('boutique_settlements')->where('id', $this->sheetId)->value('kind'), 'الضابط: لا ورقة');
        $this->write($witness);
        $before = $this->picture();

        try {
            $this->migration($migration)->down();
            $this->fail("{$witness}: تراجعت {$migration} ومحت ما كُتب");
        } catch (RuntimeException $e) {
            $this->assertStringContainsString($names, $e->getMessage(), "{$witness}: رُدّ التراجعُ بغير حارسه — {$e->getMessage()}");
        }

        $this->assertSame($before, $this->picture(), "{$witness}: تغيّرت القاعدةُ والتراجعُ مردود");
    }
}
