<?php

namespace Tests\Feature;

use App\Http\Controllers\PdfController;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\Order;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\DocumentPaper;
use App\Support\DocumentRenderer;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Arr;
use Illuminate\Support\Carbon;
use Tests\TestCase;

/**
 * فاتورةٌ عليها إشعارٌ دائنٌ يدويّ — وسياسةُ «تصحيح الفواتير» مطفأة — تُرى كما في main حرفًا.
 *
 * ═══ لمَ ═══
 *
 * المطفأُ هو main (موجز المالك)، وكلُّ تغييرٍ يُرى يُعرض عليه قبل أن يقع. وكان #195 يطبع
 * الإشعاراتِ بين الإجماليّ والمسدَّد على ورقة A4، ويضيف إلى صفحة الفاتورة «المطلوب بعد
 * مستندات التصحيح» ومفاتيحَ لا يعرفها main، ويضيف إلى ورقة الإشعار اليدويّ «تاريخ الفاتورة
 * الأصلية» و«أساس التصحيح»، وإلى كلّ سطرٍ في «جميع المبيعات» مفتاحَ `debited` — لكلّ فاتورةٍ
 * عليها إشعار، والسياسةُ مطفأة.
 *
 * ═══ كيف ═══
 *
 * لا يستعمل هذا الملفّ إلّا ما في main، فيُشغَّل عليه كما يُشغَّل هنا. ما كتبه main 0bfe60b6
 * لهذه الفاتورة محفوظٌ في `fixtures/an-invoice-with-a-manual-credit-note-on-main.json`:
 * ورقتا الفاتورة والإشعار بالعربيّة والإنجليزيّة، وما ترسله صفحتا الفاتورة والإشعار (بلا
 * ما يُشارَك في كلّ صفحة)، وصفحةُ «جميع المبيعات». والأرقامُ التعريفيّة تُقرأ «#»:
 * PostgreSQL لا يبدأ عدّها من واحد في كلّ اختبار.
 */
class AnInvoiceWithAManualCreditNoteLooksAsOnMainWhileCorrectionsAreOffTest extends TestCase
{
    use RefreshDatabase;

    private const FIXTURE = __DIR__.'/fixtures/an-invoice-with-a-manual-credit-note-on-main.json';

    /** ما يُشارَك في كلّ صفحة (`HandleInertiaRequests::share`) — لا يخصّ الفاتورة */
    private const SHARED = ['auth', 'context', 'posCashier', 'reportPages', 'notifications', 'supportBadge', 'crmBadge', 'crmLeadsBadge', 'whatsappInboxBadge', 'flash', 'csrf', 'locale', 'dir', 'translations', 'errors',
        // ختمُ التغيّر رقمٌ معتمٌ من الهيكل (`LiveStamp`) لا بيانات — كالـcsrf
        'liveStamp'];

    /**
     * وما يضيفه إلى صفحة الفاتورة طلبٌ آخرُ معتمدٌ يحمله الفرعُ نفسُه — ميزةٌ لا سياسةٌ مطفأة.
     * كلُّ مسارٍ تُطابَق قيمتُه هنا نصًّا ثمّ يُرفع، ويُطابَق ما بقي بـmain حرفًا. فلا يُتخطّى
     * مفتاح: ما لم يُذكر هنا يُطابَق بـmain، وما ذُكر يُطابَق بقيمته.
     *
     * وفي #195 وحده: فارغة.
     *
     * #285 — الإشعارُ الدائن يسمّي طلبه: فعلُ التسمية لصاحب النشاط، وأنّ الإشعار يدويّ ولم
     * يُسمَّ طلبُه بعد، وطلبُ الفاتورة الذي يُسمّى به وما بقي منه.
     *
     * @var array<string, mixed>
     */
    private const ELSEWHERE = [
        'may.credit_note_link' => true,
        'invoice.credit_notes.0.manual' => true,
        'invoice.credit_notes.0.order' => null,
        'invoice.link_orders' => [['id' => '#', 'number' => 'INV-000001', 'room' => 250.0, 'room_tax' => 0.0]],
        // «إرسال الفاتورة عبر واتساب» لكلّ التجّار (إعادة بناء #70): لوحةُ الزرّ بقيمتها هنا — واتساب مطفأ لهذا المتجر
        'whatsappSend' => ['available' => false, 'reason' => 'إشعارات واتساب مُطفأةٌ لمتجرك — تُشعَل من «التطبيقات التكاملية ‹ واتساب».', 'last' => null],
    ];

