<?php

namespace Tests\Feature;

use App\Exceptions\BoutiqueKeepsItsHistory;
use App\Models\Boutique;
use App\Models\BoutiqueComponentDue;
use App\Models\BoutiqueReturn;
use App\Models\BoutiqueSettlement;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Expense;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\RecipeItem;
use App\Models\Setting;
use App\Models\User;
use App\Support\BoutiqueHistory;
use App\Support\BoutiqueReturns;
use App\Support\Boutiques;
use App\Support\Ledger;
use App\Support\OrderCorrection;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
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
    use RefreshDatabase;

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

    /* ═══════════ وما لا سجلَّ له يُحذف كما كان ═══════════ */

    public function test_a_boutique_without_a_record_is_still_deleted_and_its_goods_stay_on_the_shelf(): void
    {
        $empty = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك فارغ', 'commission_rate' => 10, 'active' => true]);
        $goods = $this->product('صنفٌ لم يُبع', 12, $empty);

        $this->delete(route('admin.boutiques.destroy', $empty->id))->assertSessionHasNoErrors()->assertSessionHas('toast.type', 'success');

        $this->assertNull(Boutique::find($empty->id));
        $this->assertNotNull($goods->fresh(), 'مُحي صنفٌ على الرفّ');
        $this->assertNull($goods->fresh()->boutique_id, 'الصنفُ صار للمتجر');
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

        $this->assertSame('“بوتيك أ” cannot be deleted because it has a financial record: 1 sale lines in its name, of which 1 not yet on a settlement sheet. Deleting it would erase its sheets and lose what it is owed. Deactivate it instead: open “Edit” and untick “Active”, and its record stays as it is.', $refusal);
    }

    public function test_a_shop_without_the_feature_meets_the_same_closed_door(): void
    {
        $plain = Business::create(['name' => 'متجر بلا بوتيكات', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => false]);
        $plainOwner = User::create(['business_id' => $plain->id, 'name' => 'مالك', 'email' => 'plain@keeps.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);

        $this->actingAs($plainOwner)->delete(route('admin.boutiques.destroy', $this->boutique->id))->assertNotFound();
        $this->assertNotNull($this->boutique->fresh());
    }
}
