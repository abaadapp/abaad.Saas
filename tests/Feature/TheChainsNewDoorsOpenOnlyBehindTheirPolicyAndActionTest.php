<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\User;
use App\Support\BoutiqueSwitches;
use App\Support\Ledger;
use App\Support\Permissions;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * ‏كلُّ بابٍ جديدٍ في سلسلة البوتيكات خلف سياسته — ولا يصله موظّفٌ قائمٌ وحده (U§8).
 *
 * يومَ النشر السياساتُ مطفأة: كلُّ بابٍ منها لا وجودَ له (٤٠٤) لصاحب النشاط نفسِه، ولا يصل موظّفٌ قائمٌ
 * — بكلّ دورٍ وبكلّ قسمٍ له — إلى شيءٍ منه، ولا يتغيّر ما يُرسم له في صفحة البوتيك. ومشغّلةً: لصاحب
 * النشاط بدوره، ولغيره باسم فعله وحده؛ لا يرثه قسم.
 *
 * وقائمةُ الأبواب صريحة: بابٌ يُضاف للسلسلة يُسقط الاختبارَ حتى يُكتب هنا بسياسته وفعله.
 */
class TheChainsNewDoorsOpenOnlyBehindTheirPolicyAndActionTest extends TestCase
{
    use RefreshDatabase, TurnsAccountingPoliciesOn;

    /** أبوابُ البوتيك في main 0bfe60b6 — لا تمسّها السلسلة */
    private const MAIN = [
        'admin.boutiques.attach', 'admin.boutiques.components.pay', 'admin.boutiques.destroy', 'admin.boutiques.index', 'admin.boutiques.refund',
        'admin.boutiques.returns.offset', 'admin.boutiques.returns.receipt', 'admin.boutiques.returns.review', 'admin.boutiques.sales',
        'admin.boutiques.sales.order', 'admin.boutiques.sales.summary', 'admin.boutiques.settle', 'admin.boutiques.show', 'admin.boutiques.store',
        'admin.boutiques.update',
    ];

    /** بابُ السلسلة ← [الفعل، السياسة] */
    private const CHAIN = [
        'admin.boutiques.movements' => ['GET', Permissions::BOUTIQUE_MOVEMENTS_VIEW, BoutiqueSwitches::CASH_ROWS],
        'admin.boutiques.invoiceReview' => ['GET', Permissions::BOUTIQUE_INVOICE_MONEY, BoutiqueSwitches::INVOICE_DUES],
        'admin.boutiques.sales.invoice' => ['GET', Permissions::BOUTIQUE_INVOICE_MONEY, BoutiqueSwitches::INVOICE_DUES],
        'admin.boutiques.holds.pay' => ['POST', Permissions::BOUTIQUE_HOLDS, BoutiqueSwitches::INVOICE_DUES],
        'admin.boutiques.holds.release' => ['POST', Permissions::BOUTIQUE_HOLDS, BoutiqueSwitches::INVOICE_DUES],
        'admin.boutiques.holds.review' => ['POST', Permissions::BOUTIQUE_HOLDS, BoutiqueSwitches::INVOICE_DUES],
        'admin.customerInvoices.boutiquePieces' => ['POST', Permissions::BOUTIQUE_INVOICE_MONEY, BoutiqueSwitches::INVOICE_PIECES],
        'admin.boutiques.agreements.store' => ['POST', Permissions::BOUTIQUE_AGREEMENTS, BoutiqueSwitches::AGREED_PRICE],
        'admin.boutiques.agreements.end' => ['POST', Permissions::BOUTIQUE_AGREEMENTS, BoutiqueSwitches::AGREED_PRICE],
    ];

    private Business $shop;

    private User $owner;

    private Boutique $boutique;

    private int $n = 0;

    /** معرّفاتٌ حقيقيّةٌ لأبوابٍ تحمل معرّفًا — تُملأ والسياسةُ مشغّلة */
    private int $hold = 1;

    private int $invoice = 1;

