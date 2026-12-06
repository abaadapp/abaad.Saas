<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\BoutiqueReturn;
use App\Models\BoutiqueReturnNetting;
use App\Models\BoutiqueSettlement;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\CustomerInvoiceItem;
use App\Models\Order;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\AccountingPolicies;
use App\Support\BoutiquePartialReturns;
use App\Support\Boutiques;
use App\Support\CustomerInvoiceEdits;
use App\Support\CustomerInvoices;
use App\Support\InvoiceLoyalty;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * إرجاعُ قطعة البوتيك يتبع مفاتيحَه الثلاثة — كلَّ تركيبةٍ من الثماني (التصميم «أ»، الموجزان T وU).
 *
 * ═══ المفاتيح ═══
 *
 *   - `loyalty_return_rules` (#292): الإرجاعُ بالبنود نفسُه — يمرّ به إرجاعُ القطعة.
 *   - `boutique_partial_returns` (#304): إرجاعُ قطعة البوتيك من طلبٍ مفوتَر بحالها.
 *   - `boutique_return_netting` (#304): خصمُ قطعةٍ لم تحملها ورقةٌ بعد من ورقتها القادمة.
 *
 * كلٌّ مطفأٌ لكلّ متجرٍ وغيرُ متاحٍ كما يُشحن، ولا يشغّل أحدُها غيرَه ولا يُطفئه.
 *
 * والتبعيّةُ (`depends_on`) شرطٌ يُسأل في الخادم منذ قرار المالك 2026-12-01: القطعةُ لا تُشغَّل
 * قبل الإرجاع بالبنود، والخصمُ لا يُشغَّل قبل القطعة، والأساسُ لا يُطفأ تحتهما. فالتركيبةُ
 * التي يردّها البابُ — سياسةٌ مشغّلةٌ وأساسُها مطفأ — لا تقع إلّا بإيقاف المنصّة لأساسها، فهكذا
 * تُبلغ هنا؛ وردُّ الباب لها بالعربيّة والإنجليزيّة مثبتٌ في اختبارٍ وحده. وإطفاءُ الأساس بعد أن
 * كتبت سياساتُه لا يُضيع حقًّا ولا يوقف ما بعدها: الخصمُ المكتوب يُطرح في الورقة التالية.
 *
 * فلكلّ تركيبة: ما تعرضه الشاشة، وما يقوله الخادمُ بالعربيّة والإنجليزيّة، وأنّ الردَّ لا يكتب في أيّ
 * جدولٍ شيئًا — والقبولُ يكتب مرّةً واحدة، وإعادةُ النموذج نفسِه لا تكتب ثانية. والمطفأُ كلُّه هو
 * main: لا شاشةَ جديدة، والردُّ ردُّ #292 كما كان.
 */
class ABoutiquePieceReturnFollowsItsThreeKeysTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private Branch $branch;

    private User $owner;

    private Customer $hotel;

    private Boutique $lama;

    private Product $bag;

    private Product $rose;

    private int $n = 0;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');

        $this->shop = Business::create([
            'name' => 'متجر المفاتيح الثلاثة', 'type' => 'محل ورد', 'status' => 'نشط',
            'boutiques_enabled' => true, 'boutique_components_enabled' => true,
        ]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        foreach (['vat_enabled' => '0', 'pay_credit' => '1'] as $k => $v) {
            Setting::create(['business_id' => $this->shop->id, 'key' => $k, 'value' => $v]);
        }
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'three-keys@abaad.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->hotel = Customer::create(['business_id' => $this->shop->id, 'name' => 'فندق', 'phone' => '92111131', 'language' => 'ar', 'allow_credit_sales' => true]);
        $this->actingAs($this->owner);

        $this->lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 20, 'active' => true]);
        $this->bag = $this->product('حقيبة لمى', 50, $this->lama->id);
        $this->rose = $this->product('ورد', 10, null);

        // الثلاثةُ متاحةٌ كما بعد اعتماد المحاسب — ولا صفَّ لأيٍّ منها: مطفأةٌ كما يومَ النشر
        $registry = AccountingPolicies::registry();
        foreach ([InvoiceLoyalty::RETURN_RULES, BoutiquePartialReturns::POLICY, BoutiquePartialReturns::NETTING] as $key) {
            $registry[$key]['available'] = true;
        }
        AccountingPolicies::fake($registry);
    }

    protected function tearDown(): void
    {
        AccountingPolicies::fake(null);
        Carbon::setTestNow();
        parent::tearDown();
    }

    /* ═══ أدوات ═══ */

    private function product(string $name, float $price, ?int $boutique): Product
    {
        $p = Product::create([
            'business_id' => $this->shop->id, 'name' => $name, 'price' => $price, 'cost' => 1,
            'quantity' => 50, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $boutique,
        ]);
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->branch->id, 'product_id' => $p->id, 'quantity' => 50]);

        return $p;
    }

    /** المفاتيحُ الثلاثة — كلُّ أساسٍ قبل ما يعتمد عليه */
    private const KEYS = [InvoiceLoyalty::RETURN_RULES, BoutiquePartialReturns::POLICY, BoutiquePartialReturns::NETTING];

    /**
     * صاحبُ النشاط يشغّل ما يشغّله ويُطفئ الباقي — كلٌّ وحده، من بابه الواحد: يُطفئ ما يعتمد على
     * غيره أوّلًا، ويشغّل الأساسَ أوّلًا. وما لا يقبله البابُ — سياسةٌ وأساسُها مطفأ — لا يقع إلّا
     * بإيقاف المنصّة لذلك الأساس، فيُبلغ هكذا.
     */
    private function keys(bool $rules, bool $returns, bool $netting): void
    {
        $want = array_combine(self::KEYS, [$rules, $returns, $netting]);
        // ما يحمله البابُ: كلُّ أساسٍ مشغّلٌ ما دام شيءٌ يعتمد عليه مطلوبًا
        $door = array_combine(self::KEYS, [$rules || $returns || $netting, $returns || $netting, $netting]);

        DB::table('settings')->whereNull('business_id')->whereIn('key', array_map(fn (string $k) => AccountingPolicies::KILL_PREFIX.$k, self::KEYS))->delete();
        foreach (array_reverse(self::KEYS) as $key) {
            if (! $door[$key]) {
                AccountingPolicies::set($this->shop->id, $key, false, $this->owner, true);
            }
        }
        foreach (self::KEYS as $key) {
            if ($door[$key]) {
                AccountingPolicies::set($this->shop->id, $key, true, $this->owner, true);
            }
        }
        foreach (self::KEYS as $key) {
            if ($door[$key] && ! $want[$key]) {
                DB::table('settings')->insert(['business_id' => null, 'key' => AccountingPolicies::KILL_PREFIX.$key, 'value' => '0', 'created_at' => now(), 'updated_at' => now()]);
            }
        }

        $this->assertSame([$rules, $returns, $netting], [
            AccountingPolicies::on($this->shop->id, InvoiceLoyalty::RETURN_RULES),
            AccountingPolicies::on($this->shop->id, BoutiquePartialReturns::POLICY),
            AccountingPolicies::on($this->shop->id, BoutiquePartialReturns::NETTING),
        ], 'شغّل مفتاحٌ مفتاحًا آخر');
    }

    /** بيعٌ آجلٌ للفندق من الصندوق — ثمّ فاتورةُ عميلٍ صادرةٌ عنه */
    private function billed(): CustomerInvoice
    {
        $this->withSession(['current_branch' => $this->branch->id])->postJson('/pos/checkout', [
            'items' => [
                ['id' => $this->bag->id, 'name' => $this->bag->name, 'qty' => 2, 'price' => 50.0],
                ['id' => $this->rose->id, 'name' => $this->rose->name, 'qty' => 2, 'price' => 10.0],
            ],
            'payment_method' => 'نقدي', 'credit' => true, 'paid_now' => 0, 'customer_id' => $this->hotel->id, 'client_uuid' => uniqid('k', true),
        ])->assertOk();
        $order = Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();

        return CustomerInvoices::issue(CustomerInvoices::fromOrder($order, [], $this->owner->id), $this->owner->id)->fresh();
    }

    private function bagKey(CustomerInvoice $invoice): string
    {
        return (string) collect(CustomerInvoiceEdits::state($invoice->fresh())['lines'])
            ->first(fn ($l) => str_starts_with((string) $l['description'], 'حقيبة') && $l['parent_key'] === null)['key'];
    }

    private function giveBack(CustomerInvoice $invoice, string $token)
    {
        return $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', [
            'reason' => 'أعاد الفندق حقيبة', 'basis' => CustomerCreditNote::RETURN, 'token' => $token,
            'lines' => [['key' => $this->bagKey($invoice), 'quantity' => 1, 'pieces' => [['due' => null, 'back' => 1]]]],
        ]);
    }

    /** عددُ صفوف كلّ جدولٍ في القاعدة، ومخزونُ الأصناف — فالردُّ لا يكتب في أيٍّ منها شيئًا */
    private function everyTable(): array
    {
        $counts = [];
        foreach (Schema::getTables() as $t) {
            $name = (string) $t['name'];
            if ($name === 'migrations' || str_starts_with($name, 'sqlite_')) {
                continue;
            }
            $counts[$name] = DB::table($name)->count();
        }
        ksort($counts);

        return $counts + [
            'stock' => (float) BranchStock::where('business_id', $this->shop->id)->sum('quantity'),
            'product_quantity' => (float) Product::where('business_id', $this->shop->id)->sum('quantity'),
        ];
    }

    /** ما تعرضه شاشةُ الفاتورة: أيُعرض الإرجاعُ بالبنود، وما تقوله عن بند الحقيبة */
    private function screen(CustomerInvoice $invoice): array
    {
        $props = $this->get(route('admin.customerInvoices.show', $invoice->id))->assertOk()->viewData('page')['props'];
        $lines = $props['invoice']['return_lines'] ?? null;

        return [
            'offered' => $lines !== null,
            'bag' => $lines === null ? null : collect($lines)->first(fn ($l) => str_starts_with((string) $l['description'], 'حقيبة'))['refused'],
        ];
    }

    private function partsOff(): string
    {
        return __('«:d» فيه قطعة بوتيك من طلب — لا تُرجَع بإشعار: الإشعار لا يسأل أعادت القطعة إلى الرف، ولا يعكس مستحق صاحبها. أرجِعها بإلغاء طلبها فيُسأل عن كل قطعة.', ['d' => 'حقيبة لمى']);
    }

    private function nettingOff(): string
    {
        return __('«:d» قطعة بوتيك لم تحملها ورقة تسوية بعد — وخصم مرتجعها من ورقتها القادمة سياسة محاسبية مطفأة لهذا المتجر، فلا تُرجَع بإشعار الآن. أرجِعها بإلغاء طلبها، أو بعد صدور ورقتها.', ['d' => 'حقيبة لمى']);
    }

    private function rulesOffForPieces(): string
    {
        return __('قطع البوتيك في هذه الفاتورة تُرجَع بالبنود، والإرجاع بالبنود سياسة «إرجاع البضاعة بالبنود وأثره في نقاط الولاء» وهي مطفأة لهذا المتجر. شغّلها من «الإعدادات ← السياسات المحاسبية» إن اعتُمدت، أو أرجِع القطعة بإلغاء طلبها.');
    }

    private function rulesOff(): string
    {
        return __('الإرجاع بالبنود وأثره في النقاط مطفأ لهذا المتجر — سياسة محاسبية تنتظر اعتماد المحاسب. أصدر الإشعار بمبلغه كما كان.');
    }

    /* ═══ التركيباتُ الثماني ═══ */

    /** @return array<string, array{bool, bool, bool}> */
    public static function combinations(): array
    {
        $all = [];
        foreach ([false, true] as $rules) {
            foreach ([false, true] as $returns) {
                foreach ([false, true] as $netting) {
                    $all[sprintf('rules=%d returns=%d netting=%d', $rules, $returns, $netting)] = [$rules, $returns, $netting];
                }
            }
        }

        return $all;
    }

    #[DataProvider('combinations')]
    public function test_a_piece_before_its_sheet_under_each_combination(bool $rules, bool $returns, bool $netting): void
    {
        $invoice = $this->billed();
        $this->keys($rules, $returns, $netting);

        $works = $rules && $returns && $netting;
        $why = match (true) {
            $works => null,
            ! $rules => $returns ? $this->rulesOffForPieces() : $this->rulesOff(),
            ! $returns => $this->partsOff(),
            default => $this->nettingOff(),
        };

        // الشاشة: لا تعرض الإرجاعَ بالبنود لقطع البوتيك إلّا والقاعدتان مشغّلتان — وتقول سببَ ردّ القطعة قبل أن يُطلب
        $this->assertSame(['offered' => $rules && $returns, 'bag' => $rules && $returns ? ($netting ? null : $this->nettingOff()) : null], $this->screen($invoice));

        $before = $this->everyTable();
        $response = $this->giveBack($invoice, 'k-once');

        if (! $works) {
            $response->assertSessionHasErrors('lines');
            $this->assertSame($why, session('errors')->first('lines'));
            $this->assertSame($before, $this->everyTable(), 'كتب ردٌّ شيئًا');

            return;
        }

        $response->assertSessionHasNoErrors();
        $note = CustomerCreditNote::sole();
        $row = BoutiqueReturnNetting::sole();
        $this->assertSame([1, 50.0, BoutiqueReturnNetting::NETTING, null, (int) $note->id], [(int) $row->quantity, (float) $row->gross, $row->status, $row->boutique_settlement_id, (int) $row->customer_credit_note_id]);
        $this->assertSame(0, BoutiqueReturn::count());
        // خمسون على الرفّ، بيعت اثنتان، وعادت السليمةُ مرّةً
        $this->assertSame(49, (int) BranchStock::where('product_id', $this->bag->id)->value('quantity'), 'لم تعد السليمةُ إلى الرفّ مرّةً');

        // والسياسةُ محفوظةٌ على البند كما قُرئت — لا تُقرأ ثانية
        $saved = collect($note->items)->first(fn ($i) => isset($i['boutique']))['boutique_policy'];
        $this->assertSame(AccountingPolicies::snapshot($this->shop->id, [BoutiquePartialReturns::POLICY, BoutiquePartialReturns::NETTING]), $saved);

        // وصفُّ الخصم مالٌ للبوتيك: لا يُحذف من أيّ باب (`KeepsBoutiqueHistory`)
        $this->assertThrows(fn () => $row->delete());
        $this->assertSame(1, BoutiqueReturnNetting::count());

        // وإعادةُ النموذج نفسِه لا تكتب ثانية
        $after = $this->everyTable();
        $this->giveBack($invoice, 'k-once');
        $this->assertSame($after, $this->everyTable(), 'كتبت إعادةُ النموذج نفسِه شيئًا');

        // وما يحمله كشفُ الشهر: حقيبةٌ واحدة بأربعين — والثانيةُ خُصمت قبل الورقة
        $this->assertSame([1.0, 50.0, 40.0], [Boutiques::statement($this->shop->id, $this->lama->id, '2027-02')['quantity'], Boutiques::statement($this->shop->id, $this->lama->id, '2027-02')['gross'], Boutiques::statement($this->shop->id, $this->lama->id, '2027-02')['net']]);
    }

    /* ═══ ما بعد التشغيل ═══ */

    public function test_turning_the_netting_off_after_it_wrote_recalculates_nothing(): void
    {
        $invoice = $this->billed();
        $this->keys(true, true, true);
        $this->giveBack($invoice, 'k-1')->assertSessionHasNoErrors();
        $statement = Boutiques::statement($this->shop->id, $this->lama->id, '2027-02');
        $rows = BoutiqueReturnNetting::orderBy('id')->get()->toArray();

        // الإطفاءُ يمنع الجديدَ وحده: ما كُتب باقٍ كما كُتب، والكشفُ يطرحه كما طرحه
        $this->keys(true, true, false);
        $this->assertSame($rows, BoutiqueReturnNetting::orderBy('id')->get()->toArray());
        $this->assertSame($statement, Boutiques::statement($this->shop->id, $this->lama->id, '2027-02'));
        $this->giveBack($invoice, 'k-2')->assertSessionHasErrors('lines');
        $this->assertSame($this->nettingOff(), session('errors')->first('lines'));

        // وإطفاءُ إرجاع القطع كلِّه كذلك
        $this->keys(true, false, false);
        $this->assertSame($statement, Boutiques::statement($this->shop->id, $this->lama->id, '2027-02'));
        $this->assertSame(1, BoutiqueReturnNetting::count());
    }

    public function test_a_piece_its_sheet_already_carried_needs_the_returns_key_and_not_the_netting(): void
    {
        $invoice = $this->billed();
        Carbon::setTestNow('2027-03-02 09:00:00');
        $this->post(route('admin.boutiques.settle', $this->lama->id), ['period' => '2027-02'])->assertSessionHasNoErrors();
        $this->assertNotNull(BoutiqueSettlement::where('business_id', $this->shop->id)->first());
        Carbon::setTestNow('2027-03-10 12:00:00');

        // الخصمُ مطفأ: قطعةٌ حملتها ورقتُها تُرجَع مرتجعًا عليها مرّةً — ولا صفَّ خصم
        $this->keys(true, true, false);
        $this->giveBack($invoice, 'k-sheet')->assertSessionHasNoErrors();
        $this->assertSame([1, 0], [BoutiqueReturn::count(), BoutiqueReturnNetting::count()]);
        $after = $this->everyTable();
        $this->giveBack($invoice, 'k-sheet');
        $this->assertSame($after, $this->everyTable());
    }

    /* ═══ الكاتبُ يتبع ما حُفظ على البند ═══ */

    /** إشعارٌ مكتوبٌ بيدٍ لبابٍ لا تبلغه الشاشة (`apply` وحده) — بسياستين محفوظتين على بنده */
    private function handNote(CustomerInvoice $invoice, ?string $returns, ?string $netting): CustomerCreditNote
    {
        $key = $this->bagKey($invoice);
        $item = CustomerInvoiceItem::whereKey((int) ltrim($key, 'i'))->firstOrFail();

        return CustomerCreditNote::create([
            'business_id' => $this->shop->id, 'customer_invoice_id' => $invoice->id, 'number' => 'CN-HAND-'.(++$this->n),
            'amount' => 50, 'tax_amount' => 0, 'issued_at' => now()->toDateString(), 'reason' => 'بيد', 'source' => CustomerInvoices::NOTE_MANUAL,
            'basis' => CustomerCreditNote::RETURN, 'items' => [[
                'key' => $key, 'description' => 'حقيبة لمى', 'quantity_before' => 2, 'quantity_after' => 1, 'order_item_id' => (int) $item->order_item_id,
                'boutique' => [['due' => null, 'kind' => 'standalone', 'name' => 'حقيبة لمى', 'boutique' => 'بوتيك لمى', 'pieces' => 1, 'back' => 1, 'damaged' => 0, 'lost' => 0]],
                'boutique_policy' => [BoutiquePartialReturns::POLICY => $returns, BoutiquePartialReturns::NETTING => $netting],
            ]],
        ]);
    }

    public function test_the_writer_follows_the_policy_stored_on_the_note_not_the_key_now(): void
    {
        $invoice = $this->billed();
        $since = '2027-02-10T09:00:00+04:00';

        // حُفظ عليه الخصمُ مطفأً — ولو شُغّل الآن: لا يُكتب خصم
        $this->keys(true, true, true);
        $before = $this->everyTable();
        $this->assertThrows(fn () => DB::transaction(fn () => BoutiquePartialReturns::apply($invoice, $this->handNote($invoice, $since, null))));
        $this->assertSame($before, $this->everyTable(), 'كتب الكاتبُ خصمًا حُفظ مطفأً');

        // وحُفظ عليه إرجاعُ القطع مطفأً — كذلك
        $this->assertThrows(fn () => DB::transaction(fn () => BoutiquePartialReturns::apply($invoice, $this->handNote($invoice, null, $since))));
        $this->assertSame($before, $this->everyTable());

        // وحُفظتا مشغّلتين — ولو أُطفئتا الآن: يُكتب مرّةً كما حُفظ، لا كما المفتاحُ الساعة
        $this->keys(false, false, false);
        $note = $this->handNote($invoice, $since, $since);
        BoutiquePartialReturns::apply($invoice, $note);
        BoutiquePartialReturns::apply($invoice, $note);
        $this->assertSame([1, (int) $note->id], [BoutiqueReturnNetting::count(), (int) BoutiqueReturnNetting::sole()->customer_credit_note_id]);
    }

    /* ═══ التبعيّة: الباب يردّ، ولا يُشغَّل شيءٌ ولا يُطفأ تلقائيًّا ═══ */

    public function test_the_door_refuses_a_key_before_its_base_and_a_base_under_its_key_in_both_languages(): void
    {
        $label = fn (string $key) => __(AccountingPolicies::REGISTRY[$key]['label']);
        $refused = function (string $key, bool $on): string {
            try {
                AccountingPolicies::set($this->shop->id, $key, $on, $this->owner, true);
            } catch (ValidationException $e) {
                return $e->errors()['enabled'][0];
            }
            $this->fail(($on ? 'شُغّل ' : 'أُطفئ ').$key.' والتبعيّةُ تمنعه');
        };
        $rows = fn () => DB::table('settings')->where('business_id', $this->shop->id)->where('key', 'like', AccountingPolicies::PREFIX.'%')->orderBy('id')->get(['key', 'value'])->map(fn ($r) => (array) $r)->all();

        // قبل أساسها: الخصمُ قبل القطعة، والقطعةُ قبل الإرجاع بالبنود
        foreach ([[BoutiquePartialReturns::NETTING, BoutiquePartialReturns::POLICY], [BoutiquePartialReturns::POLICY, InvoiceLoyalty::RETURN_RULES]] as [$key, $base]) {
            $this->assertSame(__('لا تُشغَّل «:policy» قبل «:required»، فهي تعتمد عليها. شغّل «:required» أوّلًا — ولا يُشغَّل شيءٌ تلقائيًّا.', ['policy' => $label($key), 'required' => $label($base)]), $refused($key, true));
        }
        $this->assertSame([], $rows(), 'كتب طلبٌ رُدّ صفًّا، أو شُغّل أساسٌ تلقائيًّا');

        // والشاشةُ تقول السببَ نفسَه قبل الضغط
        $panel = collect(AccountingPolicies::panel($this->shop->id, $this->owner))->keyBy('key');
        $this->assertStringContainsString('شغّل «'.$label(InvoiceLoyalty::RETURN_RULES).'» أوّلًا', (string) $panel[BoutiquePartialReturns::POLICY]['blocked']);
        $this->assertStringContainsString('شغّل «'.$label(BoutiquePartialReturns::POLICY).'» أوّلًا', (string) $panel[BoutiquePartialReturns::NETTING]['blocked']);
        $this->assertNull($panel[InvoiceLoyalty::RETURN_RULES]['blocked']);

        // والأساسُ لا يُطفأ تحت ما يعتمد عليه
        $this->keys(true, true, true);
        $before = $rows();
        foreach ([[InvoiceLoyalty::RETURN_RULES, BoutiquePartialReturns::POLICY], [BoutiquePartialReturns::POLICY, BoutiquePartialReturns::NETTING]] as [$base, $key]) {
            $this->assertSame(__('لا تُطفأ «:policy» و«:dependent» مشغّلة، فهي تعتمد عليها. أطفئ «:dependent» أوّلًا — ولا يُطفأ شيءٌ تلقائيًّا.', ['policy' => $label($base), 'dependent' => $label($key)]), $refused($base, false));
        }
        $this->assertSame($before, $rows(), 'غيّر طلبٌ رُدّ صفًّا، أو أُطفئ شيءٌ تلقائيًّا');

        // وبالإنجليزيّة
        app()->setLocale('en');
        $this->assertStringContainsString("can't be turned off while", $refused(InvoiceLoyalty::RETURN_RULES, false));
        $this->assertDoesNotMatchRegularExpression('/\p{Arabic}{3,}/u', str_replace([$label(InvoiceLoyalty::RETURN_RULES), $label(BoutiquePartialReturns::POLICY)], '', $refused(InvoiceLoyalty::RETURN_RULES, false)));
        app()->setLocale('ar');
    }

    public function test_turning_the_bases_off_after_they_wrote_keeps_every_right_and_the_old_work_goes_on(): void
    {
        $invoice = $this->billed();
        $this->keys(true, true, true);
        $this->giveBack($invoice, 'k-1')->assertSessionHasNoErrors();
        $note = CustomerCreditNote::sole();
        $statement = Boutiques::statement($this->shop->id, $this->lama->id, '2027-02');
        $nettings = BoutiqueReturnNetting::orderBy('id')->get()->toArray();
        $before = $this->everyTable();
        $logs = DB::table('activity_logs')->count();

        // الأساسُ يُطفأ بعد ما يعتمد عليه، كلٌّ بطلبه — فلا يبقى شيءٌ مشغّلًا
        $this->keys(false, false, false);
        $this->assertSame(0, DB::table('settings')->where('business_id', $this->shop->id)->where('key', 'like', AccountingPolicies::PREFIX.'%')->whereNotNull('value')->count());

        // لا يضيع حقّ: الإشعارُ وصفُّ الخصم والمخزونُ والكشفُ كما كتبتها السياسات — ولا يُعاد احتسابُ شيء
        $this->assertSame([...$before, 'activity_logs' => $logs + 3], $this->everyTable(), 'تغيّر بالإطفاء غيرُ سجلّ النشاط');
        $this->assertSame($nettings, BoutiqueReturnNetting::orderBy('id')->get()->toArray());
        $this->assertSame($statement, Boutiques::statement($this->shop->id, $this->lama->id, '2027-02'));
        $this->assertSame($note->fresh()->toArray(), CustomerCreditNote::sole()->toArray());

        // والجديدُ يُردّ بسببه، ولا يكتب شيئًا
        $now = $this->everyTable();
        $this->giveBack($invoice, 'k-2')->assertSessionHasErrors('lines');
        $this->assertSame($this->rulesOff(), session('errors')->first('lines'));
        $this->assertSame($now, $this->everyTable());

        // ولا يتوقّف ما بعدها: ورقةُ الشهر تصدر والسياساتُ مطفأة، وتطرح الخصمَ المكتوب مرّةً
        Carbon::setTestNow('2027-03-02 09:00:00');
        $this->post(route('admin.boutiques.settle', $this->lama->id), ['period' => '2027-02'])->assertSessionHasNoErrors();
        $sheet = BoutiqueSettlement::where('business_id', $this->shop->id)->sole();
        $this->assertSame([1.0, 50.0, 40.0], [(float) $sheet->lines_count, (float) $sheet->gross, (float) $sheet->net], 'دُفع للبوتيك ثمنُ قطعةٍ رُدّت');
        $row = BoutiqueReturnNetting::sole();
        $this->assertSame([BoutiqueReturnNetting::NETTED, (int) $sheet->id], [$row->status, (int) $row->boutique_settlement_id], 'لم تحمل الورقةُ الخصمَ المكتوب');
        $this->assertSame(49, (int) BranchStock::where('product_id', $this->bag->id)->value('quantity'), 'تحرّك المخزون');

        // والإشعارُ ظاهرٌ على فاتورته بعد الإطفاء كما صدر
        $shown = $this->get(route('admin.customerInvoices.show', $invoice->id))->assertOk()->viewData('page')['props']['invoice']['credit_notes'];
        $this->assertSame([$note->number], array_column($shown, 'number'));
    }

    /* ═══ الرسائل بالعربيّة والإنجليزيّة ═══ */

    public function test_each_refusal_reads_in_english_too(): void
    {
        app()->setLocale('en');
        foreach ([$this->rulesOffForPieces(), $this->nettingOff(), $this->partsOff()] as $text) {
            $this->assertDoesNotMatchRegularExpression('/\p{Arabic}{3,}/u', str_replace(['حقيبة لمى'], '', $text), 'رسالةٌ بلا ترجمة: '.$text);
        }
        $this->assertStringContainsString('loyalty', $this->rulesOffForPieces());
        $this->assertStringContainsString('next sheet', $this->nettingOff());
    }

    /* ═══ مصدرٌ واحد ═══ */

    public function test_the_old_platform_switch_is_gone_and_nothing_reads_its_row(): void
    {
        $this->assertFalse(class_exists('App\\Support\\BoutiquePartialReturnsSwitch'));
        foreach ([app_path(), resource_path('js'), base_path('routes'), database_path('migrations')] as $dir) {
            foreach (File::allFiles($dir) as $f) {
                $this->assertStringNotContainsString('BoutiquePartialReturnsSwitch', (string) file_get_contents($f->getPathname()), $f->getRelativePathname());
            }
        }
        // والمفتاحان في السجلّ الواحد، غيرُ متاحَين كما يُشحنان، ولكلٍّ إيقافُه — وأساسُ كلٍّ شرطٌ يُسأل ولا يشغّل
        AccountingPolicies::fake(null);
        foreach ([BoutiquePartialReturns::POLICY => [InvoiceLoyalty::RETURN_RULES], BoutiquePartialReturns::NETTING => [BoutiquePartialReturns::POLICY]] as $key => $after) {
            $entry = AccountingPolicies::REGISTRY[$key];
            $this->assertFalse($entry['available']);
            $this->assertArrayNotHasKey('kill', $entry, 'مفتاحُ إيقافٍ مشترك');
            $this->assertSame($after, $entry['depends_on']);
        }
    }
}
