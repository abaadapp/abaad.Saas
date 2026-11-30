<?php

namespace Tests\Feature;

use App\Exceptions\BoutiqueKeepsItsHistory;
use App\Http\Controllers\Admin\TrashController;
use App\Models\Boutique;
use App\Models\BoutiqueComponentDue;
use App\Models\BoutiqueCreditOffset;
use App\Models\BoutiqueReturn;
use App\Models\BoutiqueReturnNetting;
use App\Models\BoutiqueReturnRecovery;
use App\Models\BoutiqueSheetPayment;
use App\Models\BoutiqueSheetHold;
use App\Models\BoutiquePriceAgreement;
use App\Models\BoutiqueInvoiceReturn;
use App\Models\BoutiqueInvoiceLine;
use App\Models\BoutiqueSettlement;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Category;
use App\Models\Concerns\KeepsBoutiqueHistory;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\Expense;
use App\Models\ImportBatch;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\RecipeItem;
use App\Models\Setting;
use App\Models\User;
use App\Support\BoutiqueHistory;
use App\Support\BoutiquePolicy;
use App\Support\BoutiqueInvoiceDues;
use App\Support\BoutiqueReturns;
use App\Support\Boutiques;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\Demo;
use App\Support\Ledger;
use App\Support\MarketingSettings;
use App\Support\OrderCorrection;
use App\Support\WhatsAppOrderCatalog;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Schema;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * بوتيكٌ له سجلٌّ ماليّ يُوقَف ولا يُحذف — والبوتيكُ بلا سجلٍّ يُحذف كما كان.
 *
 * حذفُ صفّ البوتيك يمحو أوراقَ تسويته بالمفتاح (`cascadeOnDelete`)، ويُضيّع ما لم تحمله
 * ورقةٌ بعد: لا كشفَ لرقمه ولا ورقةَ تُصدر له ولا بابَ يسدّد قطعَه الباقية في 2160.
 * فيُرفض الحذفُ ما دام له بندٌ مبيعٌ بلا ورقة، أو ورقةٌ أيًّا كانت، أو قيدُ قطعٍ في باقة،
 * أو مرتجع — وتقول الرسالةُ أيَّها، وتدلّ على «نشط» بديلًا. انظر `BoutiqueHistory`.
 */
class ABoutiqueWithAMoneyRecordIsStoppedNotDeletedTest extends TestCase
{
    use RefreshDatabase, TurnsAccountingPoliciesOn;

    private const PERIOD = '2027-02';

    private Business $shop;

    private User $owner;

    private Boutique $boutique;

    private Product $piece;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');
        $this->shop = Business::create(['name' => 'متجر', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true, 'boutique_components_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'owner@keeps.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->boutique = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك أ', 'commission_rate' => 20, 'active' => true]);
        $this->piece = $this->product('قطعة فضّة', 50, $this->boutique);
        $this->actingAs($this->owner);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function product(string $name, float $price, ?Boutique $of = null): Product
    {
        return Product::create(['business_id' => $this->shop->id, 'name' => $name, 'price' => $price, 'cost' => 1, 'quantity' => 100, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $of?->id]);
    }

    private function sell(Product $p, int $qty = 1): Order
    {
        $this->postJson('/pos/checkout', [
            'items' => [['id' => $p->id, 'name' => $p->name, 'qty' => $qty, 'price' => (float) $p->price]],
            'payment_method' => 'نقدي', 'client_uuid' => uniqid('k', true),
        ])->assertOk();

        return Order::where('business_id', $this->shop->id)->orderByDesc('id')->firstOrFail();
    }

    private function bouquet(): Product
    {
        $bouquet = $this->product('باقة', 80);
        RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $bouquet->id, 'component_product_id' => $this->piece->id, 'quantity' => 1, 'wastage_percent' => 0]);

        return $bouquet;
    }

    private function settle(): BoutiqueSettlement
    {
        Carbon::setTestNow('2027-03-02 09:00:00');

        return Boutiques::settle($this->shop->fresh(), $this->boutique, self::PERIOD, 'المالك');
    }

    private function paySheet(BoutiqueSettlement $sheet): void
    {
        $this->post(route('admin.expenses.paid', $sheet->expense_id), ['payment_method' => 'نقدي'])->assertSessionHasNoErrors();
        $this->assertTrue($sheet->fresh()->paid(), 'الورقةُ لم تُسدَّد — الاختبارُ لا يقيس شيئًا');
    }

    private function payable(): float
    {
        return round(Ledger::balance((int) $this->shop->id, 'boutique_payable'), 3);
    }

    /** بصمةُ الدفتر كلِّه لهذا المتجر — حسابًا حسابًا */
    private function books(): array
    {
        return DB::table('journal_lines as l')->join('journal_entries as e', 'e.id', '=', 'l.journal_entry_id')
            ->join('accounts as a', 'a.id', '=', 'l.account_id')
            ->where('e.business_id', $this->shop->id)
            ->groupBy('a.code')->orderBy('a.code')
            ->selectRaw('a.code, ROUND(SUM(l.debit) - SUM(l.credit), 3) AS bal')
            ->pluck('bal', 'code')->map(fn ($v) => round((float) $v, 3))->all();
    }

    /** يُطلب الحذفُ فيُرفض بسببه على حقل `boutique` وفي التنبيه — ويُعاد نصُّ الرفض */
    private function refused(): string
    {
        $response = $this->delete(route('admin.boutiques.destroy', $this->boutique->id))
            ->assertSessionHasErrors('boutique')
            ->assertSessionHas('toast.type', 'danger');
        $message = (string) session('errors')->first('boutique');

        $this->assertSame($message, session('toast.msg'));
        $this->assertNotNull($this->boutique->fresh(), 'حُذف بوتيكٌ له سجلٌّ ماليّ');
        $this->assertStringContainsString('«بوتيك أ»', $message);
        $this->assertStringContainsString('ألغِ «نشط»', $message, 'الرسالةُ لا تدلّ على الإيقاف بديلًا');
        $response->assertRedirect();

        return $message;
    }

    /* ═══════════ F-01 · ما لم تحمله ورقةٌ بعد ═══════════ */

    public function test_a_boutique_with_till_sales_not_yet_on_a_sheet_is_not_deleted(): void
    {
        $this->sell($this->piece);
        $this->assertSame(40.0, round((float) Boutiques::statement((int) $this->shop->id, (int) $this->boutique->id, self::PERIOD)['net'], 3));

        $message = $this->refused();

        $this->assertStringContainsString('1 بند بيع باسمه، منها 1 لم تحمله ورقة تسوية بعد', $message);
        $this->assertStringNotContainsString('ورقة تسوية، مسدَّدةً', $message);
        // وما زال كشفُه يُفتح وورقتُه تُصدر — والصنفُ على رفّه له
        $this->assertSame((int) $this->boutique->id, (int) $this->piece->fresh()->boutique_id);
        $this->get(route('admin.boutiques.show', $this->boutique->id))->assertOk();
        $this->assertSame(40.0, round((float) $this->settle()->net, 3));
    }

    public function test_a_boutique_with_a_bouquet_piece_not_yet_on_a_sheet_is_not_deleted(): void
    {
        $this->sell($this->bouquet());
        $this->assertSame(1, BoutiqueComponentDue::where('boutique_id', $this->boutique->id)->count(), 'الضابط: كُتب مستحقُّ القطعة');
        $this->assertSame(0, OrderItem::where('boutique_id', $this->boutique->id)->count(), 'الضابط: الباقةُ صنفُ المتجر');

        $message = $this->refused();

        $this->assertStringContainsString('1 قيدًا لقطعه في باقاتٍ أو إضافات', $message);
        $this->assertStringNotContainsString('بند بيع', $message);
    }

    /* ═══════════ F-02 · جزءُ القطع في ورقةٍ سُدِّد مصروفُها ═══════════ */

    public function test_a_boutique_whose_sheet_pieces_are_unpaid_is_not_deleted_and_they_can_still_be_paid(): void
    {
        $this->sell($this->piece);
        $this->sell($this->bouquet());
        $sheet = $this->settle();
        // يُسدَّد مصروفُها — جزءُ المنفرد وحده؛ وجزءُ القطع له بابه
        $this->post(route('admin.expenses.paid', $sheet->expense_id), ['payment_method' => 'نقدي'])->assertSessionHasNoErrors();
        $this->assertSame(Expense::PAID, $sheet->fresh()->expense->status);
        $this->assertSame(50.0, $this->payable(), 'الضابط: جزءُ القطع قائمٌ في 2160');

        $message = $this->refused();

        $this->assertStringContainsString('1 ورقة تسوية، مسدَّدةً أو لا', $message);
        $this->assertStringContainsString('قيدًا لقطعه في باقاتٍ أو إضافات', $message);
        $this->post(route('admin.boutiques.components.pay', ['id' => $this->boutique->id, 'settlement' => $sheet->id]), ['method' => 'نقدي'])
            ->assertSessionHasNoErrors();
        $this->assertSame(0.0, $this->payable(), 'جزءُ القطع لم يُسدَّد بعد الرفض');
    }

