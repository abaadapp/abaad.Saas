<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Expense;
use App\Models\GoodsReceiptNote;
use App\Models\PurchaseOrder;
use App\Models\Supplier;
use App\Models\SupplierInvoice;
use App\Models\User;
use App\Support\InvoiceAttachments;
use App\Support\Ledger;
use App\Support\SafeAttachment;
use App\Support\SupplierInvoices;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * مرفقٌ يُسمّى `.pdf` وهو HTML أو SVG فيه سكربتٌ كان يُقبل ويُعرض inline في أصل لوحة الإدارة.
 *
 * فالرفعُ يفحص البايتاتِ لا الاسمَ وحدَه، والتقديمُ لا يعرض inline إلّا
 * صورةً مسطّحةً أو PDF — ولو كان الملفّ مخزَّنًا قبل هذا الإصلاح.
 */
class AnAttachmentIsCheckedByItsBytesAndServedSafelyTest extends TestCase
{
    use RefreshDatabase;

    private const HTML = '<html><body><script>fetch("/admin/leak")</script></body></html>';

    private const SVG = '<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(document.cookie)</script></svg>';

    private Business $business;

    private User $owner;

    private Supplier $supplier;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('local');

        $this->business = Business::create(['name' => 'زهور مسقط', 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $this->business->id, 'name' => 'الرئيسي']);
        Ledger::seedChart($this->business->id);
        $this->owner = User::create([
            'business_id' => $this->business->id, 'name' => 'المالك', 'email' => 'o@abaad.om',
            'password' => bcrypt('password'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->supplier = Supplier::create(['business_id' => $this->business->id, 'name' => 'ورد الخليج']);
    }

    /** @return array<string, string> امتدادٌ → بايتاتُ ملفٍّ حقيقيّ من ذلك النوع */
    public static function realBytes(): array
    {
        $box = fn (string $brand) => pack('N', 24).'ftyp'.$brand."\0\0\0\0".'mif1'.$brand;

        return [
            'jpg' => "\xFF\xD8\xFF\xE0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00\xFF\xD9",
            'jpeg' => "\xFF\xD8\xFF\xE0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00\xFF\xD9",
            'png' => base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='),
            'webp' => 'RIFF'.pack('V', 26).'WEBPVP8 '.str_repeat("\0", 20),
            'pdf' => "%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n",
            'heic' => $box('heic').str_repeat("\0", 32),
        ];
    }

    public static function everyAllowedType(): array
    {
        return array_map(fn ($b) => [$b], array_keys(self::realBytes()));
    }

    private function real(string $ext): UploadedFile
    {
        return UploadedFile::fake()->createWithContent('ورقة.'.$ext, self::realBytes()[$ext]);
    }

    /** @return array<string, array{0: string, 1: string}> */
    public static function disguised(): array
    {
        return [
            'html as pdf' => ['invoice.pdf', self::HTML],
            'svg as png' => ['invoice.png', self::SVG],
            'svg as pdf' => ['invoice.pdf', self::SVG],
            'html as jpg' => ['photo.jpg', self::HTML],
            'html as heic' => ['photo.heic', self::HTML],
            'empty as pdf' => ['empty.pdf', ''],
            'png named pdf' => ['scan.pdf', ''], // يُستبدل أدناه
            'pdf named png' => ['scan.png', ''], // يُستبدل أدناه
            'pdf named jpg' => ['scan.jpg', ''], // يُستبدل أدناه
        ];
    }

    private function bad(string $name, string $content): UploadedFile
    {
        if ($name === 'scan.pdf') {
            $content = self::realBytes()['png'];
        } elseif (str_starts_with($name, 'scan.')) {
            $content = self::realBytes()['pdf'];
        }

        return UploadedFile::fake()->createWithContent($name, $content);
    }

    /* ================== الرفع ================== */

    #[DataProvider('disguised')]
    public function test_a_disguised_file_is_refused_on_a_supplier_bill(string $name, string $content): void
    {
        $this->actingAs($this->owner)->post(route('admin.purchases.invoices.store'), [
            'supplier_id' => $this->supplier->id, 'supplier_ref' => 'S-1',
            'issued_at' => now()->toDateString(), 'subtotal' => 100, 'tax' => 0,
            'attachment' => $this->bad($name, $content),
        ])->assertSessionHasErrors('attachment');

        $this->assertSame(0, SupplierInvoice::count());
        $this->assertSame([], Storage::disk('local')->allFiles());
    }

    #[DataProvider('disguised')]
    public function test_a_disguised_file_is_refused_on_an_expense(string $name, string $content): void
    {
        $this->actingAs($this->owner)->post(route('admin.expenses.store'), [
            'type' => 'إيجار', 'amount' => 300, 'status' => 'غير مدفوع',
            'attachment' => $this->bad($name, $content),
        ])->assertSessionHasErrors('attachment');

        $this->assertSame(0, Expense::count());
        $this->assertSame([], Storage::disk('local')->allFiles());
    }

    #[DataProvider('disguised')]
    public function test_a_disguised_file_is_refused_on_a_purchase_order(string $name, string $content): void
    {
        $this->actingAs($this->owner)->post(route('admin.purchases.store'), [
            'supplier_id' => $this->supplier->id,
            'attachment' => $this->bad($name, $content),
        ])->assertSessionHasErrors('attachment');

        $this->assertSame(0, PurchaseOrder::count());
        $this->assertSame([], Storage::disk('local')->allFiles());
    }

    #[DataProvider('disguised')]
    public function test_a_disguised_file_is_refused_on_a_goods_receipt_and_a_payment_receipt(string $name, string $content): void
    {
        $po = $this->order();

        $this->actingAs($this->owner)->post(route('admin.purchases.receive', $po->id), [
            'attachment' => $this->bad($name, $content),
        ])->assertSessionHasErrors('attachment');

        $this->actingAs($this->owner)->post(route('admin.purchases.receipt', $po->id), [
            'receipt' => $this->bad($name, $content),
        ])->assertSessionHasErrors('receipt');

        $this->assertSame(0, GoodsReceiptNote::count());
        $this->assertNull($po->fresh()->receipt);
        $this->assertSame([], Storage::disk('local')->allFiles());
    }

    #[DataProvider('disguised')]
    public function test_a_disguised_file_is_refused_on_a_customer_invoice_paper(string $name, string $content): void
    {
        $v = Validator::make(['attachments' => [$this->bad($name, $content)]], InvoiceAttachments::rules('attachments'));

        $this->assertTrue($v->fails());
        $this->assertTrue($v->errors()->has('attachments.0'));
    }

    /** وكلُّ نوعٍ مسموحٍ حقيقيّ يُقبل كما كان على كلّ نموذج */
    public function test_a_real_file_of_every_allowed_type_is_still_accepted(): void
    {
        foreach (array_keys(self::realBytes()) as $ext) {
            $this->actingAs($this->owner)->post(route('admin.purchases.invoices.store'), [
                'supplier_id' => $this->supplier->id, 'supplier_ref' => 'R-'.$ext,
                'issued_at' => now()->toDateString(), 'subtotal' => 100, 'tax' => 0,
                'attachment' => $this->real($ext),
            ])->assertSessionHasNoErrors();

            $this->actingAs($this->owner)->post(route('admin.expenses.store'), [
                'type' => 'إيجار '.$ext, 'amount' => 300, 'status' => 'غير مدفوع',
                'attachment' => $this->real($ext),
            ])->assertSessionHasNoErrors();

            $po = $this->order('PO-'.$ext);
            $this->actingAs($this->owner)->post(route('admin.purchases.receive', $po->id), [
                'attachment' => $this->real($ext),
            ])->assertSessionHasNoErrors();
            $this->actingAs($this->owner)->post(route('admin.purchases.receipt', $po->id), [
                'receipt' => $this->real($ext),
            ])->assertSessionHasNoErrors();

            $v = Validator::make(['a' => [$this->real($ext)]], InvoiceAttachments::rules('a'));
            $this->assertFalse($v->fails(), $ext);
        }

        $this->assertSame(6, SupplierInvoice::count());
        $this->assertSame(6, Expense::count());
    }

    /** وصورةٌ حقيقيّة باسم صورةٍ أخرى (png باسم jpg) تُقبل وتُخدَم بنوعها من المحتوى */
    public function test_a_real_image_under_another_image_extension_is_accepted_and_served_by_its_content(): void
    {
        $this->actingAs($this->owner)->post(route('admin.purchases.invoices.store'), [
            'supplier_id' => $this->supplier->id, 'supplier_ref' => 'X-1',
            'issued_at' => now()->toDateString(), 'subtotal' => 100, 'tax' => 0,
            'attachment' => UploadedFile::fake()->createWithContent('scan.jpg', self::realBytes()['png']),
        ])->assertSessionHasNoErrors();

        $r = $this->actingAs($this->owner)
            ->get(route('admin.purchases.invoices.attachment', SupplierInvoice::firstOrFail()->id))->assertOk();

        $this->assertSame('image/png', $r->headers->get('Content-Type'));
        $this->assertStringStartsWith('inline', (string) $r->headers->get('Content-Disposition'));
    }

    /** والكشفُ عن HEIC لا يتوقّف على إصدار libmagic في الخادم */
    public function test_heic_is_recognised_from_its_box_not_from_the_libmagic_version(): void
    {
        $this->assertSame('image/heic', SafeAttachment::detect(self::realBytes()['heic']));
        $this->assertNull(SafeAttachment::detect(self::HTML));
        $this->assertNull(SafeAttachment::detect(self::SVG));
        $this->assertNull(SafeAttachment::detect(''));
    }

    /* ================== التقديم ================== */

    /** @return array<string, array{0: string, 1: string}> */
    public static function stored(): array
    {
        return [
            'html' => ['x.pdf', self::HTML],
            'svg' => ['x.png', self::SVG],
            'xml' => ['x.jpg', '<?xml version="1.0"?><a xmlns="http://www.w3.org/1999/xhtml"><script>1</script></a>'],
            'text with script' => ['x.pdf', "\n\n<script>alert(1)</script>"],
        ];
    }

    #[DataProvider('stored')]
    public function test_a_file_stored_before_the_fix_is_served_as_a_download_never_inline(string $name, string $content): void
    {
        foreach ($this->plantEveryDoor($name, $content) as $label => $url) {
            $r = $this->actingAs($this->owner)->get($url);

            $r->assertOk();
            $this->assertSame('nosniff', $r->headers->get('X-Content-Type-Options'), $label);
            $this->assertStringStartsWith('attachment', (string) $r->headers->get('Content-Disposition'), $label);
            $this->assertStringNotContainsString('inline', (string) $r->headers->get('Content-Disposition'), $label);
            $type = (string) $r->headers->get('Content-Type');
            $this->assertStringNotContainsString('html', $type, $label);
            $this->assertStringNotContainsString('svg', $type, $label);
            $this->assertStringNotContainsString('xml', $type, $label);
            $this->assertSame('application/octet-stream', $type, $label);
        }
    }

    /** وما كان حقيقيًّا يُفتح كما كان — inline وبنوعه */
    public function test_real_stored_files_still_open_inline_with_their_own_type(): void
    {
        $types = ['jpg' => 'image/jpeg', 'png' => 'image/png', 'webp' => 'image/webp', 'pdf' => 'application/pdf', 'heic' => 'image/heic'];

        foreach ($types as $ext => $mime) {
            $url = $this->plantEveryDoor('ورقة.'.$ext, self::realBytes()[$ext])['supplier bill'];
            $r = $this->actingAs($this->owner)->get($url);

            $r->assertOk();
            $this->assertStringStartsWith('inline', (string) $r->headers->get('Content-Disposition'), $ext);
            $this->assertSame($mime, $r->headers->get('Content-Type'), $ext);
            $this->assertSame('nosniff', $r->headers->get('X-Content-Type-Options'), $ext);
        }
    }

    /** وعزلُ المتجر كما كان: ملفُّ الجار لا يُفتح ولو كان سليمًا */
    public function test_a_neighbours_file_is_still_out_of_reach(): void
    {
        $other = Business::create(['name' => 'الجار', 'type' => 'عام', 'status' => 'نشط']);
        $theirSupplier = Supplier::create(['business_id' => $other->id, 'name' => 'مورّدهم']);
        $theirs = SupplierInvoice::create([
            'business_id' => $other->id, 'supplier_id' => $theirSupplier->id,
            'supplier_ref' => 'X-1', 'issued_at' => now()->toDateString(),
            'subtotal' => 100, 'total' => 100,
            'attachment' => 'supplier-invoices/'.$other->id.'/a.pdf', 'attachment_name' => 'a.pdf',
            'approval_status' => SupplierInvoices::PENDING,
        ]);
        Storage::disk('local')->put($theirs->attachment, self::realBytes()['pdf']);

        $this->actingAs($this->owner)
            ->get(route('admin.purchases.invoices.attachment', $theirs->id))->assertNotFound();
    }

    /* ================== أدوات ================== */

    private function order(string $number = 'PO-1'): PurchaseOrder
    {
        $po = PurchaseOrder::create([
            'business_id' => $this->business->id,
            'branch_id' => Branch::where('business_id', $this->business->id)->value('id'),
            'number' => $number, 'supplier_id' => $this->supplier->id,
            'status' => 'مُرسل', 'total' => 90, 'ordered_at' => now(),
        ]);
        $po->items()->create(['name' => 'باقة', 'cost' => 9, 'quantity' => 10]);

        return $po;
    }

    /** ‏‏رقمٌ لا يتكرّر: كان عشوائيًّا من أربع خانات، والاختبارُ يزرع خمسَ مرّاتٍ في المتجر نفسِه فيصطدم رقمان أحيانًا */
    private int $serial = 1000;

    /**
     * يزرع الملفَّ مباشرةً على القرص وفي الصفّ — كما بقي من قبل الإصلاح —
     * على كلّ باب يقرأ مرفقًا مخزَّنًا، ويردّ عناوينَها.
     *
     * @return array<string, string>
     */
    private function plantEveryDoor(string $name, string $content): array
    {
        $bid = $this->business->id;
        $put = function (string $dir) use ($name, $content) {
            $path = $dir.'/'.bin2hex(random_bytes(6)).'.'.pathinfo($name, PATHINFO_EXTENSION);
            Storage::disk('local')->put($path, $content);

            return $path;
        };

        $bill = SupplierInvoice::create([
            'business_id' => $bid, 'supplier_id' => $this->supplier->id,
            'supplier_ref' => 'P-'.(++$this->serial), 'issued_at' => now()->toDateString(),
            'subtotal' => 100, 'total' => 100,
            'attachment' => $put("supplier-invoices/$bid"), 'attachment_name' => $name,
            'approval_status' => SupplierInvoices::PENDING,
        ]);

        $expense = Expense::create([
            'business_id' => $bid, 'reference' => 'EXP-'.(++$this->serial), 'type' => 'إيجار',
            'amount' => 500, 'status' => 'مدفوع', 'spent_at' => now(),
            'attachment' => $put("expenses/$bid"), 'attachment_name' => $name,
        ]);

        $po = $this->order('PO-'.(++$this->serial));
        $po->forceFill([
            'attachment' => $put("purchase-orders/$bid"), 'attachment_name' => $name,
            'receipt' => $put("purchase-receipts/$bid"), 'receipt_name' => $name,
        ])->save();

        $note = GoodsReceiptNote::create([
            'business_id' => $bid, 'purchase_order_id' => $po->id, 'number' => 'GRN-'.(++$this->serial),
            'status' => 'قيد الاعتماد', 'received_at' => now(),
            'attachment' => $put("receipts/$bid"), 'attachment_name' => $name,
        ]);

        return [
            'supplier bill' => route('admin.purchases.invoices.attachment', $bill->id),
            'expense' => route('admin.expenses.attachment', $expense->id),
            'purchase order' => route('admin.purchases.attachment', $po->id),
            'payment receipt' => route('admin.purchases.receiptFile', $po->id),
            'goods receipt' => route('admin.inventory.receipts.attachment', $note->id),
        ];
    }
}
