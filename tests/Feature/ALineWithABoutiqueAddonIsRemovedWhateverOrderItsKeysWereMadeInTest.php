<?php

namespace Tests\Feature;

use App\Models\Addon;
use App\Models\Boutique;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\Ledger;
use App\Support\OrderCorrection;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * بندٌ عليه إضافةٌ من بوتيك يُحذف ويُستبدل — في قاعدةٍ بنتها الترحيلات وفي قاعدةٍ استُعيدت من نسخة.
 *
 * ═══ ما يُحرس ═══
 *
 * مشغّلاتُ المفاتيح على جدولٍ واحد تعمل بترتيب أسمائها، وأسماؤها أرقامُ إنشائها. و`pg_dump` يُنشئ
 * المفاتيح أبجديًّا لا بترتيب الترحيلات، فينقلب في المستعادة ترتيبُ مفتاحين على `order_items`:
 * تفريغُ `boutique_component_dues.order_item_id`، وحذفُ `order_item_addons` بالتتابع. والحذفُ كان
 * يفشل حينها بـSQLSTATE 23503 — ولا يُكتب شيء، لكنّ البندَ لا يُصحَّح أبدًا.
 *
 * فيُجرَّب البابان في الترتيبين، وما يبقى في الصفوف والدفتر والرفّ واحدٌ فيهما.
 */