    /* ═══════════ F-03 · ورقةٌ مسدَّدةٌ كلُّها لا تُمحى ═══════════ */

    public function test_a_boutique_whose_sheets_are_all_paid_is_not_deleted_and_keeps_them(): void
    {
        $this->sell($this->piece);
        $sheet = $this->settle();
        $this->paySheet($sheet);
        $this->assertSame(0.0, $this->payable());
        $books = $this->books();

        $message = $this->refused();

        $this->assertStringContainsString('1 بند بيع باسمه، 1 ورقة تسوية، مسدَّدةً أو لا', $message);
        $this->assertStringNotContainsString('منها', $message, 'البندُ على ورقةٍ — لا يُعدّ بلا ورقة');
        $this->assertTrue(DB::table('boutique_settlements')->where('id', $sheet->id)->exists(), 'مُحيت ورقةُ التسوية');
        $this->assertSame((int) $sheet->id, (int) OrderItem::where('product_id', $this->piece->id)->value('boutique_settlement_id'));
        $this->assertSame($books, $this->books(), 'الرفضُ غيّر الدفتر');
    }

    public function test_a_boutique_with_a_return_after_its_sheet_says_so(): void
    {
        $order = $this->sell($this->piece);
        $this->paySheet($this->settle());
        Carbon::setTestNow('2027-03-10 12:00:00');
        $line = OrderItem::where('order_id', $order->id)->where('product_id', $this->piece->id)->firstOrFail();
        OrderCorrection::cancel($order->fresh(), 'أعاد الزبون القطعة', null, [$line->id => ['sellable' => 1]]);
        $this->assertSame(1, BoutiqueReturn::where('boutique_id', $this->boutique->id)->count(), 'الضابط: كُتب مرتجعٌ بعد الورقة');

        $message = $this->refused();

        $this->assertStringContainsString('1 مرتجعًا أو مطالبة', $message);
        $this->assertTrue(BoutiqueReturn::where('boutique_id', $this->boutique->id)->exists(), 'مُحي المرتجع');
    }

    /* ═══════════ ومن أيّ باب ═══════════ */

    public function test_no_door_deletes_a_boutique_with_a_record(): void
    {
        $this->sell($this->piece);
        $sheet = $this->settle();
        $this->paySheet($sheet);

        foreach ([fn () => $this->boutique->fresh()->delete(), fn () => Boutique::destroy($this->boutique->id)] as $door) {
            try {
                $door();
                $this->fail('حُذف بوتيكٌ له ورقةٌ من غير الشاشة');
            } catch (BoutiqueKeepsItsHistory $e) {
                $this->assertStringContainsString('ورقة تسوية، مسدَّدةً أو لا', $e->getMessage());
            }
        }

        $this->assertNotNull($this->boutique->fresh());
        $this->assertTrue(DB::table('boutique_settlements')->where('id', $sheet->id)->exists());
    }

    /** والحذفُ الجماعيّ يتخطّى حدثَ النموذج — فلا يُكتب في الكود */
    public function test_no_code_deletes_boutiques_in_bulk(): void
    {
        $bulk = '/(Boutique::(?:where|whereIn|whereKey|query)\b[^;]*->delete\(\)|DB::table\(\s*[\'"]boutiques[\'"]\s*\)[^;]*->delete\(\)|->boutiques\(\)[^;]*->delete\(\))/s';
        $found = [];
        foreach (File::allFiles(app_path()) as $file) {
            if ($file->getExtension() === 'php' && preg_match($bulk, (string) file_get_contents($file->getPathname()))) {
                $found[] = $file->getRelativePathname();
            }
        }

        $this->assertSame([], $found, 'حذفٌ جماعيٌّ للبوتيكات يتخطّى BoutiqueHistory');
        $this->assertSame(1, preg_match($bulk, 'Boutique::where("id", 1)->delete();'), 'النمطُ لا يلتقط ما وُضع ليلتقطه');
    }

    /* ═══════════ والحارسُ يقرأ المخطّط: جدولُ مالٍ جديدٌ لا يفوته ═══════════ */

    /**
     * كلُّ جدولٍ يشير إلى بوتيك — إمّا يُعدّ في `BoutiqueHistory` وإمّا اسمُه في `NOT_MONEY` بسببه.
     *
     * «يشير»: فيه `boutique_id`، أو مفتاحٌ إلى `boutiques` أو إلى جدولٍ من `boutique_*`، أو
     * اسمُه يبدأ بـ`boutique`. فطلبٌ يضيف جدولَ مالٍ للبوتيكات يسقط هنا حتى يُضيف سطرَه.
     *
     * @return list<string>
     */
    private function unaccounted(): array
    {
        $counted = BoutiqueHistory::tables();
        $named = array_keys(BoutiqueHistory::NOT_MONEY);
        $out = [];
        foreach (Schema::getTableListing(schemaQualified: false) as $table) {
            $points = in_array('boutique_id', Schema::getColumnListing($table), true)
                || str_starts_with($table, 'boutique')
                || collect(Schema::getForeignKeys($table))->contains(fn (array $fk) => $fk['foreign_table'] === 'boutiques' || str_starts_with((string) $fk['foreign_table'], 'boutique_'));
            if ($points && ! in_array($table, $counted, true) && ! in_array($table, $named, true)) {
                $out[] = $table;
            }
        }
        sort($out);

        return $out;
    }

    public function test_every_table_that_points_to_a_boutique_is_counted_or_named(): void
    {
        $this->assertSame([], $this->unaccounted(), 'جدولٌ يشير إلى بوتيكٍ ولا يُعدّ في BoutiqueHistory::checks ولا يُذكر في NOT_MONEY — أضِف سطره');

        // وكلُّ ما يُعدّ قائمٌ بعموده — لا سطرَ لجدولٍ زال أو عمودٍ تغيّر اسمه
        foreach (BoutiqueHistory::tables() as $table) {
            $this->assertTrue(Schema::hasColumn($table, (string) BoutiqueHistory::column($table)), "«{$table}» يُعدّ بعمودٍ ليس فيه");
            $this->assertNotContains($table, array_keys(BoutiqueHistory::NOT_MONEY), "«{$table}» يُعدّ ويُستثنى معًا");
        }
        $this->assertSame(['boutiques'], array_keys(BoutiqueHistory::NOT_MONEY), 'تغيّرت قائمةُ ما لا مالَ فيه — كلُّ اسمٍ جديدٍ فيها يُسأل عنه');
        $this->assertContains('products', BoutiqueHistory::tables(), 'الصنفُ المربوطُ سجلٌّ تجاريّ');
    }

    /** والحارسُ يرى ما وُضع ليراه: ثلاثة جداول مالٍ جديدة بالطرق الثلاث */
    public function test_the_schema_guard_catches_a_new_boutique_money_table(): void
    {
        Schema::create('order_corrections_probe', function ($t) {
            $t->id();
            $t->unsignedBigInteger('boutique_id')->nullable();
        });
        Schema::create('boutique_sheet_payments_probe', function ($t) {
            $t->id();
            $t->unsignedBigInteger('sheet')->nullable();
        });
        Schema::create('shop_ledger_probe', function ($t) {
            $t->id();
            $t->foreignId('boutique_settlement_id')->constrained();
        });

        $this->assertSame(['boutique_sheet_payments_probe', 'order_corrections_probe', 'shop_ledger_probe'], $this->unaccounted());
    }

    /** واستلامٌ عن مطالبة يُذكر بعدده — ومقاصّةُ رصيدٍ وحدها تمنع ولو لم يبقَ له غيرها */
    public function test_a_recovery_and_an_offset_are_counted_and_named(): void
    {
        $this->boutique->update(['returns_terms' => BoutiqueReturns::TERMS_SELLABLE, 'returns_terms_ref' => 'عقد 1']);
        $order = $this->sell($this->piece);
        $this->paySheet($this->settle());
        Carbon::setTestNow('2027-03-10 12:00:00');
        OrderCorrection::cancel($order->fresh(), 'أعاد الزبون القطعة', null, [OrderItem::where('order_id', $order->id)->value('id') => ['sellable' => 1]]);
        $this->post(route('admin.boutiques.returns.receipt', $this->boutique->id), ['amount' => 40, 'method' => 'نقدي', 'reference' => 'R-1'])->assertSessionHasNoErrors();

        $this->assertStringContainsString('1 استلامًا عن مطالبة', $this->refused());

        // ومقاصّةٌ تُنسب إلى بوتيكٍ لا شيءَ له غيرها: تُعدّ وحدها
        $this->sell($this->bouquet());
        $credit = BoutiqueComponentDue::where('boutique_id', $this->boutique->id)->value('id');
        $alone = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك المقاصّة', 'commission_rate' => 10, 'active' => true]);
        DB::table('boutique_credit_offsets')->insert([
            'business_id' => $this->shop->id, 'boutique_id' => $alone->id, 'credit_id' => $credit,
            'boutique_settlement_id' => BoutiqueSettlement::where('boutique_id', $this->boutique->id)->value('id'),
            'amount' => 1, 'created_at' => now(), 'updated_at' => now(),
        ]);
        $this->assertSame(['1 مقاصّة رصيد على ورقة'], BoutiqueHistory::reasons($alone));
    }

