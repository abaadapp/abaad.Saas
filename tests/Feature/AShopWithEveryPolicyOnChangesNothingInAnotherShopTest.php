<?php

namespace Tests\Feature;

use App\Http\Controllers\PdfController;
use App\Models\Boutique;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\CustomerInvoiceRevision;
use App\Models\Order;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\AccountingPolicies;
use App\Support\Boutiques;
use App\Support\CustomerInvoiceEdits;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\DocumentPaper;
use App\Support\DocumentRenderer;
use App\Support\InvoiceStock;
use App\Support\Ledger;
use App\Support\StockCounts;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\ApprovedPolicyAvailability;
use Tests\Support\TurnsOnAccountingPolicies;
use Tests\TestCase;

/**
 * متجرٌ شغّل كلَّ سياساته المحاسبيّة ويعمل بها لا يغيّر في متجرٍ آخر شيئًا (موجز المالك 2026-12-01، البند 6).
 *
 * ═══ كيف ═══
 *
 * متجرٌ بلا بوتيكات يبيع بالآجل ويُصدر فاتورةً بـ250 ويُحصّل 100 ويكتب إشعارًا يدويًّا بـ25 —
 * التدفّقُ نفسُه الذي يُطابَق بـmain حرفًا في `AnInvoiceWithAManualCreditNoteLooksAsOnMainWhileCorrectionsAreOffTest`.
 * ثمّ يشغّل متجرٌ آخرُ يؤوي بوتيكًا كلَّ سياسةٍ في السجلّ (`AccountingPolicies::registry`، فعلى
 * الفرع الذي يحمل السلسلةَ و#304 كلُّها) ويبيع قطعةَ بوتيك ويُصدر ويُحصّل ويُشعر ويصحّح فاتورتَه
 * بإشعارٍ مدين. فيُقرأ الأوّلُ ثانيةً، ويُبنى ثالثٌ بالتدفّق نفسِه بعد ذلك كلِّه:
 *
 *   - ما يُرى من الأوّل — ورقتا الفاتورة والإشعار بلغتين، وصفحتاهما، و«جميع المبيعات»،
 *     ودفترُه ونقاطُه ورفُّه ومستحقّاتُ البوتيكات — لم يتغيّر بما فعله الآخر؛
 *   - والثالثُ — متجرٌ جديدٌ بعد أن شغّل الآخرُ كلَّ شيء — يُرى كالأوّل حرفًا.
 *
 * ويُجرى مرّتين: والمتجران الأوّلُ والجديدُ بلا بوتيكات، ثمّ وكلاهما يؤوي بوتيكًا ومفاتيحُه مطفأة.
 * والمتاجرُ الثلاثة ترسل رمزَ البيع نفسَه (`client_uuid`) ورمزَ الإشعار نفسَه: قفلُ الرمز وذاكرتُه
 * المؤقّتة لكلّ متجرٍ وحده (`credit-note:{bid}:{token}`)، فلا يُعيد متجرٌ إشعارَ متجرٍ آخر.
 *
 * ومعه (موجز المالك 2026-12-01 الثاني، البندان 5 و6):
 *   - كلُّ سياسةٍ في السجلّ غيرُ متاحةٍ ومطفأةٌ للمتجرين القائمين قبل أن يشغّل أحدٌ شيئًا،
 *     وللمتجر الجديد في آخره — ولا صفَّ سياسةٍ في إعداداته؛
 *   - وإطفاءُ المتجر المشغِّل كلَّ سياساته ثمّ تشغيلُها ثانيةً لا يغيّر صفًّا واحدًا في ماله:
 *     الفواتير والإشعارات والتحصيلات والقيود والنقاط والرفّ ومستحقّات البوتيكات وتسوياتها.
 *
 * والأرقامُ التعريفيّة تُقرأ «#»: لكلّ متجرٍ أرقامُه.
 */
class AShopWithEveryPolicyOnChangesNothingInAnotherShopTest extends TestCase
{
    use RefreshDatabase, TurnsOnAccountingPolicies;

