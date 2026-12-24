<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Category;
use App\Models\ImportBatch;
use App\Models\InventoryMovement;
use App\Models\JournalEntry;
use App\Models\OrderItem;
use App\Models\Business;
use App\Models\Product;
use App\Models\Setting;
use App\Support\Activity;
use App\Exceptions\LedgerRefused;
use App\Support\Demo;
use App\Support\Ledger;
use App\Support\Permissions;
use App\Support\Exports\PdfRows;
use App\Support\ImportSession;
use App\Support\StockLedger;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use App\Support\Pdf;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use App\Support\Sheet;
use App\Support\SheetRefused;
use App\Support\TenantExportGuard;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;

/**
 * تصدير المنتجات واستيرادها — نظير CustomerImportExportController.
 *
 * الغرض الأول نقل تاجرٍ من نظامه السابق: يصدّر من هناك، يعدّل الأعمدة، يرفع
 * هنا. فالتصدير هنا **بيانات لا تقرير**: ترويسة في الصف الأول وأعمدة مطابقة
 * لما يقبله الاستيراد حرفيًّا، حتى يدور الملف كاملًا. تصدير المنتجات القديم
 * (products.xlsx) تقريرٌ للطباعة فيه عنوان ومعرّف وحالة محسوبة — لا يصلح
 * للعودة، وبقي كما هو.
 *
 * وأخطر ما هنا الكمية: كتابتها في products.quantity وحدها تكسر التوازن
 * «مجموع الفروع = كمية المنتج» الذي يقوم عليه بيع الفروع. فكل كمية تمرّ
 * عبر BranchStock — والتحديث يُطبّق **الفرق** لا الكمية كاملة.
 */
class ProductImportExportController extends Controller
{
    private const SESSION_KEY = 'product_import';
    private const ALLOWED_EXT = ['csv', 'xls', 'xlsx', 'xlsm'];

    /**
     * سقف صفوف الملف الواحد. الصفوف الخام تُحفظ في الجلسة ليمكن إعادة إسناد
     * الأعمدة بلا رفعٍ ثانٍ — وجلسةٌ بلا سقف تنفجر عند ملفٍ بعشرين ألف صنف.
     * وما يُقتطع يُعلَن في المعاينة: اقتطاعٌ صامت يُقرأ على أنه استيراد كامل.
     */
    private const MAX_ROWS = 2000;

    private function bid(): int { return TenantExportGuard::businessId(); }

    /** أعمدة الملف بترتيبها (تُستخدم للتصدير وللاستيراد معًا) */
    private function columns(): array
    {
        return [
            __('الاسم'), __('القسم'), 'SKU', __('الباركود'), __('السعر'), __('التكلفة'),
            __('الكمية'), __('حد التنبيه'), __('الضريبة %'), __('الخصم %'), __('الحالة'),
            /* وآخرًا لا وسطًا: ملفٌّ بلا ترويسة يُقرأ بالترتيب القياسيّ، وما سبق المفتاحَ لا يتزحزح */
            __('مرتبط بالمخزون'),
            // وقناتا البيع بعده، آخرًا كذلك — انظر `Product::sellsAtPos`
            __('نقطة البيع'), __('المتجر الإلكتروني'),
        ];
    }

    private function productRows(): array
    {
        return Product::where('business_id', $this->bid())
            ->with('category')->orderBy('id')->get()
            ->map(fn ($p) => [
                $p->name,
                $p->category?->name ?? '',
                (string) ($p->sku ?? ''),
                (string) ($p->barcode ?? ''),
                round((float) $p->price, 3),
                round((float) $p->cost, 3),
                (int) $p->quantity,
                (int) $p->alert_qty,
                round((float) $p->tax, 2),
                round((float) $p->discount, 2),
                $p->active ? __('مفعّل') : __('معطّل'),
                $p->tracksStock() ? __('نعم') : __('لا'),
                ($p->pos_enabled ?? true) ? __('نعم') : __('لا'),
                ($p->published ?? true) ? __('نعم') : __('لا'),
            ])->all();
    }

