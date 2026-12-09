<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Addon;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderItemAddon;
use App\Models\OrderLineRemoval;
use App\Models\OrderLineRemovalLink;
use App\Models\Product;
use App\Models\Setting;
use App\Models\Transaction;
use App\Models\User;
use App\Support\Ledger;
use App\Support\OrderCorrection;
use App\Support\OrderLineRemovals;
use App\Support\TenantTables;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use PHPUnit\Framework\Attributes\DataProvider;
use RuntimeException;
use Tests\TestCase;

/**
 * ‏سجلُّ البند المُزال والحذفُ معًا أو لا شيء — ومرّةً واحدة (موجز المالك W §3).
 *
 * ═══ معًا أو لا شيء ═══
 *
 * يُحقن سقوطٌ في كلّ نقطةٍ من باب الإزالة، ويُقارن **كلُّ صفٍّ للمتجر في كلّ
 * جدول** (`TenantTables`، بمعرّفاته) قبل المحاولة وبعدها — فلا يبقى شيء:
 *
 *   ١) الحذفُ نفسُه يسقط → لا سجلّ، والبندُ كما كان؛
 *   ٢) كتابةُ السجلّ تسقط → البندُ لا يُحذف؛
 *   ٣) كتابةُ رابطٍ من روابطه تسقط → لا سجلَّ ناقص ولا حذف؛
 *   ٤) ما بعد السجلّ يسقط (سجلُّ النشاط، وقيدُ الردّ) → يرجع الحذفُ والسجلُّ معًا.
 *
 * ═══ ومرّةً واحدة ═══
 *
 * الإرسالُ الثاني بالنسخة نفسها يُرفض برسالة بابه ولا يغيّر صفًّا؛ وسجلٌّ ثانٍ
 * لصفٍّ واحد يردّه المفتاحُ الفريد برسالةٍ واضحة. والسباقُ الحقيقيّ بعمليّتين على
 * PostgreSQL في `TwoHandsRemovingOneSaleLineAtOnceRecordItOnceTest`.
 *
 * يجري على SQLite وعلى PostgreSQL كليهما.
 */