    /** ما يُشارَك في كلّ صفحة (`HandleInertiaRequests::share`) — لا يخصّ الفاتورة */
    private const SHARED = ['auth', 'context', 'posCashier', 'reportPages', 'notifications', 'supportBadge', 'crmBadge', 'crmLeadsBadge', 'whatsappInboxBadge', 'flash', 'csrf', 'locale', 'dir', 'translations', 'errors',
        // ختمُ التغيّر رقمٌ معتمٌ من الهيكل (`LiveStamp`) لا بيانات — وكتابةُ الاختبار نفسِه تحرّكه
        'liveStamp'];

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Carbon::setTestNow('2027-03-10 10:00:00');
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /** @return array{0: Business, 1: User, 2: Customer, 3: Branch, 4: Product, 5: ?Product} */
    private function shop(string $email, bool $boutiques): array
    {
        $shop = Business::create(['name' => 'متجر الورقة', 'type' => 'محل ورد', 'status' => 'نشط'] + ($boutiques ? ['boutiques_enabled' => true, 'boutique_components_enabled' => true] : []));
        Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($shop->id);
        $branch = Branch::create(['business_id' => $shop->id, 'name' => 'الرئيسي']);
        foreach (['vat_enabled' => '0', 'pay_credit' => '1'] as $k => $v) {
            Setting::create(['business_id' => $shop->id, 'key' => $k, 'value' => $v]);
        }
        $owner = User::create(['business_id' => $shop->id, 'name' => 'المالك', 'email' => $email, 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $hotel = Customer::create(['business_id' => $shop->id, 'name' => 'فندق الورقة', 'phone' => '92111161', 'language' => 'ar', 'allow_credit_sales' => true]);

        $vase = Product::create(['business_id' => $shop->id, 'name' => 'مزهرية', 'price' => 125, 'cost' => 40, 'quantity' => 20, 'alert_qty' => 0, 'active' => true, 'published' => true]);
        BranchStock::create(['business_id' => $shop->id, 'branch_id' => $branch->id, 'product_id' => $vase->id, 'quantity' => 20]);

        $bag = null;
        if ($boutiques) {
            $lama = Boutique::create(['business_id' => $shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 20, 'active' => true]);
            $bag = Product::create(['business_id' => $shop->id, 'name' => 'حقيبة لمى', 'price' => 50, 'cost' => 1, 'quantity' => 20, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $lama->id]);
            BranchStock::create(['business_id' => $shop->id, 'branch_id' => $branch->id, 'product_id' => $bag->id, 'quantity' => 20]);
        }

        return [$shop, $owner, $hotel, $branch, $vase, $bag];
    }

    /** بيعٌ بالآجل ← فاتورةٌ صادرة ← تحصيلُ 100 ← إشعارٌ دائنٌ يدويٌّ بـ25 من شاشته */
    private function sellInvoicePayAndNote(array $shop, array $items, string $uuid): array
    {
        [$business, $owner, $hotel, $branch] = $shop;
        $this->actingAs($owner);
        $this->withSession(['current_branch' => $branch->id])->postJson('/pos/checkout', [
            'items' => $items, 'payment_method' => 'نقدي', 'credit' => true, 'paid_now' => 0, 'customer_id' => $hotel->id, 'client_uuid' => $uuid,
        ])->assertOk();
        $order = Order::where('business_id', $business->id)->latest('id')->firstOrFail();
        $invoice = CustomerInvoices::issue(CustomerInvoices::fromOrder($order, [], $owner->id), $owner->id)->fresh();
        CustomerPayments::record($business->id, $hotel, 100, ['method' => 'نقدي'], [$invoice->id => 100], $owner->id);
        $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', [
            'amount' => 25, 'tax_amount' => 0, 'reason' => 'خصم على المزهريتين', 'basis' => CustomerCreditNote::DISCOUNT, 'token' => 'iso-note',
        ])->assertSessionHasNoErrors();

        return [$invoice->fresh(), CustomerCreditNote::where('customer_invoice_id', $invoice->id)->sole()];
    }