    /* ============================ تصدير Excel ============================ */
    public function exportXlsx()
    {
        $spreadsheet = new Spreadsheet();
        $sheet = $spreadsheet->getActiveSheet();
        $sheet->setRightToLeft(true);
        $sheet->setTitle(__('المنتجات'));

        $sheet->fromArray($this->columns(), null, 'A1');

        $lastCol = 'N';
        $sheet->getStyle("A1:{$lastCol}1")->getFont()->setBold(true)->getColor()->setRGB('FFFFFF');
        $sheet->getStyle("A1:{$lastCol}1")->getFill()->setFillType(Fill::FILL_SOLID)->getStartColor()->setRGB('111111');
        $sheet->getStyle("A1:{$lastCol}1")->getAlignment()->setHorizontal(Alignment::HORIZONTAL_CENTER);

        // SKU والباركود نصّان لا رقمان: أصفارٌ بادئة تضيع، و«5901234123457»
        // يُعرض 5.9E+12 فيعود من الملف باركودًا مختلفًا عن الملصق على الرفّ.
        $row = 2;
        foreach ($this->productRows() as $r) {
            $sheet->setCellValue("A{$row}", $r[0]);
            $sheet->setCellValue("B{$row}", $r[1]);
            $sheet->setCellValueExplicit("C{$row}", $r[2], DataType::TYPE_STRING);
            $sheet->setCellValueExplicit("D{$row}", $r[3], DataType::TYPE_STRING);
            foreach ([4 => 'E', 5 => 'F', 6 => 'G', 7 => 'H', 8 => 'I', 9 => 'J'] as $i => $col) {
                $sheet->setCellValue("{$col}{$row}", $r[$i]);
            }
            $sheet->setCellValue("K{$row}", $r[10]);
            $sheet->setCellValue("L{$row}", $r[11]);
            $sheet->setCellValue("M{$row}", $r[12]);
            $sheet->setCellValue("N{$row}", $r[13]);
            $row++;
        }

        $sheet->freezePane('A2');
        foreach (range('A', $lastCol) as $col) {
            $sheet->getColumnDimension($col)->setAutoSize(true);
        }

        Activity::log('report', 'صدّر قائمة المنتجات (Excel)');

        $writer = new Xlsx($spreadsheet);
        $filename = 'products-' . now()->format('Y-m-d') . '.xlsx';

        return response()->streamDownload(function () use ($writer) {
            $writer->save('php://output');
        }, $filename, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ]);
    }

    /* ============================ تصدير PDF ============================ */
    public function exportPdf()
    {
        $bid = $this->bid();
        if ($refused = PdfRows::refuse(Product::where('business_id', $bid)->count())) {
            return $refused;
        }
        $products = Product::where('business_id', $bid)->with('category')->orderBy('id')->get();

        $html = view('pdf.products-list', [
            'business' => Demo::business($bid),
            'products' => $products,
            'generatedAt' => now()->format('Y-m-d H:i'),
        ])->render();

        Activity::log('report', 'صدّر قائمة المنتجات (PDF)');

        return Pdf::a4($html, 'products-' . now()->format('Y-m-d'));
    }

    /* ==================== استيراد: رفع الملف ثم المعاينة ==================== */

    /** الحقول التي يمكن للتاجر إسنادها يدويًا في المعاينة */
    private const FIELDS = [
        'name' => 'الاسم', 'category' => 'القسم', 'sku' => 'SKU', 'barcode' => 'الباركود',
        'price' => 'السعر', 'cost' => 'التكلفة', 'quantity' => 'الكمية', 'alert_qty' => 'حد التنبيه',
        'tax' => 'الضريبة %', 'discount' => 'الخصم %', 'status' => 'الحالة',
        'tracks_stock' => 'مرتبط بالمخزون',
        // آخرًا: ملفٌّ قديمٌ بلا ترويسة يُقرأ بترتيبه كما كان (`detectColumns`)
        'pos_enabled' => 'نقطة البيع', 'published' => 'المتجر الإلكتروني',
    ];

    public function upload(Request $request)
    {
        $request->validate([
            'file' => ['required', 'file', 'max:5120'],
            'branch_id' => ['nullable', 'integer'],
            'prices_include_tax' => ['nullable', 'boolean'],
            'branch_mode' => ['nullable', 'in:single,columns'],
        ], [], ['file' => __('الملف')]);

        $file = $request->file('file');
        $ext = strtolower($file->getClientOriginalExtension());
        if (! in_array($ext, self::ALLOWED_EXT, true)) {
            return back()->with('toast', ['msg' => __('صيغة غير مدعومة. المدعوم:') . ' ' . implode('، ', self::ALLOWED_EXT), 'type' => 'danger']);
        }

        $bid = $this->bid();

        // الفرع الذي تُودَع فيه الكميات — لا يُترك للصدفة، وإلا اختلّ التوازن
        $branchId = $request->integer('branch_id') ?: null;
        if ($branchId && ! Branch::where('business_id', $bid)->whereKey($branchId)->exists()) {
            $branchId = null;
        }
        $branchId ??= Demo::activeBranchId();

        try {
            // والترميز يُقرأ لا يُفترض — انظر `Sheet`: إكسل العربيّ يحفظ CSV بـWindows-1256
            $spreadsheet = Sheet::spreadsheet($file->getRealPath());
            $sheets = $spreadsheet->getSheetNames();
            $data = $spreadsheet->getActiveSheet()->toArray(null, true, false, false);
        } catch (SheetRefused $e) {
            return back()->with('toast', ['msg' => $e->getMessage(), 'type' => 'danger']);
        } catch (\Throwable $e) {
            return back()->with('toast', ['msg' => __('تعذّر قراءة الملف. تأكد أنه ملف صالح.'), 'type' => 'danger']);
        }

        $data = array_values(array_filter($data, fn ($r) => count(array_filter($r, fn ($v) => trim((string) $v) !== '')) > 0));
        if (count($data) === 0) {
            return back()->with('toast', ['msg' => __('الملف فارغ.'), 'type' => 'warning']);
        }

        $map = $this->detectColumns($data[0]);

        // كل الصفوف تُحفظ بما فيها المرشَّح للترويسة: ملفٌ عناوينه غير معروفة
        // («عمود أول») لا يُكتشف أنه ترويسة، والتاجر وحده يستطيع أن يقول ذلك.
        ImportSession::put(self::SESSION_KEY, [
            'all' => array_slice($data, 0, self::MAX_ROWS + 1),
            'truncated' => max(0, count($data) - (self::MAX_ROWS + 1)),
            'has_header' => $map['isHeader'],
            'index' => $map['index'],
            'branch_id' => $branchId,
            'options' => [
                'prices_include_tax' => $request->boolean('prices_include_tax'),
                'branch_mode' => $request->input('branch_mode', 'single') === 'columns' ? 'columns' : 'single',
            ],
            'file' => $file->getClientOriginalName(),
            // ورقةٌ ثانية تُقرأ الأولى وحدها بصمت — يُقال لا يُخبَّأ
            'sheets' => $sheets,
        ]);

        return redirect()->route('admin.products.import.preview');
    }

    /**
     * إعادة إسناد الأعمدة يدويًا.
     *
     * الكاشف يُصيب المعروف ويخطئ الغريب، وخطؤه صامت: عمودٌ اسمه «سعر البيع
     * للجملة» يُسنَد إلى السعر فتدخل أسعار الجملة أسعارَ تجزئة. فالإسناد
     * يبقى بيد التاجر، والكشف اقتراحٌ أوّليّ لا حكم.
     */
    public function remap(Request $request)
    {
        $payload = ImportSession::get(self::SESSION_KEY);
        if (! $payload) {
            return redirect()->route('admin.products.index')
                ->with('toast', ['msg' => __('انتهت الجلسة. أعد رفع الملف.'), 'type' => 'warning']);
        }

        $request->validate([
            'mapping' => ['required', 'array'],
            'prices_include_tax' => ['nullable', 'boolean'],
            'branch_mode' => ['nullable', 'in:single,columns'],
            'has_header' => ['nullable', 'boolean'],
        ]);

        // مفتاحٌ غائب يعني «لم يُغيَّر»، لا «لا ترويسة»: قلبُه يُدخل صفّ
        // العناوين منتجًا اسمه «الاسم» وسعره صفر.
        $payload['has_header'] = $request->has('has_header')
            ? $request->boolean('has_header')
            : $payload['has_header'];
        $count = max(array_map('count', array_slice($payload['all'], 0, 5) ?: [[]]));
        $index = [];
        foreach (array_keys(self::FIELDS) as $field) {
            $v = $request->input("mapping.{$field}");
            $index[$field] = ($v === null || $v === '' || (int) $v < 0 || (int) $v >= $count) ? null : (int) $v;
        }

        $payload['index'] = $index;
        $payload['options'] = [
            'prices_include_tax' => $request->boolean('prices_include_tax'),
            'branch_mode' => $request->input('branch_mode', 'single') === 'columns' ? 'columns' : 'single',
        ];
        ImportSession::put(self::SESSION_KEY, $payload);

        return redirect()->route('admin.products.import.preview');
    }

    public function preview()
    {
        $payload = ImportSession::get(self::SESSION_KEY);
        if (! $payload) {
            return redirect()->route('admin.products.index')
                ->with('toast', ['msg' => __('لا يوجد ملف للمعاينة. ارفع ملفًا أولًا.'), 'type' => 'warning']);
        }

        $analysis = $this->analyze($payload);
        [$header, $raw] = $this->split($payload);

        $rows = $analysis['rows'];
        $counts = [
            'total' => count($rows),
            'new' => count(array_filter($rows, fn ($r) => $r['status'] === 'new')),
            'update' => count(array_filter($rows, fn ($r) => $r['status'] === 'update')),
            'skip' => count(array_filter($rows, fn ($r) => in_array($r['status'], ['invalid', 'dup_file'], true))),
        ];

        // عناوين أعمدة الملف كما هي، ليُسندها التاجر بنفسه
        $width = max(count($header), ...array_map('count', array_slice($raw, 0, 5) ?: [[]]));
        $fileColumns = [];
        for ($i = 0; $i < $width; $i++) {
            $label = trim((string) ($header[$i] ?? ''));
            $sample = trim((string) ($raw[0][$i] ?? ''));
            $fileColumns[] = [
                'index' => $i,
                'label' => $label !== '' ? $label : __('العمود') . ' ' . ($i + 1),
                'sample' => mb_substr($sample, 0, 24),
            ];
        }

        /*
         * ما لا يذكره الملفّ — يُقال قبل التأكيد لا بعده.
         *
         * التحديث صار يبقي هذه الحقول كما هي، وذلك هو الصواب؛ لكن التاجر الذي
         * يرفع قائمة أسعارٍ يظنّ أنه يرفع بطاقة المنتج كاملة. فيُقال له صراحةً
         * ما الذي لن يُمسّ، فلا ينتظر تغييرًا لن يقع.
         */
        $untouched = [];
        if ($counts['update'] > 0) {
            foreach (self::FIELDS as $key => $label) {
                $stated = collect($rows)->where('status', 'update')->contains(fn ($r) => $r['stated'][$key] ?? false);
                if (! $stated && ! ($key === 'quantity' && $analysis['branch_columns'])) {
                    $untouched[] = $label;
                }
            }
        }

        return \Inertia\Inertia::render('Admin/Products/ImportPreview', [
            'rows' => $rows,
            'counts' => $counts,
            'untouched' => $untouched,
            'branchName' => $payload['branch_id'] ? Branch::where('business_id', $this->bid())->find($payload['branch_id'])?->name : null,
            'newCategories' => $analysis['new_categories'],
            'file' => $payload['file'],
            // وكميّةُ صنفٍ قائمٍ يغيّرها الملفّ تسويةُ مخزون — يُقال قبل التأكيد لا بعده (`importRows`)
            'mayAdjustStock' => (bool) auth()->user()?->may(Permissions::STOCK_ADJUST),
            'fileColumns' => $fileColumns,
            'mapping' => $payload['index'],
            'fields' => collect(self::FIELDS)->map(fn ($ar, $k) => ['key' => $k, 'label' => $ar])->values(),
            'options' => $payload['options'],
            'hasHeader' => $payload['has_header'],
            'branchColumns' => $analysis['branch_columns'],
            'branchNames' => Branch::where('business_id', $this->bid())->orderBy('id')->pluck('name', 'id'),
            'taxRate' => $this->taxRate(),
            'truncated' => $payload['truncated'],
            'sheets' => count($payload['sheets']) > 1 ? $payload['sheets'] : [],
        ]);
    }

    public function confirm()
    {
        $payload = ImportSession::get(self::SESSION_KEY);
        if (! $payload) {
            return redirect()->route('admin.products.index')
                ->with('toast', ['msg' => __('انتهت الجلسة. أعد رفع الملف.'), 'type' => 'warning']);
        }

        $bid = $this->bid();
        $branchId = $payload['branch_id'];
        $analysis = $this->analyze($payload);
        // اسمُ الملفّ يرافق كلّ حركةٍ يكتبها هذا الاستيراد — انظر `noteImport`
        $file = (string) ($payload['file'] ?? $analysis['file'] ?? '');

        /*
         * الاستيراد يخضع لسقف الباقة كالإضافة اليدوية.
         *
         * حدٌّ يُفرض في نموذجٍ ويُتجاوَز بملف CSV ليس حدًّا. والفحص هنا على
         * المجموع لا على كل صفٍّ: ملفٌ بمئة صنف على متجرٍ سقفه خمسون يجب أن
         * يُرفض كاملًا قبل الكتابة — لا أن يدخل نصفه ثم يتوقّف.
         */
        $incoming = collect($analysis['rows'])->where('status', 'new')->count();
        $business = auth()->user()->business;
        $cap = \App\Support\PlanLimits::cap($business, 'products');
        if ($cap !== null && \App\Support\PlanLimits::used($bid, 'products') + $incoming > $cap) {
            return back()->with('toast', [
                'msg' => __('الملف يتجاوز حدّ باقة «:plan»: :cap منتجًا. رقِّ الباقة أو احذف أصنافًا.', [
                    'plan' => $business->plan->name,
                    'cap' => $cap,
                ]),
                'type' => 'danger',
            ]);
        }

        $added = 0;
        $updated = 0;
        // لقطة ما قبل الكتابة — بها وحدها يصير التراجع ممكنًا
        $undo = ['created' => [], 'created_categories' => [], 'updated' => [], 'created_branch' => []];

        // ملف بمئة صنف يجب أن يدخل كاملًا أو لا يدخل: نصفُ كتالوجٍ مستورَد
        // أسوأ من لا شيء، لأن التاجر لا يعرف أين توقّف.
        try {
            $this->importRows($analysis, $bid, $branchId, $file, $added, $updated, $undo);
        } catch (ValidationException $e) {
            // والرفضُ يُقال في شاشة الاستيراد — والملفُّ في الجلسة لم يُمسّ، فيُصحَّح ويُعاد
            return back()->with('toast', ['msg' => collect($e->errors())->flatten()->first(), 'type' => 'danger']);
        }

        session()->forget(self::SESSION_KEY);
        Activity::log('updated', "استيراد المنتجات من ملف: {$payload['file']} — أُضيف {$added}، حُدِّث {$updated}");

        return redirect()->route('admin.products.index')
            ->with('toast', ['msg' => __('تم الاستيراد: أُضيف :added منتجًا وحُدِّث :updated', ['added' => $added, 'updated' => $updated]), 'type' => 'success']);
    }

    /**
     * يكتب صفوفَ الملفّ في معاملةٍ واحدة — كاملةً أو لا شيء.
     *
     * @param  array<string, mixed>  $analysis
     * @param  array<string, list<mixed>>  $undo
     */
    private function importRows(array $analysis, int $bid, ?int $branchId, string $file, int &$added, int &$updated, array &$undo): void
    {
        DB::transaction(function () use ($analysis, $bid, $branchId, $file, &$added, &$updated, &$undo) {
            /*
             * الرفوفُ ثمّ المتجرُ قبل أوّل كتابة — ترتيبُ الأقفال المعتمد (`StockLedger::lockShelves`).
             *
             * إدراجُ صنفٍ أو حركةٍ يمسك صفَّ المتجر بقفل مشاركة ثمّ يطلب قيدُ الرصيد (`Ledger::post`) قفلَه كاملًا:
             * استيرادان متزامنان — أو استيرادٌ وتعديلُ صنف — يسقط أحدهما (40P01).
             */
            StockLedger::lockShelves($bid, collect($analysis['rows'])->where('status', 'update')->pluck('targetId')->all());
            Business::whereKey($bid)->lockForUpdate()->first();

            $categoryId = [];

            foreach ($analysis['rows'] as $r) {
                if (! in_array($r['status'], ['new', 'update'], true)) {
                    continue;
                }

                // القسم: يُطابَق، وإلا يُنشأ مرّة واحدة ويُعاد استعماله
                $catId = $r['categoryId'];
                if (! $catId && $r['category'] !== '') {
                    $key = $this->norm($r['category']);
                    if (! isset($categoryId[$key])) {
                        $category = Category::create(['business_id' => $bid, 'name' => $r['category']]);
                        $categoryId[$key] = $category->id;
                        $undo['created_categories'][] = $category->id;
                    }
                    $catId = $categoryId[$key];
                }

                $fields = [
                    'name' => $r['name'],
                    'category_id' => $catId,
                    'sku' => $r['sku'] ?: null,
                    'barcode' => $r['barcode'] ?: null,
                    'price' => $r['price'],
                    'cost' => $r['cost'],
                    'alert_qty' => $r['alertQty'],
                    'tax' => $r['tax'],
                    'discount' => $r['discount'],
                    'active' => $r['active'],
                    'tracks_stock' => $r['tracksStock'] ?? true,
                    // وقناتا البيع: «نعم» ما لم يقل الملفُّ «لا» — والتحديثُ يكتبهما إن ذُكرتا وحدهما (`stated`)
                    'pos_enabled' => $r['posEnabled'] ?? true,
                    'published' => $r['published'] ?? true,
                ];

                if ($r['status'] === 'new') {
                    $tracked = $fields['tracks_stock'];
                    $product = Product::create($fields + [
                        'business_id' => $bid,
                        /* ومن لا يُعدّ على رفٍّ لا كميّةَ له ولا رصيدَ فرع — كما في نموذج المنتج */
                        'quantity' => $tracked ? $r['quantity'] : 0,
                        // ‏ولا صورةَ تُخترع للمستورَد: مئتا صنفٍ بمئتَي صورةٍ عشوائيّة
                        'image' => null,
                    ]);
                    foreach ($tracked ? $this->allocation($r, $branchId) : [] as $branch => $qty) {
                        BranchStock::adjust($bid, $branch, $product->id, $qty);
                        // ورصيدٌ دخل الرفَّ يقول من أين جاء — انظر `noteImport`
                        $this->noteImport($bid, $branch, $product, $qty, StockLedger::OPENING, $file);
                        $undo['created_branch'][] = ['product_id' => $product->id, 'branch_id' => $branch, 'qty' => $qty];
                    }
                    $undo['created'][] = $product->id;
                    $added++;

                    continue;
                }

                $product = Product::where('business_id', $bid)->find($r['targetId']);
                if (! $product) {
                    continue;
                }

                /*
                 * التحديث يكتب ما ذكره الملفّ فقط.
                 *
                 * وما سكت عنه يبقى: قائمة أسعارٍ فيها اسمٌ وسعر لا تمسّ
                 * المخزون ولا التكلفة ولا الباركود. انظر بناء `stated` أعلاه.
                 */
                $stated = $r['stated'] ?? [];
                $map = [
                    'name' => 'name', 'category_id' => 'category', 'sku' => 'sku', 'barcode' => 'barcode',
                    'price' => 'price', 'cost' => 'cost', 'alert_qty' => 'alert_qty',
                    'tax' => 'tax', 'discount' => 'discount', 'active' => 'status',
                    'tracks_stock' => 'tracks_stock',
                    'pos_enabled' => 'pos_enabled', 'published' => 'published',
                ];
                foreach ($map as $column => $field) {
                    if (! ($stated[$field] ?? true)) {
                        unset($fields[$column]);
                    }
                }

                $before = $product->only(array_merge(array_keys($fields), ['quantity']));

                // الفرق لا الكمية: كتابة 50 فوق منتجٍ رصيده 30 موزّع على فرعين
                // تجعل مجموع الفروع 30 وكمية المنتج 50 — وهو الخلل الذي كان
                // يُجيز البيع من فرعٍ فارغ.
                $oldQty = (int) $product->quantity;
                /* وكميّةُ صنفٍ لا يُعدّ لا تُكتب ولا تُحرَّك — كما في نموذج المنتج */
                $quantityStated = ($stated['quantity'] ?? true)
                    && ($fields['tracks_stock'] ?? $product->tracksStock());
                $product->update($quantityStated ? $fields + ['quantity' => $r['quantity']] : $fields);

                $deltas = [];
                // حركاتُ هذا الاستيراد على الصنف — بها وحدها يعكس التراجعُ قيودَه بأعيانها (`undo`)
                $movements = [];
                if ($quantityStated && $r['quantity'] !== $oldQty) {
                    /*
                     * وكميّةُ صنفٍ قائمٍ يغيّرها الملفّ تسويةُ مخزون (`Permissions::STOCK_ADJUST`) —
                     * فلا يكون الاستيرادُ بابًا إليها لمن لا يملكها. ويُردّ الملفُّ كلُّه: يدخل
                     * كاملًا أو لا يدخل. والكميّةُ الافتتاحيّةُ لصنفٍ جديد ليست تسوية.
                     */
                    if (! auth()->user()?->may(Permissions::STOCK_ADJUST)) {
                        throw ValidationException::withMessages(['file' => __('الملف يغيّر كمية منتجات قائمة، وليس لديك صلاحية تسوية كمية المخزون. احذف عمود الكمية من الملف أو اطلب الصلاحية.')]);
                    }
                    BranchStock::ensureAllocated($bid, $product->id, $oldQty);
                    foreach ($this->allocation($r, $branchId) as $branch => $qty) {
                        // في وضع الفرع الواحد الفارق كلّه إلى الفرع المختار؛
                        // وفي وضع الأعمدة كل فرع يُكتب رصيدُه المعلن
                        $delta = $analysis['branch_columns']
                            ? $qty - (int) BranchStock::where('branch_id', $branch)
                                ->where('product_id', $product->id)->value('quantity')
                            : $r['quantity'] - $oldQty;
                        if ($delta !== 0) {
                            // لا يُنزل الملفُّ رصيدَ فرعٍ تحت الصفر — يُردّ كلُّه بسببه (`BranchStock::refuseOverdraw`)
                            BranchStock::refuseOverdraw($bid, (int) $branch, $product, $delta, 'file');
                            BranchStock::adjust($bid, $branch, $product->id, $delta);
                            $movementId = $this->noteImport($bid, $branch, $product, $delta, StockLedger::MANUAL, $file);
                            if ($movementId) {
                                $movements[] = $movementId;
                            }
                            $deltas[$branch] = $delta;
                        }
                    }

                    /*
                     * وفي وضع الأعمدة الإجماليُّ مجموعُ **كلّ** صفوف الفروع لا مجموعُ أعمدة الملف.
                     *
                     * ملفٌّ بعمود فرعٍ واحد يترك الفرعَ الآخرَ على رصيده، فكتابةُ «مجموع الأعمدة» في
                     * الإجماليّ تُفرّقه عن مجموع الفروع (٢٠ مقابل ٢٥) — وهو الثابتُ الذي تقوم عليه
                     * قراءةُ الرصيد وحجبُ البيع من فرعٍ فارغ.
                     */
                    if ($analysis['branch_columns']) {
                        $total = (int) BranchStock::where('product_id', $product->id)->sum('quantity');
                        $product->update(['quantity' => $total]);
                        $r['quantity'] = $total;
                    }
                }

                // وكم حرّك الملفُّ الكميّة — ليُردّ الفرقُ لا الرقم (انظر `undo`)
                $undo['updated'][] = [
                    'id' => $product->id, 'before' => $before, 'deltas' => $deltas,
                    'moved' => $quantityStated ? (int) $r['quantity'] - $oldQty : 0,
                    // ومعرّفاتُ الحركات: دفعةٌ كُتبت قبل هذا الحقل لا تحمله، فيُقيَّد تراجعُها بتكلفة اليوم كما كان
                    'movements' => $movements,
                ];
                $updated++;
            }

            if ($added || $updated) {
                ImportBatch::create([
                    'business_id' => $bid,
                    'user_id' => auth()->id(),
                    'type' => 'products',
                    'file' => $analysis['file'],
                    'added' => $added,
                    'updated' => $updated,
                    'payload' => $undo,
                ]);
            }
        });
    }

    /**
     * تراجُع عن آخر استيراد.
     *
     * أهمّ ما في الأداة كلّها: مع وجوده يصير أي خطأ في ملفٍ قابلًا للإصلاح،
     * ومن دونه يصير نهائيًّا. وهو تراجعٌ خطوةً واحدة لا سجلّ: استيرادٌ ثانٍ
     * فوق الأول يجعل «قبل» الأولى لا تصف الواقع.
     *
     * ومنتجٌ بِيع بعد استيراده لا يُحذف: حذفُه يُفقد فواتيرَ صدرت صنفَها.
     */
    public function undo()
    {
        $bid = $this->bid();
        $batch = ImportBatch::lastUndoable($bid);

        if (! $batch) {
            return back()->with('toast', ['msg' => __('لا يوجد استيراد يمكن التراجع عنه.'), 'type' => 'warning']);
        }

        // والتراجعُ عن كميّاتٍ حرّكها الملفّ تسويةُ مخزونٍ كذلك — يُسأل قبل أن يُكتب شيء
        $movesStock = collect($batch->payload['updated'] ?? [])->contains(
            fn ($u) => (int) ($u['moved'] ?? 0) !== 0 || array_filter(array_map('intval', $u['deltas'] ?? [])) !== [],
        );
        if ($movesStock && ! auth()->user()?->may(Permissions::STOCK_ADJUST)) {
            return back()->with('toast', ['msg' => __('التراجع يعيد كميات منتجات قائمة، وليس لديك صلاحية تسوية كمية المخزون.'), 'type' => 'danger']);
        }

        $removed = 0;
        $restored = 0;
        $blocked = [];

        $already = false;

        try {
            DB::transaction(function () use ($batch, $bid, &$removed, &$restored, &$blocked, &$already) {
                $payload = $batch->payload;

                // الرفوفُ ثمّ المتجرُ قبل أوّل كتابة — انظر `importRows`
                StockLedger::lockShelves($bid, array_merge(array_column($payload['updated'] ?? [], 'id'), (array) ($payload['created'] ?? [])));
                Business::whereKey($bid)->lockForUpdate()->first();

                /*
                 * والدفعةُ تُقرأ ثانيةً بعد القفلين: تراجعان معًا يقرآنها كلاهما «لم تُلغَ»، فيمرّ الثاني بعد أن
                 * ينتهي الأوّل ويردّ الكميّاتِ مرّتين. من وجد الدفعةَ ملغاةً لا يكتب شيئًا.
                 */
                $batch = ImportBatch::whereKey($batch->id)->first();
                if (! $batch || $batch->undone_at) {
                    $already = true;

                    return;
                }

                /*
                 * دفعةٌ كُتبت قبل حفظ معرّفات الحركات: لا يُعرف بيقينٍ أيُّ قيدٍ كتبه الاستيراد لصنفٍ قائمٍ حرّك رصيدَه.
                 *
                 * لا مفتاحَ حقيقيًّا يربط الحركةَ بالدفعة (الملاحظةُ اسمُ الملف فقط، ويتكرّر برفع الملف نفسه)، والتخمينُ بالوقت
                 * أو بالمبلغ ممنوع — وقيدُ العكس بتكلفة اليوم يُفلت المخزونَ من الدفتر بصمت. فتُرفض الدفعةُ كلُّها قبل أيّ كتابة.
                 * والصنفُ الذي لم يحرّك الملفُّ رصيدَه (سعرٌ أو تكلفةٌ فقط) لا قيدَ له فيُردّ كما كان، والصنفُ المحذوفُ لا يُمسّ.
                 */
                foreach ($payload['updated'] ?? [] as $u) {
                    if (! array_key_exists('movements', $u)
                        && array_filter(array_map('intval', $u['deltas'] ?? [])) !== []
                        && Product::where('business_id', $bid)->whereKey($u['id'])->exists()) {
                        throw new LedgerRefused(__('هذا الاستيراد أقدم من تسجيل قيوده، فلا يمكن تحديد المبالغ التي قُيّدت يومها بيقين. تراجع عنه يدويًّا بتسوية مخزونٍ مراجَعة، أو راجع الدعم.'));
                    }
                }

                foreach ($payload['updated'] ?? [] as $u) {
                    $product = Product::where('business_id', $bid)->find($u['id']);
                    if (! $product) {
                        continue;
                    }
                    /*
                     * والكميّةُ تُردّ بالفرق لا بالرقم.
                     *
                     * «ما قبل» يحمل كميّةَ يوم الاستيراد، وكانت تُكتب كما هي: ملفٌّ
                     * غيّر السعرَ وحده ثمّ بيعت خمس، فيُعيد التراجعُ الخمسَ إلى
                     * الإجماليّ والفروعُ لا تراها. فيُطرح ما حرّكه الملفُّ وحده، وما
                     * بيع بعده يبقى مبيعًا. ودفعةٌ كُتبت قبل `moved` تُقرأ من فروقها.
                     */
                    $before = $u['before'];
                    unset($before['quantity']);
                    $product->update($before);

                    $moved = (int) ($u['moved'] ?? array_sum(array_map('intval', $u['deltas'] ?? [])));
                    if ($moved !== 0) {
                        $product->decrement('quantity', $moved);
                    }

                    /*
                     * ودفعةٌ تحمل معرّفاتِ حركاتها يُعكس **قيدُها بعينه** — بالمبلغ الذي قُيّد يومَ الاستيراد.
                     *
                     * كان العكسُ يُقيَّد بتكلفة الصنف بعد استعادتها: زيادةُ عشرٍ بتكلفة ٨ قُيّدت ٨٠٫٠٠٠ ثمّ عُكست بتكلفة ٣
                     * ٣٠٫٠٠٠، فبقي في حساب المخزون ٥٠٫٠٠٠ لا يقابلها رفٌّ. أمّا دفعةٌ كُتبت قبل هذا الحقل فلا تعرف
                     * قيودَها — وتُرفض كلُّها قبل أيّ كتابة (انظر أعلاه)، فلا يصل إلى هنا إلا ما قيودُه معروفة أو لا قيدَ له.
                     */
                    $exact = array_key_exists('movements', $u);
                    if ($exact) {
                        $this->reverseEntriesOf($bid, (array) $u['movements'], (string) ($payload['file'] ?? ''));
                    }

                    foreach ($u['deltas'] ?? [] as $branch => $delta) {
                        BranchStock::adjust($bid, (int) $branch, $product->id, -$delta);
                        // والتراجعُ حركةٌ كما كان الاستيراد حركة — لا محوٌ لما جرى
                        $this->noteImport($bid, (int) $branch, $product, -$delta, StockLedger::MANUAL,
                            (string) ($payload['file'] ?? ''), true, post: ! $exact);
                    }
                    $restored++;
                }

                foreach ($payload['created'] ?? [] as $id) {
                    $product = Product::where('business_id', $bid)->find($id);
                    if (! $product) {
                        continue;
                    }
                    // وقطعةُ بوتيكٍ دخلت باقةً بِيعت سجلٌّ كالبيع (`BoutiqueHistory::productSold`)
                    if (OrderItem::where('product_id', $id)->exists() || \App\Support\BoutiqueHistory::productSold((int) $id)) {
                        $blocked[] = $product->name;

                        continue;
                    }
                    /*
                     * وصنفٌ مسَّته حركةٌ بعد الاستيراد (استلام، تسوية…) لا يُمحى: رصيدُه لم يعد رصيدَ الملفّ،
                     * وعكسُ قيد الافتتاح وحده لا يُبرئ ما تلاه. يبقى ويُقال، كالمبيع.
                     */
                    $movementRows = InventoryMovement::where('business_id', $bid)->where('product_id', $id)->get(['id', 'type']);
                    if ($movementRows->contains(fn ($m) => $m->type !== StockLedger::OPENING)) {
                        $blocked[] = $product->name;

                        continue;
                    }
                    // ومن يُمحى يُعكس قيدُ رصيده الافتتاحيّ قبل أن يُمحى — وإلا بقي في المخزون ما لا صنفَ له
                    $this->reverseEntriesOf($bid, $movementRows->pluck('id')->all(), (string) ($payload['file'] ?? ''));
                    BranchStock::where('product_id', $id)->delete();
                    /*
                     * تراجعٌ عن استيراد، لا حذفٌ يتراجع عنه أحد.
                     *
                     * هذه المنتجات أُنشئت قبل دقائق من الملف نفسه، والمقصود
                     * إزالتها كأنها لم تُستورد. لو حُذفت حذفًا ناعمًا لملأت
                     * «المحذوفات» بمئة صفٍّ من استيرادٍ أُلغي — فيضيع فيها ما
                     * حُذف عن قصدٍ ويستحقّ الاسترداد.
                     */
                    $product->forceDelete();
                    $removed++;
                }

                foreach ($payload['created_categories'] ?? [] as $id) {
                    $category = Category::where('business_id', $bid)->find($id);
                    if ($category && ! Product::where('category_id', $id)->exists()) {
                        $category->delete();
                    }
                }

                $batch->update(['undone_at' => now()]);
            });
        } catch (LedgerRefused $e) {
            // فترةٌ مقفلة أو حسابٌ مردود: المعاملةُ كلُّها رُدّت — لا كميّةَ أُعيدت ولا صنفَ مُحي ولا قيدَ كُتب
            return back()->with('toast', ['msg' => __('تعذّر التراجع، ولم يتغيّر شيء: ').$e->getMessage(), 'type' => 'danger']);
        }

        if ($already) {
            return redirect()->route('admin.products.index')
                ->with('toast', ['msg' => __('هذا الاستيراد أُلغي من قبل.'), 'type' => 'warning']);
        }

        Activity::log('updated', "تراجع عن استيراد المنتجات: {$batch->file} — حُذف {$removed}، أُعيد {$restored}");

        $msg = __('تم التراجع: حُذف :removed منتجًا وأُعيد :restored', ['removed' => $removed, 'restored' => $restored]);
        if ($blocked) {
            $msg .= ' · ' . __('بقي :n لوجود مبيعات عليه:', ['n' => count($blocked)]) . ' ' . implode('، ', array_slice($blocked, 0, 3));
        }

        return redirect()->route('admin.products.index')
            ->with('toast', ['msg' => $msg, 'type' => $blocked ? 'warning' : 'success']);
    }

    /**
     * يعكس القيودَ التي كتبتها حركاتٌ بعينها — مبلغًا بمبلغ، وبالحسابات نفسها.
     *
     * @param  array<int, int|string>  $movementIds
     */
    private function reverseEntriesOf(int $bid, array $movementIds, string $file): void
    {
        $ids = array_values(array_filter(array_map('intval', $movementIds)));
        if (! $ids) {
            return;
        }

        $entries = JournalEntry::where('business_id', $bid)
            ->where('sourceable_type', InventoryMovement::class)
            ->whereIn('sourceable_id', $ids)
            ->whereNull('reversed_at')->whereNull('reverses_id')
            ->orderBy('id')->get();

        foreach ($entries as $entry) {
            Ledger::reverse($entry, null, auth()->id(), trim(__('تراجع عن استيراد').($file !== '' ? ': '.$file : '')));
        }
    }

    public function cancel()
    {
        session()->forget(self::SESSION_KEY);

        return redirect()->route('admin.products.index')
            ->with('toast', ['msg' => __('أُلغيت عملية الاستيراد'), 'type' => 'warning']);
    }

    /* ============================== التحليل ============================== */

    /**
     * يحوّل صفوف الملف الخام إلى صفوف معاينة — بلا أي كتابة.
     *
     * يُستدعى في المعاينة وفي التأكيد معًا عن قصد: تخزين نتيجة التحليل ثم
     * الكتابة منها يجعل ما يراه التاجر وما يُحفظ شيئين قد يفترقان بعد إعادة
     * إسناد الأعمدة. المصدر واحد: الملف الخام + الإسناد الحالي.
     */
    /** يفصل الترويسة عن الصفوف حسب ما أقرّه التاجر — لا حسب تخمينٍ متجمّد */
    private function split(array $payload): array
    {
        $all = $payload['all'];

        return $payload['has_header']
            ? [array_map(fn ($v) => trim((string) $v), $all[0] ?? []), array_slice($all, 1)]
            : [[], $all];
    }

    private function analyze(array $payload): array
    {
        $bid = $this->bid();
        [$header, $raw] = $this->split($payload);
        $idx = $payload['index'];
        $opts = $payload['options'];
        $rate = $this->taxRate();

        // أعمدة الفروع: عمودٌ عنوانه اسم فرع = رصيد ذلك الفرع
        $branchColumns = [];
        if (($opts['branch_mode'] ?? 'single') === 'columns') {
            $branches = Branch::where('business_id', $bid)->get();
            foreach ($header as $i => $cell) {
                foreach ($branches as $b) {
                    if ($this->norm((string) $cell) === $this->norm((string) $b->name)) {
                        $branchColumns[$i] = $b->id;
                    }
                }
            }
        }

        $categoryByName = Category::where('business_id', $bid)->get()
            ->mapWithKeys(fn ($c) => [$this->norm((string) $c->name) => $c->id])->all();

        $existing = Product::where('business_id', $bid)->get(['id', 'name', 'sku', 'barcode', 'quantity']);
        $bySku = [];
        $byBarcode = [];
        $byName = [];
        $qtyOf = [];
        foreach ($existing as $p) {
            $qtyOf[$p->id] = (int) $p->quantity;
            $nSku = $this->norm((string) $p->sku);
            $nBar = $this->norm((string) $p->barcode);
            $nName = $this->norm((string) $p->name);
            if ($nSku !== '') {
                $bySku[$nSku] ??= $p->id;
            }
            if ($nBar !== '') {
                $byBarcode[$nBar] ??= $p->id;
            }
            if ($nName !== '') {
                $byName[$nName] ??= $p->id;
            }
        }

        $seenSku = [];
        $seenBarcode = [];
        $newCategories = [];
        $rows = [];

        foreach ($raw as $r) {
            // و`?? null`: معاينةٌ رُفعت قبل أن يُضاف حقلٌ لا تحمل مفتاحَه — فلا يُذكر
            $get = fn ($k) => ($idx[$k] ?? null) !== null ? trim((string) ($r[$idx[$k]] ?? '')) : '';
            $name = $get('name');
            $category = $get('category');
            $sku = $get('sku');
            $barcode = $get('barcode');
            $priceRaw = $get('price');
            $grossPrice = $this->num($priceRaw);
            $cost = $this->num($get('cost'));
            $tax = $idx['tax'] !== null && $get('tax') !== '' ? $this->num($get('tax')) : 0.0;
            $discount = $this->num($get('discount'));

            // سعرٌ شامل الضريبة يدخل صافيًا وإلا ارتفعت أسعار المتجر كلّها
            // بنسبة الضريبة — خطأٌ لا يظهر إلا في تقرير الأرباح بعد شهر.
            $appliedRate = $tax > 0 ? $tax : $rate;
            $price = ($opts['prices_include_tax'] ?? false) && $appliedRate > 0
                ? round($grossPrice / (1 + $appliedRate / 100), 3)
                : $grossPrice;

            // الكمية: مجموع أعمدة الفروع إن وُجدت، وإلا عمود الكمية الواحد
            $branchQty = [];
            if ($branchColumns) {
                foreach ($branchColumns as $col => $branch) {
                    $branchQty[$branch] = ($branchQty[$branch] ?? 0) + (int) $this->num(trim((string) ($r[$col] ?? '')));
                }
                $quantity = array_sum($branchQty);
            } else {
                $quantity = (int) $this->num($get('quantity'));
            }

            $alertQty = $idx['alert_qty'] !== null && $get('alert_qty') !== '' ? (int) $this->num($get('alert_qty')) : 10;
            $active = ! in_array($this->norm($get('status')), ['معطل', 'معطّل', 'غير مفعل', 'غير مفعّل', 'inactive', 'disabled', '0', 'لا'], true);
            /*
             * مرتبطٌ بالمخزون ما لم يقل الملفُّ «لا» — والعمودُ الغائب يعني
             * الافتراض: قائمةُ أسعارٍ قديمة لا تفكّ ربطَ شيء.
             */
            $tracksStock = ! in_array($this->norm($get('tracks_stock')), ['لا', 'غير مرتبط', 'غير مرتبط بالمخزون', 'no', 'false', '0', 'off'], true);
            /*
             * وقناتا البيع كذلك: «نعم» ما لم يقل الملفُّ «لا». والعمودُ الغائبُ
             * لا يُغلق قناةً — ملفٌّ صُدّر قبل العمودين يُستورد كما كان.
             */
            $no = ['لا', 'غير متاح', 'مخفي', 'معطل', 'معطّل', 'no', 'false', '0', 'off', 'hidden'];
            $posEnabled = ! in_array($this->norm($get('pos_enabled')), $no, true);
            $published = ! in_array($this->norm($get('published')), $no, true);

            $categoryId = $category !== '' ? ($categoryByName[$this->norm($category)] ?? null) : null;
            $categoryNew = $category !== '' && $categoryId === null;
            if ($categoryNew) {
                $newCategories[$this->norm($category)] = $category;
            }
            $categoryDisplay = $category !== '' ? $category : __('بدون قسم');

            $nSku = $this->norm($sku);
            $nBar = $this->norm($barcode);
            $nName = $this->norm($name);

            $status = 'new';
            $note = __('سيُضاف');
            $targetId = null;

            if ($name === '') {
                $status = 'invalid';
                $note = __('بدون اسم — يُتجاهل');
            } elseif ($idx['price'] === null) {
                $status = 'invalid';
                $note = __('لم يُسنَد عمود السعر — يُتجاهل');
            } elseif ($priceRaw === '' || ! $this->looksNumeric($priceRaw)) {
                $status = 'invalid';
                $note = __('سعر غير صالح — يُتجاهل');
            } elseif ($price < 0 || $cost < 0 || $quantity < 0) {
                $status = 'invalid';
                $note = __('قيمة سالبة — يُتجاهل');
            } elseif ($nSku !== '' && isset($seenSku[$nSku])) {
                $status = 'dup_file';
                $note = __('SKU مكرر داخل الملف — يُتجاهل');
            } elseif ($nBar !== '' && isset($seenBarcode[$nBar])) {
                $status = 'dup_file';
                $note = __('باركود مكرر داخل الملف — يُتجاهل');
            } else {
                // المطابقة بالأدقّ فالأعمّ: SKU ثم الباركود ثم الاسم
                $targetId = ($nSku !== '' ? ($bySku[$nSku] ?? null) : null)
                    ?? ($nBar !== '' ? ($byBarcode[$nBar] ?? null) : null)
                    ?? ($nSku === '' && $nBar === '' && $nName !== '' ? ($byName[$nName] ?? null) : null);

                if ($targetId) {
                    $status = 'update';
                    $note = __('موجود — سيُحدَّث');
                }
            }

            if ($status !== 'invalid') {
                if ($nSku !== '') {
                    $seenSku[$nSku] = true;
                }
                if ($nBar !== '') {
                    $seenBarcode[$nBar] = true;
                }
            }

            /*
             * ما ذكره الملفّ فعلًا — وما سكت عنه يبقى كما هو عند التحديث.
             *
             * كان الصفُّ يُقرأ كأنّه بطاقة المنتج كاملة: عمودٌ غائبٌ يعني صفرًا.
             * فقائمة أسعارٍ محدَّثة — اسمٌ وسعرٌ لا غير، وهي أكثر ما يُستورد —
             * كانت **تمحو مخزون المتجر كلّه إلى صفر**، وتمحو التكلفة فيصير كل
             * بيعٍ ربحًا صافيًا في التقارير، وتمحو الباركود فيتوقّف الماسح.
             * ثلاثتها لا تُرى وقت الاستيراد: الأرقام تبقى معقولة.
             */
            $stated = [];
            foreach (['name', 'category', 'sku', 'barcode', 'price', 'cost', 'alert_qty', 'tax', 'discount', 'status', 'tracks_stock', 'pos_enabled', 'published'] as $field) {
                $stated[$field] = ($idx[$field] ?? null) !== null && $get($field) !== '';
            }
            // الكمية: عمودٌ واحد، أو أعمدة فروع — وأيّهما وُجد فقد ذُكرت
            $stated['quantity'] = $branchColumns
                ? true
                : ($idx['quantity'] !== null && $get('quantity') !== '');

            $rows[] = compact(
                'name', 'category', 'categoryDisplay', 'categoryNew', 'categoryId', 'sku', 'barcode',
                'price', 'cost', 'quantity', 'branchQty', 'alertQty', 'tax', 'discount', 'active',
                'tracksStock', 'posEnabled', 'published', 'status', 'note', 'targetId', 'stated',
            ) + [
                'grossPrice' => $grossPrice,
                'currentQty' => $targetId ? ($qtyOf[$targetId] ?? 0) : null,
            ];
        }

        return [
            'rows' => $rows,
            'new_categories' => array_values($newCategories),
            'branch_columns' => $branchColumns,
            'file' => $payload['file'],
        ];
    }

    /** توزيع كمية صفٍّ على الفروع: أعمدة الفروع إن وُجدت، وإلا الفرع المختار */
    /**
     * حركةُ مخزونٍ لكلّ رصيدٍ يحرّكه الاستيراد.
     *
     * ═══ العطب ═══
     *
     * الاستيراد كان يكتب `products.quantity` و`branch_stocks` ولا يكتب سطرًا
     * في `inventory_movements`. جرّبتُه: ملفٌّ يرفع صنفًا من عشرةٍ إلى تسعين
     * ويُنشئ ثانيًا بأربعين — **ثمانون قطعةً ظهرت على الرفّ وصفرُ حركات**.
     * فيفتح التاجرُ «حركات المخزون» فلا يجد ما يقول متى تغيّر رصيدُه ولا
     * بيدِ من، ومخزونٌ يتغيّر بلا أثرٍ يُقرأ بابٌ مفتوحٌ على سرقةٍ لا تُكتشف.
     *
     * وهو العطبُ نفسُه الذي أُصلح في شاشة المنتج — ولها `StockLedger::note`
     * بُنيت أصلًا — وبقي هذا البابُ وحدَه، وهو أوسعُهما أثرًا: ملفٌّ واحد
     * يمسّ مئتَي صنفٍ في ضغطة.
     *
     * والنوعُ من المفردات القائمة لا نوعٌ ثالث يُخترع: «رصيد افتتاحي» لصنفٍ
     * وُلد من الملفّ، و«تعديل يدوي» لرصيدٍ غُيّر — والملاحظةُ تحمل اسم الملفّ.
     */
    private function noteImport(
        int $bid, int $branchId, Product $product, int $delta, string $type, string $file, bool $undo = false, bool $post = true,
    ): ?int {
        return StockLedger::note($bid, $branchId, $product, $delta, $type, auth()->user()?->name,
            trim(($undo ? __('تراجع عن استيراد') : __('استيراد ملف')).($file !== '' ? ': '.$file : '')), $post)?->id;
    }

    private function allocation(array $row, ?int $branchId): array
    {
        if (! empty($row['branchQty'])) {
            return $row['branchQty'];
        }

        return $branchId ? [$branchId => $row['quantity']] : [];
    }

    private function taxRate(): float
    {
        return (float) (Setting::where('business_id', $this->bid())
            ->where('key', 'vat_rate')->value('value') ?? 5);
    }

    /* ============================== أدوات ============================== */

    /**
     * هل يحمل النصّ عددًا؟ «١٢٫٥٠٠ ر.ع» يحمله و«غير محدد» لا.
     * is_numeric على النصّ الخام يرفض الأول — وهو أكثر ما يصل من أنظمة عربية.
     */
    private function looksNumeric(string $v): bool
    {
        return preg_match('/[\d٠-٩]/u', $v) === 1;
    }

    /** «١٢٫٥٠٠» و«12,500» و«12.5 ر.ع» كلها تصل من أنظمة سابقة */
    private function num(string $v): float
    {
        $v = strtr(trim($v), [
            '٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4',
            '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9',
            '٫' => '.', '،' => '', ',' => '',
        ]);

        // أوّل عددٍ في النصّ لا كلّ ما يشبه العدد: «12.500 ر.ع» تحمل نقطة
        // ثانية في رمز العملة، وتنظيفٌ ساذج يخرج بـ«12.500.» فتصير صفرًا.
        return preg_match('/-?\d+(?:\.\d+)?/', $v, $m) === 1 ? (float) $m[0] : 0.0;
    }

    private function norm(string $v): string
    {
        return trim(mb_strtolower($v));
    }

    /** اكتشاف ترتيب الأعمدة من الترويسة، أو افتراض ترتيب النشاط القياسي */
    private function detectColumns(array $firstRow): array
    {
        $norm = array_map(fn ($v) => trim((string) $v), $firstRow);
        // الترتيب مقصود: «حد التنبيه» قبل «الكمية» وإلا التقط «الكمية» عمودَه،
        // و«التكلفة» قبل «السعر»، و«الباركود» قبل «SKU» — وإلا التقط
        // «barcode» عمودَ SKU لأنه ينتهي بـ«code».
        $aliases = [
            'name' => ['الاسم', 'اسم', 'المنتج', 'الصنف', 'name', 'product', 'item'],
            'category' => ['القسم', 'قسم', 'التصنيف', 'الفئة', 'category', 'dept'],
            'barcode' => ['الباركود', 'باركود', 'barcode', 'ean', 'upc'],
            'sku' => ['sku', 'رمز', 'الرمز', 'code', 'الكود'],
            /*
             * وقناتا البيع قبل «التكلفة» و«السعر»، وبأسمائهما كاملةً لا بكلمةٍ
             * منها: «البيع» و«sale» من أسماء السعر، فلو سُئل السعرُ أوّلًا لَالتقط
             * «نقطة البيع» و«point of sale». و«pos» وحدها تطابق ما لا صلةَ له.
             */
            'pos_enabled' => ['نقطة البيع', 'point of sale', 'sold in pos', 'pos channel'],
            'published' => ['المتجر الإلكتروني', 'المتجر على الإنترنت', 'online store', 'online shop', 'website', 'published'],
            'cost' => ['التكلفة', 'تكلفة', 'سعر الشراء', 'cost', 'purchase'],
            'price' => ['السعر', 'سعر', 'البيع', 'price', 'sale'],
            'alert_qty' => ['حد التنبيه', 'الحد الأدنى', 'حد', 'alert', 'min', 'reorder'],
            // و«مرتبط بالمخزون» قبل «الكمية» — وإلّا التقطت «المخزون» عمودَ الربط
            'tracks_stock' => ['مرتبط بالمخزون', 'مرتبط', 'ربط', 'tracks', 'track stock', 'stock link', 'linked'],
            'quantity' => ['الكمية', 'كمية', 'المخزون', 'الرصيد', 'quantity', 'qty', 'stock'],
            'tax' => ['الضريبة', 'ضريبة', 'tax', 'vat'],
            'discount' => ['الخصم', 'خصم', 'discount'],
            'status' => ['الحالة', 'حالة', 'status', 'active'],
        ];

        $found = [];

        foreach ($norm as $i => $cell) {
            $low = mb_strtolower($cell);
            if ($low === '') {
                continue;
            }
            foreach ($aliases as $key => $names) {
                if (isset($found[$key]) || in_array($i, $found, true)) {
                    continue;
                }
                foreach ($names as $n) {
                    if (mb_strpos($low, mb_strtolower($n)) !== false) {
                        $found[$key] = $i;
                        break;
                    }
                }
            }
        }

        // مطابقة اسمٍ وحدها لا تكفي: صفّ بيانات فيه «SKU-9» يطابق عمود SKU
        // فيُبتلع أوّل منتج في الملف بوصفه ترويسة. الترويسة لا تحمل أرقامًا،
        // وصفّ البيانات يحمل سعرًا وكمية دائمًا.
        $hasNumber = false;
        foreach ($norm as $cell) {
            if ($cell !== '' && is_numeric(str_replace(',', '', $cell))) {
                $hasNumber = true;
                break;
            }
        }
        $isHeader = $found !== [] && ! $hasNumber;

        $order = array_keys(self::FIELDS);

        if ($isHeader) {
            $index = [];
            foreach ($order as $key) {
                $index[$key] = $found[$key] ?? null;
            }
            $index['name'] ??= 0;
        } else {
            // بلا ترويسة: الترتيب القياسي بقدر ما توفّر من أعمدة
            $cols = count($norm);
            $index = [];
            foreach ($order as $i => $key) {
                $index[$key] = $i < $cols ? $i : null;
            }
        }

        return ['isHeader' => $isHeader, 'index' => $index];
    }
}
