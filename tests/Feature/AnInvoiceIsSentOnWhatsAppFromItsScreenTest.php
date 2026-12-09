<?php

namespace Tests\Feature;

use App\Jobs\SendWhatsAppMessage;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\Setting;
use App\Models\User;
use App\Models\WhatsAppConnection;
use App\Models\WhatsAppMessage;
use App\Models\WhatsAppTemplateMapping;
use App\Support\PublicDocument;
use App\Support\InvoiceWhatsAppSend;
use App\Support\WhatsAppConnections;
use App\Support\WhatsAppEvent;
use App\Support\WhatsAppMode;
use App\Support\WhatsAppQuota;
use App\Support\WhatsAppStatus;
use App\Support\WhatsAppTemplates;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Tests\TestCase;

/**
 * «إرسال الفاتورة عبر واتساب» من شاشة الفاتورة — بالمسار القائم لا بمسارٍ ثانٍ.
 *
 * ويُحرَس هنا: الباب بصلاحية قسمه، ومتجرُ غيره ٤٠٤، وقالبٌ لم يُعتمد يردّ بسببه
 * ولا يكتب صفًّا، ووصلةٌ جاهزة تُدرج رسالةً واحدة ولو ضُغط مرّتين، و«ذكّره بواتسابك»
 * كما هو. وكلُّه بأدوات التزييف: لا طابورَ حقيقيّ ولا ميتا.
 */
