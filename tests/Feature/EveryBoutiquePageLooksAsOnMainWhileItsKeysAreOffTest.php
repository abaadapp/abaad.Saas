<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\BoutiqueInvoiceLine;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\Order;
use App\Models\Product;
use App\Models\RecipeItem;
use App\Models\Setting;
use App\Models\User;
use App\Support\AccountingPolicies;
use App\Support\BoutiquePolicy;
use App\Support\Boutiques;
use App\Support\BoutiqueSwitches;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Arr;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * ‏صفحاتُ البوتيك والفاتورة والماليّة كما في main حرفًا — والسياساتُ مطفأة (حالُ كلّ متجرٍ يومَ النشر).
 *
 * يُكتب ما تُرسله كلُّ صفحةٍ على main ‏0bfe60b6 بهذا الملفّ نفسِه (`PROPS_WRITE=1`)، على كلّ محرّك، في
 * `fixtures/boutique-pages-on-main.{sqlite,pgsql}.json`، ثمّ يُقارَن هنا بايتًا ببايت: متجرٌ بلا بوتيكات، ومتجرٌ يُؤوي
 * بوتيكًا باعه الصندوقُ وفاتورةُ عميلٍ بإشعارٍ يدويّ وورقةٌ سُدّدت. والمعرّفاتُ «#».
 *
 * فلا تُرسل السلسلةُ خاصّيّةً جديدةً — ولو فارغةً أو `false` — إلّا وسياستُها مشغّلة، أو على سجلٍّ يحمل أثرًا
 * كُتب وهي مشغّلة. وما تضيفه طلباتٌ أخرى في الشجرة يُقبل بقيمته المكتوبة هنا وحدها (`ELSEWHERE`).
 */
class EveryBoutiquePageLooksAsOnMainWhileItsKeysAreOffTest extends TestCase
{
    use RefreshDatabase;

    /** ما كتبه main على كلّ محرّك — SQLite تقرأ المنطقيَّ 1 وPostgreSQL true، فلكلٍّ ملفُّه بايتًا ببايت */
    private static function fixture(): string
    {
        return __DIR__.'/fixtures/boutique-pages-on-main.'.DB::getDriverName().'.json';
    }

    /** ما يشاركه Inertia كلَّ صفحة — يتغيّر بين تشغيلين أو لا يخصّ الصفحة */
    private const SHARED = ['auth', 'context', 'posCashier', 'reportPages', 'notifications', 'supportBadge', 'crmBadge', 'crmLeadsBadge', 'whatsappInboxBadge', 'flash', 'csrf', 'locale', 'dir', 'translations', 'errors', 'ziggy',
        // ختمُ التغيّر رقمٌ معتمٌ من الهيكل (`LiveStamp`) لا بيانات — كالـcsrf
        'liveStamp'];