    private Business $shop;

    private User $owner;

    private Customer $hotel;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Carbon::setTestNow('2027-03-10 10:00:00');

        $this->shop = Business::create(['name' => 'متجر الورقة', 'type' => 'محل ورد', 'status' => 'نشط']);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        foreach (['vat_enabled' => '0', 'pay_credit' => '1'] as $k => $v) {
            Setting::create(['business_id' => $this->shop->id, 'key' => $k, 'value' => $v]);
        }
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'paper@as-main.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->hotel = Customer::create(['business_id' => $this->shop->id, 'name' => 'فندق الورقة', 'phone' => '92111161', 'language' => 'ar', 'allow_credit_sales' => true]);
        $this->actingAs($this->owner);

        $vase = Product::create([
            'business_id' => $this->shop->id, 'name' => 'مزهرية', 'price' => 125, 'cost' => 40,
            'quantity' => 20, 'alert_qty' => 0, 'active' => true, 'published' => true,
        ]);
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $branch->id, 'product_id' => $vase->id, 'quantity' => 20]);

        $this->withSession(['current_branch' => $branch->id])->postJson('/pos/checkout', [
            'items' => [['id' => $vase->id, 'name' => $vase->name, 'qty' => 2, 'price' => 125.0]],
            'payment_method' => 'نقدي', 'credit' => true, 'paid_now' => 0, 'customer_id' => $this->hotel->id, 'client_uuid' => 'paper-as-main',
        ])->assertOk();
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /** فاتورةٌ بـ250، سُدّد منها 100، وعليها إشعارٌ دائنٌ يدويّ بـ25 من شاشته */
    private function invoiceWithAManualNote(): array
    {
        $order = Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
        $invoice = CustomerInvoices::issue(CustomerInvoices::fromOrder($order, [], $this->owner->id), $this->owner->id)->fresh();
        CustomerPayments::record($this->shop->id, $this->hotel, 100, ['method' => 'نقدي'], [$invoice->id => 100], $this->owner->id);
        $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', [
            'amount' => 25, 'tax_amount' => 0, 'reason' => 'خصم على المزهريتين', 'basis' => CustomerCreditNote::DISCOUNT, 'token' => 'paper-as-main-note',
        ])->assertSessionHasNoErrors();

        return [$invoice->fresh(), CustomerCreditNote::where('customer_invoice_id', $invoice->id)->sole()];
    }

    /** ما يُرى — بالأرقام التعريفيّة «#» */
    private function seen(CustomerInvoice $invoice, CustomerCreditNote $note): array
    {
        $bid = (int) $this->shop->id;
        $papers = [];
        foreach (['ar', 'en'] as $locale) {
            app()->setLocale($locale);
            $papers[$locale] = [
                'invoice' => PdfController::customerInvoiceHtml($bid, $invoice->fresh()),
                'credit_note' => DocumentRenderer::generic($bid, 'credit_note', DocumentPaper::forCreditNote($note->fresh())),
            ];
        }
        app()->setLocale('ar');

        $page = fn (string $url) => array_diff_key($this->get($url)->assertOk()->viewData('page')['props'], array_flip(self::SHARED));

        return self::plain([
            'papers' => $papers,
            'invoice_page' => $page(route('admin.customerInvoices.show', $invoice->id)),
            'credit_note_page' => $page(route('admin.customerInvoices.creditNotes.show', $note->id)),
            'sales_page' => $page(route('admin.customerInvoices.sales')),
        ]);
    }

    /**
     * الأرقامُ التعريفيّة تُقرأ «#» — في المفاتيح المسمّاة بها، وفي مقاطع الروابط. ورمزُ رابط
     * المشاركة في رمز QR (`/i/…`) عشوائيٌّ في كلّ تشغيل، على main كما هنا.
     */
    private static function plain(array $seen): array
    {
        $json = (string) json_encode($seen, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRESERVE_ZERO_FRACTION);
        $json = (string) preg_replace('/"(id|[a-z_]+_id)":\d+/', '"$1":"#"', $json);
        $json = (string) preg_replace('~(?<=/)\d+(?=[/?"\'#&\s<)\\\\]|$)~', '#', $json);
        $json = (string) preg_replace('~/i/[A-Za-z0-9]+~', '/i/#', $json);
        // ومفتاحُ سطر المبيعات («order:N») وقيمةُ البائع في مرشِّحها رقمان تعريفيّان كذلك
        $json = (string) preg_replace('~"key":"([a-z_]+):\d+"~', '"key":"$1:#"', $json);
        $plain = json_decode($json, true);
        if (isset($plain['sales_page']['sellers'])) {
            $plain['sales_page']['sellers'] = array_map(fn (array $s) => array_replace($s, ['value' => '#']), $plain['sales_page']['sellers']);
        }

        return $plain;
    }

    public function test_with_corrections_off_the_papers_and_pages_are_mains(): void
    {
        [$invoice, $note] = $this->invoiceWithAManualNote();
        $this->assertSame([250.0, 25.0], [(float) $invoice->total, (float) $note->amount], 'ليست الفاتورةَ التي وُصفت');

        $seen = $this->seen($invoice, $note);

        if (($out = getenv('AS_MAIN_OUT')) !== false && $out !== '') {
            file_put_contents($out, json_encode($seen, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRESERVE_ZERO_FRACTION | JSON_PRETTY_PRINT)."\n");
        }

        $page = $seen['invoice_page'];
        foreach (self::ELSEWHERE as $path => $value) {
            $this->assertTrue(Arr::has($page, $path), $path.' غائبٌ وقد ذُكر أنّ طلبًا آخر يضيفه');
            $this->assertSame($value, Arr::get($page, $path), $path.' ليس ما يكتبه الطلبُ الذي يضيفه');
            Arr::forget($page, $path);
        }
        $seen['invoice_page'] = $page;

        /*
         * وبطاقاتُ صفحة المبيعات (القسمان 4 و5 المعتمدان لكلّ التجّار) تضيف حقولًا تُقبل بقيمها هذه
         * وحدها ثمّ تُرفع: الفترةُ المختارة تعود في المرشّحات، وعددُ الحيّ والمتوسّطُ والتوزيعُ بحسب
         * المصدر لبيعة الصندوق الواحدة (225). وكلُّ ما عداها يُقارَن بـmain كما كان.
         */
        $cards = [
            'filters.period' => 'all',
            'totals.live_count' => 1,
            'totals.average' => 225.0,
            'totals.by_source' => ['pos' => ['count' => 1, 'sales' => 225.0], 'website' => ['count' => 0, 'sales' => 0.0], 'invoice' => ['count' => 0, 'sales' => 0.0], 'unknown' => ['count' => 0, 'sales' => 0.0]],
            // وتوحيدُ الفترات (قرار المالك 2026-12-08): أنواعٌ جديدة، و«كل الفترات» لا تُستطلع ولا تنتقل
            'period.live' => false,
            'period.next_boundary' => null,
            'period.capabilities.yesterday' => true,
            'period.capabilities.previous_week' => true,
            'period.capabilities.previous_year' => true,
        ];
        $sales = $seen['sales_page'];
        foreach ($cards as $path => $value) {
            $this->assertTrue(Arr::has($sales, $path), $path.' غائبٌ من صفحة المبيعات');
            $this->assertSame($value, Arr::get($sales, $path), $path.' ليس قيمتَه في البطاقات');
            Arr::forget($sales, $path);
        }
        $seen['sales_page'] = $sales;

        $main = json_decode((string) file_get_contents(self::FIXTURE), true);
        foreach (['papers', 'invoice_page', 'credit_note_page', 'sales_page'] as $part) {
            $this->assertSame($main[$part], $seen[$part], $part.' ليس كما في main والسياسةُ مطفأة');
        }
    }
}
