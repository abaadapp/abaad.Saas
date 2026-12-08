<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Order;
use App\Models\OrderEdit;
use App\Models\OrderItem;
use App\Models\OrderLineRemoval;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\BackupService;
use App\Support\Ledger;
use App\Support\OrderCorrection;
use App\Support\OrderLineRemovals;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/**
 * ‏سجلُّ البند المُزال يبقى في متجره — ولا يعود البندُ إلى شاشةٍ أو عدّ (موجز المالك X §1).
 *
 * ═══ العزل ═══
 *
 *   - لا شاشةَ ولا تصديرَ يقرأ السجلّ أصلًا (`NothingButTheRemovalWritesARemovedLineRecordTest`)،
 *     وبحثُ بابه (`forRow` و`forEdit`) مقيّدٌ بمتجره.
 *   - نسخةُ المتجر تحمل سجلّاتِه هو وحدها وروابطَها.
 *   - والاستعادةُ تردّ ملفًّا عُدّل ليسمّي طلبَ متجرٍ آخر، أو أثرَ تصحيحه، أو سجلَّه —
 *     وتُعيد سجلّاتِ المتجر الصادقة كما كانت، ولا تمسّ المتجرَ الآخر.
 *
 * ═══ ولا يعود البند ═══
 *
 * البندُ المُزال يُحذف كما في main، فكلُّ قارئٍ يقرأ ما كان يقرؤه
 * (`ARemovedSaleLineChangesNothingElseTest` يقارن كلَّ صفٍّ بما يتركه main).
 * وهنا يُرى ذلك على الإيصال وصفحة الطلب وقائمة الطلبات.
 */
class ARemovedSaleLineRecordStaysInItsShopTest extends TestCase
{
    use RefreshDatabase;

    /** @var array<string, mixed> */
    private array $a;

    /** @var array<string, mixed> */
    private array $b;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');
        Storage::fake('local');
        Storage::fake('public');