    /**
     * ‏ما تضيفه طلباتٌ أخرى في الشجرة (لا السلسلة) — يُقبل إن وُجد، بقيمته هذه وحدها.
     *
     * @var array<string, array<string, mixed>>
     */
    private const ELSEWHERE = [
        // #307: الأفعالُ الثمانية على الشاشة — يرسلها main نفسُه لا السلسلة
        'host.boutiques' => ['canCreate' => true, 'canEdit' => true, 'canTerms' => true],
        'host.boutique' => ['canAttach' => true],
        'host.boutique_now' => ['canAttach' => true],
        // #285: فعلُ تسمية طلب الإشعار، وما في سطر الإشعار من اسم طلبه، وطلباتُ الفاتورة التي يُختار منها
        'host.invoice' => ['may.credit_note_link' => true, 'invoice.credit_notes.0.manual' => true, 'invoice.credit_notes.0.order' => null, 'invoice.link_orders' => [], 'whatsappSend' => ['available' => false, 'reason' => 'الإرسال الآلي للفواتير غير مفعّل بعد — شارك الرابط يدويًا.', 'last' => null]],
        'plain.invoice' => ['may.credit_note_link' => true, 'invoice.credit_notes.0.manual' => true, 'invoice.credit_notes.0.order' => null, 'invoice.link_orders' => [], 'whatsappSend' => ['available' => false, 'reason' => 'الإرسال الآلي للفواتير غير مفعّل بعد — شارك الرابط يدويًا.', 'last' => null]],
        'host.invoice_create' => ['may.credit_note_link' => true],
        'plain.invoice_create' => ['may.credit_note_link' => true],
        /*
         * الرواتبُ في المصاريف الشهرية (القسم 3 المعتمد لكلّ التجّار): ملخّصُ الشهر لمن يرى الرواتب —
         * ولا موظّفَ في هذا المشهد، فقيمُه أصفارٌ بالضبط. وأيُّ مبلغٍ غيرُها يُسقط الاختبار.
         */
        'host.expenses' => ['payrollSummary' => ['count' => 0, 'due' => 0.0, 'paid' => 0.0, 'remaining' => 0.0, 'open' => 0]] + self::EXPENSES_PERIOD,
        'plain.expenses' => ['payrollSummary' => ['count' => 0, 'due' => 0.0, 'paid' => 0.0, 'remaining' => 0.0, 'open' => 0]] + self::EXPENSES_PERIOD,
        /*
         * توحيدُ البطاقات والفترات (قرار المالك 2026-12-08) — يرسلها كلُّ متجرٍ لا السلسلة:
         * أنواعُ الفترة الجديدة، وحدُّ انتقال الافتراضيّ (منتصفُ الليل التالي)، وفترةُ الملخّص
         * الماليّ المشتركة، و«الرواتبُ محجوبة؟» لصاحب `payroll.view` (لا).
         */
        'host.finance_summary' => ['payrollHidden' => false, 'periodState' => self::SUMMARY_PERIOD],
        'plain.finance_summary' => ['payrollHidden' => false, 'periodState' => self::SUMMARY_PERIOD],
        'host.finance_dues' => ['payrollHidden' => false],
        'plain.finance_dues' => ['payrollHidden' => false],
    ];

    private const EXPENSES_PERIOD = [
        'period.capabilities.yesterday' => true, 'period.capabilities.previous_week' => true, 'period.capabilities.previous_year' => true,
        'period.live' => false, 'period.next_boundary' => '2027-03-03T00:00:00+04:00',
    ];

    private const SUMMARY_PERIOD = [
        'kind' => 'month', 'range' => 'month', 'label' => 'هذا الشهر (2027-03-01 — 2027-03-02)', 'params' => ['range' => 'month'],
        'from' => '2027-03-01', 'to' => '2027-03-02', 'live' => true, 'next_boundary' => '2027-04-01T00:00:00+04:00',
        'capabilities' => [
            'presets' => ['today', 'week', 'month', 'year', 'all'], 'yesterday' => true, 'previous_week' => true, 'previous_month' => true,
            'previous_year' => true, 'month' => true, 'month_range' => true, 'year' => true, 'custom' => true, 'all' => true,
        ],
        'years' => [2027],
    ];

    private Business $shop;

    private Business $plainShop;

    private User $owner;

    private User $plainOwner;

    private Boutique $lama;

    private Customer $company;

    private Product $ring;

    private Product $vase;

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

