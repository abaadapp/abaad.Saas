<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Category;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\Supplier;
use App\Models\User;
use App\Support\Archive\Book;
use App\Support\Archive\Text;
use App\Support\Books;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\RichText\RichText;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use Tests\TestCase;

/**
 * نصٌّ يكتبه التاجر ويبدأ بـ «=» يُكتب في ملفّ التصدير نصًّا كما أُدخل — لا صيغة.
 *
 * كانت أبوابُ PhpSpreadsheet تمرّ بالرابط الافتراضيّ للقيم فتحوّل «=1+1»
 * في اسم مورّدٍ إلى صيغةٍ تُنفَّذ عند فتح الملفّ (حقنُ صيغ). والأرقام تبقى
 * أرقامًا، والتواريخ كما كانت.
 */
class ExportsWriteMerchantTextAsTextNeverAsFormulaTest extends TestCase
{
    use RefreshDatabase;

    private const PAYLOAD = '=1+1';

    private const LINK = '=HYPERLINK("http://example.invalid","اضغط")';

    private Business $shop;

    private User $owner;

    private Branch $branch;

    protected function setUp(): void
    {
        parent::setUp();
        $this->app->setLocale('ar');

        $this->shop = Business::create(['name' => 'متجري', 'type' => 'عام', 'status' => 'نشط']);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'مسقط']);
        Currency::create([
            'business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني',
            'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true,
        ]);
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o@abaad.om',
            'password' => bcrypt('password'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->actingAs($this->owner);
    }

    /** @return array<string, array{0: string, 1: mixed}> إحداثيّةٌ ← [نوع الخليّة، قيمتها] */
    private function cells(string $bytes): array
    {
        $path = tempnam(sys_get_temp_dir(), 'fx').'.xlsx';
        file_put_contents($path, $bytes);
        $book = IOFactory::createReader('Xlsx')->load($path);
        @unlink($path);

        $out = [];
        foreach ($book->getAllSheets() as $sheet) {
            foreach ($sheet->getRowIterator() as $row) {
                foreach ($row->getCellIterator() as $cell) {
                    if ($cell->getValue() === null) {
                        continue;
                    }
                    $value = $cell->getValue();
                    $type = $cell->getDataType();
                    // النصُّ المضمَّن (inlineStr) يقرؤه PhpSpreadsheet نصًّا غنيًّا — وهو نصّ
                    if ($value instanceof RichText) {
                        $value = (string) $value;
                        $type = DataType::TYPE_STRING;
                    }
                    $out[$sheet->getTitle().'!'.$cell->getCoordinate()] = [$type, $value];
                }
            }
        }

        return $out;
    }

    /** يؤكّد: كلُّ خليّةٍ قيمتُها $text نصٌّ لا صيغة، وأنّها موجودة، وأنّ لا صيغةَ في الملفّ كلّه */
    private function assertWrittenAsText(string $bytes, string $text): void
    {
        $cells = $this->cells($bytes);
        $found = array_filter($cells, fn ($c) => $c[1] === $text);

        $this->assertNotEmpty($found, "القيمةُ «{$text}» غابت عن الملفّ");
        foreach ($found as $where => [$type, $value]) {
            $this->assertSame(DataType::TYPE_STRING, $type, "{$where} كُتبت صيغةً لا نصًّا");
        }
        $formulas = array_filter($cells, fn ($c) => $c[0] === DataType::TYPE_FORMULA);
        $this->assertSame([], array_keys($formulas), 'في الملفّ خلايا صيغة');
    }

    private function download(string $route, array $query = []): string
    {
        return $this->get($this->exportRoute($route, $query))->assertOk()->streamedContent();
    }

    /* ---------------------------- أبواب PhpSpreadsheet ---------------------------- */

    public function test_the_supplier_export_writes_text_not_formulas(): void
    {
        Supplier::create(['business_id' => $this->shop->id, 'name' => self::PAYLOAD, 'phone' => '90000001', 'contact_person' => self::LINK]);

        $bytes = $this->download('admin.suppliers.export.xlsx');

        $this->assertWrittenAsText($bytes, self::PAYLOAD);
        $this->assertWrittenAsText($bytes, self::LINK);
        // الهاتف كما كان يُكتب قبل الإصلاح — لا يتغيّر نوعُه
        $phone = array_values(array_filter($this->cells($bytes), fn ($c) => (string) $c[1] === '90000001'));
        $this->assertCount(1, $phone);
        $this->assertSame(DataType::TYPE_NUMERIC, $phone[0][0]);
    }

    public function test_the_customer_import_file_writes_text_not_formulas(): void
    {
        Customer::create(['business_id' => $this->shop->id, 'name' => self::PAYLOAD, 'phone' => '90000002', 'address' => self::LINK, 'points' => 7]);

        $bytes = $this->download('admin.customers.export.xlsx');

        $this->assertWrittenAsText($bytes, self::PAYLOAD);
        $this->assertWrittenAsText($bytes, self::LINK);
        $points = array_values(array_filter($this->cells($bytes), fn ($c) => $c[1] === 7));
        $this->assertCount(1, $points);
        $this->assertSame(DataType::TYPE_NUMERIC, $points[0][0], 'النقاط رقمٌ ويبقى رقمًا');
    }

    public function test_the_product_export_writes_text_not_formulas(): void
    {
        Category::create(['business_id' => $this->shop->id, 'name' => self::LINK]);
        Product::create([
            'business_id' => $this->shop->id, 'name' => self::PAYLOAD, 'category_id' => Category::first()->id,
            'sku' => '007', 'barcode' => '0001234567890', 'price' => 12.5, 'cost' => 4, 'quantity' => 12, 'alert_qty' => 3, 'active' => true,
        ]);

        $bytes = $this->download('admin.products.export.xlsx');

        $this->assertWrittenAsText($bytes, self::PAYLOAD);
        $this->assertWrittenAsText($bytes, self::LINK);
        $price = array_values(array_filter($this->cells($bytes), fn ($c) => (float) $c[1] === 12.5 && $c[0] === DataType::TYPE_NUMERIC));
        $this->assertCount(1, $price, 'السعر رقمٌ ويبقى رقمًا');
        $sku = array_values(array_filter($this->cells($bytes), fn ($c) => $c[1] === '007'));
        $this->assertSame(DataType::TYPE_STRING, $sku[0][0], 'SKU يبقى نصًّا بصفره');
    }

    public function test_the_sales_report_writes_text_not_formulas(): void
    {
        $product = Product::create([
            'business_id' => $this->shop->id, 'name' => self::PAYLOAD,
            'price' => 100, 'cost' => 60, 'quantity' => 500, 'alert_qty' => 1, 'active' => true,
        ]);
        $order = Order::create([
            'business_id' => $this->shop->id, 'branch_id' => $this->branch->id,
            'customer_name' => 'زبون', 'employee_name' => 'المالك', 'user_id' => $this->owner->id,
            'number' => 'INV-1', 'status' => 'مكتمل', 'payment_status' => 'مدفوع', 'is_held' => false,
            'payment_method' => 'نقدي', 'channel' => 'pos',
            'subtotal' => 100, 'discount' => 0, 'tax' => 0, 'total' => 100, 'ordered_at' => now(),
        ]);
        OrderItem::create([
            'order_id' => $order->id, 'product_id' => $product->id, 'name' => $product->name,
            'price' => 100, 'quantity' => 1, 'cost' => 60, 'total' => 100,
        ]);
        Books::recordSale($order);

        $bytes = $this->download('admin.reports.xlsx');

        $this->assertWrittenAsText($bytes, self::PAYLOAD);
        $sold = array_filter($this->cells($bytes), fn ($c) => $c[1] === 1 && $c[0] === DataType::TYPE_NUMERIC);
        $this->assertNotEmpty($sold, 'عددُ المُباع رقمٌ ويبقى رقمًا');
    }

    public function test_the_archive_book_writes_text_not_formulas(): void
    {
        $path = tempnam(sys_get_temp_dir(), 'bk').'.xlsx';
        $book = Book::start('Sales', true);
        $book->caption([self::LINK]);
        $book->head(['A', 'B', 'C']);
        $book->row([self::PAYLOAD, 5, new Text(self::LINK)]);
        $book->saveTo($path);
        $book->close();

        $bytes = file_get_contents($path);
        @unlink($path);

        $this->assertWrittenAsText($bytes, self::PAYLOAD);
        $this->assertWrittenAsText($bytes, self::LINK);
        $five = array_values(array_filter($this->cells($bytes), fn ($c) => $c[1] === 5));
        $this->assertSame(DataType::TYPE_NUMERIC, $five[0][0]);
    }

    /* ---------------------- الكاتبُ الخاصّ (Exports/XlsxWriter) ---------------------- */

    public function test_the_list_exports_were_never_exposed(): void
    {
        Supplier::create(['business_id' => $this->shop->id, 'name' => self::PAYLOAD]);
        Customer::create(['business_id' => $this->shop->id, 'name' => self::PAYLOAD]);
        Product::create([
            'business_id' => $this->shop->id, 'name' => self::PAYLOAD,
            'price' => 3, 'cost' => 1, 'quantity' => 1, 'alert_qty' => 1, 'active' => true,
        ]);

        foreach (['admin.suppliers.xlsx', 'admin.customers.xlsx', 'admin.products.xlsx'] as $route) {
            $this->assertWrittenAsText($this->download($route), self::PAYLOAD);
        }
    }

    /* -------------------------- قراءةُ الاستيراد لا تتأثّر -------------------------- */

    public function test_the_default_binder_is_not_replaced_process_wide(): void
    {
        $this->download('admin.suppliers.export.xlsx');

        // مصنّفٌ جديدٌ لا يعرف شيئًا عن التصدير: يبقى سلوكُه الافتراضيّ كما هو
        $fresh = new Spreadsheet;
        $fresh->getActiveSheet()->setCellValue('A1', '=1+1');

        $this->assertSame(DataType::TYPE_FORMULA, $fresh->getActiveSheet()->getCell('A1')->getDataType());
    }

    /* ----------------- الرموزُ الأخرى: + - @ لا تصير صيغةً في xlsx ----------------- */

    public function test_plus_minus_and_at_are_never_formulas_in_xlsx(): void
    {
        $names = ['+968 9000 0003', '-5', '@SUM(1)', '+1+1'];
        foreach ($names as $name) {
            Supplier::create(['business_id' => $this->shop->id, 'name' => $name]);
        }

        $cells = $this->cells($this->download('admin.suppliers.export.xlsx'));

        $this->assertSame([], array_keys(array_filter($cells, fn ($c) => $c[0] === DataType::TYPE_FORMULA)));
        $this->assertContains('@SUM(1)', array_column($cells, 1));
        $this->assertContains('+968 9000 0003', array_column($cells, 1));
    }
}