        $this->a = $this->shop('متجر A', 'iso-a@abaad.om');
        $this->b = $this->shop('متجر B', 'iso-b@abaad.om');
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /** متجرٌ ببيعةٍ من ثلاثة أسطر، صُحّحت مزهريتُها إلى واحدة ثمّ إلى صفر */
    private function shop(string $name, string $email): array
    {
        $shop = Business::create(['name' => $name, 'type' => 'محل ورد', 'status' => 'نشط']);
        $shop->forceFill(['order_notes_and_edits_enabled' => true])->save();
        Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($shop->id);
        Setting::create(['business_id' => $shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $branch = Branch::create(['business_id' => $shop->id, 'name' => 'الرئيسي']);
        $owner = User::create([
            'business_id' => $shop->id, 'name' => 'المالك', 'email' => $email,
            'password' => bcrypt('secret12345'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $products = [];
        foreach (['وردة' => 10, 'مزهرية' => 7, 'غلاف' => 5] as $label => $price) {
            $products[$label] = Product::create([
                'business_id' => $shop->id, 'name' => $label, 'price' => $price, 'cost' => 1,
                'quantity' => 20, 'alert_qty' => 1, 'active' => true,
            ]);
            BranchStock::create(['business_id' => $shop->id, 'branch_id' => $branch->id, 'product_id' => $products[$label]->id, 'quantity' => 20]);
        }

        $this->actingAs($owner)->withSession(['current_branch' => $branch->id])->postJson('/pos/checkout', [
            'items' => [
                ['id' => $products['وردة']->id, 'name' => 'وردة', 'qty' => 2, 'price' => 10],
                ['id' => $products['مزهرية']->id, 'name' => 'مزهرية', 'qty' => 2, 'price' => 7],
                ['id' => $products['غلاف']->id, 'name' => 'غلاف', 'qty' => 1, 'price' => 5],
            ],
            'payment_method' => 'نقدي', 'client_uuid' => uniqid('iso', true),
        ])->assertOk();
        $order = Order::where('business_id', $shop->id)->latest('id')->firstOrFail();
        $vase = OrderItem::where('order_id', $order->id)->where('product_id', $products['مزهرية']->id)->firstOrFail();

        $first = OrderCorrection::setQuantity($order->fresh(), $vase, 1, 'أعاد مزهرية', 'refunded', 'نقدي');
        $last = OrderCorrection::setQuantity($order->fresh(), $vase->fresh(), 0, 'أعاد الأخرى', 'refunded', 'نقدي');

        return [
            'bid' => $shop->id, 'owner' => $owner, 'branch' => $branch->id, 'order' => $order->fresh(),
            'vase' => $vase->id, 'first_edit' => $first->id, 'last_edit' => $last->id,
            'removal' => OrderLineRemovals::forEdit($last)->id,
        ];
    }

    /** @return array<string, list<string>> سجلّاتُ المتجر وروابطُها بأعمدتها */
    private function records(int $bid): array
    {
        $ids = DB::table('order_line_removals')->where('business_id', $bid)->orderBy('id')->pluck('id');

        return [
            'removals' => DB::table('order_line_removals')->where('business_id', $bid)->orderBy('id')->get()->map(fn ($r) => json_encode((array) $r, JSON_UNESCAPED_UNICODE))->all(),
            'links' => DB::table('order_line_removal_links')->whereIn('order_line_removal_id', $ids)->orderBy('id')->get()->map(fn ($r) => json_encode((array) $r, JSON_UNESCAPED_UNICODE))->all(),
        ];
    }

    private function restore(array $payload): void
    {
        $file = UploadedFile::fake()->createWithContent('backup.json', json_encode($payload, JSON_UNESCAPED_UNICODE));
        $this->actingAs($this->a['owner'])
            ->post(route('admin.backup.restore'), ['backup' => $file, 'confirm' => true])
            ->assertRedirect();
    }

    private function refused(): void
    {
        $this->assertSame('danger', session('toast')['type'] ?? null, 'نسخةٌ تعبر إلى متجرٍ آخر استُعيدت');
    }

    /* ═══════════ العزل ═══════════ */

    public function test_the_lookups_never_reach_another_shops_record(): void
    {
        // ‏أثرُ التصحيح الأوّل في B يشير إلى بندها المُزال — ولا يُعرف منه شيءٌ من A
        $this->assertSame($this->b['removal'], OrderLineRemovals::forRow($this->b['bid'], 'order_edits', $this->b['first_edit'])?->id);
        $this->assertNull(OrderLineRemovals::forRow($this->a['bid'], 'order_edits', $this->b['first_edit']), 'بحثُ متجرٍ بلغ سجلَّ غيره');
        $this->assertSame($this->b['removal'], OrderLineRemovals::forEdit(OrderEdit::findOrFail($this->b['last_edit']))?->id);
        $this->assertSame($this->a['bid'], (int) OrderLineRemovals::forEdit(OrderEdit::findOrFail($this->a['last_edit']))->business_id);
    }

    public function test_a_shops_backup_carries_its_own_records_only(): void
    {
        $payload = BackupService::payload($this->a['bid']);

        $this->assertNotEmpty($payload['order_line_removals'] ?? [], 'النسخةُ لا تحمل سجلّاتِ المتجر');
        $this->assertSame([$this->a['removal']], array_map(fn ($r) => (int) $r['id'], $payload['order_line_removals']));
        foreach ($payload['order_line_removals'] as $row) {
            $this->assertSame($this->a['bid'], (int) $row['business_id']);
        }
        $this->assertNotEmpty($payload['order_line_removal_links'] ?? []);
        foreach ($payload['order_line_removal_links'] as $link) {
            $this->assertSame($this->a['removal'], (int) $link['order_line_removal_id'], 'رابطٌ لسجلّ متجرٍ آخر في النسخة');
        }
    }

    public function test_a_restore_naming_another_shops_order_is_refused(): void
    {
        $before = [$this->records($this->a['bid']), $this->records($this->b['bid'])];
        $payload = BackupService::payload($this->a['bid']);
        $payload['order_line_removals'][0]['order_id'] = $this->b['order']->id;

        $this->restore($payload);

        $this->refused();
        $this->assertSame($before, [$this->records($this->a['bid']), $this->records($this->b['bid'])], 'الاستعادةُ مسّت سجلّاتٍ');
    }

    public function test_a_restore_naming_another_shops_edit_is_refused(): void
    {
        $before = [$this->records($this->a['bid']), $this->records($this->b['bid'])];
        $payload = BackupService::payload($this->a['bid']);
        $payload['order_line_removals'][0]['order_edit_id'] = $this->b['last_edit'];

        $this->restore($payload);

        $this->refused();
        $this->assertSame($before, [$this->records($this->a['bid']), $this->records($this->b['bid'])]);
    }

    public function test_a_restore_linking_to_another_shops_record_is_refused(): void
    {
        $before = [$this->records($this->a['bid']), $this->records($this->b['bid'])];
        $payload = BackupService::payload($this->a['bid']);
        $payload['order_line_removal_links'][] = [
            'id' => 990001, 'order_line_removal_id' => $this->b['removal'],
            'table_name' => 'order_edits', 'column_name' => 'order_item_id', 'row_id' => 1,
        ];

        $this->restore($payload);

        $this->refused();
        $this->assertSame($before, [$this->records($this->a['bid']), $this->records($this->b['bid'])]);
        $this->assertNull(DB::table('order_line_removal_links')->where('id', 990001)->first());
    }

    public function test_an_honest_restore_brings_the_records_back_and_leaves_the_other_shop_alone(): void
    {
        $before = [$this->records($this->a['bid']), $this->records($this->b['bid'])];

        $this->restore(BackupService::payload($this->a['bid']));

        $this->assertNotSame('danger', session('toast')['type'] ?? null, 'نسخةٌ صادقةٌ رُدّت');
        $this->assertSame($before, [$this->records($this->a['bid']), $this->records($this->b['bid'])], 'سجلّاتُ المتجر لم تعد كما كانت، أو مُسّ المتجرُ الآخر');
    }

    /* ═══════════ ولا يعود البند ═══════════ */

    public function test_the_removed_line_is_not_on_the_receipt_the_order_page_or_the_list(): void
    {
        $order = $this->a['order'];
        $this->actingAs($this->a['owner']);

        $receipt = (string) $this->withSession(['current_branch' => $this->a['branch']])
            ->getJson(route('pos.receipt.paper', $order->number))->assertOk()->json('html');
        $this->assertStringContainsString('وردة', $receipt);
        $this->assertStringContainsString('غلاف', $receipt);
        $this->assertStringNotContainsString('مزهرية', $receipt, 'البندُ المُزال على الإيصال');

        $page = $this->get(route('admin.orders.show', $order->number))->assertOk()->viewData('page')['props']['order'];
        $names = collect($page['items'] ?? [])->pluck('name')->all();
        $this->assertSame(['وردة', 'غلاف'], array_values(array_filter($names, fn ($n) => in_array($n, ['وردة', 'مزهرية', 'غلاف'], true))), 'البندُ المُزال في صفحة الطلب');

        $list = collect($this->get(route('admin.orders.index'))->viewData('page')['props']['orders']);
        $row = $list->firstWhere('id', $order->number);
        $this->assertNotNull($row);
        if (array_key_exists('items_count', $row)) {
            $this->assertSame(2, (int) $row['items_count'], 'البندُ المُزال يُعدّ في قائمة الطلبات');
        }

        // ‏والسجلُّ موجودٌ ولا يقرؤه شيءٌ من ذلك
        $this->assertSame(1, OrderLineRemoval::where('business_id', $this->a['bid'])->count());
        $this->assertSame(25.0, (float) $order->fresh()->total, 'إجماليُّ الطلب: وردتان وغلاف');
    }
}