    private int $agreement = 1;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        $this->shop = Business::create(['name' => 'متجر', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->owner = $this->staff('admin');
        $this->boutique = Boutique::create(['business_id' => $this->shop->id, 'name' => 'لمى', 'commission_rate' => 20, 'active' => true]);
    }

    private function staff(string $role, ?array $permissions = null, ?string $known = null): User
    {
        $user = User::create([
            'business_id' => $this->shop->id, 'name' => 'موظّف '.(++$this->n), 'email' => 'door-'.$this->n.'@abaadapp.om',
            'password' => bcrypt('x'), 'role' => $role, 'status' => 'نشط', 'permissions' => $permissions,
        ]);
        $user->forceFill(['permissions_known' => $known])->save();

        return $user->fresh();
    }

    /** موظّفون قائمون بكلّ دورٍ وبكلّ قسمٍ يُعطى — كما يكونون يومَ النشر */
    private function existing(): array
    {
        return array_merge(
            array_map(fn ($r) => $this->staff($r), ['manager', 'accountant', 'inventory', 'sales', 'cashier', 'delivery']),
            [$this->staff('accountant', Permissions::SECTIONS), $this->staff('manager', Permissions::SECTIONS), $this->staff('custom', ['products', 'expenses', 'finance', 'orders'])],
        );
    }

    private function knock(User $as, string $name): int
    {
        [$method] = self::CHAIN[$name];
        $params = match ($name) {
            'admin.boutiques.invoiceReview' => [],
            'admin.boutiques.sales.invoice' => ['invoice' => $this->invoice],
            'admin.boutiques.holds.pay', 'admin.boutiques.holds.release', 'admin.boutiques.holds.review' => ['id' => $this->boutique->id, 'hold' => $this->hold],
            'admin.customerInvoices.boutiquePieces' => ['id' => $this->invoice],
            'admin.boutiques.agreements.end' => ['id' => $this->boutique->id, 'agreement' => $this->agreement],
            default => ['id' => $this->boutique->id],
        };
        $url = route($name, $params);

        return ($method === 'GET' ? $this->actingAs($as)->getJson($url) : $this->actingAs($as)->postJson($url, ['why' => 'سبب كاف', 'method' => 'نقدي']))->getStatusCode();
    }

    public function test_the_chains_doors_are_exactly_these_each_with_its_policy_and_action(): void
    {
        $doors = collect(Route::getRoutes()->getRoutes())->map(fn ($r) => $r->getName())->filter(fn ($n) => is_string($n)
            && (str_starts_with($n, 'admin.boutiques.') || str_starts_with($n, 'admin.customerInvoices.boutique')))
            ->reject(fn ($n) => in_array($n, self::MAIN, true))->sort()->values()->all();
        $listed = array_keys(self::CHAIN);
        sort($listed);
        $this->assertSame($listed, $doors, 'بابٌ جديدٌ للسلسلة بلا سياسةٍ وفعلٍ مكتوبين هنا');

        foreach (self::CHAIN as [, $action]) {
            $this->assertSame(['admin'], Permissions::ACTION_ROLES[$action], $action);
            $this->assertArrayNotHasKey($action, Permissions::INHERITED_FROM_SECTIONS, $action);
            $this->assertNotContains($action, array_merge(...array_values(Permissions::LEGACY_SECTION_ACTIONS)), $action);
        }
    }

    public function test_with_every_policy_off_no_one_reaches_a_door_and_the_page_draws_none_of_them(): void
    {
        // صاحبُ الفعل — المالكُ ومن سُمّي له — لا يجد بابًا (٤٠٤)
        foreach ([$this->owner, $this->holder()] as $who) {
            foreach (array_keys(self::CHAIN) as $name) {
                $this->assertSame(404, $this->knock($who, $name), "{$name}: بابٌ يُفتح والسياسةُ مطفأة ({$who->role})");
            }
        }
        // ومن لا يملك الفعلَ يُردّ أوّلًا (٤٠٣) — كسائر أبواب القسم في main، ولا يُعرف منه أنّ السياسةَ مطفأة
        foreach ($this->existing() as $user) {
            foreach (array_keys(self::CHAIN) as $name) {
                $this->assertSame(403, $this->knock($user, $name), "{$name}: موظّفٌ قائمٌ بلا الفعل ({$user->role})");
            }
        }

        // وصفحةُ البوتيك كما في main: لا لوحةَ حركاتٍ ولا معلّقٍ ولا مالَ فواتير
        foreach (array_merge([$this->owner], $this->existing()) as $user) {
            $response = $this->actingAs($user)->get(route('admin.boutiques.show', $this->boutique->id));
            if ($response->getStatusCode() !== 200) {
                continue;
            }
            $props = $response->viewData('page')['props'];
            $this->assertSame([false, null, false], [(bool) ($props['canSeeMovements'] ?? false), $props['holds'] ?? null, (bool) ($props['invoice_dues'] ?? false)], $user->role);
        }
    }

    public function test_with_its_policy_on_a_door_is_the_owners_and_anyone_elses_only_by_name(): void
    {
        foreach (array_unique(array_column(self::CHAIN, 2)) as $key) {
            $this->policyOn((int) $this->shop->id, $key);
        }
        // صفوفٌ حقيقيّةٌ وراء الأبواب: فاتورةٌ لها بندُ بوتيك، ومعلّقٌ على ورقة — فالرفضُ رفضُ الباب لا غيابُ الصفّ
        $this->actingAs($this->owner);
        \App\Models\Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $ring = \App\Models\Product::create(['business_id' => $this->shop->id, 'name' => 'خاتم', 'price' => 10, 'cost' => 0, 'quantity' => 10, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $this->boutique->id]);
        $company = \App\Models\Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة', 'allow_credit_sales' => true]);
        $invoice = \App\Support\CustomerInvoices::issue(\App\Support\CustomerInvoices::create($this->shop->id, $company, [], [
            ['product_id' => $ring->id, 'description' => 'خاتم', 'quantity' => 1, 'unit_price' => 10],
        ], $this->owner->id), $this->owner->id);
        $this->invoice = (int) $invoice->id;
        $line = (int) \App\Models\BoutiqueInvoiceLine::where('customer_invoice_id', $invoice->id)->value('id');
        $this->assertGreaterThan(0, $line, 'الضابط: لا بندَ بوتيكٍ في الفاتورة');
        $sheet = \Illuminate\Support\Facades\DB::table('boutique_settlements')->insertGetId([
            'business_id' => $this->shop->id, 'boutique_id' => $this->boutique->id, 'number' => 'BQ-D-1', 'period' => now()->format('Y-m'),
            'covered_from' => now(), 'covered_to' => now(), 'gross' => 10, 'commission' => 2, 'net' => 8, 'lines_count' => 1,
            'kind' => \App\Models\BoutiqueSettlement::SETTLEMENT, 'issued_at' => now(), 'created_at' => now(), 'updated_at' => now(),
        ]);
        $this->hold = (int) \Illuminate\Support\Facades\DB::table('boutique_sheet_holds')->insertGetId([
            'business_id' => $this->shop->id, 'boutique_id' => $this->boutique->id, 'boutique_settlement_id' => $sheet, 'customer_invoice_id' => $invoice->id,
            'boutique_invoice_line_id' => $line, 'amount' => 8, 'why' => 'أُلغي التحصيل', 'live_key' => 'door-hold', 'opened_at' => now(), 'created_at' => now(), 'updated_at' => now(),
        ]);

        $this->agreement = (int) \Illuminate\Support\Facades\DB::table('boutique_price_agreements')->insertGetId([
            'business_id' => $this->shop->id, 'boutique_id' => $this->boutique->id, 'product_id' => $ring->id, 'price' => 8, 'starts_on' => now()->toDateString(),
            'reference' => 'د', 'created_at' => now(), 'updated_at' => now(),
        ]);

        foreach (self::CHAIN as $name => [, $action]) {
            $this->assertNotContains($this->knock($this->owner, $name), [403, 404], "{$name}: لم يصله صاحبُ النشاط");
            foreach ($this->existing() as $user) {
                $this->assertSame(403, $this->knock($user, $name), "{$name}: وصله موظّفٌ قائمٌ بقسمه ({$user->role})");
            }
            $named = $this->staff('custom', array_merge(self::SECTIONS_AND_MONEY, [$action]), Permissions::ACTIONS_VERSION);
            $this->assertNotContains($this->knock($named, $name), [403, 404], "{$name}: لم يُفتح لمن سُمّي له");
        }
    }

    /**
     * ‏أقسامُ المال وأفعالُه القائمة في main — يحملها صاحبُ الفعل الجديد ليُقاس الفعلُ وحده: سدادُ المعلّق
     * مالٌ يخرج (`BoutiqueAccess::pay`)، وكتابةُ الاتّفاق كإصدار الورقة، وتسجيلُ حال القطع كالإشعار الدائن.
     */
    private const SECTIONS_AND_MONEY = ['products', 'expenses', 'finance', 'orders', Permissions::INVOICE_PAY, Permissions::INVOICE_APPROVE, Permissions::CUSTOMER_CREDIT_NOTE, Permissions::BOUTIQUE_VIEW, Permissions::BOUTIQUE_DUES, Permissions::BOUTIQUE_PAY, Permissions::BOUTIQUE_SETTLE, Permissions::BOUTIQUE_RETURNS];

    /** من سُمّي لأفعال السلسلة كلِّها ومعها أقسامُ المال — موظّفٌ لا المالك */
    private function holder(): User
    {
        return $this->staff('custom', array_merge(self::SECTIONS_AND_MONEY, array_values(array_unique(array_column(self::CHAIN, 1)))), Permissions::ACTIONS_VERSION);
    }
}