    /* ═══════════ ولا يُحذف صفٌّ ماليٌّ للبوتيك من أيّ باب ═══════════ */

    /** نماذجُ مال البوتيك — كلُّ جدولٍ معدودٍ يبدأ بـ`boutique_` له نموذجٌ يرفض الحذف */
    private const MONEY_MODELS = [
        BoutiqueSettlement::class, BoutiqueComponentDue::class, BoutiqueCreditOffset::class,
        BoutiqueReturn::class, BoutiqueReturnRecovery::class,
    ];

    /** ومالُ السلسلة (#271–#278) — يرفض الحذفَ كذلك، ويحرسه `test_the_chains_money_rows_refuse_to_be_deleted` */
    private const CHAIN_MONEY_MODELS = [
        BoutiqueInvoiceLine::class, BoutiqueInvoiceReturn::class, BoutiqueSheetHold::class,
        BoutiqueSheetPayment::class, BoutiquePriceAgreement::class,
    ];

    /** وما رُدّ قبل الورقة ليُخصم منها (#304) */
    private const PARTIAL_RETURN_MODELS = [BoutiqueReturnNetting::class];

    public function test_every_boutique_money_table_has_a_model_that_refuses_hard_delete(): void
    {
        $guarded = collect([...self::MONEY_MODELS, ...self::CHAIN_MONEY_MODELS, ...self::PARTIAL_RETURN_MODELS])->filter(fn (string $m) => in_array(KeepsBoutiqueHistory::class, class_uses_recursive($m), true))
            ->map(fn (string $m) => (new $m)->getTable())->values()->all();
        $money = array_values(array_filter(BoutiqueHistory::tables(), fn (string $t) => str_starts_with($t, 'boutique_')));
        sort($guarded);
        sort($money);

        $this->assertSame($money, $guarded, 'جدولُ مالٍ للبوتيك يُعدّ ولا يرفض نموذجُه الحذفَ — أضِف KeepsBoutiqueHistory');
    }

    public function test_a_sheet_a_piece_a_claim_its_receipt_and_an_offset_refuse_to_be_deleted(): void
    {
        $this->boutique->update(['returns_terms' => BoutiqueReturns::TERMS_SELLABLE, 'returns_terms_ref' => 'عقد 1']);
        $order = $this->sell($this->piece);
        $this->sell($this->bouquet());
        $sheet = $this->settle();
        $this->post(route('admin.expenses.paid', $sheet->expense_id), ['payment_method' => 'نقدي'])->assertSessionHasNoErrors();
        $this->post(route('admin.boutiques.components.pay', ['id' => $this->boutique->id, 'settlement' => $sheet->id]), ['method' => 'نقدي'])->assertSessionHasNoErrors();
        $this->assertTrue($sheet->fresh()->paid(), 'الضابط: الورقةُ سُدِّدت بمنفردها وقطعها');
        Carbon::setTestNow('2027-03-10 12:00:00');
        OrderCorrection::cancel($order->fresh(), 'أعاد الزبون القطعة', null, [OrderItem::where('order_id', $order->id)->value('id') => ['sellable' => 1]]);
        $this->post(route('admin.boutiques.returns.receipt', $this->boutique->id), ['amount' => 10, 'method' => 'نقدي', 'reference' => 'R-1'])->assertSessionHasNoErrors();
        DB::table('boutique_credit_offsets')->insert([
            'business_id' => $this->shop->id, 'boutique_id' => $this->boutique->id, 'credit_id' => BoutiqueComponentDue::value('id'),
            'boutique_settlement_id' => $sheet->id, 'amount' => 1, 'created_at' => now(), 'updated_at' => now(),
        ]);
        $books = $this->books();

        foreach (self::MONEY_MODELS as $model) {
            $row = $model::query()->first();
            $this->assertNotNull($row, "الضابط: لا صفَّ لـ{$model}");
            try {
                $row->delete();
                $this->fail("حُذف صفٌّ من {$model}");
            } catch (BoutiqueKeepsItsHistory $e) {
                $this->assertSame('سجلٌّ ماليٌّ لبوتيك لا يُحذف — يُعكس بقيدٍ أو إشعار، ويبقى مقروءًا.', $e->getMessage());
            }
            $this->assertTrue($model::query()->whereKey($row->getKey())->exists(), "مُحي صفٌّ من {$model}");
        }
        $this->assertSame($books, $this->books(), 'محاولاتُ الحذف غيّرت الدفتر');
    }

