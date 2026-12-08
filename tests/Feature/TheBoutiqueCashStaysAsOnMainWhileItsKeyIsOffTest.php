<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\BoutiqueSettlement;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\RecipeItem;
use App\Models\Setting;
use App\Models\User;
use App\Support\BoutiqueDues;
use App\Support\Boutiques;
use App\Support\Ledger;
use App\Support\OrderCorrection;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

/**
 * ‏صفوفُ مال البوتيكات مطفأةٌ (`BoutiqueSwitches::CASH_ROWS`، وهي كذلك لكلّ متجرٍ يومَ النشر):
 * متجرٌ يُؤوي بوتيكات يكتب ما يكتبه main عمودًا عمودًا.
 *
 * البيعُ، وتصحيحُ بندٍ قبل ورقته، وفاتورةُ عميلٍ بباقةٍ وصنفِ بوتيكٍ تُحصَّل ويُكتب عليها إشعار، وإصدارُ
 * الورقة وسدادُها، وسدادُ قطع الباقة — ثمّ يُقرأ كلُّ صفٍّ
 * كتبته في الجداول التي تمسّها السلسلة، بكلّ أعمدته. والمرجعُ ملفٌّ كُتب على main
 * (`FIGURES_WRITE=1`): عمودٌ واحدٌ يختلف يُسقط الاختبار. وما زادته السلسلةُ من أعمدةٍ يبقى فارغًا.
 *
 * والمعرّفاتُ تُقرأ بترتيبها في جداولها — لا أرقامُها: PostgreSQL لا تبدأ العدَّ من واحدٍ في كلّ اختبار،
 * والترتيبُ يُبقي «أيُّ صفٍّ يسمّي أيَّ صفّ» مقارَنًا. والصفوفُ صفًّا صفًّا بترتيب معرّفاتها، والأرقامُ بثلاث منازل.
 */
class TheBoutiqueCashStaysAsOnMainWhileItsKeyIsOffTest extends TestCase
{
    use RefreshDatabase;

    private const FIXTURE = 'tests/Feature/fixtures/a-boutique-shop-with-its-cash-rows-off.json';

    /** الجداولُ التي تكتب فيها السلسلةُ عند سداد البوتيك وتصحيح بنده */
    private const TABLES = ['transactions', 'order_edits', 'boutique_settlements', 'boutique_component_dues', 'expenses', 'journal_entries',
        'customer_invoices', 'customer_invoice_items', 'customer_payments', 'customer_payment_allocations', 'customer_credit_notes'];

    private Business $shop;

    private User $owner;

    private Boutique $lama;

    private Boutique $reem;

    private Product $ring;

    private Product $bracelet;

    private Product $bundle;