        [$this->plainShop, $this->plainOwner] = $this->shop('متجر بلا بوتيكات', false, 'plain');
        [$this->shop, $this->owner] = $this->shop('متجر البوتيك', true, 'host');
        $this->lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'لمى', 'commission_rate' => 20, 'active' => true]);
        $this->ring = $this->product($this->shop, 'خاتم', 12, $this->lama);
        $this->vase = $this->product($this->shop, 'مزهرية', 10);
        $bundle = $this->product($this->shop, 'باقة', 40);
        RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $bundle->id, 'component_product_id' => $this->ring->id, 'quantity' => 1, 'wastage_percent' => 0]);
        $this->company = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة', 'phone' => '92224455', 'allow_credit_sales' => true]);

        // الصندوق: الخاتمُ وحده، والباقةُ بقطعته
        $this->actingAs($this->owner);
        foreach ([[$this->ring, 2], [$bundle, 1], [$this->vase, 1]] as $n => [$p, $q]) {
            $this->postJson('/pos/checkout', ['items' => [['id' => $p->id, 'name' => $p->name, 'qty' => $q, 'price' => (float) $p->price]], 'payment_method' => 'نقدي', 'client_uuid' => 'props-'.$n])->assertOk();
        }
    }

    protected function tearDown(): void
    {
        if (class_exists(AccountingPolicies::class) && method_exists(AccountingPolicies::class, 'fake')) {
            AccountingPolicies::fake(null);
        }
        Carbon::setTestNow();
        parent::tearDown();
    }

    /** @return array{Business, User} */
    private function shop(string $name, bool $boutiques, string $tag): array
    {
        $shop = Business::create(['name' => $name, 'type' => 'محل ورد', 'status' => 'نشط', 'boutiques_enabled' => $boutiques, 'boutique_components_enabled' => $boutiques]);
        Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Setting::create(['business_id' => $shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        Ledger::seedChart($shop->id);
        Branch::create(['business_id' => $shop->id, 'name' => 'الرئيسي']);
        $owner = User::create(['business_id' => $shop->id, 'name' => 'المالك', 'email' => "{$tag}@pages.om", 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);

        return [$shop, $owner];
    }

    private function product(Business $shop, string $name, float $price, ?Boutique $of = null): Product
    {
        return Product::create(['business_id' => $shop->id, 'name' => $name, 'price' => $price, 'cost' => $of ? 0 : 1, 'quantity' => 1000, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $of?->id]);
    }

    /**
     * فاتورةُ عميلٍ بصنف البوتيك ومزهرية، يُحصَّل بعضُها ويُكتب عليها إشعارٌ يدويّ.
     *
     * و`$boutiqueOnly`: فاتورةٌ كلُّها صنفُ بوتيكٍ حمل أثرَه — لا بقيةَ فيها لبندٍ عاديّ، فخصمُ المبلغ وحده يُردّ ولا يُكتب
     * (قرار المالك 2026-12-09، الخيار «ب» — `BoutiqueAmountCap`). وما عداها يمرّ بلا خطأ كما كان.
     */
    private function invoice(Business $shop, User $owner, Customer $customer, array $lines, bool $boutiqueOnly = false): CustomerInvoice
    {
        $this->actingAs($owner);
        $invoice = CustomerInvoices::issue(CustomerInvoices::create($shop->id, $customer, [], array_map(fn ($l) => [
            'product_id' => $l[0]->id, 'description' => $l[0]->name, 'quantity' => $l[1], 'unit_price' => (float) $l[0]->price,
        ], $lines), $owner->id), $owner->id)->fresh();
        CustomerPayments::record($shop->id, $customer, 10, ['method' => 'نقدي'], [$invoice->id => 10], $owner->id);
        $notes = CustomerCreditNote::count();
        $sent = $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', [
            'amount' => 2, 'tax_amount' => 0, 'reason' => 'خصم', 'basis' => 'discount', 'token' => 'props-note-'.$invoice->id,
        ]);
        if ($boutiqueOnly) {
            $sent->assertSessionHasErrors();
            $this->assertSame($notes, CustomerCreditNote::count(), 'كُتب خصمٌ بمبلغٍ وحده على فاتورةٍ كلُّها قطعُ بوتيك');
        } else {
            $sent->assertSessionHasNoErrors();
        }

        return $invoice->fresh();
    }

    /** المشهدُ كلُّه: الفاتورتان والورقةُ وسدادُها — ثمّ ما تُرسله كلُّ صفحة */
    private function scene(): array
    {
        $boutiqueInvoice = $this->invoice($this->shop, $this->owner, $this->company, [[$this->ring, 1], [$this->vase, 1]]);
        $plainCustomer = Customer::create(['language' => 'ar', 'business_id' => $this->plainShop->id, 'name' => 'فندق', 'phone' => '92224466', 'allow_credit_sales' => true]);
        $plainVase = $this->product($this->plainShop, 'مزهرية', 10);
        $plainInvoice = $this->invoice($this->plainShop, $this->plainOwner, $plainCustomer, [[$plainVase, 2]]);

        Carbon::setTestNow('2027-03-02 10:00:00');
        $this->actingAs($this->owner);
        $sheet = Boutiques::settle($this->shop->fresh(), $this->lama, '2027-02');
        $this->post("/admin/expenses/{$sheet->expense_id}/paid", ['method' => 'نقدي'])->assertSessionHasNoErrors();

        return $this->pages($boutiqueInvoice, $plainInvoice);
    }

    private function pages(CustomerInvoice $boutiqueInvoice, CustomerInvoice $plainInvoice): array
    {
        // صفحةُ Inertia بخصائصها، أو جسمُ JSON كما هو
        $inertia = function (User $as, string $url) {
            $r = $this->actingAs($as)->get($url)->assertOk();

            return str_contains((string) $r->headers->get('Content-Type'), 'json') ? $r->json() : array_diff_key($r->viewData('page')['props'], array_flip(self::SHARED));
        };
        $json = fn (User $as, string $url) => $this->actingAs($as)->getJson($url)->assertOk()->json();
        $order = Order::where('business_id', $this->shop->id)->orderBy('id')->firstOrFail();

        $pages = [];
        foreach (['host' => [$this->owner, $boutiqueInvoice], 'plain' => [$this->plainOwner, $plainInvoice]] as $who => [$as, $invoice]) {
            $pages[$who.'.invoice'] = $inertia($as, route('admin.customerInvoices.show', $invoice->id));
            $pages[$who.'.invoice_create'] = $inertia($as, route('admin.customerInvoices.create'));
            $pages[$who.'.finance_summary'] = $inertia($as, route('admin.finance.summary'));
            $pages[$who.'.finance_dues'] = $inertia($as, route('admin.finance.dues'));
            $pages[$who.'.expenses'] = $inertia($as, route('admin.expenses.index'));
        }
        $pages['host.boutiques'] = $inertia($this->owner, route('admin.boutiques.index'));
        $pages['host.boutique'] = $inertia($this->owner, route('admin.boutiques.show', ['id' => $this->lama->id, 'period' => '2027-02']));
        $pages['host.boutique_now'] = $inertia($this->owner, route('admin.boutiques.show', ['id' => $this->lama->id, 'period' => '2027-03']));
        $pages['host.sales'] = $inertia($this->owner, route('admin.boutiques.sales', ['period' => '2027-02']));
        $pages['host.sales_summary'] = $json($this->owner, route('admin.boutiques.sales.summary', ['period' => '2027-02']));
        $pages['host.sales_order'] = $json($this->owner, route('admin.boutiques.sales.order', $order->id));

        return self::plain($pages);
    }

    /** الأرقامُ التعريفيّة «#» — في المفاتيح المسمّاة بها، وفي مقاطع الروابط؛ ورمزُ مشاركة الفاتورة عشوائيّ */
    private static function plain(array $seen): array
    {
        $json = (string) json_encode($seen, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRESERVE_ZERO_FRACTION);
        $json = (string) preg_replace('/"(id|[a-z_]+_id|[a-z]+Id)":\d+/', '"$1":"#"', $json);
        $json = (string) preg_replace('~(?<=/)\d+(?=[/?"\'#&\s<)\\\\]|$)~', '#', $json);
        $json = (string) preg_replace('~/i/[A-Za-z0-9]+~', '/i/#', $json);
        $json = (string) preg_replace('~"key":"([a-z_]+):\d+"~', '"key":"$1:#"', $json);
        // ورمزُ النموذج (uuid) يُولَّد لكلّ فتحة — على main كما هنا
        $json = (string) preg_replace('~"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}"~', '"#uuid"', $json);

        $plain = json_decode($json, true);
        // وقيمةُ خيار البوتيك في مرشِّح المبيعات معرّفُه — يتقدّم عدّادُه على PostgreSQL بين حالتين في عمليّةٍ واحدة
        foreach ($plain as $page => $props) {
            if (is_array($props) && isset($props['boutiqueOptions']) && is_array($props['boutiqueOptions'])) {
                $plain[$page]['boutiqueOptions'] = array_map(fn (array $o) => array_replace($o, ['value' => '#']), $props['boutiqueOptions']);
            }
        }

        return $plain;
    }

    /** ما تضيفه طلباتٌ أخرى يُقبل بقيمته وحدها ثمّ يُرفع — وما سواه يُقارَن بـ main */
    private function withoutElsewhere(array $pages): array
    {
        foreach (self::ELSEWHERE as $page => $paths) {
            foreach ($paths as $path => $value) {
                if (isset($pages[$page]) && Arr::has($pages[$page], $path)) {
                    $this->assertSame($value, Arr::get($pages[$page], $path), "{$page}.{$path} ليس ما يكتبه الطلبُ الذي يضيفه");
                    Arr::forget($pages[$page], $path);
                }
            }
        }

        return $pages;
    }

    private function assertMain(array $seen, string $why): void
    {
        $main = json_decode((string) file_get_contents(self::fixture()), true);
        if (($out = getenv('PROPS_DUMP')) !== false && $out !== '') {
            file_put_contents($out, json_encode($seen, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRESERVE_ZERO_FRACTION | JSON_PRETTY_PRINT)."\n");
        }
        $seen = $this->withoutElsewhere($seen);
        $this->assertSame(array_keys($main), array_keys($seen));
        foreach ($main as $page => $props) {
            $this->assertSame($props, $seen[$page], "{$page}: ليست كما في main ({$why})");
        }
    }

    public function test_with_every_key_off_every_boutique_page_is_mains(): void
    {
        $seen = $this->scene();

        if (getenv('PROPS_WRITE') === '1') {
            file_put_contents(self::fixture(), json_encode($seen, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRESERVE_ZERO_FRACTION | JSON_PRETTY_PRINT)."\n");
            $this->markTestIncomplete('كُتب ملفُّ main — يُكتب على main وحده');
        }

        $this->assertMain($seen, 'المفاتيحُ مطفأة');
    }

    /* ═══════════ تشغيلٌ ثمّ إطفاء ═══════════ */

    /** كما يكتبها بابُها — والسجلُّ الحقيقيُّ متاحًا (`TurnsAccountingPoliciesOn`، بلا اعتمادٍ عليه هنا: الملفُّ يُشغَّل على main) */
    private function policy(int $businessId, string $key, bool $on): void
    {
        $policies = AccountingPolicies::class;
        $policies::fake(array_map(fn (array $e) => ['available' => true] + $e, $policies::REGISTRY));
        $name = $policies::PREFIX.$key;
        DB::table('settings')->where('business_id', $businessId)->where('key', $name)->delete();
        if ($on) {
            DB::table('settings')->insert(['business_id' => $businessId, 'key' => $name, 'value' => now()->startOfSecond()->format('Y-m-d\TH:i:sP'), 'created_at' => now(), 'updated_at' => now()]);
        }
    }

    /** مشغّلةٌ ثمّ مطفأةٌ ولم يُكتب بها شيء: الصفحاتُ كما في main حرفًا */
    public function test_keys_turned_on_then_off_with_no_trace_leave_every_page_as_mains(): void
    {
        foreach ([$this->shop, $this->plainShop] as $shop) {
            foreach (array_keys(AccountingPolicies::REGISTRY) as $key) {
                $this->policy((int) $shop->id, $key, true);
                $this->policy((int) $shop->id, $key, false);
            }
        }

        $this->assertMain($this->scene(), 'شُغّلت ثمّ أُطفئت بلا أثر');
    }

    /**
     * ‏ولا متجرَ يمسّ متجرًا: متجرٌ ثالثٌ مفاتيحُه كلُّها مشغّلةٌ وفيه نشاطٌ حقيقيّ — بيعٌ وفاتورةٌ تُستحقّ وتُحصَّل،
     * وورقةٌ ثمّ إلغاءُ تحصيلٍ يُعلَّق، وسدادٌ، واتّفاقُ سعرٍ إن وُجد بابُه — والمتجران المطفأان كما في main حرفًا.
     */
    public function test_another_shop_with_every_key_on_and_real_activity_changes_nothing_here(): void
    {
        [$other, $otherOwner] = $this->shop('متجر مجاور', true, 'other');
        foreach (array_keys(AccountingPolicies::REGISTRY) as $key) {
            $this->policy((int) $other->id, $key, true);
        }
        $boutique = Boutique::create(['business_id' => $other->id, 'name' => 'سارة', 'commission_rate' => 15, 'active' => true]);
        $piece = $this->product($other, 'سوار', 9, $boutique);
        $bundle = $this->product($other, 'باقة', 30);
        RecipeItem::create(['business_id' => $other->id, 'product_id' => $bundle->id, 'component_product_id' => $piece->id, 'quantity' => 1, 'wastage_percent' => 0]);
        if (class_exists(BoutiquePolicy::class) && method_exists(BoutiquePolicy::class, 'record')) {
            BoutiquePolicy::record((int) $other->id, $boutique, ['product_id' => $piece->id, 'price' => 8, 'starts_on' => '2027-02-01', 'ends_on' => null, 'reference' => 'اتفاق'], $otherOwner->id);
        }
        $this->actingAs($otherOwner);
        foreach ([[$piece, 2], [$bundle, 1]] as $n => [$p, $q]) {
            $this->postJson('/pos/checkout', ['items' => [['id' => $p->id, 'name' => $p->name, 'qty' => $q, 'price' => (float) $p->price]], 'payment_method' => 'نقدي', 'client_uuid' => 'other-'.$n])->assertOk();
        }
        $customer = Customer::create(['language' => 'ar', 'business_id' => $other->id, 'name' => 'زبون', 'phone' => '92224477', 'allow_credit_sales' => true]);
        $invoice = CustomerInvoices::issue(CustomerInvoices::create($other->id, $customer, [], [
            ['product_id' => $piece->id, 'description' => 'سوار', 'quantity' => 1, 'unit_price' => 9],
            ['product_id' => $bundle->id, 'description' => 'باقة', 'quantity' => 1, 'unit_price' => 30],
        ], $otherOwner->id), $otherOwner->id)->fresh();
        $payment = CustomerPayments::record($other->id, $customer, (float) $invoice->outstanding(), ['method' => 'نقدي'], [$invoice->id => (float) $invoice->outstanding()], $otherOwner->id);
        Carbon::setTestNow('2027-03-01 09:00:00');
        $sheet = Boutiques::settle($other->fresh(), $boutique, '2027-02');
        CustomerPayments::cancel($payment->fresh(), 'ارتدّ', $otherOwner->id);
        $this->post("/admin/expenses/{$sheet->expense_id}/paid", ['method' => 'نقدي']);
        Carbon::setTestNow('2027-02-10 10:00:00');

        $this->assertMain($this->scene(), 'ومتجرٌ مجاورٌ مفاتيحُه مشغّلة');
    }

    /** وما كُتب والسياسةُ مشغّلة يبقى يُقرأ بعد إطفائها — على سجلّه هو، لا على غيره */
    public function test_an_invoice_written_while_its_key_was_on_keeps_showing_its_trace_after_it_is_off(): void
    {
        $this->policy((int) $this->shop->id, BoutiqueSwitches::INVOICE_DUES, true);
        $traced = $this->invoice($this->shop, $this->owner, $this->company, [[$this->ring, 1]], boutiqueOnly: true);
        $this->assertGreaterThan(0, BoutiqueInvoiceLine::where('customer_invoice_id', $traced->id)->count(), 'الضابط: لا أثر');
        $this->policy((int) $this->shop->id, BoutiqueSwitches::INVOICE_DUES, false);

        $page = $this->actingAs($this->owner)->get(route('admin.customerInvoices.show', $traced->id))->assertOk()->viewData('page')['props'];
        $this->assertArrayHasKey('boutiqueShares', $page, 'أثرُ ما كُتب وهي مشغّلة غاب بعد إطفائها');
        $this->assertNotSame([], $page['boutiqueShares']);
        $this->assertArrayHasKey('boutiquePieces', $page);

        // وفاتورةٌ صدرت بعد الإطفاء في المتجر نفسِه بلا أثر: كما في main
        $plain = $this->invoice($this->shop, $this->owner, $this->company, [[$this->vase, 1]]);
        $after = $this->actingAs($this->owner)->get(route('admin.customerInvoices.show', $plain->id))->assertOk()->viewData('page')['props'];
        $this->assertArrayNotHasKey('boutiqueShares', $after);
        $this->assertArrayNotHasKey('boutiquePieces', $after);
    }
}