    /**
     * ومالُ السلسلة كلُّه سجلٌّ: بندُ فاتورةٍ له ومرتجعُه، وتعليقٌ على ورقته وسدادُها، وسعرٌ
     * متّفقٌ عليه — كلٌّ يمنع حذفَ البوتيك بعدده، ولا يُحذف صفٌّ منه، ولا يتغيّر الدفتر.
     */
    public function test_the_chains_money_rows_refuse_to_be_deleted(): void
    {
        // مالُ السلسلة يُكتب بمفاتيحه (#313): مستحقُّ بنود الفاتورة مشغّلٌ هنا ليُكتب ما يُسأل عنه
        $this->policyOn((int) $this->shop->id, \App\Support\BoutiqueSwitches::INVOICE_DUES);
        $company = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة', 'phone' => '92222222', 'allow_credit_sales' => true, 'payment_terms_days' => 30]);
        $invoice = CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $company, [], [
            ['product_id' => $this->piece->id, 'description' => $this->piece->name, 'quantity' => 2, 'unit_price' => 50],
        ], $this->owner->id), $this->owner->id);
        // مرتجعُ قطعةٍ قبل ورقتها
        CustomerInvoices::creditNote($invoice->fresh(), 50, 0.0, 'عادت', $this->owner->id,
            items: BoutiqueInvoiceDues::noteItems($invoice, [(int) $invoice->items()->value('id') => ['quantity' => 1, 'sellable' => 1]]), basis: 'return');
        $payment = CustomerPayments::record($this->shop->id, $company, 50, ['method' => 'نقدي'], [$invoice->id => 50], $this->owner->id);
        // ورقةٌ تحمل البند، ثمّ يُلغى تحصيلُه بعدها فيُعلَّق، ثمّ تُسدَّد بما سواه
        $this->sell($this->piece);
        $sheet = $this->settle();
        CustomerPayments::cancel($payment, 'ارتدّ', $this->owner->id);
        $this->paySheet($sheet);
        BoutiquePolicy::record($this->shop->id, $this->boutique, ['product_id' => $this->piece->id, 'price' => 40, 'starts_on' => '2027-03-01', 'reference' => 'اتفاق 1'], $this->owner->id);

        $refusal = $this->refused();
        foreach (['1 بندًا له في فواتير العملاء', '1 مرتجعًا من بنوده في فواتير العملاء', '1 تعليقًا على أوراقه', '1 سدادًا لأوراقٍ فيها مالُ فواتير', '1 سعرًا متّفقًا عليه'] as $why) {
            $this->assertStringContainsString($why, $refusal);
        }

        $books = $this->books();
        foreach (self::CHAIN_MONEY_MODELS as $model) {
            $row = $model::query()->first();
            $this->assertNotNull($row, "الضابط: لا صفَّ لـ{$model}");
            try {
                $row->delete();
                $this->fail("حُذف صفٌّ من {$model}");
            } catch (BoutiqueKeepsItsHistory $e) {
                $this->assertSame('سجلٌّ ماليٌّ لبوتيك لا يُحذف — يُعكس بقيدٍ أو إشعار، ويبقى مقروءًا.', $e->getMessage());
            }
            $this->assertTrue($model::query()->whereKey($row->getKey())->exists(), "مُحي صفٌّ من {$model}");
        }
        $this->assertSame($books, $this->books(), 'محاولاتُ الحذف غيّرت الدفتر');
        $this->assertNotNull($this->boutique->fresh());
    }

    /** والحذفُ الجماعيّ يتخطّى حدثَ النموذج — فلا يُكتب في الكود لجدولٍ من مال البوتيك */
    public function test_no_code_deletes_boutique_money_in_bulk(): void
    {
        $models = 'BoutiqueSettlement|BoutiqueComponentDue|BoutiqueCreditOffset|BoutiqueReturn|BoutiqueReturnRecovery|BoutiqueInvoiceLine|BoutiqueInvoiceReturn|BoutiqueSheetHold|BoutiqueSheetPayment|BoutiquePriceAgreement';
        $bulk = '/(('.$models.')::(?:where|whereIn|whereKey|query)\b[^;]*->delete\(\)|DB::table\(\s*[\'"]boutique_[a-z_]+[\'"]\s*\)[^;]*->delete\(\))/s';
        $found = [];
        foreach (File::allFiles(app_path()) as $file) {
            if ($file->getExtension() === 'php' && preg_match($bulk, (string) file_get_contents($file->getPathname()))) {
                $found[] = $file->getRelativePathname();
            }
        }

        $this->assertSame([], $found, 'حذفٌ جماعيٌّ لمال البوتيك يتخطّى KeepsBoutiqueHistory');
        $this->assertSame(1, preg_match($bulk, "DB::table('boutique_settlements')->where('id', 1)->delete();"), 'النمطُ لا يلتقط ما وُضع ليلتقطه');
    }

    /** ومصروفُ الورقة لا يُحذف من بابه — ولا بعد سدادها */
    public function test_the_sheets_expense_is_refused_at_its_door_paid_or_not(): void
    {
        $this->sell($this->piece);
        $sheet = $this->settle();
        foreach (['قبل السداد' => false, 'بعده' => true] as $when => $pay) {
            if ($pay) {
                $this->paySheet($sheet);
            }
            $this->delete(route('admin.expenses.destroy', $sheet->expense_id))->assertSessionHas('toast.type', 'danger');
            $this->assertNull(DB::table('expenses')->where('id', $sheet->expense_id)->value('deleted_at'), "حُذف مصروفُ الورقة {$when}");
        }
        $this->assertTrue(DB::table('boutique_settlements')->where('id', $sheet->id)->exists());
    }

    /**
     * وصنفٌ بِيع لبوتيكٍ لا يُمحى نهائيًّا — لا من بابه، ولا بمضيّ المهلة، ولا بتراجعٍ عن استيراد —
     * ويبقى ظاهرًا في المحذوفات. وصنفٌ لم يبعه بوتيكٌ قطّ يُمحى كما كان.
     */
    public function test_a_product_sold_for_a_boutique_is_never_erased_permanently(): void
    {
        $plain = $this->product('صنف المتجر', 4);
        $this->sell($plain);
        $alone = $this->product('قطعة تُباع منفردة', 6, $this->boutique);
        $this->sell($alone);
        $this->sell($this->bouquet());
        $this->sell($this->piece);
        $piece = $this->product('قطعة في باقة فقط', 9, $this->boutique);
        $mixed = $this->product('باقة القطعة', 30);
        RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $mixed->id, 'component_product_id' => $piece->id, 'quantity' => 1, 'wastage_percent' => 0]);
        $this->sell($mixed);
        foreach ([$plain, $this->piece, $piece, $alone] as $p) {
            $this->delete(route('admin.products.destroy', $p->id).'?ack_stock=1')->assertSessionHasNoErrors();
            $this->assertSoftDeleted($p);
        }

        // من بابه — قطعةٌ بيعت منفردةً، وقطعةٌ بيعت في باقةٍ وحدها، وقطعةٌ بيعت بالطريقين
        foreach ([$alone, $piece, $this->piece] as $p) {
            $this->delete(route('admin.products.purge', $p->id))->assertSessionHas('toast.type', 'danger');
            $this->assertStringContainsString('بيع لبوتيك — لا يُمحى نهائيًّا', (string) session('toast.msg'));
            $this->assertTrue(Product::withTrashed()->whereKey($p->id)->exists(), "مُحي «{$p->name}» نهائيًّا");
        }
        $this->delete(route('admin.products.purge', $plain->id));
        $this->assertFalse(Product::withTrashed()->whereKey($plain->id)->exists(), 'الضابط: صنفُ المتجر لم يُمحَ كما كان');

        // وبمضيّ المهلة: يبقى، ويبقى ظاهرًا في المحذوفات
        Carbon::setTestNow(now()->addDays(TrashController::WINDOW_DAYS + 5));
        $this->artisan('trash:purge')->assertSuccessful();
        $this->assertSame(3, Product::onlyTrashed()->whereIn('id', [$this->piece->id, $piece->id, $alone->id])->count(), 'محا الأمرُ المجدول صنفًا بِيع لبوتيك');
        $shown = collect(TrashController::panelData()['products'])->pluck('id')->map(fn ($id) => (int) $id)->all();
        $kept = [(int) $this->piece->id, (int) $piece->id, (int) $alone->id];
        $this->assertEqualsCanonicalizing($kept, array_values(array_intersect($shown, $kept)), 'صنفٌ لا يُمحى خفي من المحذوفات');

        // وبتراجعٍ عن استيراد: قطعةٌ دخلت باقةً بِيعت تبقى
        $imported = $this->product('قطعة مستوردة', 5, $this->boutique);
        $bundle = $this->product('باقة المستوردة', 25);
        RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $bundle->id, 'component_product_id' => $imported->id, 'quantity' => 1, 'wastage_percent' => 0]);
        $this->sell($bundle);
        $unsold = $this->product('مستوردٌ لم يُبع', 3);
        ImportBatch::create(['business_id' => $this->shop->id, 'type' => 'products', 'payload' => ['created' => [$imported->id, $unsold->id], 'updated' => [], 'categories' => []]] + $this->importBatchExtra());
        $this->post(route('admin.products.import.undo'));
        $this->assertFalse(Product::withTrashed()->whereKey($unsold->id)->exists(), 'الضابط: التراجعُ لم يجرِ — ما لم يُبع بقي');
        $this->assertTrue(Product::withTrashed()->whereKey($imported->id)->exists(), 'محا التراجعُ عن الاستيراد قطعةً بيعت في باقة');
    }

    /** أعمدةُ دفعة الاستيراد الإلزاميّة غيرُ ما يكتبه الاختبار — تُقرأ من المخطّط */
    private function importBatchExtra(): array
    {
        $extra = [];
        foreach (['user_id' => $this->owner->id, 'file' => 'f.csv', 'filename' => 'f.csv', 'branch_id' => null, 'rows' => 1, 'summary' => '[]'] as $col => $v) {
            if (Schema::hasColumn('import_batches', $col)) {
                $extra[$col] = $v;
            }
        }

        return $extra;
    }

    /* ═══════════ وما لا سجلَّ له يُحذف كما كان ═══════════ */

    /**
     * وصنفٌ مربوطٌ به ولم يُبع سجلٌّ تجاريّ يمنع الحذف — ولو محذوفًا حذفًا ناعمًا. يُفكّ أوّلًا فيبقى
     * على الرفّ للمتجر، ثمّ يُحذف البوتيكُ الذي لا شيءَ له. ويُقيَّد الحذفُ في السجلّ.
     */
    public function test_goods_attached_block_the_delete_until_detached_then_a_boutique_without_a_record_is_deleted(): void
    {
        $empty = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك فارغ', 'commission_rate' => 10, 'active' => true]);
        $goods = $this->product('صنفٌ لم يُبع', 12, $empty);
        $gone = $this->product('صنفٌ حُذف', 7, $empty);
        $gone->delete();

        $this->delete(route('admin.boutiques.destroy', $empty->id))->assertSessionHasErrors('boutique');
        $this->assertStringContainsString('لا يُحذف «بوتيك فارغ» لأنّ له سجلًّا ماليًّا أو تجاريًّا: 2 صنفًا مربوطًا به.', (string) session('errors')->first('boutique'));
        $this->assertNotNull($empty->fresh());

        // يُفكّ الصنفُ القائمُ من شاشته، والمحذوفُ حذفًا ناعمًا يبقى يمنع حتى يُفكّ كذلك
        $this->post(route('admin.boutiques.attach', $empty->id), ['product_ids' => [$goods->id], 'detach' => true])->assertSessionHasNoErrors();
        $this->assertSame(['1 صنفًا مربوطًا به'], BoutiqueHistory::reasons($empty->fresh()));
        DB::table('products')->where('id', $gone->id)->update(['boutique_id' => null]);

        $this->delete(route('admin.boutiques.destroy', $empty->id))->assertSessionHasNoErrors()->assertSessionHas('toast.type', 'success');

        $this->assertNull(Boutique::find($empty->id));
        $this->assertNotNull($goods->fresh(), 'مُحي صنفٌ على الرفّ');
        $this->assertNull($goods->fresh()->boutique_id, 'الصنفُ صار للمتجر');
        $this->assertTrue(DB::table('activity_logs')->where('subject_type', 'boutique')->where('subject_id', $empty->id)->where('action', 'deleted')->exists(), 'الحذفُ لم يُقيَّد في السجلّ');
    }

    /** وبيعٌ أُلغي بيعٌ وقع: له قيدٌ وعكسُه — فلا يُحذف بوتيكُه ولو لم يبقَ له شيء */
    public function test_a_cancelled_sale_is_still_a_record(): void
    {
        $order = $this->sell($this->piece);
        OrderCorrection::cancel($order->fresh(), 'خطأ');
        $this->assertSame(0.0, $this->payable());

        $message = $this->refused();

        $this->assertStringContainsString('1 بند بيع باسمه', $message);
        $this->assertStringNotContainsString('منها', $message, 'الملغى لا ينتظر ورقة');
        $this->assertSame('بوتيك أ', OrderItem::where('order_id', $order->id)->value('boutique_name'));
    }

    /** وقيدٌ في الدفتر مصدرُه البوتيكُ نفسُه سجلٌّ — من أيّ بابٍ كُتب */
    public function test_a_ledger_entry_sourced_on_the_boutique_is_a_record(): void
    {
        Ledger::post((int) $this->shop->id, 'قيدٌ يدويّ على البوتيك', [
            ['account' => 'cash', 'debit' => 1], ['account' => 'boutique_payable', 'credit' => 1],
        ], now(), 'يدوي', null, (int) $this->owner->id, $this->boutique);

        $message = $this->refused();

        $this->assertStringContainsString('1 قيدًا في الدفتر', $message);
    }

    /** والسلّةُ المعلَّقة ليست بيعًا — تُنسب عند إتمامها من صنفها يومها */
    public function test_a_held_cart_alone_is_no_record(): void
    {
        $this->postJson('/pos/hold', [
            'items' => [['id' => $this->piece->id, 'name' => $this->piece->name, 'qty' => 1, 'price' => 50.0]],
        ]);
        $held = Order::where('business_id', $this->shop->id)->where('is_held', true)->first();
        if ($held === null) {
            $this->markTestSkipped('لا بابَ تعليقٍ بهذا الشكل');
        }

        // والصنفُ المربوطُ سجلٌّ وحده — يُفكّ، فلا يبقى إلّا السلّة
        $this->assertSame(['1 صنفًا مربوطًا به'], BoutiqueHistory::reasons($this->boutique->fresh()));
        $this->post(route('admin.boutiques.attach', $this->boutique->id), ['product_ids' => [$this->piece->id], 'detach' => true])->assertSessionHasNoErrors();

        $this->delete(route('admin.boutiques.destroy', $this->boutique->id))->assertSessionHasNoErrors();
        $this->assertNull(Boutique::find($this->boutique->id));
    }

    /* ═══════════ الأرشفة: «نشط» لا يُخفي مالًا ولا يمنعه ═══════════ */

    private function archive(?Boutique $b = null): void
    {
        $b ??= $this->boutique;
        $this->put(route('admin.boutiques.update', $b->id), ['name' => $b->name, 'commission_rate' => (float) $b->commission_rate, 'active' => 0])
            ->assertSessionHasNoErrors();
        $this->assertFalse($b->fresh()->active, 'الضابط: لم يُؤرشَف');
    }

    /** كلُّ مستحقٍّ باسمه صفًّا صفًّا — بنودُ البيع وقيودُ القطع وأوراقُه */
    private function dues(): array
    {
        return [
            OrderItem::where('boutique_id', $this->boutique->id)->orderBy('id')->get(['id', 'total', 'boutique_rate', 'boutique_settlement_id'])->toArray(),
            BoutiqueComponentDue::where('boutique_id', $this->boutique->id)->orderBy('id')->get(['id', 'kind', 'amount', 'boutique_settlement_id'])->toArray(),
            BoutiqueSettlement::where('boutique_id', $this->boutique->id)->orderBy('id')->get(['id', 'net', 'components_due', 'components_paid_at'])->toArray(),
        ];
    }

    private function statement(string $period = self::PERIOD): array
    {
        return Boutiques::statement((int) $this->shop->id, (int) $this->boutique->id, $period);
    }

    public function test_archiving_changes_no_money_and_keeps_the_statement_and_the_sheet_and_its_payment(): void
    {
        $this->sell($this->piece, 2);
        $this->sell($this->bouquet());
        $books = $this->books();
        $before = $this->statement();
        $dues = $this->dues();

        $this->archive();

        // مطابقةٌ بالبيسة قبل الأرشفة وبعدها: الدفترُ حسابًا حسابًا، والكشفُ كلُّه، والمستحقّاتُ صفًّا صفًّا
        $this->assertSame($books, $this->books(), 'الأرشفةُ غيّرت الدفتر');
        $this->assertEquals($before, $this->statement(), 'الأرشفةُ غيّرت الكشف');
        $this->assertSame($dues, $this->dues(), 'الأرشفةُ غيّرت مستحقًّا');
        $this->assertSame([80.0, 50.0], [round((float) $before['net'], 3), round((float) $before['components']['due'], 3)]);
        // الكشفُ يُفتح بماله، والقائمةُ تذكره
        $props = $this->get(route('admin.boutiques.show', [$this->boutique->id, 'period' => self::PERIOD]))->assertOk()->viewData('page')['props'];
        $this->assertFalse($props['boutique']['active']);
        $this->assertEquals(80.0, $props['statement']['net']);
        $this->assertContains((int) $this->boutique->id, collect($this->get(route('admin.boutiques.index'))->assertOk()->viewData('page')['props']['boutiques'])->pluck('id')->map(fn ($id) => (int) $id)->all());

        // والورقةُ تُصدر، ومصروفُها يُسدَّد، وجزءُ قطعها يُسدَّد — حتى يعود 2160 صفرًا
        Carbon::setTestNow('2027-03-02 09:00:00');
        $this->post(route('admin.boutiques.settle', $this->boutique->id), ['period' => self::PERIOD])->assertSessionHasNoErrors();
        $sheet = BoutiqueSettlement::where('boutique_id', $this->boutique->id)->sole();
        $this->assertSame([80.0, 50.0], [round((float) $sheet->net, 3), round((float) $sheet->components_due, 3)]);
        $this->post(route('admin.expenses.paid', $sheet->expense_id), ['payment_method' => 'نقدي'])->assertSessionHasNoErrors();
        $this->post(route('admin.boutiques.components.pay', ['id' => $this->boutique->id, 'settlement' => $sheet->id]), ['method' => 'نقدي'])->assertSessionHasNoErrors();
        $this->assertTrue($sheet->fresh()->paid());
        $this->assertSame(0.0, $this->payable());

        // وسجلُّه يذكر ورقتَه
        $history = $this->get(route('admin.boutiques.show', [$this->boutique->id, 'period' => self::PERIOD]))->assertOk()->viewData('page')['props']['history'];
        $this->assertContains($sheet->number, collect($history)->pluck('number')->all());
    }

    /** وسدادُ مستحقّ بوتيكٍ مؤرشَف يقع ويُقيَّد مرّةً واحدة — ولو ضُغط مرّتين */
    public function test_paying_an_archived_boutiques_dues_is_entered_exactly_once(): void
    {
        $this->sell($this->piece);
        $this->sell($this->bouquet());
        $sheet = $this->settle();
        $this->archive();
        $entries = fn () => DB::table('journal_entries')->where('business_id', $this->shop->id)->count();
        $cash = fn () => round(Ledger::balance((int) $this->shop->id, 'cash'), 3);
        [$e0, $c0] = [$entries(), $cash()];
        $this->assertSame(90.0, $this->payable(), 'الضابط: الورقةُ في 2160 بمنفردها وقطعها');

        foreach ([1, 2] as $_) {
            $this->post(route('admin.expenses.paid', $sheet->expense_id), ['payment_method' => 'نقدي']);
        }
        $this->assertSame([$e0 + 1, round($c0 - 40, 3), 50.0], [$entries(), $cash(), $this->payable()], 'مصروفُ الورقة قُيّد غيرَ مرّة');

        foreach ([1, 2] as $_) {
            $this->post(route('admin.boutiques.components.pay', ['id' => $this->boutique->id, 'settlement' => $sheet->id]), ['method' => 'نقدي']);
        }
        $this->assertSame([$e0 + 2, round($c0 - 90, 3), 0.0], [$entries(), $cash(), $this->payable()], 'جزءُ القطع قُيّد غيرَ مرّة');
        $this->assertTrue($sheet->fresh()->paid());
        $this->assertFalse($this->boutique->fresh()->active, 'السدادُ أعاد تفعيله');
    }

    public function test_an_archived_boutiques_returns_are_reviewed_and_its_claims_received(): void
    {
        // مرتجعٌ بلا شرطٍ موثَّق ينتظر المراجعة — ويُراجَع على بوتيكٍ مؤرشَف
        $first = $this->sell($this->piece);
        $this->settle();
        $this->archive();
        Carbon::setTestNow('2027-03-10 12:00:00');
        OrderCorrection::cancel($first->fresh(), 'أعاد الزبون القطعة', null, [OrderItem::where('order_id', $first->id)->value('id') => ['sellable' => 1]]);
        $note = BoutiqueReturn::where('boutique_id', $this->boutique->id)->sole();
        $this->assertSame(BoutiqueReturn::REVIEW, $note->status);
        $this->post(route('admin.boutiques.returns.review', $this->boutique->id), ['note' => $note->id, 'bearer' => 'boutique', 'why' => 'وافق البوتيك كتابةً'])
            ->assertSessionHasNoErrors();
        $this->assertSame(BoutiqueReturn::REDUCED, $note->fresh()->status);
    }

    public function test_an_archived_boutiques_claim_is_received_in_full_once(): void
    {
        $this->boutique->update(['returns_terms' => BoutiqueReturns::TERMS_SELLABLE, 'returns_terms_ref' => 'عقد 1']);
        $order = $this->sell($this->piece);
        $this->paySheet($this->settle());
        $this->archive();
        Carbon::setTestNow('2027-03-10 12:00:00');
        OrderCorrection::cancel($order->fresh(), 'أعاد الزبون القطعة', null, [OrderItem::where('order_id', $order->id)->value('id') => ['sellable' => 1]]);
        $claim = BoutiqueReturn::where('boutique_id', $this->boutique->id)->sole();
        $this->assertSame([BoutiqueReturn::CLAIM, 40.0], [$claim->status, round((float) $claim->amount, 3)]);
        $this->assertSame(40.0, round(Ledger::balance((int) $this->shop->id, 'boutique_receivable'), 3));

        $receipt = fn (float $amount) => $this->post(route('admin.boutiques.returns.receipt', $this->boutique->id), ['amount' => $amount, 'method' => 'نقدي', 'reference' => 'R-1']);
        $receipt(40)->assertSessionHasNoErrors();
        $receipt(40)->assertSessionHasErrors('returns');
        $this->assertSame(BoutiqueReturn::RECOVERED, $claim->fresh()->status);
        $this->assertSame(0.0, round(Ledger::balance((int) $this->shop->id, 'boutique_receivable'), 3));
    }

    /**
     * ولا يُربط به صنفٌ جديد — من شاشته ولا من بطاقة الصنف. وفكُّ الربط مسموح، وحفظُ صنفٍ
     * مربوطٍ به بلا تغييرٍ ليس ربطًا جديدًا. وتفعيلُه يُعيد الربط.
     */
    public function test_an_archived_boutique_takes_no_new_links_and_keeps_its_own(): void
    {
        $loose = $this->product('صنف المتجر', 9);
        $this->archive();

        $this->post(route('admin.boutiques.attach', $this->boutique->id), ['product_ids' => [$loose->id]])->assertSessionHasErrors('product_ids');
        $this->assertNull($loose->fresh()->boutique_id);
        $this->assertStringContainsString('موقوف — لا تُربط به أصنافٌ جديدة', (string) session('errors')->first('product_ids'));

        $this->post(route('admin.products.store'), ['name' => 'صنفٌ جديد', 'price' => 5, 'boutique_id' => $this->boutique->id])->assertSessionHasErrors('boutique_id');
        $this->assertFalse(Product::where('name', 'صنفٌ جديد')->exists());
        $form = fn (Product $p, array $over = []) => array_merge(['name' => $p->name, 'price' => (float) $p->price, 'cost' => (float) $p->cost, 'quantity' => (int) $p->quantity, 'alert_qty' => (int) $p->alert_qty], $over);
        $this->put(route('admin.products.update', $loose->id), $form($loose, ['boutique_id' => $this->boutique->id]))->assertSessionHasErrors('boutique_id');
        $this->assertNull($loose->fresh()->boutique_id);

        // وما رُبط به قبلُ يبقى ويُحفظ
        $this->put(route('admin.products.update', $this->piece->id), $form($this->piece, ['name' => 'قطعة فضّة 2', 'boutique_id' => $this->boutique->id]))->assertSessionHasNoErrors();
        $this->assertSame(['قطعة فضّة 2', (int) $this->boutique->id], [$this->piece->fresh()->name, (int) $this->piece->fresh()->boutique_id]);

        // وفكُّه مسموح
        $this->post(route('admin.boutiques.attach', $this->boutique->id), ['product_ids' => [$this->piece->id], 'detach' => true])->assertSessionHasNoErrors();
        $this->assertNull($this->piece->fresh()->boutique_id);

        // وتفعيلُه يُعيد الربط
        $this->put(route('admin.boutiques.update', $this->boutique->id), ['name' => 'بوتيك أ', 'commission_rate' => 20, 'active' => 1])->assertSessionHasNoErrors();
        $this->post(route('admin.boutiques.attach', $this->boutique->id), ['product_ids' => [$loose->id]])->assertSessionHasNoErrors();
        $this->assertSame((int) $this->boutique->id, (int) $loose->fresh()->boutique_id);
    }

    /** وإعادةُ التفعيل تُرجع الحالَ كما كانت بالضبط — لا مستحقٌّ ولا ورقةٌ ولا قيدٌ تغيّر — والفعلان في السجلّ */
    public function test_reactivating_restores_exactly_the_prior_state_and_both_actions_are_logged(): void
    {
        $this->sell($this->piece, 2);
        $this->sell($this->bouquet());
        $sheet = $this->settle();
        Carbon::setTestNow('2027-03-05 10:00:00');
        $this->sell($this->piece);
        $row = fn () => collect(DB::table('boutiques')->where('id', $this->boutique->id)->first())->except('updated_at')->all();
        $before = [$this->books(), $this->dues(), $this->statement(), $this->statement('2027-03'), $row(), $this->payable()];

        $this->archive();
        $this->put(route('admin.boutiques.update', $this->boutique->id), ['name' => 'بوتيك أ', 'commission_rate' => 20, 'active' => 1])->assertSessionHasNoErrors();

        $this->assertTrue($this->boutique->fresh()->active);
        $this->assertEquals($before, [$this->books(), $this->dues(), $this->statement(), $this->statement('2027-03'), $row(), $this->payable()], 'إعادةُ التفعيل لم تُرجع الحالَ كما كانت');
        $this->assertTrue(DB::table('boutique_settlements')->where('id', $sheet->id)->exists());
        $logs = DB::table('activity_logs')->where('subject_type', 'boutique')->where('subject_id', $this->boutique->id)->orderBy('id')->get();
        $this->assertSame(['أُرشف البوتيك (أُوقف) بوتيك أ — سجلُّه وماله كما هما', 'أُعيد تفعيل البوتيك بوتيك أ — سجلُّه وماله كما هما'], $logs->pluck('description')->all());
        $this->assertSame([[(int) $this->shop->id, (int) $this->owner->id], [(int) $this->shop->id, (int) $this->owner->id]], $logs->map(fn ($l) => [(int) $l->business_id, (int) $l->user_id])->all());
    }

    /** والمؤرشَفُ لا يُخفى: مبيعاتُه وفواتيرُه وكشفُه وسجلُّه تُقرأ كما كانت، وخيارُه في المرشّح باقٍ */
    public function test_an_archived_boutiques_sales_invoices_and_history_stay_readable(): void
    {
        $order = $this->sell($this->piece, 2);
        $this->paySheet($this->settle());
        Carbon::setTestNow('2027-03-05 10:00:00');
        $this->sell($this->piece);
        $read = fn () => [
            'sales' => $this->getJson(route('admin.boutiques.sales').'?period=2027-02&boutique='.$this->boutique->id)->assertOk()->json(),
            'summary' => $this->getJson(route('admin.boutiques.sales.summary').'?period=2027-02&boutique='.$this->boutique->id)->assertOk()->json(),
            'order' => $this->getJson(route('admin.boutiques.sales.order', $order->id))->assertOk()->json(),
            'history' => $this->get(route('admin.boutiques.show', [$this->boutique->id, 'period' => '2027-02']))->assertOk()->viewData('page')['props']['history'],
            'february' => $this->get(route('admin.boutiques.show', [$this->boutique->id, 'period' => '2027-02']))->assertOk()->viewData('page')['props']['statement'],
            'march' => $this->get(route('admin.boutiques.show', [$this->boutique->id, 'period' => '2027-03']))->assertOk()->viewData('page')['props']['statement'],
        ];
        $before = $read();
        $this->assertStringContainsString('بوتيك أ', json_encode($before['order'], JSON_UNESCAPED_UNICODE), 'الضابط: الفاتورةُ تذكر بوتيكها');
        $this->assertNotEmpty($before['history']);
        $this->assertSame(1, $before['sales']['total'], 'الضابط: سجلُّ المبيعات يذكر بيعتَه');

        $this->archive();

        $this->assertEquals($before, $read(), 'الأرشفةُ أخفت أو غيّرت شيئًا من مبيعاته أو فواتيره أو سجلّه');
        $option = collect(Boutiques::options($this->shop->fresh()))->firstWhere('value', (int) $this->boutique->id);
        $this->assertSame([true, false], [$option !== null, $option['active'] ?? null], 'المؤرشَفُ سقط من مرشّح التقارير');
    }

    /**
     * والأرشفةُ لا تغيّر شيئًا في البيع — في كلّ قناة. بوتيكان توأمان بالأصناف نفسها، أحدُهما مؤرشَف:
     * يُباع صنفُ كلٍّ منهما في الصندوق، وفي باقة، وفي طلب الموقع، وبفاتورة عميل (وهي طريقُ طلب
     * واتساب: `WhatsAppOrderCheckout::invoice`). فيُكتب للمؤرشَف ما يُكتب للنشط، ويتحرّك رفُّه كما
     * يتحرّك، ويظهر صنفُه في الصندوق والموقع. (الخيار «أ» — لا تغييرَ في البيع حتى يقرّر المالك.)
     */
    public function test_archiving_changes_nothing_about_selling_on_any_channel(): void
    {
        $this->shop->forceFill(['site_slug' => 'twins-shop', 'storefront_theme' => Business::THEME_RIBBON])->save();
        MarketingSettings::save($this->shop->id, 'website', ['store_on' => '1', 'store_pay_cod' => '1', 'store_delivery_fee' => '0', 'store_delivery_areas' => 'الخوير', 'store_delivery_slots' => '9 ص – 12 م']);
        $customer = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة', 'phone' => '92222222', 'allow_credit_sales' => true, 'payment_terms_days' => 30]);
        $twins = [];
        foreach (['نشط' => true, 'مؤرشف' => false] as $label => $active) {
            $b = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك '.$label, 'commission_rate' => 20, 'active' => true]);
            $piece = $this->product('قطعة '.$label, 50, $b);
            $bundle = $this->product('باقة '.$label, 80);
            RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $bundle->id, 'component_product_id' => $piece->id, 'quantity' => 1, 'wastage_percent' => 0]);
            if (! $active) {
                $this->archive($b);
            }
            $twins[$label] = compact('b', 'piece', 'bundle');
        }

        // أصنافُ الصندوق من مصدرها الذي تقرؤه صفحتُه وكتالوجُه (`Pos\PageController::index`)
        $till = json_encode(Demo::tillProducts((int) Branch::where('business_id', $this->shop->id)->value('id')), JSON_UNESCAPED_UNICODE);
        $site = (string) $this->get('/s/twins-shop')->assertOk()->getContent();
        $read = [];
        foreach ($twins as $label => ['b' => $b, 'piece' => $piece, 'bundle' => $bundle]) {
            $this->assertStringContainsString('قطعة '.$label, $till, "«قطعة {$label}» خفيت من الصندوق");
            $this->assertStringContainsString('قطعة '.$label, $site, "«قطعة {$label}» خفيت من الموقع");

            $this->actingAs($this->owner);
            $this->sell($piece);
            $this->sell($bundle);
            auth()->logout();
            $this->postJson('/s/twins-shop/checkout', ['items' => [['id' => $piece->id, 'variant_id' => null, 'qty' => 1]], 'fulfil' => 'pickup', 'pay' => 'cod', 'name' => 'مريم', 'phone' => '96899110001', 'date' => '2027-02-12', 'slot' => '9 ص – 12 م'])->assertOk();
            $this->actingAs($this->owner);
            $invoice = CustomerInvoices::issue(CustomerInvoices::create((int) $this->shop->id, $customer, [], [['product_id' => $piece->id, 'description' => $piece->name, 'quantity' => 1, 'unit_price' => 50, 'discount' => 0]], $this->owner->id), $this->owner->id);
            CustomerPayments::record((int) $this->shop->id, $customer, 50, ['method' => 'نقدي'], [$invoice->id => 50], $this->owner->id);

            $st = Boutiques::statement((int) $this->shop->id, (int) $b->id, self::PERIOD);
            $read[$label] = [
                'lines' => OrderItem::where('boutique_id', $b->id)->count(),
                'net' => round((float) $st['net'], 3),
                'pieces' => round((float) BoutiqueComponentDue::where('boutique_id', $b->id)->sum('amount'), 3),
                'shelf' => (float) $piece->fresh()->quantity,
            ];
        }

        // الصندوق والموقع: بندان باسمه صافيهما 80؛ والقطعةُ في الباقة 50؛ والرفُّ نقص ثلاثًا (الصندوق والباقة والموقع).
        // وفاتورةُ العميل بلا طلب لا مستحقَّ لها ولا حركةَ رفٍّ على main (القراران 8 و10) — للنشط والمؤرشَف سواء
        $this->assertSame(['lines' => 2, 'net' => 80.0, 'pieces' => 50.0, 'shelf' => 97.0], $read['نشط'], 'الضابط: التوأمُ النشط لم يُبع كما يُنتظر');
        $this->assertSame($read['نشط'], $read['مؤرشف'], 'الأرشفةُ غيّرت البيعَ أو مستحقَّه أو رفَّه');
        $this->assertFalse($twins['مؤرشف']['b']->fresh()->active, 'البيعُ أعاد تفعيله');
    }

    /* ═══════════ شارةُ «مؤرشف»: للتاجر وحده ═══════════ */

    /** سياقُ التاجر يحمل المؤرشَفة — بالرقم وبالاسم بلغتيه، إلّا اسمًا يحمله بوتيكٌ نشط — ولا شيءَ لمتجرٍ لا يؤويها */
    public function test_the_merchants_context_names_the_archived_boutiques_and_nothing_else(): void
    {
        $this->boutique->update(['name_en' => 'Boutique A']);
        $twin = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك أ', 'commission_rate' => 10, 'active' => true]);
        $other = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك ب', 'name_en' => 'Boutique B', 'commission_rate' => 10, 'active' => true]);
        $context = fn () => $this->get(route('admin.boutiques.index'))->assertOk()->viewData('page')['props']['context']['archivedBoutiques'];

        $this->assertSame(['ids' => [], 'names' => []], $context());

        $this->archive();
        $this->archive($other);
        // «بوتيك أ» يحمله توأمٌ نشط فلا يُطابَق بالاسم — ويبقى برقمه
        $this->assertSame(['ids' => [(int) $this->boutique->id, (int) $other->id], 'names' => ['Boutique A', 'Boutique B', 'بوتيك ب']], $context());
        $this->assertTrue((bool) $twin->fresh()->active);

        $plain = Business::create(['name' => 'متجر بلا بوتيكات', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => false]);
        $owner = User::create(['business_id' => $plain->id, 'name' => 'مالك', 'email' => 'plain-ctx@keeps.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->assertNull($this->actingAs($owner)->get(route('admin.dashboard'))->assertOk()->viewData('page')['props']['context']['archivedBoutiques']);
    }

    /**
     * وما يراه العميل لا يتغيّر بالأرشفة حرفًا: الموقعُ، وكتالوجُ طلب واتساب، وإيصالُ الصندوق، وورقةُ
     * فاتورة العميل — تُقرأ والبوتيكُ نشط، ثمّ يُؤرشَف وتُقرأ ثانيةً، فتتطابق ولا تذكر «مؤرشف».
     */
    public function test_customer_facing_channels_show_no_badge_and_do_not_change_when_archived(): void
    {
        $this->shop->forceFill(['site_slug' => 'badge-shop', 'storefront_theme' => Business::THEME_RIBBON])->save();
        MarketingSettings::save($this->shop->id, 'website', ['store_on' => '1', 'store_pay_cod' => '1', 'store_delivery_fee' => '0', 'store_delivery_areas' => 'الخوير', 'store_delivery_slots' => '9 ص – 12 م']);
        $category = Category::create(['business_id' => $this->shop->id, 'name' => 'فضّيّات']);
        $this->piece->update(['category_id' => $category->id, 'name_en' => 'Silver piece']);
        $this->boutique->update(['name_en' => 'Boutique A']);
        $order = $this->sell($this->piece);
        $customer = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة', 'phone' => '92222222', 'allow_credit_sales' => true, 'payment_terms_days' => 30]);
        $invoice = CustomerInvoices::issue(CustomerInvoices::create((int) $this->shop->id, $customer, [], [['product_id' => $this->piece->id, 'description' => $this->piece->name, 'quantity' => 1, 'unit_price' => 50, 'discount' => 0]], $this->owner->id), $this->owner->id);
        $strip = fn (string $html) => (string) preg_replace(['/name="csrf-token" content="[^"]*"/', '/&quot;csrf&quot;:&quot;[^&]*&quot;/', '/"csrf":"[^"]*"/'], '', $html);
        $read = function () use ($order, $invoice, $category, $strip) {
            $this->actingAs($this->owner);
            $surfaces = [
                'receipt' => (string) $this->getJson(route('pos.receipt.paper', $order->number))->assertOk()->json('html'),
                'invoice' => (string) $this->get(route('admin.customerInvoices.show', $invoice->id))->assertOk()->viewData('page')['props']['paper']['html'],
                'whatsapp' => json_encode([WhatsAppOrderCatalog::categories((int) $this->shop->id, 'ar'), WhatsAppOrderCatalog::products((int) $this->shop->id, (int) $category->id, 'ar'), WhatsAppOrderCatalog::products((int) $this->shop->id, (int) $category->id, 'en')], JSON_UNESCAPED_UNICODE),
            ];
            auth()->logout();
            $surfaces['site'] = $strip((string) $this->get('/s/badge-shop')->assertOk()->getContent());
            $this->actingAs($this->owner);

            return $surfaces;
        };

        $before = $read();
        foreach ($before as $k => $v) {
            $this->assertStringContainsString($k === 'whatsapp' || $k === 'site' ? 'قطعة فضّة' : 'قطعة', $v, "الضابط: «{$k}» لا يذكر الصنف");
        }
        $this->archive();
        $after = $read();

        foreach ($after as $k => $v) {
            $this->assertSame($before[$k], $v, "تغيّر ما يراه العميل في «{$k}» بالأرشفة");
            $this->assertStringNotContainsString('مؤرشف', $v, "شارةُ الأرشفة في «{$k}»");
            $this->assertStringNotContainsString('Archived', $v, "شارةُ الأرشفة في «{$k}»");
        }
    }

    /**
     * وإعادةُ التفعيل لا تُكرّر مستحقًّا ولا قيدًا: أرشفةٌ ← بيع ← إعادة تفعيل ← أرشفة ← ورقةٌ وسدادها، وتوأمٌ
     * نشطٌ دائمًا يجري عليه البيعُ والورقةُ نفسها — فينتهيان إلى المال نفسه بالبيسة.
     */
    public function test_archiving_and_reactivating_around_sales_ends_where_an_always_active_twin_ends(): void
    {
        $run = function (string $label, bool $toggle): array {
            Carbon::setTestNow('2027-02-10 10:00:00');
            $b = Boutique::create(['business_id' => $this->shop->id, 'name' => 'توأم '.$label, 'commission_rate' => 17.5, 'active' => true]);
            $piece = $this->product('قطعة '.$label, 7.777, $b);
            $bundle = $this->product('باقة '.$label, 30);
            RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $bundle->id, 'component_product_id' => $piece->id, 'quantity' => 1, 'wastage_percent' => 0]);
            $entries = DB::table('journal_entries')->where('business_id', $this->shop->id)->count();
            $payable = $this->payable();
            $cash = round(Ledger::balance((int) $this->shop->id, 'cash'), 3);
            $flip = function (bool $active) use ($b, $toggle) {
                if ($toggle) {
                    $this->put(route('admin.boutiques.update', $b->id), ['name' => $b->name, 'commission_rate' => 17.5, 'active' => $active ? 1 : 0])->assertSessionHasNoErrors();
                }
            };

            $flip(false);
            $this->sell($piece, 3);
            $flip(true);
            $this->sell($bundle);
            $flip(false);
            Carbon::setTestNow('2027-03-02 09:00:00');
            $st = Boutiques::statement((int) $this->shop->id, (int) $b->id, self::PERIOD);
            $this->post(route('admin.boutiques.settle', $b->id), ['period' => self::PERIOD])->assertSessionHasNoErrors();
            $sheet = BoutiqueSettlement::where('boutique_id', $b->id)->sole();
            $this->post(route('admin.expenses.paid', $sheet->expense_id), ['payment_method' => 'نقدي'])->assertSessionHasNoErrors();
            $this->post(route('admin.boutiques.components.pay', ['id' => $b->id, 'settlement' => $sheet->id]), ['method' => 'نقدي'])->assertSessionHasNoErrors();

            return [
                'statement' => [round((float) $st['gross'], 3), round((float) $st['commission'], 3), round((float) $st['net'], 3)],
                'sheet' => [round((float) $sheet->fresh()->net, 3), round((float) $sheet->fresh()->components_due, 3), round((float) Expense::find($sheet->expense_id)->amount, 3), $sheet->fresh()->paid()],
                'dues' => BoutiqueComponentDue::where('boutique_id', $b->id)->orderBy('id')->get()->map(fn ($d) => [$d->kind, round((float) $d->amount, 3)])->all(),
                'lines' => OrderItem::where('boutique_id', $b->id)->orderBy('id')->get()->map(fn ($l) => [(int) $l->quantity, round((float) $l->total, 3), (float) $l->boutique_rate])->all(),
                'entries' => DB::table('journal_entries')->where('business_id', $this->shop->id)->count() - $entries,
                'payable' => round($this->payable() - $payable, 3),
                'cash' => round(Ledger::balance((int) $this->shop->id, 'cash') - $cash, 3),
                'shelf' => (float) $piece->fresh()->quantity,
                'active' => (bool) $b->fresh()->active,
            ];
        };

        $always = $run('نشط', false);
        $toggled = $run('مؤرشف', true);

        // 3 × 7.777 = 23.331 → 17.5٪ = 4.083 → صافٍ 19.248؛ والقطعةُ في الباقة 7.777
        $this->assertSame([23.331, 4.083, 19.248], $always['statement'], 'الضابط');
        $this->assertSame([19.248, 7.777], array_slice($always['sheet'], 0, 2));
        $this->assertSame([true, false], [$always['active'], $toggled['active']]);
        unset($always['active'], $toggled['active']);
        $this->assertSame($always, $toggled, 'الأرشفةُ وإعادةُ التفعيل غيّرتا مالًا أو كرّرتا قيدًا');
        $this->assertSame(0.0, $toggled['payable'], 'بقي في 2160 أثرٌ بعد السداد');
    }

    /** ولا يُؤرشف بوتيكٌ وحده: لا أمرٌ ولا مهمّةٌ ولا هجرةٌ ولا بذرةٌ تكتب «نشط» عليه — بابُ التاجر وحده */
    public function test_nothing_archives_a_boutique_by_itself(): void
    {
        $writes = '/(Boutique::|[\'"]boutiques[\'"])[^;]*[\'"]active[\'"]\s*=>\s*(false|0|\$)/s';
        $found = [];
        foreach ([app_path('Console'), app_path('Jobs'), app_path('Listeners'), app_path('Observers'), app_path('Providers'), database_path('migrations'), database_path('seeders')] as $dir) {
            if (! is_dir($dir)) {
                continue;
            }
            foreach (File::allFiles($dir) as $file) {
                if ($file->getExtension() === 'php' && preg_match($writes, (string) file_get_contents($file->getPathname()))) {
                    $found[] = str_replace(base_path().'/', '', $file->getPathname());
                }
            }
        }
        if (is_file(base_path('routes/console.php')) && preg_match($writes, (string) file_get_contents(base_path('routes/console.php')))) {
            $found[] = 'routes/console.php';
        }

        $this->assertSame([], $found, 'بابٌ غيرُ التاجر يؤرشف بوتيكًا');
        $this->assertSame(1, preg_match($writes, "Boutique::where('id', 1)->update(['active' => false]);"), 'النمطُ لا يلتقط ما وُضع ليلتقطه');
        $this->assertSame(1, preg_match($writes, "DB::table('boutiques')->update(['active' => 0]);"));
    }

    /** وما رُبط به قبلُ يُباع ويُنسب إليه كما كان — حتى يقرّر المالك (يُذكر في الطلب) */
    public function test_an_archived_boutiques_linked_goods_still_sell_and_are_owed(): void
    {
        $this->archive();
        $this->sell($this->piece);

        $this->assertSame((int) $this->boutique->id, (int) OrderItem::where('product_id', $this->piece->id)->value('boutique_id'));
        $this->assertSame(40.0, round((float) $this->statement()['net'], 3));
    }

    /* ═══════════ اللغة والضابط ═══════════ */

    public function test_the_refusal_reads_in_english_for_an_english_reader(): void
    {
        $this->sell($this->piece);
        app()->setLocale('en');

        $refusal = BoutiqueHistory::refusal($this->boutique->fresh());

        $this->assertSame('“بوتيك أ” cannot be deleted because it has a financial or trading record: 1 products linked to it, 1 sale lines in its name, of which 1 not yet on a settlement sheet. Deleting it would erase its sheets and lose what it is owed. Deactivate it instead: open “Edit” and untick “Active”, and its record stays as it is.', $refusal);
    }

    public function test_a_shop_without_the_feature_meets_the_same_closed_door(): void
    {
        $plain = Business::create(['name' => 'متجر بلا بوتيكات', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => false]);
        $plainOwner = User::create(['business_id' => $plain->id, 'name' => 'مالك', 'email' => 'plain@keeps.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);

        $this->actingAs($plainOwner)->delete(route('admin.boutiques.destroy', $this->boutique->id))->assertNotFound();
        $this->assertNotNull($this->boutique->fresh());
    }
}