class ARemovedSaleLineIsRecordedOnceAndOnlyWithItsDeleteTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private User $owner;

    private Branch $branch;

    private Product $rose;

    private Product $vase;

    /** ‏أرخصُ من المزهرية: الاستبدالُ بها ردٌّ لا تحصيل */
    private Product $wrap;

    private Addon $chocolate;

    /** نقطةُ السقوط بلغت والسجلُّ مكتوب؟ (للنقطة ٤) */
    private bool $failedAfterTheRecord = false;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');

        $this->shop = Business::create(['name' => 'متجر الذرّة', 'type' => 'محل ورد', 'status' => 'نشط']);
        $this->shop->forceFill(['order_notes_and_edits_enabled' => true])->save();
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'removed-once@abaad.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->actingAs($this->owner);

        $this->rose = $this->product('وردة', 10, 4);
        $this->vase = $this->product('مزهرية', 7, 3);
        $this->wrap = $this->product('غلاف', 5, 1);
        $stock = $this->product('شوكولاتة (مخزون)', 4, 1.5);
        $this->chocolate = Addon::create([
            'business_id' => $this->shop->id, 'name' => 'شوكولاتة', 'price' => 4,
            'active' => true, 'inventory_product_id' => $stock->id,
        ]);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function product(string $name, float $price, float $cost): Product
    {
        $product = Product::create([
            'business_id' => $this->shop->id, 'name' => $name, 'price' => $price, 'cost' => $cost,
            'quantity' => 50, 'alert_qty' => 1, 'active' => true,
        ]);
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->branch->id, 'product_id' => $product->id, 'quantity' => 50]);

        return $product;
    }

    /** بيعةٌ بوردتين عليهما شوكولاتة ×2، ومزهريةٍ واحدة (وغلافٍ إن طُلب) — مدفوعةٌ نقدًا */
    private function sale(bool $withWrap = false): Order
    {
        $items = [
            ['id' => $this->rose->id, 'name' => 'وردة', 'qty' => 2, 'price' => 10, 'addons' => [['addon_id' => $this->chocolate->id, 'qty' => 2]]],
            ['id' => $this->vase->id, 'name' => 'مزهرية', 'qty' => 1, 'price' => 7],
        ];
        if ($withWrap) {
            $items[] = ['id' => $this->wrap->id, 'name' => 'غلاف', 'qty' => 1, 'price' => 5];
        }
        $this->withSession(['current_branch' => $this->branch->id])->postJson('/pos/checkout', [
            'items' => $items,
            'payment_method' => 'نقدي', 'client_uuid' => uniqid('once', true),
        ])->assertOk();

        return Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    private function line(Order $order, Product $product): OrderItem
    {
        return OrderItem::where('order_id', $order->id)->where('product_id', $product->id)->firstOrFail();
    }

    /**
     * كلُّ صفٍّ للمتجر في كلّ جدولٍ له — بمعرّفاته وكلِّ أعمدته.
     *
     * @return array<string, list<string>>
     */
    private function everything(): array
    {
        $out = [];
        foreach (array_merge(TenantTables::all(), ['businesses']) as $table) {
            if (! Schema::hasTable($table)) {
                continue;
            }
            $query = $table === 'businesses' ? DB::table('businesses')->where('id', $this->shop->id) : TenantTables::scope($table, $this->shop->id);
            $out[$table] = $query->orderBy($table.'.id')->get()->map(fn ($r) => json_encode((array) $r, JSON_UNESCAPED_UNICODE))->all();
        }

        return $out;
    }

    /** يحقن السقوطَ في نقطته — ويُثبت أنّه سقط حيث أُريد */
    private function failAt(string $point): void
    {
        $boom = fn () => throw new RuntimeException('سقوطٌ محقون: '.$point);

        match ($point) {
            'the delete' => OrderItem::deleting($boom),
            'the addon delete' => OrderItemAddon::deleting($boom),
            'the record' => OrderLineRemoval::creating($boom),
            'a link' => OrderLineRemovalLink::creating($boom),
            // ‏ما بعد السجلّ: أوّلُ سطرِ نشاطٍ يُكتب والسجلُّ في المعاملة نفسها مكتوب
            'after the record' => ActivityLog::creating(function () use ($boom) {
                if (OrderLineRemoval::where('business_id', $this->shop->id)->exists()) {
                    $this->failedAfterTheRecord = true;
                    $boom();
                }
            }),
            // ‏وقيدُ الردّ وحركتُه — آخرُ ما يكتبه البابُ بعد السجلّ
            'the refund' => Transaction::creating(function () use ($boom) {
                if (OrderLineRemoval::where('business_id', $this->shop->id)->exists()) {
                    $this->failedAfterTheRecord = true;
                    $boom();
                }
            }),
        };
    }

    /** @return array<string, array{0: string}> */
    public static function lineFailurePoints(): array
    {
        return [
            'الحذف يسقط' => ['the delete'],
            'السجلّ يسقط' => ['the record'],
            'رابطٌ يسقط' => ['a link'],
            'ما بعد السجلّ يسقط' => ['after the record'],
            'قيد الردّ بعد السجلّ يسقط' => ['the refund'],
        ];
    }

    #[DataProvider('lineFailurePoints')]
    public function test_a_line_to_zero_is_removed_with_its_record_or_not_at_all(string $point): void
    {
        $order = $this->sale();
        $rose = $this->line($order, $this->rose);
        // ‏تصحيحٌ أوّل لا يُزيل: أثرُه يشير إلى البند، فللسجلّ رابطٌ يُكتب
        OrderCorrection::setQuantity($order->fresh(), $rose, 1, 'أعاد وردة', 'refunded', 'نقدي');
        $rose = $rose->fresh();
        $before = $this->everything();
        $this->failAt($point);

        try {
            OrderCorrection::setQuantity($order->fresh(), $rose, 0, 'أعاد الوردتين', 'refunded', 'نقدي');
            $this->fail('لم يسقط التصحيح عند «'.$point.'»');
        } catch (RuntimeException $e) {
            $this->assertStringContainsString('سقوطٌ محقون: '.$point, $e->getMessage());
        }

        if (in_array($point, ['after the record', 'the refund'], true)) {
            $this->assertTrue($this->failedAfterTheRecord, 'السقوطُ لم يقع بعد كتابة السجلّ');
        }
        $this->assertSame($before, $this->everything(), 'بقي شيءٌ من تصحيحٍ سقط عند «'.$point.'»');
        $this->assertNotNull(DB::table('order_items')->where('id', $rose->id)->first(), 'حُذف البند بلا سجلّ');
        $this->assertSame(0, OrderLineRemoval::where('business_id', $this->shop->id)->count(), 'بقي سجلٌّ لبندٍ لم يُحذف');
        $this->assertSame(0, OrderLineRemovalLink::count());
    }

    /** @return array<string, array{0: string}> */
    public static function addonFailurePoints(): array
    {
        return [
            'حذف الإضافة يسقط' => ['the addon delete'],
            'السجلّ يسقط' => ['the record'],
            'ما بعد السجلّ يسقط' => ['after the record'],
        ];
    }

    #[DataProvider('addonFailurePoints')]
    public function test_an_addon_to_zero_is_removed_with_its_record_or_not_at_all(string $point): void
    {
        $order = $this->sale();
        $addon = OrderItemAddon::where('order_item_id', $this->line($order, $this->rose)->id)->firstOrFail();
        $before = $this->everything();
        $this->failAt($point);

        try {
            OrderCorrection::setAddonQuantity($order->fresh(), $addon, 0, 'بلا شوكولاتة', 'refunded', 'نقدي');
            $this->fail('لم يسقط التصحيح عند «'.$point.'»');
        } catch (RuntimeException $e) {
            $this->assertStringContainsString('سقوطٌ محقون: '.$point, $e->getMessage());
        }

        if ($point === 'after the record') {
            $this->assertTrue($this->failedAfterTheRecord, 'السقوطُ لم يقع بعد كتابة السجلّ');
        }
        $this->assertSame($before, $this->everything(), 'بقي شيءٌ من تصحيحٍ سقط عند «'.$point.'»');
        $this->assertSame(0, OrderLineRemoval::where('business_id', $this->shop->id)->count());
    }

    /** @return array<string, array{0: string}> */
    public static function replaceFailurePoints(): array
    {
        return [
            'حذف القديم يسقط' => ['the delete'],
            'السجلّ يسقط' => ['the record'],
            'ما بعد السجلّ يسقط' => ['after the record'],
        ];
    }

    #[DataProvider('replaceFailurePoints')]
    public function test_a_replaced_line_is_removed_with_its_record_or_not_at_all(string $point): void
    {
        $order = $this->sale();
        $vase = $this->line($order, $this->vase);
        $before = $this->everything();
        $this->failAt($point);

        try {
            OrderCorrection::replaceLine($order->fresh(), $vase, ['product_id' => $this->wrap->id, 'qty' => 1], 'غيّر رأيه', OrderCorrection::SETTLE_REFUNDED, 'نقدي');
            $this->fail('لم يسقط الاستبدال عند «'.$point.'»');
        } catch (RuntimeException $e) {
            $this->assertStringContainsString('سقوطٌ محقون: '.$point, $e->getMessage());
        }

        if ($point === 'after the record') {
            $this->assertTrue($this->failedAfterTheRecord, 'السقوطُ لم يقع بعد كتابة السجلّ');
        }
        $this->assertSame($before, $this->everything(), 'بقي شيءٌ من استبدالٍ سقط عند «'.$point.'»');
        $this->assertSame(0, OrderLineRemoval::where('business_id', $this->shop->id)->count());
    }

    /* ═══════════ مرّةً واحدة ═══════════ */

    public function test_sending_the_same_line_to_zero_twice_records_it_once_and_changes_nothing_the_second_time(): void
    {
        // ‏ثلاثةُ أسطر: الثاني يبلغ قفلَ البند فيجده ذهب (لا حارسَ «آخر بند» قبله)
        $order = $this->sale(withWrap: true);
        $stale = $this->line($order, $this->rose);
        $staleOrder = $order->fresh();

        OrderCorrection::setQuantity($staleOrder, $stale, 0, 'أعاد الوردتين', 'refunded', 'نقدي');
        $after = $this->everything();

        // ‏الإرسالُ الثاني بنسخة الشاشة نفسها (نقرتان، أو إعادةُ الطلب)
        try {
            OrderCorrection::setQuantity($staleOrder, $stale, 0, 'أعاد الوردتين', 'refunded', 'نقدي');
            $this->fail('قُبل الإرسالُ الثاني');
        } catch (RuntimeException $e) {
            $this->assertSame(__('حُذف هذا البند من الفاتورة قبل أن يصل تصحيحك.'), $e->getMessage());
        }

        $this->assertSame($after, $this->everything(), 'غيّر الإرسالُ الثاني صفًّا');
        $this->assertSame(1, OrderLineRemoval::where('business_id', $this->shop->id)->count());
    }

    public function test_sending_the_same_addon_to_zero_twice_records_it_once(): void
    {
        $order = $this->sale();
        $stale = OrderItemAddon::where('order_item_id', $this->line($order, $this->rose)->id)->firstOrFail();
        $staleOrder = $order->fresh();

        OrderCorrection::setAddonQuantity($staleOrder, $stale, 0, 'بلا شوكولاتة', 'refunded', 'نقدي');
        $after = $this->everything();

        try {
            OrderCorrection::setAddonQuantity($staleOrder, $stale, 0, 'بلا شوكولاتة', 'refunded', 'نقدي');
            $this->fail('قُبل الإرسالُ الثاني');
        } catch (RuntimeException $e) {
            $this->assertSame(__('حُذفت هذه الإضافة قبل أن يصل تصحيحك.'), $e->getMessage());
        }

        $this->assertSame($after, $this->everything());
        $this->assertSame(1, OrderLineRemoval::where('business_id', $this->shop->id)->count());
    }

    public function test_sending_the_same_replacement_twice_records_it_once(): void
    {
        $order = $this->sale();
        $stale = $this->line($order, $this->vase);
        $staleOrder = $order->fresh();

        OrderCorrection::replaceLine($staleOrder, $stale, ['product_id' => $this->wrap->id, 'qty' => 1], 'غيّر رأيه', OrderCorrection::SETTLE_REFUNDED, 'نقدي');
        $after = $this->everything();

        try {
            OrderCorrection::replaceLine($staleOrder, $stale, ['product_id' => $this->wrap->id, 'qty' => 1], 'غيّر رأيه', OrderCorrection::SETTLE_REFUNDED, 'نقدي');
            $this->fail('قُبل الإرسالُ الثاني');
        } catch (RuntimeException $e) {
            $this->assertNotSame('', $e->getMessage());
        }

        $this->assertSame($after, $this->everything());
        $this->assertSame(1, OrderLineRemoval::where('business_id', $this->shop->id)->count());
    }

    public function test_a_second_record_for_one_removed_row_is_refused_by_its_unique_key(): void
    {
        $order = $this->sale();
        $vase = $this->line($order, $this->vase);
        $captured = OrderLineRemovals::capture('order_items', (int) $vase->id);
        $edit = OrderCorrection::setQuantity($order->fresh(), $vase, 0, 'أعاد المزهرية', 'refunded', 'نقدي');
        $this->assertSame(1, OrderLineRemoval::where('business_id', $this->shop->id)->count());
        $after = $this->everything();

        // ‏ولو بلغ سجلٌّ ثانٍ لصفٍّ واحد — من بابٍ يُكتب لاحقًا ونسي قفله — يردّه المفتاح
        try {
            DB::transaction(fn () => OrderLineRemovals::record($captured, $order->fresh(), OrderLineRemoval::LINE, $edit, 'مرّةً ثانية'));
            $this->fail('كُتب سجلٌّ ثانٍ لصفٍّ واحد');
        } catch (RuntimeException $e) {
            $this->assertSame(__('سُجّلت إزالةُ هذا البند من قبل — لا تُكتب مرّتين.'), $e->getMessage());
        }

        $this->assertSame($after, $this->everything(), 'سجلٌّ ثانٍ ترك أثرًا');
    }
}