    /** المتجرُ الأوّلُ كما يُرى — بالأرقام التعريفيّة «#» */
    private function seen(array $shop, CustomerInvoice $invoice, CustomerCreditNote $note): array
    {
        [$business, $owner, $hotel, $branch] = $shop;
        $bid = (int) $business->id;
        // وفرعُ الجلسة فرعُه — جلسةُ الاختبار واحدةٌ للمتجرين
        $this->actingAs($owner)->withSession(['current_branch' => $branch->id]);

        $papers = [];
        foreach (['ar', 'en'] as $locale) {
            app()->setLocale($locale);
            $papers[$locale] = [PdfController::customerInvoiceHtml($bid, $invoice->fresh()), DocumentRenderer::generic($bid, 'credit_note', DocumentPaper::forCreditNote($note->fresh()))];
        }
        app()->setLocale('ar');
        $page = fn (string $url) => array_diff_key($this->get($url)->assertOk()->viewData('page')['props'], array_flip(self::SHARED));
        $balance = fn (string $key) => round((float) DB::table('journal_lines')->join('accounts', 'accounts.id', '=', 'journal_lines.account_id')
            ->where('accounts.business_id', $bid)->where('accounts.system_key', $key)
            ->selectRaw('COALESCE(SUM(journal_lines.debit), 0) - COALESCE(SUM(journal_lines.credit), 0) as b')->value('b'), 3);

        $seen = [
            'papers' => $papers,
            'invoice_page' => $page(route('admin.customerInvoices.show', $invoice->id)),
            'credit_note_page' => $page(route('admin.customerInvoices.creditNotes.show', $note->id)),
            'sales_page' => $page(route('admin.customerInvoices.sales')),
            'books' => [
                'entries' => DB::table('journal_entries')->where('business_id', $bid)->count(),
                'balances' => array_map($balance, ['receivable' => 'receivable', 'sales' => 'sales', 'sales_returns' => 'sales_returns', 'boutique_payable' => 'boutique_payable', 'cash' => 'cash']),
                'points' => [(int) $hotel->fresh()->points, DB::table('point_transactions')->where('business_id', $bid)->count()],
                'stock' => BranchStock::where('business_id', $bid)->orderBy('product_id')->pluck('quantity')->map(fn ($q) => (float) $q)->all(),
                'settings' => DB::table('settings')->where('business_id', $bid)->orderBy('key')->pluck('value', 'key')->all(),
            ],
        ];

        $json = (string) json_encode($seen, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRESERVE_ZERO_FRACTION);
        $json = (string) preg_replace('/"(id|[a-z_]+_id)":\d+/', '"$1":"#"', $json);
        $json = (string) preg_replace('~(?<=/)\d+(?=[/?"\'#&\s<)\\\\]|$)~', '#', $json);
        $json = (string) preg_replace('~/i/[A-Za-z0-9]+~', '/i/#', $json);
        $json = (string) preg_replace('~"key":"([a-z_]+):\d+"~', '"key":"$1:#"', $json);
        $plain = json_decode($json, true);
        $plain['sales_page']['sellers'] = array_map(fn (array $s) => array_replace($s, ['value' => '#']), $plain['sales_page']['sellers'] ?? []);

        return $plain;
    }

    /**
     * مالُ المتجر صفًّا صفًّا — كلُّ جدولٍ فيه `business_id`، إلّا إعداداتِه وسجلَّ نشاطه:
     * هناك يُكتب التشغيلُ والإطفاءُ نفسُه، ولا مالَ فيهما.
     */
    /** (`stock_counts` سجلُّ تشغيلِ خصم المخزون كالإعدادات: يُسحب أساسُه عند الإطفاء ويُكتب جردٌ جديدٌ عند التشغيل؛ وحمايتُه البديلة في آخر الاختبار — مخزونُه وقيودُه داخل هذه المقارنة) */
    private function money(int $bid): array
    {
        $out = [];
        foreach (Schema::getTableListing(schemaQualified: false) as $table) {
            if (in_array($table, ['settings', 'activity_logs', 'migrations', 'stock_counts'], true) || ! Schema::hasColumn($table, 'business_id')) {
                continue;
            }
            $rows = DB::table($table)->where('business_id', $bid)->get()->map(fn ($r) => json_encode((array) $r, JSON_UNESCAPED_UNICODE))->sort()->values()->all();
            if ($rows !== []) {
                $out[$table] = $rows;
            }
        }
        ksort($out);

        return $out;
    }