    protected function setUp(): void
    {
        parent::setUp();
        foreach (array_keys((array) config('storefront')) as $key) {
            if (str_starts_with($key, 'ribbon_') && str_ends_with($key, '_businesses')) {
                config(['storefront.'.$key => []]);
            }
        }
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');
        $this->shop = Business::create(['name' => 'متجر المطفأ', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true, 'boutique_components_enabled' => true, 'order_notes_and_edits_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        Ledger::seedChart($this->shop->id);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'off@cash.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'لمى', 'commission_rate' => 20, 'active' => true]);
        $this->reem = Boutique::create(['business_id' => $this->shop->id, 'name' => 'ريم', 'commission_rate' => 33.33, 'active' => true]);
        $this->ring = $this->product('خاتم', 12, $this->lama);
        $this->bracelet = $this->product('سوار', 7.335, $this->reem);
        $this->bundle = $this->product('باقة', 60);
        RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $this->bundle->id, 'component_product_id' => $this->bracelet->id, 'quantity' => 2, 'wastage_percent' => 0]);
        $this->actingAs($this->owner);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function product(string $name, float $price, ?Boutique $of = null): Product
    {
        return Product::create(['business_id' => $this->shop->id, 'name' => $name, 'price' => $price, 'cost' => $of ? 0 : 0.7, 'quantity' => 100000, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $of?->id]);
    }

    private function sell(Product $p, int $qty): Order
    {
        $this->postJson('/pos/checkout', [
            'items' => [['id' => $p->id, 'name' => $p->name, 'qty' => $qty, 'price' => (float) $p->price]],
            'payment_method' => 'نقدي', 'client_uuid' => uniqid('off', true),
        ])->assertOk();

        return Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    public function test_a_boutique_shop_writes_what_main_writes_column_for_column(): void
    {
        $two = $this->sell($this->ring, 2);
        $this->sell($this->ring, 1);
        $this->sell($this->bundle, 1);

        // تصحيحُ بندِ بوتيكٍ قبل ورقته، في يوم بيعه: صفُّ التصحيح كما يكتبه main
        Carbon::setTestNow('2027-02-10 11:00:00');
        $item = OrderItem::where('order_id', $two->id)->firstOrFail();
        OrderCorrection::setQuantity($two->fresh(), $item, 1, 'نقص', 'refunded', 'نقدي');

        // وفاتورةُ عميلٍ بباقةٍ فيها قطعةُ بوتيك وبصنف بوتيكٍ منفرد: تُصدَر وتُحصَّل ويُكتب عليها إشعارُ إرجاع
        $company = \App\Models\Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة', 'allow_credit_sales' => true]);
        $invoice = \App\Support\CustomerInvoices::issue(\App\Support\CustomerInvoices::create($this->shop->id, $company, ['issued_at' => '2027-02-10'], [
            ['product_id' => $this->bundle->id, 'description' => 'باقة', 'quantity' => 1, 'unit_price' => 60],
            ['product_id' => $this->ring->id, 'description' => 'خاتم', 'quantity' => 1, 'unit_price' => 12],
        ], $this->owner->id), $this->owner->id);
        \App\Support\CustomerPayments::record($this->shop->id, $company, 72, ['method' => 'نقدي'], [$invoice->id => 72], $this->owner->id);
        \App\Support\CustomerInvoices::creditNote($invoice->fresh(), 5.0, 0.0, 'أُعيد', $this->owner->id, basis: 'return');

        // الورقةُ وسدادُها، وقطعُ الباقة وسدادُها
        Carbon::setTestNow('2027-03-02 10:00:00');
        $sheet = Boutiques::settle($this->shop->fresh(), $this->lama, '2027-02');
        $this->post("/admin/expenses/{$sheet->expense_id}/paid", ['method' => 'نقدي'])->assertSessionHasNoErrors();
        $pieces = Boutiques::settle($this->shop->fresh(), $this->reem, '2027-02');
        BoutiqueDues::pay(BoutiqueSettlement::findOrFail($pieces->id), 'نقدي');

        $rows = $this->rows();
        $this->assertNotEmpty($rows['transactions']);

        /*
         * صفُّ تحصيل الفاتورة (القسم 6 المعتمد لكلّ التجّار) إضافةٌ عامّة لا من السلسلة — يُفصل
         * عن المقارنة بـmain ويُقرأ وحدَه بقيمته: صفٌّ واحدٌ للتحصيل الواحد، بمبلغ الفاتورة اليدويّة
         * كاملًا (72)، «دخلًا»، مربوطًا بدفعته وبقيدها القائم لا بقيدٍ جديد. وما عداه يُقارَن كما كان.
         */
        $collections = array_values(array_filter($rows['transactions'], fn ($r) => ($r['kind'] ?? null) === \App\Models\Transaction::CUSTOMER_COLLECTION));
        $rows['transactions'] = array_values(array_filter($rows['transactions'], fn ($r) => ($r['kind'] ?? null) !== \App\Models\Transaction::CUSTOMER_COLLECTION));
        $payment = \App\Models\CustomerPayment::where('business_id', $this->shop->id)->sole();
        $entry = \App\Models\JournalEntry::where('business_id', $this->shop->id)
            ->where('sourceable_type', \App\Models\CustomerPayment::class)->where('sourceable_id', $payment->id)->sole();
        $this->assertCount(1, $collections, 'تحصيلٌ واحد ليس صفَّ دخلٍ واحدًا');
        $this->assertSame('72.000', $collections[0]['amount']);
        $this->assertSame('دخل', $collections[0]['type']);
        $this->assertSame($this->rank('customer_payments', $payment->id), $collections[0]['customer_payment_id']);
        $this->assertSame($this->rank('journal_entries', $entry->id), $collections[0]['journal_entry_id']);

        if (getenv('FIGURES_WRITE') === '1') {
            if (! is_dir(dirname(base_path(self::FIXTURE)))) {
                mkdir(dirname(base_path(self::FIXTURE)), 0777, true);
            }
            file_put_contents(base_path(self::FIXTURE), json_encode($rows, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT)."\n");
            $this->markTestIncomplete('كُتب ملفُّ المرجع — يُكتب على main وحده');
        }

        $main = json_decode((string) file_get_contents(base_path(self::FIXTURE)), true);
        foreach (self::TABLES as $table) {
            $this->assertCount(count($main[$table]), $rows[$table], "{$table}: عددُ الصفوف كما في main");
            foreach ($main[$table] as $i => $mainRow) {
                $row = $rows[$table][$i];
                // كلُّ عمودٍ في main بقيمته نفسِها
                $this->assertSame($mainRow, array_intersect_key($row, $mainRow), "{$table}[{$i}]: عمودٌ غيرُ ما كتبه main");
                // وما زادته السلسلةُ فارغٌ: لا يُكتب والمفتاحُ مطفأ
                $extra = array_filter(array_diff_key($row, $mainRow), fn ($v) => $v !== null && $v !== false && $v !== '0.000');
                $this->assertSame([], $extra, "{$table}[{$i}]: عمودٌ زادته السلسلةُ كُتب والمفتاحُ مطفأ");
            }
        }
    }

    /** @return array<string, list<array<string, mixed>>> */
    private function rows(): array
    {
        $bid = (int) $this->shop->id;
        $out = [];
        foreach (self::TABLES as $table) {
            $query = DB::table($table)->orderBy('id');
            if ($table === 'order_edits') {
                $query->whereIn('order_id', Order::where('business_id', $bid)->select('id'));
            } elseif (Schema::hasColumn($table, 'business_id')) {
                $query->where('business_id', $bid);
            }
            $out[$table] = $query->get()->map(fn ($r) => $this->normal($table, (array) $r))->all();
        }

        return $out;
    }

    /** @var array<string, array<int, int>> ترتيبُ كلّ معرّفٍ في جدوله — يُحسب مرّةً لكلّ جدول */
    private array $ranks = [];

    /**
     * ‏المعرّفُ بترتيبه في جدوله (الأوّلُ ١، والثاني ٢…) — لا برقمه: PostgreSQL لا تبدأ العدَّ من واحدٍ في
     * كلّ اختبار، والترتيبُ واحدٌ على المحرّكين، فيبقى «أيُّ صفٍّ يسمّي أيَّ صفّ» مقارَنًا. وما لا يُعرف
     * جدولُه يُقرأ «موجودٌ أم لا».
     */
    private function rank(?string $table, mixed $id): mixed
    {
        if ($id === null) {
            return null;
        }
        if ($table === null || ! Schema::hasTable($table)) {
            return true;
        }
        // وصفوفُ التحصيل (إضافةٌ عامّة تُقرأ وحدَها في الاختبار) لا تُزيح ترتيبَ صفوف main في جدولها
        $this->ranks[$table] ??= array_flip(array_map('intval', DB::table($table)
            ->when($table === 'transactions', fn ($q) => $q->where(fn ($w) => $w->whereNull('kind')->orWhere('kind', '!=', \App\Models\Transaction::CUSTOMER_COLLECTION)))
            ->orderBy('id')->pluck('id')->all()));

        return isset($this->ranks[$table][(int) $id]) ? '#'.($this->ranks[$table][(int) $id] + 1) : 'missing';
    }

    /** جدولُ ما يسمّيه العمود */
    private function target(string $table, string $column, array $row): ?string
    {
        if (in_array($column, ['reverses_id', 'split_from_id'], true)) {
            return $table;
        }
        if (in_array($column, ['created_by', 'closed_by', 'decided_by', 'approved_by'], true)) {
            return 'users';
        }
        if ($column === 'sourceable_id') {
            $type = $row['sourceable_type'] ?? null;

            return is_string($type) && class_exists($type) ? (new $type)->getTable() : null;
        }
        $base = substr($column, 0, -3);

        return ['boutique_item' => 'order_items'][$base] ?? \Illuminate\Support\Str::plural($base);
    }

    /** المعرّفُ بترتيبه، والمبلغُ بثلاث منازل، والوقتُ نصٌّ إلى الثانية */
    private function normal(string $table, array $row): array
    {
        unset($row['id']);
        foreach ($row as $k => $v) {
            if ($k === 'business_id') {
                unset($row[$k]);
            } elseif (str_ends_with($k, '_id') || in_array($k, ['reverses', 'created_by', 'closed_by', 'decided_by', 'approved_by'], true)) {
                $row[$k] = $this->rank($this->target($table, $k, $row), $v);
            } elseif (str_ends_with($k, '_key') && is_string($v)) {
                // ومفتاحٌ يحمل معرّفاتِ صفوف (`i3:r1`: بندُ طلبٍ وسطرُ وصفة) يُقرأ بترتيبها في جداولها
                $row[$k] = preg_replace_callback('/([a-z])(\d+)/', fn ($m) => $m[1].$this->rank(['i' => 'order_items', 'r' => 'recipe_items', 's' => 'addons', 'a' => 'addons', 'p' => 'boutique_invoice_lines'][$m[1]] ?? null, (int) $m[2]), $v);
            } elseif (is_bool($v) || is_int($v) || is_float($v) || (is_string($v) && is_numeric($v))) {
                // رقمٌ بثلاث منازل على المحرّكين: SQLite تقرأ ١٢ عددًا صحيحًا وPostgreSQL «12.000»، والمنطقيُّ ١ أو صفر
                $row[$k] = number_format((float) $v, 3, '.', '');
            } elseif (is_string($v) && preg_match('/^\d{4}-\d{2}-\d{2}([ T]\d{2}:\d{2}:\d{2})?/', $v)) {
                // واليومُ يومٌ: عمودُ التاريخ تحفظه SQLite بساعته (منتصف الليل) وتقرؤه PostgreSQL بلا ساعة
                $at = Carbon::parse($v);
                $row[$k] = $at->format('H:i:s') === '00:00:00' ? $at->toDateString() : $at->format('Y-m-d H:i:s');
            }
        }
        ksort($row);

        return $row;
    }
}