class ALineWithABoutiqueAddonIsRemovedWhateverOrderItsKeysWereMadeInTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private Branch $branch;

    private Product $rose;

    private Product $vase;

    private Product $silver;

    private Addon $piece;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');

        $this->shop = Business::create([
            'name' => 'متجر الاستعادة', 'type' => 'محل ورد', 'status' => 'نشط', 'tier' => 'gold',
            'boutiques_enabled' => true, 'boutique_components_enabled' => true,
        ]);
        $this->shop->forceFill(['order_notes_and_edits_enabled' => true])->save();
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->actingAs(User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'restored@abaad.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]));

        $boutique = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 20, 'active' => true]);
        $this->rose = $this->product('وردة', 10);
        $this->vase = $this->product('مزهرية', 7);
        $this->silver = $this->product('قطعة فضّة', 4, $boutique->id);
        $this->piece = Addon::create([
            'business_id' => $this->shop->id, 'name' => 'قطعة فضّة', 'price' => 4, 'active' => true, 'inventory_product_id' => $this->silver->id,
        ]);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function product(string $name, float $price, ?int $boutique = null): Product
    {
        $product = Product::create([
            'business_id' => $this->shop->id, 'name' => $name, 'price' => $price, 'cost' => 0,
            'quantity' => 50, 'alert_qty' => 0, 'active' => true, 'boutique_id' => $boutique,
        ]);
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->branch->id, 'product_id' => $product->id, 'quantity' => 50]);

        return $product;
    }

    /** وردتان عليهما قطعةُ بوتيكٍ ×2، ومزهرية — وللبوتيك مستحقٌّ يشير إلى البند وإضافته */
    private function sale(): OrderItem
    {
        $this->withSession(['current_branch' => $this->branch->id])->postJson('/pos/checkout', [
            'items' => [
                ['id' => $this->rose->id, 'name' => 'وردة', 'qty' => 2, 'price' => 10, 'addons' => [['addon_id' => $this->piece->id, 'qty' => 2]]],
                ['id' => $this->vase->id, 'name' => 'مزهرية', 'qty' => 1, 'price' => 7],
            ],
            'payment_method' => 'نقدي', 'client_uuid' => uniqid('restored', true),
        ])->assertOk();

        $order = Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
        $line = OrderItem::where('order_id', $order->id)->where('product_id', $this->rose->id)->firstOrFail();
        $this->assertSame(1, DB::table('boutique_component_dues')->where('order_item_id', $line->id)->whereNotNull('order_item_addon_id')->count(), 'المشهدُ بلا مستحقٍّ يشير إلى البند والإضافة معًا');

        return $line;
    }

    /** @return array<string, array{bool}> */
    public static function keyOrders(): array
    {
        return ['كما بنتها الترحيلات' => [false], 'كما تُستعاد من نسخة' => [true]];
    }

    /**
     * يضع مفتاحَي `order_items` في الترتيب المطلوب — ويثبت أنّه وقع، في المشهدين لا في واحد.
     *
     * الترتيبُ نصٌّ لا عدد: `RI_ConstraintTrigger_a_<رقم>`. فالمُنشأُ ثانيًا يعمل ثانيًا ما دام الرقمان
     * بعدد الخانات نفسِه، وحين يعبر عدّادُ القاعدة 99999 يسبق `_100000` ما هو `_19587`. وكانت إعادةُ
     * إنشاء مفتاحٍ واحدٍ تقارن رقمَه الجديد بقديمٍ من الترحيلات، فيسقط المشهدُ حيث وقع العبور — وينقلب
     * «كما بنتها الترحيلات» صامتًا. فيُعاد إنشاءُ المفتاحين معًا متتابعَين، ومرّةً أخرى إن وقع العبورُ
     * بينهما: وبعدها رقماهما متجاوران بخاناتٍ واحدة.
     */
    private function keysAsRestored(bool $restored): void
    {
        if (DB::connection()->getDriverName() !== 'pgsql') {
            $restored && $this->markTestSkipped('ترتيبُ المشغّلات بأسمائها في PostgreSQL وحدها');

            return;
        }

        $order = $restored ? ['boutique_component_dues', 'order_item_addons'] : ['order_item_addons', 'boutique_component_dues'];

        for ($try = 1; $try <= 2 && $this->firstToFire() !== $order[0]; $try++) {
            foreach ($order as $table) {
                $this->remakeKey($table);
            }
        }

        $this->assertSame($order[0], $this->firstToFire(), 'لم يقع ترتيبُ المفتاحين المطلوب — فلا يُثبت المشهدُ شيئًا');
    }

    /** المفتاحُ نفسُه بتعريفه من القاعدة — لا يُكتب هنا ثانيةً فيفترق عن الترحيلات */
    private function remakeKey(string $table): void
    {
        $name = $table.'_order_item_id_foreign';
        $definition = DB::selectOne('select pg_get_constraintdef(oid) as def from pg_constraint where conname = ? and conrelid = to_regclass(?)', [$name, $table])->def;

        DB::statement("alter table {$table} drop constraint {$name}");
        DB::statement("alter table {$table} add constraint {$name} {$definition}");
    }

    private function firstToFire(): string
    {
        return DB::selectOne("select c.conrelid::regclass::text as child from pg_constraint c
            join pg_trigger t on t.tgconstraint = c.oid and t.tgrelid = c.confrelid and t.tgtype & 8 = 8
            where c.conname in ('order_item_addons_order_item_id_foreign', 'boutique_component_dues_order_item_id_foreign')
            order by t.tgname collate \"C\" limit 1")->child;
    }

    private function assertTheLineIsGoneAndNothingElseMoved(OrderItem $line): void
    {
        $this->assertSame(0, DB::table('order_items')->where('id', $line->id)->count());
        $this->assertSame(0, DB::table('order_item_addons')->where('order_item_id', $line->id)->count());

        // المستحقُّ وعكسُه باقيان بمبلغيهما، بلا إشارةٍ إلى ما ذهب
        $dues = DB::table('boutique_component_dues')->where('order_id', $line->order_id)->orderBy('id')->get();
        $this->assertSame([[8.0, null, null, null], [-8.0, null, null, null]], $dues->map(fn ($d) => [round((float) $d->amount, 3), $d->order_item_id, $d->order_item_addon_id, $d->live_key])->all());

        // والرفُّ والدفترُ كما يتركهما كلُّ تصحيح
        $this->assertSame([50, 50], [(int) $this->silver->fresh()->quantity, (int) DB::table('branch_stocks')->where('product_id', $this->silver->id)->value('quantity')]);
        $this->assertEqualsWithDelta(0.0, (float) DB::table('journal_lines')->sum(DB::raw('debit - credit')), 0.0005);

        // وسجلُّ الإزالة يحفظ الإضافةَ التي مُحيت مع بندها
        $record = json_decode((string) DB::table('order_line_removals')->where('removed_id', $line->id)->value('snapshot'), true);
        $this->assertCount(1, $record['children']['order_item_addons'] ?? []);
    }

    #[DataProvider('keyOrders')]
    public function test_a_line_corrected_to_zero_is_removed(bool $restored): void
    {
        $line = $this->sale();
        $this->keysAsRestored($restored);

        OrderCorrection::setQuantity($line->order, $line, 0, 'أعاد العميل البند', OrderCorrection::SETTLE_REFUNDED, 'نقدي');

        $this->assertTheLineIsGoneAndNothingElseMoved($line);
    }

    #[DataProvider('keyOrders')]
    public function test_a_replaced_line_is_removed(bool $restored): void
    {
        $line = $this->sale();
        $this->keysAsRestored($restored);

        OrderCorrection::replaceLine($line->order, $line, ['product_id' => $this->vase->id, 'qty' => 1], 'بدّله العميل', OrderCorrection::SETTLE_REFUNDED, 'نقدي');

        $this->assertTheLineIsGoneAndNothingElseMoved($line);
    }
}
