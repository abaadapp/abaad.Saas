<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\DeliveryNote;
use App\Models\JournalEntry;
use App\Models\Product;
use App\Models\Project;
use App\Models\Quotation;
use App\Models\Setting;
use App\Models\User;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\InvoiceDeliveries;
use App\Support\InvoiceStock;
use App\Support\StockLedger;
use Illuminate\Support\Facades\DB;
use App\Support\Ledger;
use App\Support\Projects;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * البيعُ للجهات: عرضُ سعرٍ داخل مشروع ← فاتورة ← تسليمٌ على دفعات.
 *
 *   - العرضُ يُحسب بحساب الفاتورة نفسِه، ولا قيدَ له ولا مخزون.
 *   - يُحوَّل مرّةً واحدة فاتورةً مسودّةً بمشروعه ومرجعِه، ولا يُحوَّل المرفوض.
 *   - المذكّرةُ لا تُسلّم أكثرَ ممّا فُوتر، وتُخرج البضاعةَ من رفّ الفرع وتقيّد تكلفتَها،
 *     وإلغاؤها يردّ الاثنين.
 *   - المشروعُ يقرأ أرقامَه من أوراقه.
 *   - ولا يرى متجرٌ أوراقَ جاره.
 */
class AQuotationBecomesAnInvoiceInsideAProjectTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private Branch $branch;

    private User $owner;

    private Customer $factory;

    private Product $drum;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');

        $this->shop = Business::create(['name' => 'الخليج للكيماويات', 'type' => 'مواد كيميائية', 'status' => 'نشط']);
        Setting::updateOrCreate(['business_id' => $this->shop->id, 'key' => 'vat_enabled'], ['value' => '1']);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'المستودع الرئيسي']);
        Ledger::seedChart($this->shop->id);

        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o@chem.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->actingAs($this->owner);

        $this->factory = Customer::create([
            'business_id' => $this->shop->id, 'name' => 'مصنع صحار للبلاستيك', 'phone' => '91234567', 'allow_credit_sales' => true,
        ]);

        $this->drum = Product::create([
            'business_id' => $this->shop->id, 'name' => 'صودا كاوية سائلة 50% — برميل 200 لتر',
            'price' => 120, 'cost' => 80, 'quantity' => 30,
        ]);
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->branch->id, 'product_id' => $this->drum->id, 'quantity' => 30]);
    }

    private function project(): Project
    {
        return Projects::save($this->shop->id, null, [
            'name' => 'توريد مواد معالجة المياه 2027', 'customer_id' => $this->factory->id, 'kind' => 'توريد', 'budget' => 10000,
        ], $this->owner->id);
    }

    private function quote(Project $project): Quotation
    {
        $this->post(route('admin.quotations.store'), [
            'customer_id' => $this->factory->id,
            'project_id' => $project->id,
            'subject' => 'توريد صودا كاوية',
            'terms' => 'التوريد خلال 7 أيام من تاريخ أمر الشراء',
            'items' => [
                ['product_id' => $this->drum->id, 'description' => $this->drum->name, 'quantity' => 20, 'unit' => 'برميل', 'unit_price' => 115, 'discount' => 0],
                ['product_id' => null, 'description' => 'نقل إلى الموقع', 'quantity' => 1, 'unit_price' => 50, 'discount' => 10],
            ],
        ])->assertRedirect();

        return Quotation::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    public function test_a_quotation_is_priced_like_an_invoice_and_touches_no_books(): void
    {
        $q = $this->quote($this->project());

        $this->assertSame('QT-000001', $q->number);
        $this->assertSame(Quotation::DRAFT, $q->status);
        $this->assertCount(2, $q->items);
        $this->assertSame('برميل', $q->items[0]->unit);
        // 20×115 + (50−10) = 2340، والضريبةُ خمسةٌ في المئة فوقها
        $this->assertEqualsWithDelta(2340, (float) $q->subtotal - (float) $q->discount_total, 0.0005);
        $this->assertEqualsWithDelta(2457, (float) $q->total, 0.0005);
        $this->assertSame(0, JournalEntry::where('business_id', $this->shop->id)->count());
        $this->assertSame(30, (int) $this->drum->fresh()->quantity);
        $this->assertNotNull($q->valid_until);

        $this->get(route('admin.quotations.index'))->assertOk();
        $this->get(route('admin.quotations.show', $q->id))->assertOk();
        $this->get(route('admin.quotations.edit', $q->id))->assertOk();
        $this->get(route('admin.quotations.pdf', $q->id))->assertOk();
    }

    public function test_it_becomes_one_draft_invoice_in_its_project(): void
    {
        $project = $this->project();
        $q = $this->quote($project);

        $this->post(route('admin.quotations.status', $q->id), ['status' => Quotation::ACCEPTED])->assertSessionHasNoErrors();
        $this->post(route('admin.quotations.convert', $q->id))->assertRedirect();

        $q->refresh();
        $invoice = CustomerInvoice::findOrFail($q->customer_invoice_id);
        $this->assertSame(Quotation::INVOICED, $q->status);
        $this->assertSame(CustomerInvoice::DRAFT, $invoice->status);
        $this->assertSame($project->id, (int) $invoice->project_id);
        $this->assertSame($q->number, $invoice->external_reference);
        $this->assertEqualsWithDelta((float) $q->total, (float) $invoice->total, 0.0005);
        // والوحدةُ في اسم الصنف أصلًا فلا تُكرَّر — وبندٌ بوحدةٍ ليست في اسمه تُلحق به
        $this->assertSame($this->drum->name, $invoice->items[0]->description);

        // ولا يُحوَّل مرّتين، ولا يُعدَّل بعد أن بُتّ فيه
        $this->post(route('admin.quotations.convert', $q->id))->assertSessionHasErrors('quotation');
        $this->assertSame(1, CustomerInvoice::where('business_id', $this->shop->id)->count());
        $this->get(route('admin.quotations.edit', $q->id))->assertForbidden();
    }

    public function test_a_rejected_quotation_is_not_invoiced_and_only_drafts_are_deleted(): void
    {
        $q = $this->quote($this->project());
        $this->post(route('admin.quotations.status', $q->id), ['status' => Quotation::REJECTED]);
        $this->post(route('admin.quotations.convert', $q->id))->assertSessionHasErrors('quotation');
        $this->delete(route('admin.quotations.destroy', $q->id))->assertSessionHasErrors('quotation');

        $this->post(route('admin.quotations.status', $q->id), ['status' => Quotation::DRAFT]);
        $this->delete(route('admin.quotations.destroy', $q->id))->assertRedirect(route('admin.quotations.index'));
        $this->assertNull(Quotation::find($q->id));
    }

    public function test_an_open_quotation_past_its_date_reads_expired(): void
    {
        $q = $this->quote($this->project());
        $q->update(['valid_until' => today()->subDay()]);

        $this->assertSame(Quotation::EXPIRED, $q->fresh()->state());
        $this->assertSame(Quotation::DRAFT, $q->fresh()->status);
    }

    public function test_deliveries_never_exceed_the_invoice_and_move_the_shelf_and_the_books(): void
    {
        $project = $this->project();
        $q = $this->quote($project);
        $invoice = \App\Support\Quotations::convert($q, $this->owner->id);
        $invoice = CustomerInvoices::issue($invoice, $this->owner->id)->load('items');
        $drumLine = $invoice->items->firstWhere('product_id', $this->drum->id);
        $freight = $invoice->items->firstWhere('product_id', null);

        // مسودّةٌ لا يُسلَّم منها — والصادرةُ تُسلَّم على دفعتين
        $this->post(route('admin.deliveryNotes.store', $invoice->id), [
            'quantities' => [$drumLine->id => 12, $freight->id => 1], 'driver' => 'سعيد',
        ])->assertSessionHasNoErrors();

        $this->assertSame(18, (int) $this->drum->fresh()->quantity);
        $this->assertSame(18, (int) BranchStock::where('product_id', $this->drum->id)->value('quantity'));
        $note = DeliveryNote::where('customer_invoice_id', $invoice->id)->firstOrFail();
        $this->assertSame('DN-000001', $note->number);
        $this->assertSame($project->id, (int) $note->project_id);
        $cost = JournalEntry::where('sourceable_type', DeliveryNote::class)->where('sourceable_id', $note->id)->firstOrFail();
        $this->assertEqualsWithDelta(960, (float) $cost->lines()->sum('debit'), 0.0005);

        // ثمانيةٌ باقية — وتسعةٌ تُردّ
        $this->post(route('admin.deliveryNotes.store', $invoice->id), ['quantities' => [$drumLine->id => 9]])
            ->assertSessionHasErrors('quantities');
        $this->assertSame(8.0, InvoiceDeliveries::remaining($invoice)[$drumLine->id]);

        $this->get(route('admin.deliveryNotes.pdf', $note->id))->assertOk();
        $this->get(route('admin.deliveryNotes.index'))->assertOk();
        $this->get(route('admin.customerInvoices.show', $invoice->id))->assertOk();

        // والإلغاءُ يردّ الرفَّ ويعكس القيد
        $this->post(route('admin.deliveryNotes.cancel', $note->id))->assertSessionHasNoErrors();
        $this->assertSame(30, (int) $this->drum->fresh()->quantity);
        $this->assertNotNull($cost->fresh()->reversed_at);
        $this->assertSame(20.0, InvoiceDeliveries::remaining($invoice)[$drumLine->id]);
    }

    /**
     * وفاتورةٌ أخرجت بضاعتَها يومَ إصدارها (`InvoiceStock`) — مذكّرتُها ورقةٌ لا حركة.
     *
     * وإلّا خرجت البضاعةُ مرّتين وقُيّدت تكلفتُها مرّتين. وإلغاءُ المذكّرة لا يردّ
     * ما لم تُخرجه.
     */
    public function test_an_invoice_that_already_took_its_stock_is_delivered_on_paper_only(): void
    {
        $invoice = CustomerInvoices::issue(\App\Support\Quotations::convert($this->quote($this->project()), $this->owner->id), $this->owner->id)->load('items');
        $line = $invoice->items->firstWhere('product_id', $this->drum->id);

        // كما يكتبها `InvoiceStock::issued`: حركةٌ بمستند الفاتورة وحدثِ إصدارها
        DB::transaction(fn () => StockLedger::move($this->shop->id, $this->branch->id, [$this->drum->id => -20], InvoiceStock::SALE, null, $invoice->number,
            ['type' => InvoiceStock::SOURCE, 'id' => (int) $invoice->id, 'event' => InvoiceStock::ISSUE]));
        $this->assertSame(10, (int) $this->drum->fresh()->quantity);
        $entries = JournalEntry::count();

        $this->post(route('admin.deliveryNotes.store', $invoice->id), ['quantities' => [$line->id => 12]])->assertSessionHasNoErrors();
        $note = DeliveryNote::where('customer_invoice_id', $invoice->id)->firstOrFail();

        // المذكّرةُ تُثبت ما سُلِّم — والرفُّ والدفترُ كما تركهما الإصدار
        $this->assertSame(8.0, InvoiceDeliveries::remaining($invoice)[$line->id]);
        $this->assertSame(10, (int) $this->drum->fresh()->quantity);
        $this->assertSame($entries, JournalEntry::count());

        $this->post(route('admin.deliveryNotes.cancel', $note->id))->assertSessionHasNoErrors();
        $this->assertSame(10, (int) $this->drum->fresh()->quantity);
        $this->assertSame(20.0, InvoiceDeliveries::remaining($invoice)[$line->id]);
    }

    /** وإلغاءُ فاتورةٍ لها مذكّرةٌ قائمة يُردّ — البضاعةُ خرجت، فتُلغى المذكّرةُ أوّلًا */
    public function test_an_invoice_with_a_live_delivery_note_is_not_cancelled(): void
    {
        $invoice = CustomerInvoices::issue(\App\Support\Quotations::convert($this->quote($this->project()), $this->owner->id), $this->owner->id)->load('items');
        $line = $invoice->items->firstWhere('product_id', $this->drum->id);
        $note = InvoiceDeliveries::create($invoice, [$line->id => 5], [], $this->owner->id);

        try {
            CustomerInvoices::cancel($invoice->fresh(), 'خطأ', $this->owner->id);
            $this->fail('أُلغيت فاتورةٌ خرجت بضاعتُها بمذكّرةٍ قائمة');
        } catch (\RuntimeException $e) {
            $this->assertStringContainsString($note->number, $e->getMessage());
        }
        $this->assertSame(CustomerInvoice::ISSUED, $invoice->fresh()->status);

        InvoiceDeliveries::cancel($note, $this->owner->id);
        CustomerInvoices::cancel($invoice->fresh(), 'خطأ', $this->owner->id);
        $this->assertSame(CustomerInvoice::CANCELLED, $invoice->fresh()->status);
        $this->assertSame(30, (int) $this->drum->fresh()->quantity);
    }

    public function test_a_delivery_needs_an_issued_invoice_and_stock_on_the_shelf(): void
    {
        $q = $this->quote($this->project());
        $invoice = \App\Support\Quotations::convert($q, $this->owner->id)->load('items');
        $drumLine = $invoice->items->firstWhere('product_id', $this->drum->id);

        $this->post(route('admin.deliveryNotes.store', $invoice->id), ['quantities' => [$drumLine->id => 1]])
            ->assertSessionHasErrors('quantities');

        CustomerInvoices::issue($invoice, $this->owner->id);
        BranchStock::where('product_id', $this->drum->id)->update(['quantity' => 5]);
        $this->drum->update(['quantity' => 5]);

        $this->post(route('admin.deliveryNotes.store', $invoice->id), ['quantities' => [$drumLine->id => 6]])
            ->assertSessionHasErrors('quantities');
        $this->assertSame(0, DeliveryNote::count());
    }

    public function test_the_project_reads_its_numbers_from_its_papers(): void
    {
        $project = $this->project();
        $q = $this->quote($project);
        $invoice = CustomerInvoices::issue(\App\Support\Quotations::convert($q, $this->owner->id), $this->owner->id);

        CustomerPayments::record($this->shop->id, $this->factory, 1000, ['method' => 'نقدي'], [$invoice->id => 1000], $this->owner->id);

        $s = Projects::summary($project->fresh());
        $this->assertEqualsWithDelta(2457, $s['quoted'], 0.0005);
        $this->assertEqualsWithDelta(2457, $s['invoiced'], 0.0005);
        $this->assertEqualsWithDelta(1000, $s['collected'], 0.0005);
        $this->assertEqualsWithDelta(1457, $s['outstanding'], 0.0005);
        $this->assertEqualsWithDelta(24.6, $s['budget_used'], 0.05);

        $this->get(route('admin.projects.index'))->assertOk();
        $this->get(route('admin.projects.show', $project->id))->assertOk();
        // ومشروعٌ له أوراقٌ لا يُحذف
        $this->delete(route('admin.projects.destroy', $project->id))->assertSessionHasErrors('project');
    }

    /**
     * ولا يرى متجرٌ أوراقَ جاره ولا يكتب عليها — بابًا بابًا.
     *
     * وهذه الحالةُ هي حارسُ الأبواب الجديدة في سجلَّي العزل
     * (`EveryMerchantScreenReadsOnlyItsShopTest` و`EveryMerchantWriteStaysInsideItsShopTest`).
     */
    public function test_a_neighbour_sees_none_of_it(): void
    {
        $project = $this->project();
        $q = $this->quote($project);
        $draft = $this->quote($project);
        $invoice = CustomerInvoices::issue(\App\Support\Quotations::convert($q, $this->owner->id), $this->owner->id)->load('items');
        $line = $invoice->items->firstWhere('product_id', $this->drum->id);
        $this->post(route('admin.deliveryNotes.store', $invoice->id), ['quantities' => [$line->id => 5]])->assertSessionHasNoErrors();
        $note = DeliveryNote::where('customer_invoice_id', $invoice->id)->firstOrFail();
        $before = [
            $draft->fresh()->only(['status', 'subject', 'total']),
            $project->fresh()->only(['name', 'status', 'budget']),
            $note->fresh()->only(['status']),
            DeliveryNote::count(),
            (int) $this->drum->fresh()->quantity,
            $invoice->fresh()->project_id,
        ];

        $other = Business::create(['name' => 'الجار', 'type' => 'مواد كيميائية', 'status' => 'نشط']);
        $this->actingAs(User::create([
            'business_id' => $other->id, 'name' => 'جار', 'email' => 'n@chem.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]));

        foreach ([
            route('admin.quotations.show', $q->id),
            route('admin.quotations.edit', $draft->id),
            route('admin.quotations.pdf', $q->id),
            route('admin.projects.show', $project->id),
            route('admin.deliveryNotes.pdf', $note->id),
        ] as $url) {
            $this->get($url)->assertNotFound();
        }

        // والكتابةُ لا تقع — أيًّا كان الحارسُ الذي يردّها أوّلًا
        $this->put(route('admin.quotations.update', $draft->id), ['customer_id' => $this->factory->id, 'subject' => 'مسروق', 'items' => [['description' => 'x', 'quantity' => 1, 'unit_price' => 1]]]);
        $this->post(route('admin.quotations.status', $draft->id), ['status' => Quotation::SENT]);
        $this->post(route('admin.quotations.convert', $draft->id));
        $this->delete(route('admin.quotations.destroy', $draft->id));
        $this->put(route('admin.projects.update', $project->id), ['name' => 'مسروق', 'status' => 'ملغى', 'budget' => 1]);
        $this->post(route('admin.projects.invoices', $project->id), ['invoice_id' => $invoice->id, 'detach' => true]);
        $this->delete(route('admin.projects.destroy', $project->id));
        $this->post(route('admin.deliveryNotes.store', $invoice->id), ['quantities' => [$line->id => 5]]);
        $this->post(route('admin.deliveryNotes.cancel', $note->id));

        $this->assertSame($before, [
            $draft->fresh()->only(['status', 'subject', 'total']),
            $project->fresh()->only(['name', 'status', 'budget']),
            $note->fresh()->only(['status']),
            DeliveryNote::count(),
            (int) $this->drum->fresh()->quantity,
            $invoice->fresh()->project_id,
        ]);
        $this->assertSame(1, CustomerInvoice::count());
        $this->assertSame(0, Quotation::where('business_id', $other->id)->count());
    }

    public function test_only_a_shop_that_sells_to_companies_sees_the_section(): void
    {
        $sees = fn () => $this->get(route('admin.products.index'))
            ->assertInertia(fn (Assert $page) => $page->where('context.hosted', fn ($hosted) => $hosted->contains('b2b')));
        $blind = fn () => $this->get(route('admin.products.index'))
            ->assertInertia(fn (Assert $page) => $page->where('context.hosted', fn ($hosted) => ! $hosted->contains('b2b')));

        // محلُّ الكيماويات يراه من يومه الأوّل
        $sees();

        // ومحلُّ الورود لا يراه — فبابٌ لا يدخله لا يزاحم ما يدخله
        $this->shop->update(['type' => 'محل ورود']);
        $this->owner->unsetRelation('business');
        $blind();
    }
}