class AnInvoiceIsSentOnWhatsAppFromItsScreenTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private User $owner;

    private Customer $customer;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Http::preventStrayRequests();
        config(['whatsapp.invoice_send_enabled' => true, 'whatsapp.ribbon_businesses' => [], 'whatsapp.invoice_task_notices_businesses' => []]);

        $this->shop = Business::create(['name' => 'محل الورد', 'type' => 'محل ورود', 'status' => 'نشط', 'whatsapp_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Setting::updateOrCreate(['business_id' => null, 'key' => 'whatsapp_enabled'], ['value' => '1']);
        Setting::updateOrCreate(['business_id' => null, 'key' => WhatsAppQuota::DEFAULT_KEY], ['value' => '100']);

        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o@abaad.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->customer = Customer::create(['business_id' => $this->shop->id, 'name' => 'زبون', 'phone' => '91234567']);
    }

    private function line(): WhatsAppConnection
    {
        return WhatsAppConnection::create([
            'owner_type' => WhatsAppMode::OWNER_PLATFORM, 'purpose' => WhatsAppMode::PURPOSE_NOTIFICATIONS,
            'phone_number_id' => 'PN', 'waba_id' => 'WABA-1', 'display_phone_number' => '+968 7114 1624',
            'access_token' => 'tok-0123456789abcdef', 'status' => WhatsAppConnection::ACTIVE, 'connected_at' => now(),
        ]);
    }

    private function template(?string $metaStatus = WhatsAppTemplates::APPROVED): WhatsAppTemplateMapping
    {
        return WhatsAppTemplateMapping::create([
            'scope_type' => WhatsAppMode::OWNER_PLATFORM, 'business_id' => null,
            'event_type' => WhatsAppEvent::INVOICE_SEND, 'template_name' => WhatsAppEvent::INVOICE_SEND_TEMPLATE,
            'language_code' => 'ar', 'enabled' => true, 'meta_status' => $metaStatus,
            'body_by_language' => ['ar' => 'فاتورتك {{2}} من {{1}}: {{3}}'],
            'variable_mapping' => ['1' => 'business_name', '2' => 'invoice_number', '3' => 'invoice_link'],
        ]);
    }

    private function invoice(?Business $shop = null, string $status = CustomerInvoice::ISSUED): CustomerInvoice
    {
        $shop ??= $this->shop;
        $customer = $shop->is($this->shop) ? $this->customer
            : Customer::create(['business_id' => $shop->id, 'name' => 'غريب', 'phone' => '97000000']);

        return CustomerInvoice::create([
            'business_id' => $shop->id, 'customer_id' => $customer->id, 'number' => 'CINV-'.random_int(100, 99999),
            'status' => $status, 'issued_at' => now()->toDateString(), 'due_at' => now()->addDays(5)->toDateString(),
            'subtotal' => 10, 'discount_total' => 0, 'tax_total' => 0, 'total' => 10, 'customer_name' => $customer->name,
        ]);
    }

    private function send(CustomerInvoice $invoice, ?User $as = null)
    {
        return $this->actingAs($as ?? $this->owner)->post('/admin/customer-invoices/'.$invoice->id.'/whatsapp-send');
    }

    public function test_an_unapproved_template_refuses_with_a_reason_and_writes_nothing(): void
    {
        Queue::fake();
        $this->line();
        $invoice = $this->invoice();

        foreach ([null, WhatsAppTemplates::MISSING, 'PENDING'] as $state) {
            WhatsAppTemplateMapping::query()->delete();
            // الحالُ المجهول لا يكفي زرًّا يضغطه إنسان: المجهولُ والمفقودُ والمعلَّقُ كلُّها امتناع
            $this->template($state);

            $this->send($invoice)
                ->assertSessionHas('toast', fn ($t) => $t['type'] === 'danger' && str_contains($t['msg'], 'غير معتمَد') && isset($t['link']));
        }

        // وبلا صفٍّ للقالب أصلًا
        WhatsAppTemplateMapping::query()->delete();
        $this->send($invoice)->assertSessionHas('toast', fn ($t) => $t['type'] === 'danger');

        $this->assertSame(0, WhatsAppMessage::count(), 'كُتب صفٌّ لرسالةٍ لم تجز');
        Queue::assertNothingPushed();
    }

    public function test_an_unready_connection_or_a_missing_number_refuse_without_a_row(): void
    {
        Queue::fake();
        $this->template();
        $invoice = $this->invoice();

        // لا وصلة
        $this->send($invoice)->assertSessionHas('toast', fn ($t) => $t['type'] === 'danger');

        // وصلةٌ بلا رقم للعميل
        $this->line();
        $this->customer->forceFill(['phone' => null])->save();
        $this->send($this->invoice())->assertSessionHas('toast', fn ($t) => $t['type'] === 'danger' && str_contains($t['msg'], 'لا رقم واتساب'));

        $this->assertSame(0, WhatsAppMessage::count());
        Queue::assertNothingPushed();
    }

    public function test_a_ready_connection_queues_exactly_one_message_even_when_clicked_twice(): void
    {
        Queue::fake();
        $this->line();
        $this->template();
        $invoice = $this->invoice();

        $this->send($invoice)->assertSessionHas('toast', fn ($t) => $t['type'] === 'success');
        $this->send($invoice)->assertSessionHas('toast', fn ($t) => $t['type'] === 'info');

        $rows = WhatsAppMessage::where('customer_invoice_id', $invoice->id)->get();
        $this->assertCount(1, $rows);
        $this->assertSame(WhatsAppStatus::QUEUED, $rows[0]->status);
        $this->assertSame(WhatsAppEvent::INVOICE_SEND, $rows[0]->event_type);
        $this->assertSame($this->shop->id, (int) $rows[0]->business_id);
        Queue::assertPushed(SendWhatsAppMessage::class, 1);
    }

    public function test_a_failed_send_can_be_tried_again_and_a_later_click_is_not_blocked_by_it(): void
    {
        Queue::fake();
        $this->line();
        $this->template();
        $invoice = $this->invoice();

        $this->send($invoice);
        WhatsAppMessage::query()->update(['status' => WhatsAppStatus::FAILED]);
        $this->send($invoice)->assertSessionHas('toast', fn ($t) => $t['type'] === 'success');

        $this->assertSame(2, WhatsAppMessage::where('customer_invoice_id', $invoice->id)->count());
        Queue::assertPushed(SendWhatsAppMessage::class, 2);
    }

    public function test_a_stuck_queued_message_still_blocks_a_second_click_after_the_window(): void
    {
        Queue::fake();
        $this->line();
        $this->template();
        $invoice = $this->invoice();

        $this->send($invoice);
        WhatsAppMessage::query()->update(['created_at' => now()->subMinutes(11)]);
        $this->send($invoice)->assertSessionHas('toast', fn ($t) => $t['type'] === 'info');

        $this->assertSame(1, WhatsAppMessage::count());
        Queue::assertPushed(SendWhatsAppMessage::class, 1);

        // وبعد أن خرجت وانقضت النافذة تُرسَل ثانيةً بقرار التاجر
        WhatsAppMessage::query()->update(['status' => WhatsAppStatus::SENT]);
        $this->send($invoice)->assertSessionHas('toast', fn ($t) => $t['type'] === 'success');
        $this->assertSame(2, WhatsAppMessage::count());
    }

    public function test_the_job_sends_the_secure_link_and_the_log_says_so_only_after_it_left(): void
    {
        $this->line();
        $this->template();
        $invoice = $this->invoice();
        Queue::fake();
        $this->send($invoice);
        $message = WhatsAppMessage::firstOrFail();
        $this->assertSame(WhatsAppStatus::QUEUED, $message->status);

        Http::fake(['*messages*' => Http::response(['messages' => [['id' => 'wamid.X']]], 200)]);
        (new SendWhatsAppMessage($message->id))->handle();

        $this->assertSame(WhatsAppStatus::SENT, $message->fresh()->status);
        // ولا نصَّ يُحفظ في السجلّ — فيه الرابطُ الآمن
        $this->assertNull($message->fresh()->body_snapshot);
        $this->assertStringNotContainsString((string) PublicDocument::token($invoice), json_encode($message->fresh()->getAttributes(), JSON_UNESCAPED_SLASHES));
        $url = PublicDocument::url($invoice->fresh());
        Http::assertSent(fn ($r) => str_contains(json_encode($r->data(), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), $url)
            && $r->data()['template']['name'] === WhatsAppEvent::INVOICE_SEND_TEMPLATE);
    }

    public function test_another_shops_invoice_is_a_404_and_writes_nothing(): void
    {
        Queue::fake();
        $this->line();
        $this->template();
        $other = Business::create(['name' => 'متجر آخر', 'type' => 'عام', 'status' => 'نشط', 'whatsapp_enabled' => true]);
        $foreign = $this->invoice($other);

        $this->send($foreign)->assertNotFound();

        $this->assertSame(0, WhatsAppMessage::count());
        Queue::assertNothingPushed();
    }

    public function test_the_door_is_the_orders_section_and_the_screen_hands_the_panel_to_those_who_may(): void
    {
        Queue::fake();
        $this->line();
        $this->template();
        $invoice = $this->invoice();
        $cashier = User::create([
            'business_id' => $this->shop->id, 'name' => 'كاشير', 'email' => 'c@abaad.om',
            'password' => bcrypt('x'), 'role' => 'cashier', 'status' => 'نشط',
        ]);

        $this->send($invoice, $cashier)->assertForbidden();
        $this->assertSame(0, WhatsAppMessage::count());

        $this->actingAs($this->owner)->get('/admin/customer-invoices/'.$invoice->id)
            ->assertInertia(fn ($page) => $page->where('whatsappSend.available', true)->where('whatsappSend.reason', null));

        // ومسودّةٌ لا تُرسَل ولا تُرسم لها اللوحة
        $draft = $this->invoice(null, CustomerInvoice::DRAFT);
        $this->actingAs($this->owner)->get('/admin/customer-invoices/'.$draft->id)
            ->assertInertia(fn ($page) => $page->missing('whatsappSend'));
        $this->send($draft)->assertSessionHas('toast', fn ($t) => $t['type'] === 'danger');
        $this->assertSame(0, WhatsAppMessage::count());
    }

    public function test_the_screen_says_why_automatic_sending_is_unavailable_and_reads_the_log_status(): void
    {
        Queue::fake();
        $this->line();
        $this->template('PENDING');
        $invoice = $this->invoice();

        $this->actingAs($this->owner)->get('/admin/customer-invoices/'.$invoice->id)
            ->assertInertia(fn ($page) => $page->where('whatsappSend.available', false)
                ->where('whatsappSend.reason', fn ($r) => str_contains($r, 'غير معتمَد'))
                ->where('whatsappSend.last', null));

        WhatsAppTemplateMapping::query()->update(['meta_status' => WhatsAppTemplates::APPROVED]);
        $this->send($invoice);

        $this->actingAs($this->owner)->get('/admin/customer-invoices/'.$invoice->id)
            ->assertInertia(fn ($page) => $page->where('whatsappSend.last.status', WhatsAppStatus::QUEUED)
                ->where('whatsappSend.last.label', WhatsAppStatus::label(WhatsAppStatus::QUEUED)));
    }

    public function test_the_global_switch_is_off_by_default_in_config(): void
    {
        $this->assertFalse((bool) (require base_path('config/whatsapp.php'))['invoice_send_enabled']);
    }

    public function test_with_the_switch_off_an_approved_template_and_a_ready_line_still_refuse_and_write_nothing(): void
    {
        Queue::fake();
        Http::fake();
        config(['whatsapp.invoice_send_enabled' => false]);
        $this->line();
        $this->template();
        $invoice = $this->invoice();

        $this->assertSame('switch_off', InvoiceWhatsAppSend::unavailable($invoice));

        $this->send($invoice)->assertSessionHas('toast', fn ($t) => $t['type'] === 'danger'
            && str_contains($t['msg'], 'غير مفعّل بعد') && isset($t['link']));
        $this->send($invoice);

        $this->assertSame(0, WhatsAppMessage::count());
        Queue::assertNothingPushed();
        Http::assertNothingSent();

        $this->actingAs($this->owner)->get('/admin/customer-invoices/'.$invoice->id)
            ->assertInertia(fn ($page) => $page->where('whatsappSend.available', false)
                ->where('whatsappSend.reason', 'الإرسال الآلي للفواتير غير مفعّل بعد — شارك الرابط يدويًا.'));
    }

    public function test_the_off_reason_has_an_english_key(): void
    {
        app()->setLocale('en');
        $this->assertSame('Automatic invoice sending is not enabled yet — share the link manually.', InvoiceWhatsAppSend::reason('switch_off'));
    }

    public function test_with_the_switch_on_one_message_is_queued_and_a_double_click_gives_one(): void
    {
        Queue::fake();
        config(['whatsapp.invoice_send_enabled' => true]);
        $this->line();
        $this->template();
        $invoice = $this->invoice();

        $this->send($invoice);
        $this->send($invoice);

        $this->assertSame(1, WhatsAppMessage::where('customer_invoice_id', $invoice->id)->count());
        Queue::assertPushed(SendWhatsAppMessage::class, 1);
    }

    private function ownLine(Business $shop): WhatsAppConnection
    {
        return WhatsAppConnection::create([
            'owner_type' => WhatsAppMode::OWNER_BUSINESS, 'business_id' => $shop->id, 'purpose' => WhatsAppMode::PURPOSE_NOTIFICATIONS,
            'phone_number_id' => 'PN-'.$shop->id, 'waba_id' => 'WABA-'.$shop->id, 'display_phone_number' => '+968 7000 000'.$shop->id,
            'access_token' => 'tok-own-'.$shop->id, 'status' => WhatsAppConnection::ACTIVE, 'connected_at' => now(),
        ]);
    }

    public function test_a_shops_invoice_never_resolves_another_shops_connection(): void
    {
        $b = Business::create(['name' => 'متجر ب', 'type' => 'عام', 'status' => 'نشط', 'whatsapp_enabled' => true,
            'whatsapp_mode' => WhatsAppMode::BUSINESS_OWN, 'whatsapp_shared_allowed' => false]);
        $bLine = $this->ownLine($b);
        $this->shop->forceFill(['whatsapp_mode' => WhatsAppMode::BUSINESS_OWN, 'whatsapp_shared_allowed' => false])->save();

        // المتجر أ بلا وصلةٍ لنفسه: لا يرى وصلة ب ولا وصلة أبعاد
        $this->line();
        $this->assertNull(WhatsAppConnections::resolve($this->shop->fresh()));
        $this->assertSame($bLine->id, WhatsAppConnections::resolve($b->fresh())?->id);

        $this->template();
        Queue::fake();
        $invoice = $this->invoice();
        $this->assertNotNull(InvoiceWhatsAppSend::unavailable($invoice));
        $this->send($invoice);
        $this->assertSame(0, WhatsAppMessage::count());
        Queue::assertNothingPushed();
    }

    public function test_a_shop_whose_mode_forbids_the_shared_number_is_unavailable_not_falling_back(): void
    {
        Queue::fake();
        $this->line(); // رقم أبعاد جاهز
        $this->template();
        $this->shop->forceFill(['whatsapp_shared_allowed' => false])->save();
        $invoice = $this->invoice();

        $this->assertSame(WhatsAppMode::BUSINESS_OWN, \App\Support\WhatsAppFeature::effectiveMode($this->shop->fresh()));
        $this->assertNull(WhatsAppConnections::resolve($this->shop->fresh()));
        $this->assertNotNull(InvoiceWhatsAppSend::unavailable($invoice));

        $this->send($invoice)->assertSessionHas('toast', fn ($t) => $t['type'] === 'danger');
        $this->assertSame(0, WhatsAppMessage::count());
        Queue::assertNothingPushed();
    }

    public function test_the_manual_remind_button_is_untouched(): void
    {
        $invoice = $this->invoice();

        $route = app('router')->getRoutes()->getByName('admin.customerInvoices.remind');
        $this->assertSame('admin/customer-invoices/{id}/remind', $route->uri());
        $this->assertStringEndsWith('CustomerInvoiceController@remind', $route->getActionName());

        $this->actingAs($this->owner)->post('/admin/customer-invoices/'.$invoice->id.'/remind')
            ->assertSessionHas('toast', fn ($t) => str_starts_with($t['link']['url'] ?? '', 'https://wa.me/968'));
        $this->assertSame(0, WhatsAppMessage::count(), '«ذكّره» لا يُدرج رسالةً');
    }
}
