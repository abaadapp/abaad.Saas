<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Order;
use App\Models\Product;
use App\Models\RecipeItem;
use App\Models\Setting;
use App\Models\User;
use App\Support\Boutiques;
use App\Support\Ledger;
use App\Support\Permissions;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\MessageBag;
use Illuminate\Support\ViewErrorBag;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/**
 * كلُّ بابٍ من أبواب البوتيكات يردّ كلَّ موظّفٍ قائمٍ كما ردّه main — بطلبٍ حقيقيّ لا بصيغة.
 *
 * يُزرع متجرٌ فيه بيعٌ وورقةٌ ومستحقُّ قطعٍ ومرتجعان، ثمّ يُرسل كلُّ موظّفٍ — بكلّ وظيفة،
 * وبكلّ قائمةٍ يدويّةٍ تجمع «المنتجات» و«المصروفات» وفعلَي السند — كلَّ طلب، وكلٌّ في
 * نقطة حفظٍ تُستعاد بعده. ويُكتب ما ردّه البابُ: رمزُه، ومفاتيحُ أخطائه، وأعلامُ الشاشة.
 *
 * والمقيسُ على main محفوظٌ في `tests/fixtures/boutique-routes-on-main.json` كما خرج من
 * هذا الملفّ نفسِه على main (`BOUTIQUE_MATRIX_OUT`). والاختبارُ يطلب أن يطابقه القائمُ هنا
 * خانةً بخانة: لا بابَ يُفتح لأحدٍ ولا يُغلق عليه.
 */
class BoutiqueRoutesAnswerAsOnMainTest extends TestCase
{
    use RefreshDatabase;

    private const FIXTURE = __DIR__.'/../fixtures/boutique-routes-on-main.json';

    private Business $shop;

    private User $owner;

    private int $n = 0;

    /** @var array<string, mixed> */
    private array $seed = [];

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2027-02-10 10:00:00');
        $this->app->setLocale('ar');
        foreach (array_keys((array) config('storefront')) as $key) {
            if (str_starts_with($key, 'ribbon_') && str_ends_with($key, '_businesses')) {
                config(['storefront.'.$key => []]);
            }
        }