    /** @return array<string, array{0: bool}> */
    public static function firstShops(): array
    {
        return ['بلا بوتيكات' => [false], 'يؤوي بوتيكًا ومفاتيحُه مطفأة' => [true]];
    }

    /**
     * المفاتيحُ وكلُّ أساسٍ قبل ما يعتمد عليه — فتُشغَّل بهذا الترتيب وتُطفأ بعكسه.
     *
     * @param  list<string>  $keys
     * @return list<string>
     */
    private function inDependencyOrder(array $keys): array
    {
        $registry = AccountingPolicies::registry();
        $out = [];
        $visit = function (string $key) use (&$visit, &$out, $registry): void {
            if (in_array($key, $out, true)) {
                return;
            }
            foreach ($registry[$key]['depends_on'] ?? [] as $required) {
                $visit($required);
            }
            $out[] = $key;
        };
        foreach ($keys as $key) {
            $visit($key);
        }

        return $out;
    }

    #[DataProvider('firstShops')]
    public function test_every_policy_on_and_at_work_in_one_shop_leaves_another_as_it_was_and_a_new_one_as_main(bool $hosts): void
    {
        $vase = fn (Product $p) => ['id' => $p->id, 'name' => $p->name, 'qty' => 2, 'price' => 125.0];
        $sold = fn (array $shop) => array_merge([$vase($shop[4])], $shop[5] ? [['id' => $shop[5]->id, 'name' => $shop[5]->name, 'qty' => 1, 'price' => 50.0]] : []);

        $first = $this->shop('first@isolation.om', $hosts);
        [$firstInvoice, $firstNote] = $this->sellInvoicePayAndNote($first, $sold($first), 'iso-sale');
        $before = $this->seen($first, $firstInvoice, $firstNote);

        // ولا سياسةَ متاحةٌ ولا مشغّلةٌ لأحدٍ قبل أن يشغّل أحدٌ شيئًا — والسجلُّ هنا الحقيقيّ لا المزيَّف
        $busy = $this->shop('busy@isolation.om', true);
        $keys = array_keys(AccountingPolicies::registry());
        foreach ($keys as $key) {
            // والمعتمَدةُ وحدَها متاحة (`ApprovedPolicyAvailability`): ولا واحدةَ منها مشغّلةٌ لأحد
            $this->assertSame(in_array($key, ApprovedPolicyAvailability::keys(), true), AccountingPolicies::available($key), $key.' متاحةٌ قبل اعتماد المحاسب');
            foreach ([$first, $busy] as $shop) {
                $this->assertFalse(AccountingPolicies::on($shop[0]->id, $key), $key.' مشغّلةٌ لمتجرٍ قائمٍ لم يشغّلها');
            }
        }

        // متجرٌ آخرُ يؤوي بوتيكًا ويشغّل كلَّ ما في السجلّ — ويعمل به
        $this->turnOnPolicy($busy[0]->id, ...$keys);
        foreach ($keys as $key) {
            $this->assertTrue(AccountingPolicies::on($busy[0]->id, $key), $key.' لم يُشغَّل للمتجر الآخر');
            $this->assertFalse(AccountingPolicies::on($first[0]->id, $key), $key.' شُغّل لمتجرٍ لم يشغّله');
        }
        [$busyInvoice] = $this->sellInvoicePayAndNote($busy, $sold($busy), 'iso-sale');
        // وتصحيحُ فاتورةٍ يدويّةٍ له بإشعارٍ مدين — والمولودةُ من طلبٍ يُصحَّح طلبُها لا هي
        $manual = CustomerInvoices::issue(CustomerInvoices::create($busy[0]->id, $busy[2], ['issued_at' => '2027-03-10'], [['description' => 'تنسيق قاعة', 'quantity' => 2, 'unit_price' => 40]], $busy[1]->id), $busy[1]->id)->fresh();
        $lines = array_map(fn (array $l) => [
            'key' => $l['key'], 'description' => $l['description'], 'quantity' => (float) $l['quantity'] + 1,
            'unit_price' => (float) $l['unit_price'], 'discount' => (float) $l['discount'], 'tax_rate' => (float) $l['tax_rate'],
        ], CustomerInvoiceEdits::state($manual)['lines']);
        $this->actingAs($busy[1])->put(route('admin.customerInvoices.update', $manual->id), [
            'expected_revision' => (int) $manual->revision, 'edit_token' => 'iso-busy-edit',
            'customer_id' => $manual->customer_id, 'issued_at' => $manual->issued_at->toDateString(),
            'due_at' => optional($manual->due_at)->toDateString(), 'payment_terms_days' => $manual->payment_terms_days,
            'branch_id' => $manual->branch_id, 'notes' => $manual->notes, 'internal_notes' => $manual->internal_notes,
            'reason' => 'تصحيح الكمية', 'basis' => CustomerInvoiceRevision::ERROR, 'items' => $lines,
        ])->assertSessionHasNoErrors();
        $this->assertSame(1, DB::table('customer_debit_notes')->where('business_id', $busy[0]->id)->count(), 'لم يعمل المتجرُ الآخر بسياساته');

        // وعلى فرعٍ يحمل السلسلةَ و#304: يُرجَع إلى الرفّ بالبنود قطعةُ بوتيكٍ قبل ورقتها فتُخصم منها، ثمّ تصدر ورقةُ تسويتها
        $bagLine = collect(CustomerInvoiceEdits::state($busyInvoice->fresh())['lines'])->first(fn (array $l) => $l['description'] === 'حقيبة لمى' && $l['parent_key'] === null);
        CustomerInvoices::creditNote($busyInvoice->fresh(), 0, 0, 'أعاد الفندق الحقيبة', $busy[1]->id, basis: CustomerCreditNote::RETURN,
            returnLines: [['key' => $bagLine['key'], 'quantity' => 1, 'pieces' => [['due' => null, 'back' => 1]]]]);
        // وحقيبةٌ أخرى تُباع نقدًا وتُسدَّد كاملةً — فللورقة ما تحمله
        $this->actingAs($busy[1])->withSession(['current_branch' => $busy[3]->id])->postJson('/pos/checkout', [
            'items' => [['id' => $busy[5]->id, 'name' => $busy[5]->name, 'qty' => 1, 'price' => 50.0]], 'payment_method' => 'نقدي', 'client_uuid' => 'iso-cash',
        ])->assertOk();
        Carbon::setTestNow('2027-04-02 09:00:00');
        Boutiques::settle($busy[0], Boutique::where('business_id', $busy[0]->id)->sole(), '2027-03');
        Carbon::setTestNow('2027-03-10 10:00:00');
        $this->assertSame([1, 1], [
            DB::table('boutique_return_nettings')->where('business_id', $busy[0]->id)->count(),
            DB::table('boutique_settlements')->where('business_id', $busy[0]->id)->count(),
        ], 'لم يُرجِع المتجرُ الآخرُ قطعتَه بالبنود أو لم تصدر ورقتُها');

        // وإطفاءُ كلِّ سياساته ثمّ تشغيلُها ثانيةً لا يعيد احتسابَ شيءٍ ممّا صدر — بالباب نفسِه،
        // فتُطفأ كلُّ سياسةٍ قبل أساسها وتُشغَّل بعده (التبعيّةُ تُسأل في الخادم)
        $books = $this->money((int) $busy[0]->id);
        $ordered = $this->inDependencyOrder($keys);
        foreach ([false, true] as $on) {
            foreach ($on ? $ordered : array_reverse($ordered) as $key) {
                // خصمُ المخزون لا يُشغَّل بلا جردٍ معتمدٍ حقيقيّ لكلّ فرع (#392): يُعدّ مخزونُ المتجر فعلًا، فلا جردَ فارغًا يتجاوز الشروط
                if ($on && $key === InvoiceStock::KEY) {
                    $this->approveARealCount($busy);
                }
                AccountingPolicies::set((int) $busy[0]->id, $key, $on, $busy[1], true);
            }
            $this->assertSame($books, $this->money((int) $busy[0]->id), ($on ? 'أعاد التشغيلُ' : 'أعاد الإطفاءُ').' احتسابَ ما صدر');
        }

        // الأوّلُ كما كان
        $this->assertSame($before, $this->seen($first, $firstInvoice, $firstNote), 'غيّر متجرٌ شغّل سياساته ما يُرى في متجرٍ آخر');

        // والجديدُ بعد ذلك كلِّه كالأوّل حرفًا
        $fresh = $this->shop('fresh@isolation.om', $hosts);
        foreach ($keys as $key) {
            $this->assertFalse(AccountingPolicies::on($fresh[0]->id, $key), $key.' وُلد مشغّلًا لمتجرٍ جديد');
        }
        [$freshInvoice, $freshNote] = $this->sellInvoicePayAndNote($fresh, $sold($fresh), 'iso-sale');
        $this->assertSame($before, $this->seen($fresh, $freshInvoice, $freshNote), 'متجرٌ جديدٌ بعد أن شغّل آخرُ سياساته لا يُرى كما يُرى بدونها');
        $this->assertSame(0, DB::table('settings')->whereIn('business_id', [$first[0]->id, $fresh[0]->id])->where('key', 'like', AccountingPolicies::PREFIX.'%')->count(), 'صفُّ سياسةٍ في متجرٍ لم يلمسها');

        // وحمايةٌ بديلة لاستثناء `stock_counts` من مقارنة المال: المتجران الآخران لم يُكتب لهما جردٌ ولا تغطيةٌ ولا إعفاء أصلًا،
        // وجردُ المتجر المشغِّل عدٌّ حقيقيّ بلا فرقٍ فلا حركةَ ولا تسويةَ ولا قيدَ منه
        foreach ([$first[0]->id, $fresh[0]->id] as $other) {
            foreach (['stock_counts', 'stock_count_covered_invoices', 'customer_invoice_stock_exemptions', 'stock_adjustments'] as $table) {
                $this->assertSame(0, DB::table($table)->where('business_id', $other)->count(), "$table لمتجرٍ لم يشغّل شيئًا");
            }
            $this->assertSame(0, DB::table('stock_count_lines')->whereIn('stock_count_id', DB::table('stock_counts')->where('business_id', $other)->select('id'))->count());
        }
        $this->assertGreaterThan(0, DB::table('stock_counts')->where('business_id', $busy[0]->id)->count(), 'الضابط: جُرد المتجرُ المشغِّل');
        $this->assertSame(0, DB::table('stock_adjustments')->where('business_id', $busy[0]->id)->count(), 'جردٌ بلا فرقٍ لا يكتب تسويةً');
        $this->assertSame(0, DB::table('journal_entries')->where('business_id', $busy[0]->id)->where('sourceable_type', \App\Models\StockCount::class)->count(), 'جردٌ بلا فرقٍ لا يقيّد شيئًا');
        $this->assertSame(0, DB::table('inventory_movements')->where('business_id', $busy[0]->id)->where('type', 'تسوية جرد')->count());
    }

    /** يعدّ مخزونَ كلّ فرعٍ فعلًا: لكلّ صنفٍ رصيدُه الدفتريّ معدودًا — جردٌ كاملٌ لا فارغ */
    private function approveARealCount(array $busy): void
    {
        $bid = (int) $busy[0]->id;
        foreach (StockCounts::branchIds($bid) as $branchId) {
            $books = BranchStock::books($bid);
            $rows = [];
            foreach (Product::where('business_id', $bid)->where('tracks_stock', true)->where('is_gift_card', false)->get() as $p) {
                $rows[$p->id] = ['counted' => (int) ($books[$p->id][(int) $branchId] ?? ($branchId === null ? (int) $p->quantity : 0))];
            }
            $count = StockCounts::start($busy[1], $branchId);
            StockCounts::saveLines($busy[1], $count, $rows);
            StockCounts::approve($busy[1], $count, 'المحاسب');
        }
    }
}