        $this->shop = Business::create(['name' => 'متجر المصفوفة', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true, 'boutique_components_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = $this->staff('admin', null);

        $lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 20, 'active' => true, 'notes' => 'ملاحظة']);
        $empty = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك فارغ', 'commission_rate' => 10, 'active' => true]);
        $silver = $this->product('قطعة فضّة', 10, $lama->id);
        $gift = $this->product('باقة', 20);
        $plain = $this->product('صنف المتجر', 5);
        RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $gift->id, 'component_product_id' => $silver->id, 'quantity' => 1, 'wastage_percent' => 0]);

        $first = $this->sell([[$gift, 1], [$silver, 1]]);
        $sheet = Boutiques::settle($this->shop, $lama, '2027-02');
        $this->sell([[$silver, 1]]);

        foreach ([['review', 2.0], ['claim', 3.0]] as [$status, $amount]) {
            DB::table('boutique_returns')->insert([
                'business_id' => $this->shop->id, 'boutique_id' => $lama->id, 'boutique_settlement_id' => $sheet->id,
                'order_id' => $first->id, 'source' => 'order', 'product_id' => $silver->id, 'name' => 'قطعة فضّة',
                'rate' => 20, 'unit_price' => $amount, 'quantity' => 1, 'gross' => $amount, 'amount' => $amount,
                'sold_at' => now(), 'returned_at' => now(), 'condition' => 'sellable', 'status' => $status,
                'created_at' => now(), 'updated_at' => now(),
            ]);
        }
        $review = (int) DB::table('boutique_returns')->where('status', 'review')->value('id');

        $this->seed = compact('lama', 'empty', 'silver', 'plain', 'first', 'sheet', 'review');
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function staff(string $role, ?array $permissions, ?string $known = null): User
    {
        $user = User::create([
            'business_id' => $this->shop->id, 'name' => 'موظف '.(++$this->n), 'email' => 'matrix'.$this->n.'@abaad.om',
            'password' => bcrypt('x'), 'role' => $role, 'status' => 'نشط', 'permissions' => $permissions,
        ]);
        if ($known !== null) {
            $user->forceFill(['permissions_known' => $known])->save();
        }

        return $user->fresh();
    }

    private function product(string $name, float $price, ?int $boutique = null): Product
    {
        return Product::create(['business_id' => $this->shop->id, 'name' => $name, 'price' => $price, 'cost' => 1, 'quantity' => 100, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $boutique]);
    }

    /** @param  list<array{0: Product, 1: int}>  $lines */
    private function sell(array $lines): Order
    {
        $this->actingAs($this->owner->fresh())->postJson('/pos/checkout', [
            'items' => array_map(fn ($l) => ['id' => $l[0]->id, 'name' => $l[0]->name, 'qty' => $l[1], 'price' => (float) $l[0]->price], $lines),
            'payment_method' => 'نقدي', 'client_uuid' => uniqid('m', true),
        ])->assertOk();

        return Order::where('business_id', $this->shop->id)->orderByDesc('id')->firstOrFail();
    }

    /**
     * كلُّ وظيفةٍ بلا قائمة، وكلُّ قائمةٍ يدويّةٍ من «المنتجات» و«المصروفات» وفعلَي السند.
     *
     * @return array<string, array{0: string, 1: ?array<int, string>}>
     */
    public static function people(): array
    {
        $out = [];
        foreach (array_keys(Permissions::MAP) as $role) {
            $out['role:'.$role] = [$role, null];
        }
        foreach ([[], ['products'], ['expenses'], ['products', 'expenses']] as $s) {
            foreach ([[], ['invoice.approve'], ['invoice.pay'], ['invoice.approve', 'invoice.pay']] as $a) {
                $out['list:'.implode('+', [...$s, ...$a] ?: ['—'])] = ['sales', ['dashboard', 'orders', ...$s, ...$a]];
            }
        }

        return $out;
    }

    /** @return array<string, \Closure(): TestResponse> */
    private function doors(): array
    {
        $s = $this->seed;
        $lama = $s['lama']->id;

        return [
            'index' => fn () => $this->get(route('admin.boutiques.index')),
            'show' => fn () => $this->get(route('admin.boutiques.show', $lama)),
            'sales' => fn () => $this->getJson(route('admin.boutiques.sales')),
            'sales.summary' => fn () => $this->getJson(route('admin.boutiques.sales.summary')),
            'sales.order' => fn () => $this->getJson(route('admin.boutiques.sales.order', $s['first']->id)),
            'store' => fn () => $this->post(route('admin.boutiques.store'), ['name' => 'بوتيك جديد', 'commission_rate' => 15]),
            'update.name' => fn () => $this->put(route('admin.boutiques.update', $lama), ['name' => 'لمى للفضّة', 'commission_rate' => 20, 'notes' => 'ملاحظة']),
            'update.rate' => fn () => $this->put(route('admin.boutiques.update', $lama), ['name' => 'بوتيك لمى', 'commission_rate' => 25, 'notes' => 'ملاحظة']),
            'destroy' => fn () => $this->delete(route('admin.boutiques.destroy', $s['empty']->id)),
            'attach' => fn () => $this->post(route('admin.boutiques.attach', $lama), ['product_ids' => [$s['plain']->id]]),
            'detach' => fn () => $this->post(route('admin.boutiques.attach', $lama), ['product_ids' => [$s['silver']->id], 'detach' => true]),
            'product.form.unlink' => fn () => $this->put(route('admin.products.update', $s['silver']->id), [
                'name' => 'قطعة فضّة', 'price' => 10, 'cost' => 1, 'quantity' => 100, 'alert_qty' => 0, 'active' => 1, 'published' => 1, 'boutique_id' => '',
            ]),
            'settle' => fn () => $this->post(route('admin.boutiques.settle', $lama), ['period' => '2027-02']),
            'components.pay' => fn () => $this->post(route('admin.boutiques.components.pay', [$lama, $s['sheet']->id]), ['method' => 'نقدي']),
            'expense.pay' => fn () => $this->post(route('admin.expenses.paid', $s['sheet']->expense_id), ['method' => 'نقدي']),
            'refund' => fn () => $this->post(route('admin.boutiques.refund', $lama), ['method' => 'نقدي', 'amount' => 1]),
            'returns.review' => fn () => $this->post(route('admin.boutiques.returns.review', $lama), ['note' => $s['review'], 'bearer' => 'boutique', 'why' => 'سبب']),
            'returns.receipt' => fn () => $this->post(route('admin.boutiques.returns.receipt', $lama), ['amount' => 1, 'method' => 'نقدي', 'reference' => 'REF-1']),
            'returns.offset' => fn () => $this->post(route('admin.boutiques.returns.offset', $lama), ['settlement' => $s['sheet']->id]),
        ];
    }

    /**
     * ما يردّه كلُّ بابٍ لهذا الموظّف — وكلُّ طلبٍ في نقطة حفظٍ تُستعاد: لا يرى أحدٌ أثرَ غيره.
     *
     * @return array<string, mixed>
     */
    private function answers(User $user): array
    {
        $out = [];
        foreach ($this->doors() as $door => $send) {
            DB::beginTransaction();
            try {
                $this->flushSession();
                $this->actingAs($user->fresh());
                $r = $send();
                $errors = self::errorKeys(session('errors'));
                sort($errors);
                $out[$door] = ['status' => $r->status(), 'errors' => $errors];

                if (in_array($door, ['index', 'show'], true) && $r->status() === 200) {
                    $p = $r->viewData('page')['props'] ?? [];
                    // أعلامُ الشاشة التي يعرفها main وحده — وما زاد بعده يُقرأ في المصفوفة لا هنا
                    $out[$door]['flags'] = array_filter([
                        'canSeeMoney' => $p['canSeeMoney'] ?? null,
                        'canIssue' => $p['canIssue'] ?? null,
                        'canPay' => $p['canPay'] ?? null,
                        'can_decide' => $p['returns']['can_decide'] ?? null,
                        'can_receive' => $p['returns']['can_receive'] ?? null,
                    ], fn ($v) => $v !== null);
                }
            } finally {
                DB::rollBack();
            }
        }

        return $out;
    }

    /** @return list<string> مفاتيحُ الأخطاء كما وصلت الجلسة — حقيبةً أو مصفوفة */
    private static function errorKeys(mixed $errors): array
    {
        if ($errors instanceof ViewErrorBag) {
            $errors = $errors->getBag('default');
        }
        if ($errors instanceof MessageBag) {
            return $errors->keys();
        }

        // وحقيبةٌ مُسلسَلةٌ في الجلسة: `default` ← `messages` ← الحقول
        if (is_array($errors) && is_array($errors['default'] ?? null)) {
            $errors = $errors['default'];
        }
        if (is_array($errors) && is_array($errors['messages'] ?? null)) {
            $errors = $errors['messages'];
        }

        return is_array($errors) ? array_map('strval', array_keys($errors)) : [];
    }

    /** @return array<string, array<string, mixed>> */
    private function measure(?string $known): array
    {
        $out = [];
        foreach (self::people() as $who => [$role, $list]) {
            $out[$who] = $this->answers($this->staff($role, $list, $known));
        }

        return $out;
    }

    /** أيردّه البابُ؟ — ٤٠٣ أو ٤٠٤، أو نموذجُ المنتج يردّ حقلَ البوتيك (`assertMayAssignBoutique`) */
    private static function refused(array $answer): bool
    {
        return in_array($answer['status'], [403, 404], true) || in_array('boutique_id', $answer['errors'], true);
    }

    public function test_whoever_is_saved_after_reaches_no_door_the_same_current_member_cannot(): void
    {
        $legacy = $this->measure(null);
        $after = $this->measure(Permissions::ACTIONS_VERSION);

        foreach ($legacy as $who => $doors) {
            foreach ($doors as $door => $answer) {
                if (self::refused($answer)) {
                    $this->assertTrue(self::refused($after[$who][$door]), 'فُتح بعد الحفظ: '.$who.' ← '.$door);
                }
            }
        }
        // وصاحبُ النشاط يبلغ كلَّ باب، قبل الحفظ وبعده
        foreach ($after['role:admin'] as $door => $answer) {
            $this->assertFalse(self::refused($answer), 'صاحب النشاط ← '.$door);
        }
        // والقسمُ وحده لا يفتح لمن حُفظ بعده بابًا حسّاسًا: «المنتجات» و«المصروفات» وفعلا السند معًا
        foreach ($after['list:products+expenses+invoice.approve+invoice.pay'] as $door => $answer) {
            $this->assertTrue(self::refused($answer), 'بقسمٍ وحده ← '.$door);
        }
    }

    public function test_every_current_staff_member_meets_every_boutique_door_as_on_main(): void
    {
        $now = $this->measure(null);

        if ($path = getenv('BOUTIQUE_MATRIX_OUT')) {
            $after = Schema::hasColumn('users', 'permissions_known') ? $this->measure(Permissions::ACTIONS_VERSION) : null;
            file_put_contents($path, json_encode(['legacy' => $now, 'saved_after' => $after], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
        }

        $this->assertFileExists(self::FIXTURE);
        $this->assertSame('main 7135e4e4', json_decode((string) file_get_contents(self::FIXTURE), true)['measured_on'] ?? null);
        $main = json_decode((string) file_get_contents(self::FIXTURE), true)['legacy'];

        $this->assertSame(array_keys($main), array_keys($now), 'تغيّر من يُقاس');
        foreach ($main as $who => $doors) {
            foreach ($doors as $door => $answer) {
                $this->assertSame($answer, $now[$who][$door] ?? null, $who.' ← '.$door);
            }
        }
    }
}
