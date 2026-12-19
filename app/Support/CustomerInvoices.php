<?php

namespace App\Support;

use App\Models\Addon;
use App\Models\BoutiqueInvoiceLine;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerCreditNoteOrder;
use App\Models\CustomerDebitNote;
use App\Models\CustomerInvoice;
use App\Models\DeliveryNote;
use App\Models\CustomerInvoiceItem;
use App\Models\FinancialCorrection;
use App\Models\JournalEntry;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\PointTransaction;
use App\Models\Product;
use App\Support\Document\Snapshot;
use Brick\Math\BigInteger;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use RuntimeException;

/**
 * فواتيرُ العملاء: إنشاؤها، وإصدارُها، وترحيلُها، وإلغاؤها.
 *
 * ═══ مالكُ ترحيل الإيراد ═══
 *
 * لكلّ حدثٍ اقتصاديٍّ مالكُ ترحيلٍ **واحد**:
 *
 *  • بيعةُ نقطة البيع → `Books::recordSale($order)`. تكتب قيدَ الإيراد
 *    وقيدَ التكلفة لحظةَ البيع، وتُدين `receivable` من نفسها حين تكون
 *    الفاتورة غير مدفوعة. فالبيعُ الآجل من نقطة البيع **لا يحتاج قيدًا
 *    ثانيًا** — يحتاج أن يُقال للطلب إنّه غير مدفوع.
 *
 *  • فاتورةٌ يدويّةٌ بلا طلب → تُرحَّل من هنا عند الإصدار:
 *    مدين ذمم العملاء / دائن المبيعات + الضريبة المستحقّة.
 *
 *  • فاتورةٌ **مولودةٌ من طلب** → **لا تُرحَّل من هنا**. هي مستندٌ فوق حدثٍ
 *    رُحّل، لا حدثٌ جديد. ولو رحّلت لظهر الإيراد مرّتين وذمّتان لدَينٍ واحد.
 *
 * ولا تكلفةَ مبيعاتٍ من هنا بحال: التكلفةُ تتبع خروجَ البضاعة، والفاتورةُ
 * ليست مستندَ مخزون. فاتورةٌ يدويّةٌ لا تُخرج شيئًا من الرفّ ولا تُقيَّد
 * تكلفتُها؛ وما خرج بطلبٍ قُيّدت تكلفتُه مع الطلب.
 */
final class CustomerInvoices
{
    public const SOURCE = 'فاتورة عميل';

    public const SOURCE_CREDIT = 'إشعار دائن';

    /** الإشعارُ المدين — زيادةٌ على فاتورةٍ صدرت (`debitNote`) */
    public const SOURCE_DEBIT = 'إشعار مدين';

    /** إشعارٌ كتبه التاجر — يُقيَّد */
    public const NOTE_MANUAL = 'يدوي';

    /** إشعارٌ وُلد من إلغاء طلبٍ مفوتَر — لا يُقيَّد، فقيدُه سبقه */
    public const NOTE_ORDER_CANCELLED = 'إلغاء طلب';

    /**
     * «آجل» — الورقةُ تُصدَر ولا مالَ يقع معها.
     *
     * وليست وسيلةَ سدادٍ كأخواتها: لا إيصالَ لها ولا قيدَ صندوق. وهي في
     * القائمة لأنّ من يكتب الفاتورة يختار بين «قُبض» و«لم يُقبض» في المكان
     * نفسه — لا في شاشتين.
     */
    public const CREDIT = 'آجل';

    /**
     * ما يُعرض في شاشة الفاتورة وسيلةً — «آجل» ثمّ ما يقبله التحصيل نفسُه.
     *
     * ═══ ولماذا تُشتقّ ولا تُكتب ═══
     *
     * كانت ثلاثَ قوائم: هذه مكتوبةً في `create`، ومثلُها في قاعدة المصادقة
     * `in:آجل,نقدي,بطاقة,تحويل`، وثالثةٌ مكتوبةٌ بيدها في شاشة الفاتورة
     * المفتوحة. وقائمةُ التحصيل الحقيقيّة `CustomerPayments::METHODS` فيها
     * **«شيك»** — ولم تكن في شاشة الإنشاء أصلًا. فمن قبض شيكًا مع الفاتورة
     * لم يجد وسيلته: إمّا يكتبها «تحويل» فيكذب الدفتر، وإمّا يحفظها آجلةً
     * ثمّ يفتح الورقة ويسجّل التحصيل من شاشةٍ ثانية.
     *
     * وهنا قائمةٌ واحدة تُشتقّ من مالكها: ما يقبله `CustomerPayments::record`
     * هو ما تعرضه الشاشة وهو ما تقبله المصادقة — تُضاف وسيلةٌ هناك فتظهر في
     * الثلاثة معًا.
     *
     * @return array<int, string>
     */
    public static function methods(): array
    {
        return array_merge([self::CREDIT], CustomerPayments::METHODS);
    }

    /**
     * الوسائلُ التي يدخل مالُها بنكًا — فتُسأل عن الحساب بعينه.
     *
     * والجوابُ من `CustomerPayments::sideFor` لا من شرطٍ مكتوبٍ في الشاشة:
     * كانت تقول `بطاقة || تحويل`، و«شيك» تدخل البنك مثلَهما — فتُسجَّل بلا
     * حسابٍ منسوب، ولا يجد `bank/rematch` لها ما يُسندها إليه.
     *
     * @return array<int, string>
     */
    public static function bankMethods(): array
    {
        return array_values(array_filter(
            CustomerPayments::METHODS,
            fn (string $m) => CustomerPayments::sideFor($m) === 'bank',
        ));
    }

    /** رقمٌ متسلسلٌ داخل المتجر — لا عشوائيّ، ولا يُعاد استعمالُ رقمٍ أُلغي */
    public static function nextNumber(int $businessId): string
    {
        return self::sequence($businessId, CustomerInvoice::class, 'CINV-');
    }

    /**
     * التسلسل — تحت قفلٍ على صفّ المتجر.
     *
     * وبلا قفل: نافذتان تُصدران في اللحظة نفسها تقرآن آخر رقمٍ فتكتبانه
     * كلتاهما، فيسقط أحدهما على فهرس التفرّد أو — وهو أسوأ — يمرّان على
     * قاعدةٍ بلا فهرس فيصير رقمان لورقتين.
     */
    private static function sequence(int $businessId, string $model, string $prefix): string
    {
        return DB::transaction(function () use ($businessId, $model, $prefix) {
            Business::whereKey($businessId)->lockForUpdate()->first();

            /*
             * والأكبرُ عددًا لا الأحدثُ صفًّا.
             *
             * كان يقرأ آخرَ معرّفٍ لأنّ الرقم كان يُقطع لحظةَ الإنشاء، فترتيبُ
             * المعرّفات هو ترتيبُ الأرقام. ولم يعد: الرقمُ يُقطع عند الإصدار،
             * ومسودّةٌ كُتبت أمس تُصدَر اليوم بعد واحدةٍ كُتبت صباحًا — فآخرُ
             * صفٍّ ليس أكبرَ رقم، وقراءتُه تُعيد رقمًا مستعمَلًا يردّه فهرسُ
             * التفرّد في وجه من ضغط «إصدار».
             *
             * والقراءةُ في PHP لا `CAST` في SQL: نصٌّ غير رقميّ يتساهل معه
             * SQLite ويرفضه PostgreSQL، فرقمٌ شاذٌّ واحد من نسخةٍ مستعادة
             * يُعطّل الإصدار كلَّه بعد النقل.
             */
            $highest = (int) $model::where('business_id', $businessId)
                ->where('number', 'like', $prefix.'%')
                ->get(['number'])
                ->map(fn ($r) => (int) substr((string) $r->number, strlen($prefix)))
                ->max();

            return $prefix.str_pad((string) ($highest + 1), 6, '0', STR_PAD_LEFT);
        });
    }

    /**
     * حسابُ البنود — في الخادم دائمًا.
     *
     * ولا يُقرأ إجماليٌّ من الواجهة: من يستطيع فتح أدوات المتصفّح يستطيع
     * إرسال إجماليٍّ صفرٍ لفاتورةٍ بمئة، فتُرحَّل ذمّةٌ لا تساوي ورقتَها.
     *
     * والضريبةُ لقطة: النسبةُ تُقرأ من إعدادات المتجر لحظةَ الكتابة وتُحفظ
     * في السطر. وتغييرُها الشهرَ القادم لا يمسّ ورقةً صدرت.
     *
     * @param  array<int, array<string, mixed>>  $lines
     * @return array{items: array<int, array<string, mixed>>, subtotal: float, discount: float, tax: float, total: float}
     */
    public static function compute(int $businessId, array $lines, ?float $taxRate = null, ?bool $inclusive = null): array
    {
        /*
         * ونسبةُ الضريبة تُقرأ لمتجر الفاتورة لا لمتجر القارئ.
         *
         * `Demo::vatSettings()` تقرأ متجرَ الجلسة — فلو أُنشئت فاتورةٌ لمتجرٍ
         * آخر (أمرُ صيانة، أو لوحةُ المنصّة) لحُسبت بنسبة متجرٍ غيره.
         *
         * ═══ ومن `Vat::rate` لا بقراءةٍ تُكتب هنا ═══
         *
         * كانت مكتوبةً بيدها: صفُّ المتجر، وإلّا خمسة. و`Vat::rate` تهبط
         * إلى **افتراضيّ المنصّة** قبل الخمسة — وهي التي تقرؤها نقطةُ البيع.
         * فمتجرٌ لم يضبط نسبتَه ونسبةُ المنصّة عشرة: الكاشيرُ يجبي عشرة
         * وفاتورةُ العميل تطلب خمسة، في المتجر نفسه واليوم نفسه. وقُيس.
         *
         * والإطفاءُ داخلها: `rate()` تردّ صفرًا للمتجر المطفأ.
         */
        $rate = $taxRate ?? Vat::rate($businessId);

        /*
         * ويُقرأ مرّةً لا لكلّ بند: استعلامٌ في حلقةٍ على فاتورةٍ بأربعين بندًا.
         *
         * ويُعطى صراحةً حين تُعاد ورقةٌ صدرت: قاعدتُها قاعدةُ يوم إصدارها لا
         * إعدادُ اليوم (`CustomerInvoiceEdits::inclusiveOf`). متجرٌ بدّل «الأسعار
         * شاملة الضريبة» بعد الإصدار لا تتغيّر ضريبةُ بنودٍ لم يلمسها أحد.
         */
        $inclusive ??= Vat::inclusive($businessId);

        $items = [];
        // بالبيسات الصحيحة — والقاعدةُ قاعدةُ الصندوق نفسُها (`VatLines`)
        $subtotalB = 0;
        $discountB = 0;
        $taxB = 0;
        $sort = 0;

        foreach ($lines as $line) {
            $qty = round((float) ($line['quantity'] ?? 1), 3);
            $price = round((float) ($line['unit_price'] ?? 0), 3);
            $lineDiscount = round((float) ($line['discount'] ?? 0), 3);

            if ($qty <= 0) {
                continue;
            }

            // الكمّيّةُ في السعر بالبيسات، مدوَّرةً نصفًا إلى أعلى — كما كانت `round(…, 3)` بلا كسرٍ عائم
            $grossB = Baisa::halfUp(BigInteger::of(Baisa::of($qty))->multipliedBy(Baisa::of($price)), BigInteger::of(1000))->toInt();
            $gross = Baisa::toMoney($grossB);

            /*
             * ═══ والخصمُ المحتسَب هو المطبَّق، لا المطلوب ═══
             *
             * كان البندُ يُقصَر على صفرٍ (`max(0, ...)`) بينما يُجمَع الخصمُ
             * **كما طُلب** في رأس الفاتورة. فبندٌ بعشرةٍ وخصمٍ بخمسةٍ وعشرين
             * يُخرج سطرًا مجموعُه صفرٌ وإجماليًّا في الرأس **سالبًا بخمسة
             * عشر** — ورقةٌ بنودُها لا تجمع إلى مجموعها.
             *
             * والخصمُ السالب أسوأ: `items.*.discount` يقبل `numeric` بلا
             * `min:0`، فقيمةٌ سالبة كانت تُنقص من الخصم فتضخّم الإجماليَّ
             * بلا سطرٍ يقابلها.
             *
             * فيُحسب مرّةً ما **وقع فعلًا**، ويُجمَع هو في الرأس. فيصير
             * `subtotal − discount + tax` مساويًا لمجموع البنود دائمًا،
             * وهي الخاصّيّةُ التي تُراجَع بها الورقة.
             */
            $lineDiscountB = min(Baisa::of($lineDiscount), $grossB);
            $lineDiscount = Baisa::toMoney($lineDiscountB);
            $netB = $grossB - $lineDiscountB;
            $net = Baisa::toMoney($netB);
            // بندٌ معفًى يُكتب بنسبة صفر — والإعفاء لقطةٌ في السطر لا قاعدةٌ عامّة
            $lineRate = array_key_exists('tax_rate', $line) ? (float) $line['tax_rate'] : $rate;
            /*
             * ═══ و«مشمولة في السعر» تُستخرَج من المبلغ لا تُضاف فوقه ═══
             *
             * المفتاح في «الإعدادات ‹ الضرائب» يحكم المتجرَ كلَّه، وتقرؤه
             * نقطةُ البيع (`PosController`) وتصحيحُ الطلب (`OrderCorrection`)
             * بالصيغة نفسِها. وكانت هذه الدالّةُ وحدَها تُضيف دائمًا.
             *
             * فتاجرٌ يسعّر شاملًا — وهو حالُ أكثر المحلّات في عُمان — يكتب
             * ١٠٥ فتخرج ورقتُه بـ١١٠٫٢٥: يُطالَب عميلُه بضريبةٍ مرّتين، ويُقرّ
             * هو بضريبةٍ لم يقبضها. وقُيس قبل الإصلاح.
             *
             * والصيغةُ صيغةُ الموضعين الآخرين حرفًا بحرف: `net × r ÷ (100+r)`.
             */
            /*
             * وضريبةُ البند تُدوَّر وحدَها نصفًا إلى أعلى، بالبيسات — `VatLines::lineTax`،
             * التي يحسب بها الصندوقُ كذلك. فبندٌ بالسعر نفسِه والخصمِ نفسِه تُكتب
             * ضريبتُه في الصندوق وفي الفاتورة رقمًا واحدًا (PINT-OM: ‏IBR-168-OM).
             */
            $lineTaxB = VatLines::lineTax($netB, (float) $lineRate, $inclusive);
            $lineTax = Baisa::toMoney($lineTaxB);

            $subtotalB += $grossB;
            $discountB += $lineDiscountB;
            $taxB += $lineTaxB;

            $items[] = [
                'product_id' => $line['product_id'] ?? null,
                // منتجٌ أو إضافةٌ أو لا شيء — والفراغُ من الشاشة فراغٌ لا صفر
                'addon_id' => ! empty($line['addon_id']) ? (int) $line['addon_id'] : null,
                'order_item_id' => $line['order_item_id'] ?? null,
                'description' => (string) ($line['description'] ?? ''),
                'quantity' => $qty,
                'unit_price' => $price,
                'discount' => $lineDiscount,
                // ومنه نصيبُ النقاط — داخلَ الخصم لا فوقه (`withLoyalty`)
                'loyalty_discount' => round(min(max(0.0, (float) ($line['loyalty_discount'] ?? 0)), $lineDiscount), 3),
                'tax_rate' => $lineRate,
                'tax_amount' => $lineTax,
                /*
                 * والمبلغُ ما يدفعه العميل عن هذا البند.
                 *
                 * في «غير الشامل» هو الصافي والضريبةُ فوقه؛ وفي «الشامل»
                 * الصافي **هو** المبلغ، وضريبتُه مستخرَجةٌ منه. وإضافتُها
                 * ثانيةً تجعل مجموعَ البنود أكبرَ من إجمالي الورقة — وهي
                 * الخاصّيّةُ التي يُراجَع بها ورقٌ رسميّ.
                 */
                'line_total' => $inclusive ? $net : Baisa::toMoney($netB + $lineTaxB),
                'sort_order' => $sort++,
                /*
                 * وما لا مالَ فيه يمرّ كما جاء — لقطةُ ما اختير مع البند، ومن
                 * يتبع منها مَن (`InvoiceLineDetails::expand`). لا يُحسب منه رقم.
                 */
                'details' => ! empty($line['details']) ? $line['details'] : null,
            ] + array_filter([
                'group' => $line['group'] ?? null,
                'parent' => $line['parent'] ?? null,
            ], fn ($v) => $v !== null);
        }

        /*
         * والمجموعُ الفرعيُّ صافٍ من الضريبة حين تكون مشمولة.
         *
         * وهي صيغةُ `OrderCorrection` نفسُها: `gross − tax`. فيبقى
         * `subtotal − discount + tax` مساويًا لمجموع البنود في الحالين —
         * وهي القاعدةُ التي تُراجَع بها الورقة سطرًا سطرًا.
         */
        $subtotalB = $inclusive ? $subtotalB - $taxB : $subtotalB;

        return [
            'items' => $items,
            'subtotal' => Baisa::toMoney($subtotalB),
            'discount' => Baisa::toMoney($discountB),
            'tax' => Baisa::toMoney($taxB),
            'total' => Baisa::toMoney($subtotalB - $discountB + $taxB),
        ];
    }

    /**
     * أعمدةُ الورقة كما تُكتب — من موضعٍ واحد تقرؤه المحفوظةُ والمعاينةُ معًا.
     *
     * ═══ ولماذا خرجت من `create` ═══
     *
     * المعاينةُ الحيّة في شاشة الإنشاء تُرسم بالقالب الذي يُطبع
     * (`pdf.customer-invoice`)، والقالبُ يقرأ صفَّ فاتورة. فلو بُنيت المعاينةُ
     * صفًّا ثانيًا مكتوبًا بيده لافترق عن المحفوظ عند أوّل عمودٍ يُضاف: يُقرأ
     * «القسم» من العميل في الحفظ ولا يُقرأ في المعاينة، فيرى التاجر ورقةً
     * ويستلم عميلُه غيرَها. وهي القاعدةُ نفسُها المكتوبة في `DocumentRenderer`.
     *
     * @param  array<string, mixed>  $data
     * @param  array<string, mixed>  $totals  ما ردّته `compute`
     * @return array<string, mixed>
     */
    private static function attributes(int $businessId, ?Customer $customer, array $data, array $totals): array
    {
        $terms = $data['payment_terms_days'] ?? $customer?->payment_terms_days;
        $issuedAt = isset($data['issued_at']) ? Carbon::parse($data['issued_at']) : now();

        return [
            'business_id' => $businessId,
            'customer_id' => $customer?->id,
            'branch_id' => $data['branch_id'] ?? null,
            /*
             * ولا رقمَ للمسودّة.
             *
             * كان يُقطع هنا، فمسودّةٌ تُهجر تأخذ رقمَها معها ويقفز التسلسل
             * في دفترٍ يُقرأ عند الضريبة. والرقمُ يُقطع عند الإصدار — حيث
             * يقع القيد. انظر `issue`.
             */
            'number' => null,
            'status' => CustomerInvoice::DRAFT,
            'issued_at' => $issuedAt->toDateString(),
            'due_at' => $data['due_at']
                ?? ($terms !== null ? $issuedAt->copy()->addDays((int) $terms)->toDateString() : null),
            'payment_terms_days' => $terms,
            /*
             * وعملةُ الورقة عملةُ المتجر لا عملةُ عرض القارئ.
             *
             * `displayCurrency` تفضيلُ مشاهدةٍ يُبدَّل من الترويسة — وورقةٌ
             * صدرت لا يغيّر عملتَها من فتحها. ولا صرفَ أجنبيًّا هنا: النظام
             * يمسك عملةً تشغيليّةً واحدة، والباقي عرضٌ.
             */
            'currency' => Currency::where('business_id', $businessId)
                ->where('is_base', true)->value('code'),
            'subtotal' => $totals['subtotal'],
            'discount_total' => $totals['discount'],
            'tax_total' => $totals['tax'],
            'total' => $totals['total'],
            'customer_name' => $customer?->legal_name ?: $customer?->name,
            'customer_tax_number' => $customer?->tax_number,
            'customer_cr' => $customer?->commercial_registration,
            'customer_address' => $customer?->billing_address ?: $customer?->address,
            'po_number' => $data['po_number'] ?? null,
            'contract_number' => $data['contract_number'] ?? null,
            'external_reference' => $data['external_reference'] ?? null,
            'department' => $data['department'] ?? $customer?->department,
            'cost_center' => $data['cost_center'] ?? null,
            'attention_to' => $data['attention_to'] ?? $customer?->contact_person,
            'notes' => $data['notes'] ?? null,
            // وما لا يُطبع: عمودٌ آخر لا يبلغ ورقةَ العميل
            'internal_notes' => $data['internal_notes'] ?? null,
        ];
    }

    /**
     * ورقةٌ **غيرُ محفوظة** — لمعاينة ما لم يُكتب بعد.
     *
     * ولا تلمس القاعدة: لا صفَّ يُكتب، ولا رقمَ يُقطع، ولا قيدَ يقع. من فتح
     * شاشة الإنشاء وكتب بندًا ثمّ تركها لا يجب أن يترك خلفه مسودّةً في
     * دفتره ولا فجوةً في تسلسل أرقامه.
     *
     * والعميلُ قد لا يكون اختير بعد — والمعاينةُ تُرسم على أيّ حال: من يكتب
     * البنودَ قبل أن يختار الجهة يرى ورقتَه تتشكّل، ولا تُقفل عليه الشاشةُ
     * حتى يملأ حقلًا بعينه.
     *
     * @param  array<string, mixed>  $data
     * @param  array<int, array<string, mixed>>  $lines
     */
    public static function draft(int $businessId, ?Customer $customer, array $data, array $lines): CustomerInvoice
    {
        if ($customer !== null && (int) $customer->business_id !== $businessId) {
            throw new RuntimeException(__('هذا العميل ليس من عملاء متجرك.'));
        }

        /*
         * والمعاينةُ تُرسم بخصم النقاط كما سيُكتب — بالحساب نفسِه، ولا تُخصم
         * نقطة: لا شيء يُكتب هنا. وما لا يجوز يُعرض بلا خصم، والكتابةُ هي
         * التي تردّ وتقول لماذا.
         */
        $loyalty = ['points' => 0, 'discount' => 0.0];
        if ($customer !== null && (int) ($data['redeem_points'] ?? 0) > 0) {
            $quote = self::loyaltyQuote($businessId, $customer, $lines, (int) $data['redeem_points']);
            if ($quote['points'] > 0) {
                $loyalty = $quote;
                $lines = self::withLoyalty($lines, $quote['discount']);
            }
        }

        $totals = self::compute($businessId, $lines);

        $invoice = new CustomerInvoice(self::attributes($businessId, $customer, $data, $totals) + [
            'loyalty_points' => $loyalty['points'],
            'loyalty_discount' => $loyalty['discount'],
        ]);

        /*
         * والبنودُ تُعلَّق بلا حفظ.
         *
         * `setRelation` يجعل `$invoice->items` تردّ ما بُني هنا بدل أن تسأل
         * القاعدةَ عن صفوفٍ لا وجود لها — والقالبُ يمرّ عليها كما يمرّ على
         * بنود ورقةٍ محفوظة، فهو قالبٌ واحد لا اثنان.
         */
        $invoice->setRelation('items', collect($totals['items'])->map(
            fn (array $item) => new CustomerInvoiceItem($item)
        ));

        if ($customer !== null) {
            $invoice->setRelation('customer', $customer);
        }

        return $invoice;
    }

    /**
     * بنودُ الإضافات كما يكتبها الخادم — لا كما أرسلتها الشاشة.
     *
     * فاتورةُ العميل اليدويّة تقبل **أيَّ** إضافةٍ نشطةٍ للمتجر بندًا مستقلًّا:
     * لا تُسأل `product_addons` ولا مدى الإضافة (`scope`)، فتلك قيودُ ما يُعرض
     * مع منتجٍ في الصندوق والموقع. والورقةُ مستندٌ ماليٌّ يكتبه صاحبُ المحلّ،
     * وقد يفوتر شوكولاتةً وحدَها بلا بوكيه.
     *
     * ═══ والسعرُ والاسمُ من القاعدة ═══
     *
     * بندٌ يحمل `addon_id` يقول «هذه الإضافة من الكتالوج» — فثمنُه ثمنُها
     * واسمُه اسمُها، يُقرآن هنا من متجر الفاتورة ويُكتبان لقطةً. وما أرسلته
     * أدواتُ المتصفّح في `unit_price` لا يُقرأ. ومن أراد سعرًا بيده يكتب
     * بندًا يدويًّا («إضافة بند»)، لا إضافةً من الكتالوج بثمنٍ غير ثمنها.
     *
     * والكميّةُ والخصمُ والضريبةُ كسائر البنود: الخصمُ تخفيضٌ ظاهرٌ في
     * الورقة لا ثمنٌ مزوَّر، والضريبةُ لقطةٌ تُقرأ من المتجر إن لم تُرسَل.
     *
     * ═══ وإضافةُ متجرٍ آخر أو موقوفةٌ ═══
     *
     * الحفظُ يردّها (`$strict`) — والمعاينةُ تُسقط بندَها: ورقةٌ تُرسم وهي
     * تُكتب لا تُردّ بخطأ، ولا تُرسم بإضافةِ غيرِ متجرها اسمًا ولا ثمنًا.
     *
     * @param  array<int, array<string, mixed>>  $lines
     * @return array<int, array<string, mixed>>
     */
    public static function addonsFromCatalog(int $businessId, array $lines, bool $strict = true): array
    {
        $ids = collect($lines)->pluck('addon_id')->filter()->map(fn ($id) => (int) $id)->unique()->values();

        if ($ids->isEmpty()) {
            return $lines;
        }

        $addons = Addon::where('business_id', $businessId)
            ->where('active', true)
            ->whereIn('id', $ids)
            ->get(['id', 'name', 'price'])
            ->keyBy('id');

        $out = [];

        foreach ($lines as $line) {
            if (empty($line['addon_id'])) {
                $out[] = $line;

                continue;
            }

            $addon = $addons->get((int) $line['addon_id']);

            if (! $addon) {
                if ($strict) {
                    throw new RuntimeException(__('هذه الإضافة ليست من إضافات متجرك النشطة.'));
                }

                continue;
            }

            $out[] = array_merge($line, [
                'addon_id' => (int) $addon->id,
                'product_id' => null,
                'description' => (string) $addon->name,
                'unit_price' => round((float) $addon->price, 3),
            ]);
        }

        return $out;
    }

    /**
     * إنشاءُ فاتورةٍ — مسودّةً أو صادرة.
     *
     * والمنتجُ يُقرأ من متجر الفاتورة لا من الطلب: معرّفٌ من متجرٍ آخر يُرفض
     * هنا لا في الشاشة.
     *
     * @param  array<string, mixed>  $data
     * @param  array<int, array<string, mixed>>  $lines
     */
    public static function create(int $businessId, Customer $customer, array $data, array $lines, ?int $userId = null): CustomerInvoice
    {
        if ((int) $customer->business_id !== $businessId) {
            throw new RuntimeException(__('هذا العميل ليس من عملاء متجرك.'));
        }

        self::assertLinesBelong($businessId, $lines);

        return DB::transaction(function () use ($businessId, $customer, $data, $lines, $userId) {
            /*
             * ═══ والرفُّ قبل المتجر — كما يأخذه البيع ═══
             *
             * كتابةُ الورقة تطلب صفَّ المتجر بمفتاحها الأجنبيّ، وكتابةُ بندها تطلب
             * صفَّ صنفه كذلك. والبيعُ يقفل الصنفَ أوّلًا (`SaleLines::priceItems`)
             * ثمّ يطلب المتجر. فورقةٌ تُكتب لصنفٍ يُباع في اللحظة نفسها كان كلٌّ
             * منهما يمسك ما ينتظره الآخر: جمود (40P01) يُسقط البيعَ بخطأ خادم.
             *
             * فتُقفل أصنافُ البنود هنا قبل أن يُكتب شيء (`StockLedger::lockShelves`).
             * قفلٌ وحده: لا يتغيّر مبلغٌ ولا قيدٌ ولا رفّ. وفي بيعٍ آجلٍ يكتب ورقتَه
             * (`fromOrder`) أصنافُه مقفلةٌ من قبلُ في معاملته نفسها، فلا ينتظر شيئًا.
             */
            // ومع سياسة المخزون: ومكوّناتُ وصفاتها وأصنافُ إضافاتها — ما قد يُخرجه إصدارٌ في المعاملة نفسِها (`InvoiceStock::shelvesOf`)
            StockLedger::lockShelves($businessId, InvoiceStock::shelvesOf($businessId, $lines));

            /*
             * ═══ ونقاطُ الولاء تُحسب مع الورقة — وتُخصم عند إصدارها ═══
             *
             * المسودّةُ تحمل الخصمَ في بنودها ولا تمسّ الرصيد: مسودّةٌ تُهجر لا
             * تحبس نقاطَ العميل إلى أجلٍ لا ينتهي. والخصمُ من الرصيد يقع في
             * `issue` — تحت قفل العميل، بشرطٍ في جملة التحديث وبمفتاحٍ فريد،
             * وبعد إعادة فحص الرصيد والقواعد. وإصدارُ الورقة مع كتابتها (وهو
             * الغالب) يقع في المعاملة نفسِها.
             *
             * والمطلوبُ فوق ما يجوز يُردّ لا يُحصر: الشاشةُ عرضت مبلغًا، وورقةٌ
             * تُكتب بغيره يقرؤها العميلُ بعد أن وافق على الأوّل.
             *
             * ═══ والمقياسُ النقاطُ وقيمتُها معًا — كما في الصندوق ═══
             *
             * الشاشةُ ترسل ما وافق عليه التاجر: عددَ النقاط (`redeem_points`)
             * وقيمتَها (`redeem_discount`). وكان يُقارن العددُ وحده، فقاعدةٌ
             * غيّرت قيمةَ النقطة بين العرض والحفظ تُكتب بها الورقةُ بخصمٍ غيرِ
             * الذي رآه — في صمت. فيُقارنان معًا، وما اختلف يُردّ بالعرض الصحيح
             * الآن ليختار من جديد (`PosController::resolveRedemption` أخوه).
             * ومن لا يرسل القيمةَ (طلبُ واتساب، والفاتورةُ من طلب) يُقارن عددُه.
             */
            $loyalty = ['points' => 0, 'discount' => 0.0];
            $requested = (int) ($data['redeem_points'] ?? 0);
            $agreed = isset($data['redeem_discount']) && $data['redeem_discount'] !== ''
                ? round((float) $data['redeem_discount'], 3)
                : null;

            if ($requested > 0) {
                $fresh = $customer->fresh() ?? $customer;
                $quote = self::loyaltyQuote($businessId, $fresh, $lines, $requested);
                if ($quote['points'] !== $requested || ($agreed !== null && abs($quote['discount'] - $agreed) > 0.0005)) {
                    $now = self::loyaltyQuote($businessId, $fresh, $lines);
                    $currency = Money::of($businessId);

                    throw ValidationException::withMessages([
                        'redeem_points' => $now['max_points'] > 0
                            ? __('تغيّر رصيد نقاط العميل أو قواعد الاستبدال — الرصيد الآن :balance نقطة، والخصم المتاح :discount مقابل :points نقطة. اختر من جديد قبل الحفظ.', [
                                'balance' => (int) $now['balance'], 'discount' => Money::format($now['max_discount'], $currency), 'points' => $now['max_points'],
                            ])
                            : __('تغيّر رصيد نقاط العميل أو قواعد الاستبدال — الرصيد الآن :balance نقطة، ولا خصمَ بالنقاط على هذه الفاتورة. احفظها بلا خصم.', [
                                'balance' => (int) $now['balance'],
                            ]),
                    ]);
                }

                $loyalty = $quote;
                $lines = self::withLoyalty($lines, $quote['discount']);
            }

            $totals = self::compute($businessId, $lines);

            $invoice = CustomerInvoice::create(
                self::attributes($businessId, $customer, $data, $totals) + [
                    'created_by' => $userId,
                    'loyalty_points' => $loyalty['points'],
                    'loyalty_discount' => $loyalty['discount'],
                ]
            );

            // والبنودُ بالكاتب نفسِه الذي يكتب به التعديلُ بنودَه الجديدة (`writeItems`)
            self::writeItems($invoice, $totals['items']);

            // ومتجرُ الورقة لا متجرُ الجلسة — فاتورةٌ يكتبها الطلبُ الآليّ لا جلسةَ له (`WhatsAppOrderCheckout`)
            Activity::log('created', 'أنشأ مسودّة فاتورة عميل — '.$customer->name, [
                'subject_id' => $invoice->id, 'subject_type' => 'customer_invoice', 'business_id' => $businessId,
            ]);

            return $invoice->fresh('items');
        });
    }

    /**
     * بنودُ الورقة من متجرها — منتجًا كان البندُ أو إضافة.
     *
     * يسأله الإنشاءُ وتعديلُ الورقة بعده (`CustomerInvoiceEdits`): بندٌ يُضاف
     * في التعديل لا يمرّ من بابٍ أوسع من الباب الذي كُتبت منه الورقة.
     *
     * @param  array<int, array<string, mixed>>  $lines
     */
    public static function assertLinesBelong(int $businessId, array $lines): void
    {
        foreach ($lines as $line) {
            // والبندُ منتجٌ أو إضافة — لا إضافةٌ تلبس منتجًا ولا العكس
            if (! empty($line['product_id']) && ! empty($line['addon_id'])) {
                throw new RuntimeException(__('البند منتجٌ أو إضافة — لا الاثنان معًا.'));
            }

            if (! empty($line['product_id'])) {
                $ok = Product::where('business_id', $businessId)->whereKey($line['product_id'])->exists();
                if (! $ok) {
                    throw new RuntimeException(__('هذا الصنف ليس من أصناف متجرك.'));
                }
            }

            /*
             * والإضافةُ كالمنتج: من متجر الفاتورة أو لا تُكتب.
             *
             * ولا يُسأل هنا عن نشاطها: الفاتورةُ المولودة من طلبٍ تنقل إضافةً
             * بيعت يومَها ثمّ أُوقفت — ولقطتُها هي الحقيقة. والنشاطُ يُسأل حيث
             * تُختار الإضافةُ من الكتالوج (`addonsFromCatalog`).
             */
            if (! empty($line['addon_id'])) {
                $ok = Addon::where('business_id', $businessId)->whereKey($line['addon_id'])->exists();
                if (! $ok) {
                    throw new RuntimeException(__('هذه الإضافة ليست من إضافات متجرك.'));
                }
            }
        }
    }

    /**
     * سطورُ البنود كما حسبتها `compute` — والإضافةُ المدفوعةُ تعرف صنفَها.
     *
     * بمجموعته في النموذج، تُقرأ هنا مفتاحًا بعد أن يُكتب الصنفُ قبلها. والمالُ
     * في سطرها كما حُسب. ويكتب بها الإنشاءُ والبنودَ الجديدة في التعديل.
     *
     * @param  array<int, array<string, mixed>>  $items
     */
    public static function writeItems(CustomerInvoice $invoice, array $items): void
    {
        $written = [];

        foreach ($items as $item) {
            $group = $item['group'] ?? null;
            $parent = $item['parent'] ?? null;
            unset($item['group'], $item['parent']);

            $row = CustomerInvoiceItem::create($item + [
                'customer_invoice_id' => $invoice->id,
                'parent_item_id' => $parent !== null ? ($written[$parent] ?? null) : null,
            ]);

            if ($group !== null) {
                $written[$group] = $row->id;
            }
        }
    }

    /**
     * إصدارُ الفاتورة — وهنا يقع القيد، إن كانت هي مالكةَ الحدث.
     *
     * ولا يُصدَر ما صدر: نداءان لا يكتبان قيدين.
     */
    /**
     * يقفل المتجرَ ثمّ الورقة، ويردّها كما هي الآن — داخل معاملةٍ قائمة.
     *
     * ═══ ترتيبٌ واحد للأقفال: المتجر ← الورقة ← العميل ═══
     *
     * الإشعارُ الدائن والتحصيلُ والدفترُ يأخذون المتجرَ أوّلًا (`creditNote`،
     * `CustomerPayments`، `Ledger::post`)، ثمّ الورقة (كتابةُ الإشعار تطلب صفَّها
     * بمفتاحها الأجنبيّ)، ثمّ العميل. فإلغاءٌ يقفل الورقةَ ثمّ يطلب المتجرَ
     * لعكس قيده، وإشعارٌ في اللحظة نفسها يمسك المتجرَ ويطلب الورقة: ينتظر
     * كلٌّ ما في يد الآخر فتُسقط القاعدةُ أحدَهما (40P01). قِيس، ويحرسه
     * `TwoHandsOnOneCustomersPointsAtOnceTest`. فالإصدارُ والإلغاءُ يأخذان
     * المتجرَ أوّلًا كذلك — وأخذُه ثانيةً في المعاملة نفسِها لا يكلّف شيئًا.
     */
    public static function lockInOrder(CustomerInvoice $invoice): CustomerInvoice
    {
        Business::whereKey($invoice->business_id)->lockForUpdate()->first();

        return CustomerInvoice::where('business_id', $invoice->business_id)
            ->lockForUpdate()->findOrFail($invoice->id);
    }

    public static function issue(CustomerInvoice $invoice, ?int $userId = null, ?array $stockDecision = null): CustomerInvoice
    {
        return DB::transaction(function () use ($invoice, $userId, $stockDecision) {
            /*
             * والحالةُ تُقرأ تحت قفلٍ داخل المعاملة لا قبلها.
             *
             * ضغطتان على «إصدار» — أو ردٌّ يبطؤ فيُعاد الطلب — كانتا تقرآن
             * «مسودة» كلتاهما خارج المعاملة فتمضيان: قيدان لفاتورةٍ واحدة،
             * وإيرادٌ مضاعف، وذمّتان لدَينٍ واحد. والقفلُ يجعل الثانيةَ تنتظر
             * ثمّ تجدها صادرةً فتخرج بها.
             *
             * والمتجرُ قبل الورقة — ترتيبُ الأقفال الواحد (`lockInOrder`).
             *
             * ومع سياسة المخزون: ما ستُخرجه الورقةُ يُقفل قبل المتجر — الرفُّ أوّلًا كما في
             * الصندوق (`InvoiceStock::lockForIssue` ← `StockLedger::lockShelves`).
             */
            $shelves = InvoiceStock::lockForIssue($invoice);
            $locked = self::lockInOrder($invoice);

            if ($locked->status === CustomerInvoice::CANCELLED) {
                throw new RuntimeException(__('لا تُصدَر فاتورةٌ ملغاة.'));
            }
            if ($locked->status === CustomerInvoice::ISSUED) {
                return $locked;
            }
            // وقرارُ المخزون والتجميد وجردُ الفرع — تحت القفل لا قبله (`InvoiceStock::resolve`)
            InvoiceStock::resolve($locked, $stockDecision);
            /*
             * ولا تُصدَر ورقةٌ بلا مبلغ — إلّا ما غطّته نقاطُ العميل كلَّه.
             *
             * سقوفُ الاستبدال لصاحب النشاط، فقد يجعلها تغطّي الفاتورةَ كلَّها
             * كما يبيع الصندوقُ بلا مبلغ. فتُصدَر بصفر: تُصرف نقاطُها هنا مرّةً،
             * ولا قيدَ لها (`post`)، وتُقرأ مسدَّدةً لأنّ باقيها صفر، ولا يُطلب لها
             * رابطُ دفع (`PaymentLinks`). وما عداها من صفرٍ يُردّ كما كان.
             */
            if ((float) $locked->total <= 0 && ! self::coveredByPoints($locked)) {
                throw new RuntimeException(__('لا تُصدَر فاتورةٌ بلا مبلغ.'));
            }

            // ونقاطُها تُخصم الآن — مرّةً، وبعد أن يُعاد فحصُ الرصيد والقواعد
            self::spendPoints($locked);

            /*
             * وهنا يُقطع الرقم — لا قبلُ.
             *
             * `?:` لا إسنادٌ مطلق: مسودّةٌ كُتبت تحت القاعدة القديمة تحمل
             * رقمًا حجزته، فتُصدَر به ولا تُرقَّم ثانيةً. وورقةٌ لا تُرقَّم
             * مرّتين ولو أُعيد نداءُ الإصدار عليها.
             */
            $locked->update([
                'number' => $locked->number ?: self::nextNumber((int) $locked->business_id),
                'status' => CustomerInvoice::ISSUED,
                'issued_by_at' => now(),
                /*
                 * وتُختم بحال متجرها لحظةَ الإصدار — لا لحظةَ الكتابة.
                 *
                 * المسودّةُ تُكتب اليوم وتُصدَر بعد أسبوع، وما بينهما قد
                 * يتغيّر اسمُ المتجر أو رقمُه الضريبيّ أو عملتُه. والورقةُ
                 * الرسميّة هي التي صدرت، فحالُها حالُ ساعتها.
                 * انظر `Document\Snapshot`.
                 */
                Snapshot::COLUMN => Snapshot::capture((int) $locked->business_id),
            ]);

            self::post($locked, $userId);

            /*
             * وبندُ البوتيك يحفظ ما لصاحبه ساعةَ الإصدار — لقطةً لا تتغيّر بعدها.
             * ويُسأل عن تحصيلها فورًا: ورقةٌ غطّتها النقاطُ كلَّها صدرت مسدَّدة.
             */
            BoutiqueInvoiceDues::snapshot($locked);
            // وقطعُ البوتيك داخل باقاتها بحاسبة الصندوق — وما يرفضه يُرفض به الإصدار
            BoutiqueInvoicePieces::snapshot($locked);
            BoutiqueInvoiceDues::sync((int) $locked->id);

            // وتُخرج أصنافَها من الرفّ وتقيّد تكلفتَها — مرّةً، وبفحص الصندوق، والسياسةُ مشغّلة (`InvoiceStock`)
            InvoiceStock::issued($locked, $shelves, $userId);

            Activity::log('updated', 'أصدر فاتورة عميل '.$locked->number.' بمبلغ '.$locked->total, [
                'subject_id' => $locked->id, 'subject_type' => 'customer_invoice', 'business_id' => (int) $locked->business_id,
            ]);

            // وما غطّته النقاطُ كلَّه صدر مسدَّدًا — فتظهر مهمّةُ تجهيزه إن طُلبت، بعد تثبيت المعاملة
            if ((float) $locked->total <= 0) {
                $invoiceId = (int) $locked->id;
                DB::afterCommit(fn () => CustomerInvoicePreparations::afterIssuedPaid($invoiceId, $userId));
            }

            return $locked->fresh();
        });
    }

    /**
     * القيد — ولا يُكتب لفاتورةٍ وُلدت من طلب.
     *
     * `Books::recordSale` رحّلت ذلك الطلب لحظةَ وقوعه: إيرادَه وضريبتَه
     * وتكلفتَه، وأدانت `receivable` إن كان آجلًا. فقيدٌ ثانٍ هنا يعني إيرادًا
     * مضاعفًا وذمّتين لدَينٍ واحد.
     */
    private static function post(CustomerInvoice $invoice, ?int $userId): void
    {
        if ($invoice->coversOrders()) {
            return;
        }

        self::postEntry($invoice, $userId);
    }

    /**
     * قيدُ الورقة بمجاميعها كما هي الآن — مدين الذمم / دائن المبيعات والضريبة.
     *
     * يكتبه الإصدارُ بتاريخ الورقة، ويكتبه تعديلُ الورقة الصادرة بعد عكس قيدها
     * (`CustomerInvoiceEdits::apply`) بتاريخ التصحيح الذي اختير. والمصدرُ
     * والمرجعُ واحدٌ في الحالين، فيقرأ `ledgerLines` الأوّلَ وعكسَه والجديد معًا.
     */
    public static function postEntry(CustomerInvoice $invoice, ?int $userId, ?Carbon $date = null, ?string $description = null): ?JournalEntry
    {
        $net = round((float) $invoice->subtotal - (float) $invoice->discount_total, 3);
        $tax = round((float) $invoice->tax_total, 3);

        /*
         * ═══ وورقةٌ غطّتها النقاطُ كلُّها لا قيدَ لها ═══
         *
         * خصمُ النقاط يُنقص الإيرادَ في البنود (لا حسابَ له في الدليل)، فيُقيَّد
         * ما بقي: ذمّةٌ وإيرادٌ وضريبة. وحين لا يبقى شيء فكلُّها أصفار، والقيدُ
         * لا يُكتب بسطرٍ واحدٍ صفريّ (`Ledger::post`). وهي قاعدةُ الصندوق في
         * إيراد بيعةٍ إجماليُّها صفر (`Books::recordSale`) — والصندوقُ يكتب بعدها
         * تكلفةَ ما خرج من الرفّ إن كانت له تكلفة؛ وفاتورةُ العميل اليدويّة لا
         * تُخرج مخزونًا ولا تكتب تكلفةً بأيّ مبلغ، فلا يسقط هنا شيءٌ غيرُ الأصفار.
         * والإلغاءُ لا يجد قيدًا يعكسه فلا يعكس شيئًا، ويعيد النقاطَ وحدها.
         *
         * ═══ وما لا قيدَ له يسأل عن الفترة بنفسه ═══
         *
         * الفترةُ المقفلة (أو المقدَّمُ إقرارُها) يسألها الدفترُ عند الكتابة
         * (`Ledger::post` ← `BooksPeriod::assertOpen`). وورقةٌ لا تبلغ الدفتر
         * لا يسألها أحد: فاتورةٌ بتاريخ شهرٍ مقفل تُصدَر وتصرف نقاطها، وأختُها
         * بمبلغٍ تُردّ. فيُسأل هنا السؤالُ نفسُه، والردُّ يُرجع صرفَ النقاط مع
         * المعاملة كلّها.
         */
        if (round((float) $invoice->total, 3) <= 0 && $net <= 0 && $tax <= 0) {
            BooksPeriod::assertOpen((int) $invoice->business_id, Carbon::parse($date ?? $invoice->issued_at));

            // ولا قيدَ يُردّ: ورقةٌ غطّتها النقاطُ كلُّها
            return null;
        }

        $lines = [['account' => 'receivable', 'debit' => round((float) $invoice->total, 3)]];

        if ($net > 0) {
            $lines[] = ['account' => 'sales', 'credit' => $net];
        }
        if ($tax > 0) {
            $lines[] = ['account' => 'tax_payable', 'credit' => $tax];
        }

        return Ledger::post(
            (int) $invoice->business_id,
            $description ?? __('فاتورة عميل ').$invoice->number,
            $lines,
            $date ?? Carbon::parse($invoice->issued_at),
            self::SOURCE,
            $invoice->branch_id,
            $userId,
            $invoice,
        );
    }

    /**
     * القيدُ القائم للورقة — ما رُحّل لها ولم يُعكس بعد.
     *
     * وبعد أوّل تعديلٍ تصير للورقة قيودٌ: الأوّلُ وعكسُه والجديد. والقائمُ هو
     * الذي لم يُعكس — لا أحدثُها معرّفًا: قد يكون العكسُ نفسُه أحدثَ صفٍّ.
     */
    public static function liveEntry(CustomerInvoice $invoice): ?JournalEntry
    {
        return JournalEntry::where('business_id', $invoice->business_id)
            ->where('sourceable_type', CustomerInvoice::class)
            ->where('sourceable_id', $invoice->id)
            ->where('source', self::SOURCE)
            ->whereNull('reverses_id')
            ->whereNull('reversed_at')
            ->latest('id')->first();
    }

    /**
     * سطورُ الدفتر لما يرحّله هذا الصنفُ بنفسه — وعكوسُها.
     *
     * الفاتورةُ اليدويّة (`post`)، وإشعارُ الدائن اليدويّ (`creditNote`)،
     * والإشعارُ المدين (`debitNote`)، والقيدُ العكسيّ لإلغاء الفاتورة (`cancel`
     * → `Ledger::reverse`) في يومه. وكلُّ إشعارٍ في يومه لا في يوم فاتورته.
     *
     * ═══ وبهذا لا تُعدّ بيعةٌ مرّتين ═══
     *
     * الفاتورةُ المولودة من طلبٍ — واحدًا كان أو ورقةَ شهرٍ — لا قيدَ لها
     * (`post`)، وإشعارُ إلغاء الطلب لا قيدَ له (`NOTE_ORDER_CANCELLED`): قيدُ
     * الطلب وعكسُه في `Books`. فمن قرأ الطلبات ثمّ هذه السطور لا يقرأ بيعةً
     * مرّتين — وهو ما يفعله إقرارُ الضريبة وملخّصُ المبيعات.
     *
     * والعكسُ يُعرف بقيده الأصليّ لا باسمه: اسمُ العكس يُكتب بلغة من ألغى
     * (`__('عكس ')`).
     *
     * @return Builder
     */
    public static function ledgerLines(int $businessId)
    {
        $sources = [self::SOURCE, self::SOURCE_CREDIT, self::SOURCE_DEBIT];

        return DB::table('journal_lines')
            ->join('journal_entries as je', 'je.id', '=', 'journal_lines.journal_entry_id')
            ->join('accounts as a', 'a.id', '=', 'journal_lines.account_id')
            ->leftJoin('journal_entries as orig', 'orig.id', '=', 'je.reverses_id')
            ->where('je.business_id', $businessId)
            ->where('a.business_id', $businessId)
            ->where('je.posted', true)
            ->where(fn ($q) => $q->where(fn ($own) => $own->whereNull('je.reverses_id')->whereIn('je.source', $sources))
                ->orWhereIn('orig.source', $sources));
    }

    /**
     * الإلغاء — عكسٌ لا محو.
     *
     * ومستندٌ ماليٌّ صدر لا يُحذف: يبقى مقروءًا موسومًا بالإلغاء، ويُكتب
     * مقابله عكسُه في الدفتر. ومن ألغى ومتى ولمَ — كلُّه في السجلّ.
     *
     * ولا تُلغى فاتورةٌ سُدِّد منها شيء: ذاك إرجاعٌ يحتاج إشعارَ دائنٍ وردَّ
     * مال، لا شطبًا صامتًا يترك مالًا مقبوضًا بلا مقابل.
     */
    public static function cancel(CustomerInvoice $invoice, string $reason, ?int $userId = null): CustomerInvoice
    {
        if ($invoice->status === CustomerInvoice::CANCELLED) {
            return $invoice;
        }

        return DB::transaction(function () use ($invoice, $reason, $userId) {
            /*
             * ═══ والحالةُ تُقرأ تحت القفل، لا من النسخة التي في اليد ═══
             *
             * النسخةُ قُرئت قبل المعاملة. فمسودّةٌ يُصدرها أحدٌ في اللحظة التي
             * يُلغيها فيها آخر: الإصدارُ يكتب قيدَه ويُغلق، والإلغاءُ يقرأ
             * «مسودّة» من يده فلا يعكس شيئًا، ثمّ يكتب «ملغاة» فوق «صادرة».
             * فاتورةٌ ملغاةٌ وذمّتُها وإيرادُها باقيان في الدفتر. فيُقفل الصفّ
             * (والإصدارُ يقفله أيضًا) ويُقرأ من جديد، وعليه يُبنى كلُّ ما بعده.
             * والمتجرُ قبل الورقة (`lockInOrder`).
             *
             * وما أخرجته من الرفّ يُقفل قبل المتجر — من حركاتها المحفوظة (`InvoiceStock`).
             */
            InvoiceStock::lockForCancel($invoice);
            $invoice = self::lockInOrder($invoice);

            if ($invoice->status === CustomerInvoice::CANCELLED) {
                return $invoice;
            }
            // وإلغاءُ الصادرة يعكس قيدَها — يحتاج اعتمادًا حين يُشعل، ولا يقع فوق طلبٍ معلّق (`FinancialCorrections::guard`)
            if ($invoice->status === CustomerInvoice::ISSUED) {
                FinancialCorrections::guard($invoice, FinancialCorrection::INVOICE_CANCEL);
            }
            if ($invoice->paidTotal() > 0) {
                throw new RuntimeException(__('سُدِّد من هذه الفاتورة :n — ألغِ التحصيل أو أصدر إشعار دائن قبل الإلغاء.', ['n' => $invoice->paidTotal()]));
            }
            // ولا يُلغى ما خرجت بضاعتُه بمذكّرة تسليمٍ قائمة — تُلغى المذكّرةُ فتعود البضاعةُ وتكلفتُها أوّلًا (`InvoiceDeliveries`)
            $notes = DeliveryNote::where('business_id', $invoice->business_id)->where('customer_invoice_id', $invoice->id)
                ->where('status', '!=', InvoiceDeliveries::CANCELLED)->pluck('number');
            if ($notes->isNotEmpty()) {
                throw new RuntimeException(__('سُلِّم من هذه الفاتورة بمذكّرة :n — ألغِ مذكّرات التسليم قبل إلغائها.', ['n' => $notes->implode('، ')]));
            }
            // ولا يُلغى ما قُدّم إقرارُه ولا ما يطلبه رابطٌ ينتظر — يُقرأ تحت القفل كالسداد (`ManualInvoiceAdjustments`)
            if ($why = ManualInvoiceAdjustments::cancelRefusal($invoice)) {
                throw new RuntimeException($why);
            }
            // وبندُ بوتيكٍ حملته ورقة: مرتجعُه بعد ورقته ينتظر قرار المالك — يُردّ قبل أن يُكتب شيء
            if ($why = BoutiqueInvoiceDues::afterSheetRefusal($invoice)) {
                throw new RuntimeException($why);
            }

            if ($invoice->status === CustomerInvoice::ISSUED && ! $invoice->coversOrders()) {
                // والقائمُ وحده: ورقةٌ عُدّلت لها قيدٌ عُكس وقيدٌ قائم
                $entry = self::liveEntry($invoice);

                if ($entry) {
                    Ledger::reverse($entry, now(), $userId, __('إلغاء فاتورة عميل ').$invoice->number);
                }
            }

            $invoice->update([
                'status' => CustomerInvoice::CANCELLED,
                'cancelled_at' => now(),
                'cancelled_by' => $userId,
                'cancellation_reason' => $reason,
            ]);

            // وما صُرف عليها من نقاطٍ يعود إلى صاحبه — كما يعيده إلغاءُ بيعة الصندوق
            self::returnPoints($invoice);

            // وما للبوتيكات فيها يسقط — وما حملته ورقةٌ يُكتب مرتجعُه إشعارًا
            BoutiqueInvoiceDues::cancelled($invoice, $reason);

            // وما أخرجته من الرفّ يعود إليه مرّةً، ويُعكس قيدُ تكلفته — من حركاتها لا من حال السياسة اليوم
            InvoiceStock::cancelled($invoice, $userId);

            Activity::log('deleted', 'ألغى فاتورة عميل '.$invoice->number.' — '.$reason, [
                'subject_id' => $invoice->id, 'subject_type' => 'customer_invoice',
            ]);

            return $invoice->fresh();
        });
    }

    /**
     * ما يُسأل عنه الإشعارُ الدائن اليدويّ قبل أن يصدر — في موضعٍ واحد.
     *
     * سببُه وفترتُه ورابطُ الدفع المعلّق ومبلغُه وضريبتُه (`ManualInvoiceAdjustments`)،
     * والطلبُ الذي يُسمّى عنه الإرجاعُ بما بقي منه (`CreditNoteOrders`، #285). فيُعرف
     * أنّه عن ذلك الطلب وحده، ويبقى إلغاءُ طلبات الفاتورة الأخرى ممكنًا.
     *
     * ═══ مرّتين مع الاعتماد الثنائيّ ═══
     *
     * يُسأل عند طلب الاعتماد (`FinancialCorrections::requestCreditNote`) فلا يُكتب طلبٌ
     * لا يصدر، ثمّ ثانيةً عند الاعتماد: التنفيذُ يمرّ بـ`creditNote` نفسِها، تحت القفل
     * وبالورقة كما هي ساعتَها. فقاعدةٌ تُضاف هنا تُسأل في الموضعين معًا.
     *
     * و`$namesLines` لإشعارٍ يسمّي بنودَه (إشعارُ التصحيح، والإرجاعُ بالبنود): النقاطُ
     * تتبع بنودَه، فلا يُسأل عن قاعدة «الإرجاعُ بالبنود» (`InvoiceLoyalty::assertReturnNamesItsLines`).
     *
     * والورقةُ تُمرَّر مقروءةً تحت قفل المتجر.
     *
     * @return Order|null الطلبُ الذي يُسمّى عنه — إن سُمّي
     *
     * @throws ValidationException|CreditNoteOrderRefused ما يمنعه، بسببه
     */
    public static function assertManualCreditNote(CustomerInvoice $invoice, float $amount, float $taxAmount, ?string $basis, ?int $forOrderId = null, bool $namesLines = false)
    {
        ManualInvoiceAdjustments::assertCreditNote($invoice, round($amount, 3), round($taxAmount, 3), $basis, $namesLines);

        // وإرجاعُ بضاعةٍ على ورقةٍ لها نقاط يسمّي بنودَه وكميّاتِها — لا مبلغًا تُخمَّن منه النقاط (#292)
        // — حين تسري قواعدُ نقاط الإرجاع لهذا المتجر وحدها (`InvoiceLoyalty::returnRulesOn`)
        if (! $namesLines && InvoiceLoyalty::returnRulesOn((int) $invoice->business_id)) {
            InvoiceLoyalty::assertReturnNamesItsLines($invoice, $basis);
        }

        if ($forOrderId === null) {
            return null;
        }
        // وخصمٌ أو تصحيحٌ يسمّي طلبًا فيه قطعةُ بوتيك — على بنوده العاديّة (`BoutiqueAmountCap::scopesToNormalLines`) — فيبقى إلغاؤه ممكنًا (`BilledOrderCancel`)
        if ($basis !== CustomerCreditNote::RETURN && ! BoutiqueAmountCap::scopesToNormalLines($invoice, $basis, $forOrderId)) {
            throw new CreditNoteOrderRefused(__('يُسمّى الطلبُ في إشعار الإرجاع وحده.'));
        }

        return CreditNoteOrders::assertFits($invoice, $forOrderId, round($amount, 3), round($taxAmount, 3));
    }

    /**
     * إشعارُ «إرجاع» لا يسمّي بنودَه على فاتورةٍ عليها قطعةُ بوتيك — سببُ ردّه، أو `null`.
     *
     * قرارُ المالك (2026-12-08): لا يُرجَع مبلغٌ وحده عن فاتورةٍ عليها قطعةُ بوتيك، لكلّ متجر، بلا مفتاح.
     * إشعارُ المبلغ لا يمسّ حصّةَ البوتيك ولا ورقتَه ولا 2160 ولا 1370 ولا الرفّ، فيُدفع للبوتيك ثمنُ قطعةٍ رُدّت.
     *
     *   - **طلبٌ تغطّيه الفاتورة فيه قطعةُ بوتيك** (`BoutiquePartialReturns::ordersCarryPieces`): يُردّ أيًّا كانت
     *     `items` — فبنودُ `BoutiqueInvoiceDues::noteItems` لا تصل قطعَ الطلب، وكانت بابًا جانبيًّا. وطريقُه
     *     الإرجاعُ بالبنود (يسأل عن كلّ قطعة) حين تسري قواعدُ نقاط الإرجاع، وإلغاءُ الطلب في كلّ حال.
     *   - **فاتورةٌ بلا طلب لها قطعُ بوتيكٍ باقية** (`BoutiqueInvoiceDues::carriesLivePieces`): تُسأل كلُّ قطعةٍ كم عاد
     *     منها (`returnRefusal`، والصفرُ جوابٌ — التدقيق F-04) تحت القفل. ومن لم يمرّر جوابَ القطع فصمتُه صفرٌ
     *     عن البند المنفرد ويحدّه حدُّ الفاتورة المختلطة (`BoutiqueInvoiceDues::mixedCapRefusal`، #387)، ويُردّ إن بقيت
     *     قطعةُ باقةٍ لا ثمنَ لها يُحجز.
     *
     * @param  array<int|string, mixed>|null  $boutiquePieces  ما قيل عن قطع الفاتورة بلا طلب — `null`: لم يُسأل
     */
    public static function bareReturnRefusal(CustomerInvoice $invoice, ?array $items, ?array $boutiquePieces, float $amount): ?string
    {
        // وقطعُ الطلبات يحرسها سقفُ إشعار المبلغ لكلّ سبب (`BoutiqueAmountCap`) — يُسأل بعد هذه في البابين
        if (BoutiqueInvoiceDues::carriesLivePieces($invoice)) {
            if ($boutiquePieces !== null) {
                return BoutiqueInvoiceDues::returnRefusal($invoice, $boutiquePieces, $amount);
            }
            // وبلا جوابٍ عن القطع: البندُ المنفرد يحميه حدُّ الفاتورة المختلطة (#387، `BoutiqueInvoiceDues::mixedCapRefusal`)
            // بعده تحت القفل نفسِه — الصمتُ صفرٌ وثمنُه محجوز. أمّا قطعةُ الباقة فلا ثمنَ لها يُحجز، فلا تُترك بلا جواب
            if ($items === null && BoutiqueInvoiceLine::where('customer_invoice_id', $invoice->id)->where('kind', BoutiqueInvoiceLine::PIECE)
                ->whereNull('voided_at')->whereRaw('quantity - returned_quantity > 0.0005')->exists()) {
                return __('على هذه الفاتورة قطعة بوتيك: لا يُرجَع مبلغٌ وحده — قل في «قطع البوتيك» كم عاد من كل قطعة (والصفر جواب). وإلّا دُفع للبوتيك ثمنُ قطعةٍ رُدّت.');
            }
        }

        return null;
    }

    /**
     * بصمةُ ما طُلب برمز نموذج إشعار الدائن: المتجرُ والفاتورةُ والسببُ والمبلغُ والضريبةُ بالبيسة
     * والطلبُ المسمّى والبنودُ وقطعُ البوتيك بكمّيّاتها وأحوالها.
     *
     * الرمزُ نفسُه بالبصمة نفسِها هو الطلبُ نفسُه أُعيد؛ وبغيرها يُردّ. ونصُّ «السبب» الحرّ خارجها:
     * تعديلُ كلمةٍ فيه ليس إشعارًا آخر.
     *
     * @param  array<string, mixed>  $data
     */
    public static function creditNoteFingerprint(int $businessId, int $invoiceId, array $data): string
    {
        $baisa = fn ($v) => $v === null || $v === '' ? null : (int) round((float) $v * 1000);
        $canon = function ($v) use (&$canon) {
            if (! is_array($v)) {
                return is_numeric($v) ? round((float) $v, 3) : $v;
            }
            $out = [];
            foreach ($v as $k => $x) {
                $out[(string) $k] = $canon($x);
            }
            ksort($out, SORT_STRING);

            return $out;
        };

        return hash('sha256', json_encode([
            $businessId, $invoiceId, (string) ($data['basis'] ?? ''),
            $baisa($data['amount'] ?? null), $baisa($data['tax_amount'] ?? null),
            isset($data['order_id']) && $data['order_id'] !== '' ? (int) $data['order_id'] : null,
            $canon(array_values((array) ($data['lines'] ?? []))), $canon((array) ($data['pieces'] ?? [])),
        ]));
    }

    /**
     * إشعارٌ كُتب بهذا الرمز في هذا المتجر؟ `null` لم يُكتب، و`true` كُتب بالبصمة نفسِها،
     * و`false` كُتب لطلبٍ آخر.
     */
    public static function writtenByKey(int $businessId, string $requestKey, string $fingerprint): ?bool
    {
        $held = CustomerCreditNote::where('business_id', $businessId)->where('request_key', $requestKey)->first(['id', 'request_fingerprint']);

        return $held === null ? null : hash_equals((string) $held->request_fingerprint, $fingerprint);
    }

    /**
     * إشعارُ دائن — يُنقص الذمّة ولا يُعيد كتابة الفاتورة.
     *
     * فاتورةٌ بمئة سُدِّد منها ثلاثون ورُدّ بعشرين: الباقي خمسون. ولو خُفّض
     * الإجماليُّ إلى ثمانين لقالت الورقةُ في يد الزبون غيرَ ما يقوله النظام.
     */
    public static function creditNote(
        CustomerInvoice $invoice,
        float $amount,
        float $taxAmount,
        string $reason,
        ?int $userId = null,
        string $source = self::NOTE_MANUAL,
        ?int $orderId = null,
        // `basis` في الموضع الثامن كما في main (#202)، و`items` بعده كما في main، ثم `forOrderId` (#285) — فلا يتحرّك موضعُ ما يمرَّر بالترتيب
        ?string $basis = null,
        ?array $items = null,
        ?int $forOrderId = null,
        // بنودُ الإشعار ونسختُه حين يولد من تصحيح الفاتورة (`CustomerInvoiceEdits`) — بالاسم لا بالموضع
        ?int $revisionId = null,
        // وإرجاعٌ يسمّي بنودَه وكميّاتِها (`returnLines`): المبلغُ والضريبةُ منها لا من النموذج
        ?array $returnLines = null,
        // وما قيل عن قطع البوتيك في فاتورةٍ بلا طلب (`BoutiqueInvoiceDues::returnRefusal`) — يُسأل ثانيةً تحت القفل (`bareReturnRefusal`)
        ?array $boutiquePieces = null,
        // ورمزُ النموذج وبصمةُ ما طُلب به (`creditNoteFingerprint`): الرمزُ نفسُه يُكتب به إشعارٌ واحد في المتجر
        ?string $requestKey = null,
        ?string $requestFingerprint = null,
    ): CustomerCreditNote {
        $amount = round($amount, 3);

        if ($returnLines !== null && ($source !== self::NOTE_MANUAL || $revisionId !== null || $basis !== CustomerCreditNote::RETURN)) {
            throw new RuntimeException(__('البنود المُرجَعة لإشعار إرجاع يدوي وحده.'));
        }
        // وقطعُ البوتيك المسمّاة تحمل قيمتَها (`pieces`): مبلغُ ما رُدّ بها يُحسب منها حين تتبع النقاطُ بنودَ الإرجاع
        if ($amount <= 0 && $returnLines === null && $items === null) {
            throw new RuntimeException(__('مبلغ إشعار الدائن يجب أن يكون أكبر من صفر.'));
        }

        return DB::transaction(function () use ($invoice, $amount, $taxAmount, $reason, $userId, $source, $orderId, $items, $basis, $forOrderId, $revisionId, $returnLines, $boutiquePieces, $requestKey, $requestFingerprint) {
            /*
             * والحدُّ يُقرأ تحت قفل المتجر، من الورقة كما هي الآن.
             *
             * كان يُقرأ قبل المعاملة: إشعاران معًا يقرآن «الباقي» نفسَه فيمرّان،
             * ومجموعُهما فوق الفاتورة. والقفلُ نفسُه يأخذه الترقيمُ بعد سطرين.
             *
             * والإشعارُ اليدويّ لا يتجاوز «الإجماليّ − ما رُدّ» ولو سُدّدت
             * الورقة: `outstanding` تُحصر عند الصفر، فكان «الباقي + المسدَّد»
             * يسمح لفاتورةٍ مدفوعةٍ بإشعارٍ كاملٍ بعد إشعارٍ كامل. وإشعارُ
             * إلغاء الطلب حدُّه كما كان (`onOrderCancelled`) — ولا نقاطَ على
             * ورقةٍ تجمع طلبات. يحرسه `TwoHandsOnOneCustomersPointsAtOnceTest`.
             */
            // ورفوفُ قطع البوتيك العائدة قبل المتجر — ترتيبُ البيع نفسُه (`BoutiquePartialReturns::lockShelvesFirst`)
            if ($returnLines !== null) {
                BoutiquePartialReturns::lockShelvesFirst($invoice, $returnLines, $source === self::NOTE_MANUAL ? $forOrderId : null);
            } elseif ($source === self::NOTE_MANUAL) {
                // والطلبُ المسمّى يُقفل قبل المتجر — كتابةُ التسمية تطلب مفتاحَه الأجنبيّ، والإلغاءُ يمسكه قبل المتجر (`CreditNoteOrders`)
                CreditNoteOrders::lockOrderFirst((int) $invoice->business_id, $forOrderId);
            }

            Business::whereKey($invoice->business_id)->lockForUpdate()->first();
            $invoice = CustomerInvoice::where('business_id', $invoice->business_id)->findOrFail($invoice->id);

            /*
             * ═══ والنموذجُ نفسُه مرّتين — يُكتب مرّة ═══
             *
             * يُسأل الرمزُ قبل أيّ فحص: إشعارٌ كاملٌ كُتب أوّلَ مرّة جعل الباقي صفرًا، فلو سُئل الحدُّ قبله
             * لرُدّ النموذجُ المُعاد عن إشعارٍ صدر. وطلبان بالرمز نفسِه يصطفّان على قفل المتجر: يجد الثاني
             * إشعارَ الأوّل فيُجاب به. والرمزُ على طلبٍ آخر (بصمةٌ أخرى) يُردّ ولا يُكتب شيء. والفهرسُ
             * الفريد (متجر، رمز) حارسٌ في القاعدة نفسها.
             */
            if ($requestKey !== null && ($written = self::writtenByKey((int) $invoice->business_id, $requestKey, (string) $requestFingerprint)) !== null) {
                if ($written === false) {
                    throw new RuntimeException(__('هذا النموذج أصدر إشعارًا بطلبٍ آخر — حدّث الصفحة ثم أعد إصدار الإشعار.'));
                }

                return CustomerCreditNote::where('business_id', $invoice->business_id)->where('request_key', $requestKey)->firstOrFail();
            }

            // والمسودّةُ لا ذمّةَ عليها تُنقص، والملغاةُ عُكس قيدُها كلُّه — والحالُ من الورقة تحت القفل لا من نسخةٍ في اليد
            if ($invoice->status !== CustomerInvoice::ISSUED) {
                throw new RuntimeException(__('لا يتجاوز إشعارُ الدائن قيمةَ الفاتورة.'));
            }

            /*
             * وإشعارُ «إرجاع» لا يسمّي بنودَه على فاتورةٍ عليها قطعةُ بوتيك يُردّ قبل أن يُكتب شيء (`bareReturnRefusal`).
             * والإرجاعُ بالبنود (`returnLines`) والتصحيحُ (`revisionId`) وإلغاءُ الطلب (غيرُ اليدويّ) تعالجها مساراتُها،
             * والخصمُ (`DISCOUNT`) قرارُه عند المالك والمحاسب. يُفحص بعد قفل المتجر والفاتورة وقبل الاعتماد والكتابة —
             * فالاعتمادُ الثنائيّ يمرّ به عند الطلب وعند التنفيذ.
             */
            if ($returnLines === null && $revisionId === null && $source === self::NOTE_MANUAL && $basis === CustomerCreditNote::RETURN
                && ($why = self::bareReturnRefusal($invoice, $items, $boutiquePieces, $amount)) !== null) {
                throw new RuntimeException($why);
            }

            /*
             * والاعتمادُ الثنائيّ يُسأل هنا لا في الشاشة وحدها: إشعارٌ يدويّ لا يصدر
             * حين يُشعله صاحبُ النشاط إلّا باعتماد طلبه، ولا فوق طلبٍ معلّقٍ على الورقة
             * ولو أُطفئ (`FinancialCorrections::guard`). وإشعارُ التصحيح (`$revisionId`)
             * يُسأل عند حفظ التصحيح نفسه (`CustomerInvoiceEdits::apply`).
             */
            if ($source === self::NOTE_MANUAL && $revisionId === null) {
                FinancialCorrections::guard($invoice, FinancialCorrection::CREDIT_NOTE);
            }

            /*
             * وقواعدُ نقاط الإرجاع (#292) تُقرأ مرّةً هنا تحت قفل المتجر، وتُكتب على الإشعار
             * (`points_rule`). ومطفأةً: لا إرجاعَ بالبنود، والنقاطُ كما كانت قبلها.
             */
            $rules = InvoiceLoyalty::returnRulesOn((int) $invoice->business_id);
            /*
             * وسياستا قطع البوتيك (#304) تُقرآن هنا مرّةً تحت قفل المتجر للإرجاع بالبنود وحده، وتُحفظان
             * على بند الإشعار (`BoutiquePartialReturns::policy`). والإشعارُ بمبلغٍ لا يقرؤهما: هو main حرفًا.
             */
            $boutiquePolicy = $returnLines !== null ? BoutiquePartialReturns::policy((int) $invoice->business_id) : null;
            if ($returnLines !== null && ! $rules) {
                throw ValidationException::withMessages(['lines' => BoutiquePartialReturns::needsReturnRules($invoice, $boutiquePolicy)
                    ?? __('الإرجاع بالبنود وأثره في النقاط مطفأ لهذا المتجر — سياسة محاسبية تنتظر اعتماد المحاسب. أصدر الإشعار بمبلغه كما كان.')]);
            }

            // والإرجاعُ بالبنود: مبلغُه وضريبتُه من قيم البنود المحفوظة، تحت القفل (`returnLines`)
            if ($returnLines !== null) {
                $ret = self::returnLines($invoice, $returnLines, $boutiquePolicy);
                [$amount, $taxAmount, $items] = [$ret['amount'], $ret['tax'], self::mergePieces($ret['items'], $items)];
                // والبنودُ تسمّي بنودَها والقطعُ قطعَها: مبلغُ الجميع ما سُمّي لا ما كُتب بيد
                if ($pieceItems = array_values(array_filter($items, fn ($r) => ($r['change'] ?? null) === 'returned' && ! empty($r['piece_item'])))) {
                    $amount = round($amount + array_sum(array_column($pieceItems, 'total')), 3);
                    $taxAmount = round($taxAmount + array_sum(array_column($pieceItems, 'tax')), 3);
                }

                // وإرجاعُ قطع بوتيكٍ يُسمّى بطلبها — فلا يُلغى ذلك الطلبُ بعده فيُعكس مستحقُّها مرّتين (#285)
                if (($piecesOrder = BoutiquePartialReturns::orderOf($invoice, $items)) !== null) {
                    if ($forOrderId !== null && $forOrderId !== $piecesOrder) {
                        throw ValidationException::withMessages(['order_id' => __('قطع البوتيك المُرجَعة من طلب آخر غير الذي سُمّي.')]);
                    }
                    $forOrderId = $piecesOrder;
                }
            }

            /*
             * وقطعُ بوتيكٍ مسمّاةٌ على ورقةٍ لها أثرٌ في الولاء: تُحسب قيمتُها من القطع نفسِها لا من مبلغٍ يُكتب بيد،
             * فتتبع النقاطُ ما عاد فعلًا (كالإرجاع بالبنود) — ومبلغٌ غيرُ قيمتها يُردّ بسببه.
             */
            $piecesNameIt = $returnLines === null && $items !== null && $items !== [] && $rules && $source === self::NOTE_MANUAL
                && $revisionId === null && $basis === CustomerCreditNote::RETURN && InvoiceLoyalty::touches($invoice);
            if ($piecesNameIt) {
                $items = self::mergePieces([], $items);
                $named = round(array_sum(array_column($items, 'total')), 3);
                if ($amount > 0 && abs($amount - $named) > 0.0005) {
                    throw ValidationException::withMessages(['amount' => __('لهذه الفاتورة نقاط ولاء — مبلغ إرجاع القطع يُحسب من القطع المسمّاة (:value) لا من مبلغٍ يُكتب.', ['value' => number_format($named, 3)])]);
                }
                [$amount, $taxAmount] = [$named, round(array_sum(array_column($items, 'tax')), 3)];
            }
            if ($amount <= 0) {
                throw new RuntimeException(__('مبلغ إشعار الدائن يجب أن يكون أكبر من صفر.'));
            }

            // وإرجاعٌ بمبلغٍ على فاتورةٍ مختلطة: ثمنُ قطع البوتيك التي لم تُرجَع به لا يُردّ — يُسأل ثانيةً هنا تحت القفل (`BoutiqueInvoiceDues::mixedCapRefusal`)
            if ($source === self::NOTE_MANUAL && $revisionId === null && $returnLines === null && $basis === CustomerCreditNote::RETURN
                && ($why = BoutiqueInvoiceDues::mixedCapRefusal($invoice, $items ?? [], $amount)) !== null) {
                throw ValidationException::withMessages(['pieces' => $why]);
            }

            /*
             * وإشعارٌ بمبلغٍ وحده — أيًّا كان سببُه — لا يتجاوز ما بقي للبنود العاديّة على فاتورةٍ عليها قطعةُ بوتيكٍ حيّة،
             * ولا يُغلق الطريقَ الأخير لقطعةٍ لا تُرجَع بالبنود (`BoutiqueAmountCap`). تحت قفل المتجر والفاتورة، قبل أيّ كتابة.
             */
            if ($returnLines === null && $revisionId === null && $source === self::NOTE_MANUAL
                && ($why = BoutiqueAmountCap::refusal($invoice, $items, $amount, $forOrderId, $basis, $taxAmount)) !== null) {
                throw new RuntimeException($why);
            }

            // وما سمّاه من بنود بوتيكٍ حملتها ورقة — بإشعارٍ أو بتصحيحٍ أو بالبنود: مرتجعُه بعد ورقته ينتظر قرار المالك، يُردّ قبل أن يُكتب شيء
            if ($why = BoutiqueInvoiceDues::afterSheetRefusal($invoice, BoutiqueInvoiceDues::returnedItemIds($items ?? []))) {
                throw new RuntimeException($why);
            }

            // والإشعارُ اليدويّ يُسأل هنا لا في شاشته وحدها — بقواعده كلّها في موضعٍ واحد (`assertManualCreditNote`)
            $forOrder = null;
            if ($source === self::NOTE_MANUAL) {
                $forOrder = self::assertManualCreditNote($invoice, $amount, $taxAmount, $basis, $forOrderId, namesLines: $revisionId !== null || $returnLines !== null || $piecesNameIt);
            } elseif ($forOrderId !== null) {
                throw new CreditNoteOrderRefused(__('يُسمّى الطلبُ في إشعار الإرجاع وحده.'));
            } elseif ($amount > round($invoice->outstanding() + $invoice->paidTotal(), 3)) {
                // وإشعارُ إلغاء الطلب مرآةُ قيدٍ عُكس (`Books::unpostSale`) — حدُّه كما كان (`onOrderCancelled`)
                throw new RuntimeException(__('لا يتجاوز إشعارُ الدائن قيمةَ الفاتورة.'));
            }

            $note = CustomerCreditNote::create([
                'business_id' => $invoice->business_id,
                'customer_invoice_id' => $invoice->id,
                'number' => self::sequence((int) $invoice->business_id, CustomerCreditNote::class, 'CN-'),
                'amount' => $amount,
                'tax_amount' => round($taxAmount, 3),
                'issued_at' => now()->toDateString(),
                'reason' => $reason,
                'source' => $source,
                'order_id' => $orderId,
                // بنودُه حين يُسمّى ما رُدّ، وأساسُه — وفراغٌ لإشعارٍ بمبلغٍ وحده كما كان
                'items' => $items,
                'basis' => $basis,
                'revision_id' => $revisionId,
                // بأيّ القاعدتين حُرّكت نقاطُه — بالبنود، أو لا شيء لمبلغٍ بلا بنود (#292)
                'points_rule' => match (true) {
                    ! $rules => null,
                    $revisionId !== null || $returnLines !== null || $piecesNameIt => CustomerCreditNote::POINTS_BY_LINES,
                    EarnedPointsOnReturn::applies($invoice, $basis, $source, $revisionId) => CustomerCreditNote::POINTS_EARNED,
                    $source === self::NOTE_MANUAL => CustomerCreditNote::POINTS_NONE,
                    default => null,
                },
                'created_by' => $userId,
                // والرمزُ وبصمتُه على الإشعار نفسِه، في معاملته — يُكتبان معه أو لا يُكتب شيء
                'request_key' => $requestKey,
                'request_fingerprint' => $requestKey === null ? null : $requestFingerprint,
            ]);

            if ($forOrder) {
                CreditNoteOrders::record($note, $forOrder, CustomerCreditNoteOrder::AT_ISSUE, $reason, $userId);
            }

            /*
             * ═══ النقاطُ تتبع البنود، لا المبلغ ═══
             *
             * إشعارُ تصحيحٍ يسمّي بنودَه (`revision_id`): يعود ممّا صُرف عليها بحصّة ما
             * نقص من بنوده، ويتبع ما كسبه العميلُ برابطٍ صافيَ مشترياته — في المعاملة
             * نفسِها (`InvoiceLoyalty::followNet`).
             *
             * والإشعارُ اليدويّ بمبلغٍ بلا بنود لا يحرّك نقطة: لا يُعرف منه بندٌ، والنسبةُ
             * من المبلغ تخمين (قرارُ المالك 2026-11-28). ويُكتب أنّه لم يحرّكها. وإرجاعُ
             * البضاعة بإشعارٍ كهذا رُدّ قبله (`assertReturnNamesItsLines`). وما أُعيد بالنسبة
             * قبل هذا يبقى كما هو — لا يُعاد حسابُ نقاطٍ قديمة.
             *
             * وإشعارُ إلغاء طلبٍ لا هذا ولا ذاك: لا نقاطَ على ورقةٍ تجمع طلبات، ونقاطُ الطلب
             * يعكسها تصحيحُ الطلب نفسُه (`OrderCorrection`).
             */
            if (! $rules) {
                // وقواعدُ نقاط الإرجاع مطفأة: كما كان قبلها — تعود المستبدلةُ بحصّة مبلغ الإشعار،
                // وإشعارُ التصحيح (#195، بسياسته) بحصّة بنوده
                $revisionId !== null ? self::returnPointsForCredit($invoice, $note) : self::returnPointsByAmount($invoice, $note);
            } elseif ($revisionId !== null) {
                self::returnPointsForCredit($invoice, $note);
                InvoiceLoyalty::followNet($invoice, -$amount, 'cn:'.$note->id, 'إشعار دائن '.$note->number, $userId);
            } elseif ($returnLines !== null || $piecesNameIt) {
                self::returnPointsForReturn($invoice, $note);
                InvoiceLoyalty::followNet($invoice, -$amount, 'cn:'.$note->id, 'إشعار إرجاع '.$note->number, $userId);
            } elseif ($source === self::NOTE_MANUAL) {
                InvoiceLoyalty::noteLeavesPoints($invoice, $note);
            }

            // والمكتسَبةُ عند بيع الطلب تعود بنسبة ما رُدّ (مبدأ المالك) — لإرجاعٍ على فاتورةٍ من طلب، وقواعدُ نقاط الإرجاع مشغّلة
            if ($rules && EarnedPointsOnReturn::applies($invoice, $basis, $source, $revisionId)) {
                EarnedPointsOnReturn::reverse($invoice, $note, $userId);
            }

            /*
             * وما رُدّ من بنود البوتيكات يُنقص ما لأصحابها وحدهم. والإشعارُ بلا بنودٍ
             * خصمٌ أو تسويةُ سعر: على المتجر، ولا يمسّ بوتيكًا.
             */
            BoutiqueInvoiceDues::returned($invoice, $note, $items ?? []);
            BoutiqueInvoiceDues::sync((int) $invoice->id);

            /*
             * والقيدُ يتبع المصدر.
             *
             * إشعارٌ يكتبه التاجر بيده حدثٌ ماليٌّ جديد فيُقيَّد. وإشعارٌ يولد
             * من إلغاء طلبٍ لا يُقيَّد: `Books::unpostSale` عكست قيدَ ذلك الطلب
             * لحظةَ إلغائه — إيرادَه وضريبتَه وذمّتَه — فقيدٌ ثانٍ هنا يُنقص
             * الذمّة مرّتين ويجعل الدفتر يقول غيرَ ما تقوله الفواتير.
             */
            if ($source !== self::NOTE_MANUAL) {
                // وكالإشعار اليدويّ: المبلغُ والفاتورةُ والطلبُ في سطرٍ واحد — لا «إشعار بإلغاء طلب» بلا أيٍّ منها
                $cancelled = $orderId ? Order::where('business_id', $invoice->business_id)->whereKey($orderId)->value('number') : null;
                Activity::log('created', 'أُصدر إشعار دائن '.$note->number.' بمبلغ '.$amount.' على '.$invoice->number.' بإلغاء طلب'
                    .($cancelled ? ' '.$cancelled : '').' — '.$reason, [
                        'subject_id' => $note->id, 'subject_type' => 'customer_credit_note',
                    ]);

                return $note;
            }

            $net = round($amount - $taxAmount, 3);
            $lines = [];
            if ($net > 0) {
                $lines[] = ['account' => 'sales_returns', 'debit' => $net];
            }
            if ($taxAmount > 0) {
                $lines[] = ['account' => 'tax_payable', 'debit' => round($taxAmount, 3)];
            }
            $lines[] = ['account' => 'receivable', 'credit' => $amount];

            Ledger::post(
                (int) $invoice->business_id,
                __('إشعار دائن ').$note->number.' — '.$invoice->number,
                $lines,
                now(),
                self::SOURCE_CREDIT,
                $invoice->branch_id,
                $userId,
                $note,
            );

            // وجانبُ البوتيك من الإرجاع: حصّةُ القطعة ورفُّها — في المعاملة نفسِها، مرّةً واحدة
            if ($returnLines !== null) {
                BoutiquePartialReturns::apply($invoice, $note);
            }

            Activity::log('created', 'أصدر إشعار دائن '.$note->number.' بمبلغ '.$amount.' على '.$invoice->number
                .($basis ? ' — '.(CustomerCreditNote::BASIS_LABELS[$basis] ?? $basis) : '')
                .($forOrder ? ' — عن الطلب '.$forOrder->number : '').' — '.$reason, [
                    'subject_id' => $note->id, 'subject_type' => 'customer_credit_note',
                ]);

            return $note;
        });
    }

    /**
     * إشعارٌ مدين — يزيد الذمّة ولا يُعيد كتابة الفاتورة (م٥٠ و١٥٥ من اللائحة).
     *
     * فاتورةٌ بخمسين سُدّدت ثمّ تبيّن أنّ ثمنها خمسةٌ وخمسون: تبقى بخمسين كما
     * صدرت ودُفعت، ويصدر هذا بخمسةٍ يشير إليها، فتبقى الخمسةُ على العميل.
     *
     * ويُقيَّد يومَ صدوره: مدين الذمم بالمبلغ، ودائن المبيعات بالصافي والضريبة
     * بنصيبها — قيدُ الفاتورة نفسُه بالفرق (`postEntry`). ولا يولد إلّا من
     * تصحيحٍ (`CustomerInvoiceEdits::apply`) ببنوده، ولفاتورةٍ لا تغطّي طلبًا:
     * طلبٌ قيدُه في `Books`، فقيدٌ هنا يُضاعفه.
     *
     * @param  array<int, array<string, mixed>>  $items  ما زاد من كلّ بند
     */
    public static function debitNote(
        CustomerInvoice $invoice,
        float $amount,
        float $taxAmount,
        string $reason,
        array $items,
        ?string $basis = null,
        ?int $revisionId = null,
        ?int $userId = null,
    ): CustomerDebitNote {
        $amount = round($amount, 3);
        $taxAmount = round($taxAmount, 3);

        if ($amount <= 0) {
            throw new RuntimeException(__('مبلغ الإشعار المدين يجب أن يكون أكبر من صفر.'));
        }
        if ($invoice->status !== CustomerInvoice::ISSUED) {
            throw new RuntimeException(__('لا يصدر إشعارٌ مدين إلّا على فاتورةٍ صادرة.'));
        }
        if ($invoice->coversOrders()) {
            throw new RuntimeException(__('هذه الفاتورة مولودة من طلب — يُصحَّح مالها بتصحيح الطلب نفسه.'));
        }

        return DB::transaction(function () use ($invoice, $amount, $taxAmount, $reason, $items, $basis, $revisionId, $userId) {
            $note = CustomerDebitNote::create([
                'business_id' => $invoice->business_id,
                'customer_invoice_id' => $invoice->id,
                'number' => self::sequence((int) $invoice->business_id, CustomerDebitNote::class, 'DN-'),
                'amount' => $amount,
                'tax_amount' => $taxAmount,
                'issued_at' => now()->toDateString(),
                'basis' => $basis,
                'reason' => $reason,
                'items' => $items,
                'revision_id' => $revisionId,
                'created_by' => $userId,
            ]);

            $net = round($amount - $taxAmount, 3);
            $lines = [['account' => 'receivable', 'debit' => $amount]];
            if ($net > 0) {
                $lines[] = ['account' => 'sales', 'credit' => $net];
            }
            if ($taxAmount > 0) {
                $lines[] = ['account' => 'tax_payable', 'credit' => $taxAmount];
            }

            Ledger::post(
                (int) $invoice->business_id,
                __('إشعار مدين ').$note->number.' — '.$invoice->number,
                $lines,
                now(),
                self::SOURCE_DEBIT,
                $invoice->branch_id,
                $userId,
                $note,
            );

            Activity::log('created', 'أصدر إشعار مدين '.$note->number.' بمبلغ '.$amount.' على '.$invoice->number, [
                'subject_id' => $note->id, 'subject_type' => 'customer_debit_note',
            ]);

            /*
             * ولا يمنح الإشعارُ المدين نقاطًا مستبدلة ولا مكتسبة بنفسه: الزيادةُ تُكسب
             * نقاطُها حين تُسدَّد برابط، بالقاعدة نفسِها (`InvoiceLoyalty::decide`). وما
             * سُحب من المكتسَب بإشعارٍ دائنٍ قبله يعود إن عاد الصافي فوق المدفوع.
             */
            if (InvoiceLoyalty::returnRulesOn((int) $invoice->business_id)) {
                InvoiceLoyalty::followNet($invoice, $amount, 'dn:'.$note->id, 'إشعار مدين '.$note->number, $userId);
            }

            return $note;
        });
    }

    /**
     * فوترةُ الشهر — ورقةٌ واحدة تغطّي عدّة طلبات.
     *
     * شركةٌ تشتري ثلاث مرّاتٍ في الشهر لا تريد ثلاثَ فواتير: تريد ورقةً
     * واحدة بمجموعها آخرَ الشهر.
     *
     * ولا تُفوتَر إلّا البيعاتُ الآجلة: بيعةٌ نقديّةٌ قُبض ثمنُها ولا ذمّةَ
     * لها، ووضعُها في فاتورةٍ يُنشئ التزامًا لا وجود له في الدفتر — فتفترق
     * الذمّةُ التشغيليّة عن رصيد `receivable`.
     *
     * ولا طلبَ في ورقتين: الطلبُ يُقفل بقفل الكتابة ويُفحص، فلا تُطالَب
     * شركةٌ بمبلغٍ مرّتين.
     *
     * ولا قيدَ لهذه الورقة: كلُّ طلبٍ فيها رُحّل لحظةَ وقوعه.
     *
     * @param  array<int, int>  $orderIds
     */
    public static function consolidate(Customer $customer, array $orderIds, array $data = [], ?int $userId = null): CustomerInvoice
    {
        $businessId = (int) $customer->business_id;

        return DB::transaction(function () use ($businessId, $customer, $orderIds, $data, $userId) {
            /*
             * وبترتيب وقوعها لا بترتيب قاعدة البيانات.
             *
             * كانت تُقرأ بلا `ORDER BY`، فتخرج على PostgreSQL بترتيبٍ لا يُوعد
             * به: ورقةُ الشهر نفسُها تُطبع مرّتين فتقول مرّتين ترتيبًا مختلفًا،
             * والشركةُ التي تُطابق ورقتَها بطلباتها تقرأ سطورًا مبعثرة. وكشفه
             * اختبارٌ سقط على PostgreSQL وحده — وهو DEC-003 نفسُه:
             * «لا يُفترض ترتيبٌ لم يُطلب».
             */
            $orders = Order::where('business_id', $businessId)
                ->where('customer_id', $customer->id)
                ->whereIn('id', $orderIds)
                ->orderBy('ordered_at')->orderBy('id')
                ->lockForUpdate()->with('items.addons')->get();

            if ($orders->isEmpty()) {
                throw new RuntimeException(__('لا طلبات لفوترتها.'));
            }

            foreach ($orders as $order) {
                if ((string) $order->payment_status !== 'غير مدفوع') {
                    throw new RuntimeException(__('الطلب :n مدفوعٌ — ولا يُفوتَر إلّا البيعُ الآجل.', ['n' => $order->number]));
                }

                $taken = CustomerInvoice::whereHas('orders', fn ($q) => $q->whereKey($order->id))
                    ->where('status', '!=', CustomerInvoice::CANCELLED)->exists();

                if ($taken) {
                    throw new RuntimeException(__('الطلب :n مفوتَرٌ سلفًا.', ['n' => $order->number]));
                }
            }

            $lines = [];
            foreach ($orders as $order) {
                foreach ($order->items as $item) {
                    // ورقمُ الطلب في البيان: الشركةُ تُطابق ورقتَها بطلباتها
                    foreach (self::orderItemLines($item, ' — '.$order->number) as $line) {
                        $lines[] = $line + ['discount' => 0.0];
                    }
                }
            }

            /*
             * ولا نقاطَ تُستبدل على ورقةٍ تجمع طلبات: خصمُ كلّ طلبٍ وقع عند
             * بيعه ورُحّل في دفتره، وخصمٌ ثانٍ هنا ورقةٌ بغير ما في الدفتر.
             */
            unset($data['redeem_points']);

            /*
             * الطلباتُ، ثمّ الرفوف، ثمّ المتجر — قبل أوّل كتابة.
             *
             * إدراجُ الورقة يمسك صفَّ المتجر بقفل مشاركة (المفتاح الأجنبيّ)، ثمّ يطلب `issue` ← `lockInOrder`
             * قفلَه كاملًا. فوترتان لطلباتٍ مختلفة الأصناف في اللحظة نفسها يمسك كلٌّ منهما المشاركةَ وينتظر
             * الآخر — فتُسقط القاعدةُ إحداهما (40P01). فيؤخذ قفلُ المتجر هنا قبل الإدراج: الثانية تنتظر الأولى.
             *
             * والرفوفُ قبله كما يأخذها البيع (`StockLedger::lockShelves` ثمّ المتجر): لو سبقها المتجر لأمسكته
             * الفوترةُ وانتظرت رفًّا يمسكه بيعٌ ينتظر المتجر. و`create` يعيد قفل الرفوف نفسِها بلا انتظار.
             */
            StockLedger::lockShelves($businessId, InvoiceStock::shelvesOf($businessId, $lines));
            Business::whereKey($businessId)->lockForUpdate()->first();

            $invoice = self::create($businessId, $customer, $data, $lines, $userId);
            $invoice->orders()->attach($orders->pluck('id')->all());

            /*
             * والمجاميعُ تتبع الطلبات لا حسابَ البنود.
             *
             * الطلبُ يحمل خصمًا على مستواه وأجرةَ توصيلٍ وضريبةً حُسبت بقواعده.
             * وإعادةُ الحساب هنا تُنتج ورقةً بمبلغٍ غير الذي رُحّل في الدفتر.
             */
            $invoice->update([
                'subtotal' => round($orders->sum(fn ($o) => (float) $o->subtotal + (float) $o->delivery_fee), 3),
                'discount_total' => round($orders->sum(fn ($o) => (float) $o->discount), 3),
                'tax_total' => round($orders->sum(fn ($o) => (float) $o->tax), 3),
                'total' => round($orders->sum(fn ($o) => (float) $o->total), 3),
            ]);

            return self::issue($invoice->fresh('items'), $userId);
        });
    }

    /**
     * إلغاءُ طلبٍ مفوتَر — الورقةُ تعرف بذلك.
     *
     * وكان الإلغاء يُنقص الدفتر ولا يُنقص الفاتورة: يُلغى طلبٌ في فاتورةِ
     * شهرٍ فيبقى مبلغُه مطلوبًا من الشركة، ويُرسَل لها تذكيرٌ بدَينٍ لم يعد
     * عليها. والفارقُ يظهر في شريط المطابقة ولا يُعرف سببُه.
     *
     * ولا تُعاد كتابة الورقة: يُصدَر إشعارُ دائنٍ بمبلغ الطلب — والورقةُ في
     * يد الشركة تبقى كما استلمتها.
     *
     * ولا قيدَ له: `Books::unpostSale` عكست قيدَ الطلب لحظةَ إلغائه.
     */
    public static function onOrderCancelled(Order $order, ?int $userId = null, ?string $reason = null): ?CustomerCreditNote
    {
        $invoice = CustomerInvoice::whereHas('orders', fn ($q) => $q->whereKey($order->id))
            ->where('status', CustomerInvoice::ISSUED)->first();

        if (! $invoice) {
            return null;
        }

        // ولا يُعكس ما عُكس: إلغاءان لا يكتبان إشعارين
        $already = CustomerCreditNote::where('customer_invoice_id', $invoice->id)
            ->where('order_id', $order->id)->exists();

        if ($already) {
            return null;
        }

        // وما رُدّ من بنوده العاديّة بإشعارٍ سُمّي عنه (`BilledOrderCancel::scopedTotals`) لا يُرَدّ ثانيةً
        $scoped = BilledOrderCancel::scopedTotals($order);
        $amount = round(min((float) $order->total - $scoped['amount'], $invoice->outstanding() + $invoice->paidTotal()), 3);

        if ($amount <= 0) {
            return null;
        }

        return self::creditNote(
            $invoice,
            $amount,
            round(max(0.0, (float) $order->tax - $scoped['tax']), 3),
            $reason ?: __('إلغاء الطلب ').$order->number,
            $userId,
            self::NOTE_ORDER_CANCELLED,
            (int) $order->id,
        );
    }

    /**
     * فاتورةٌ من طلبٍ قائم — لقطةُ بنوده، بلا مخزونٍ وبلا إيرادٍ ثانٍ.
     *
     * ولا تُنشأ مرّتين للطلب نفسه: ورقتان لدَينٍ واحد تُحصَّل إحداهما ويبقى
     * الأخرى تُطالب.
     */
    public static function fromOrder(Order $order, array $data = [], ?int $userId = null): CustomerInvoice
    {
        $existing = CustomerInvoice::whereHas('orders', fn ($q) => $q->whereKey($order->id))
            ->where('status', '!=', CustomerInvoice::CANCELLED)->first();

        if ($existing) {
            return $existing;
        }

        $customer = Customer::where('business_id', $order->business_id)
            ->whereKey($order->customer_id)->first();

        if (! $customer) {
            throw new RuntimeException(__('لا فاتورةَ عميلٍ لطلبٍ بلا عميل مسجَّل.'));
        }

        /*
         * ═══ وسطرُ الورقة يحمل ضريبةَ صنفه، لا نسبةَ المتجر ═══
         *
         * `compute` تسقط إلى `Vat::rate` حين لا تُعطى نسبةَ بند. ورأسُ
         * الفاتورة يُكتب من الطلب بعد قليل — فتخرج ورقةٌ **تناقض نفسها**:
         * خبزٌ صفريُّ الضريبة يُباع آجلًا، فيقول سطرُه «نسبة ٥٪، ضريبة ٥،
         * المبلغ ١٠٥» ويقول ذيلُها «الضريبة صفر، الإجمالي ١٠٠». وقِيست.
         *
         * وهي ورقةٌ ضريبيّة: يُقدّمها العميلُ في إقراره هو، ويقرأ منها سطرًا
         * لم يُدفع. فالنسبةُ تُقرأ بالقارئ نفسِه الذي قرأها لحظة البيع
         * (`Vat::rateFor`).
         *
         * ولا `withTrashed` هنا خلافًا لـ`OrderCorrection::recompute`: هذه
         * تُنادى لحظةَ البيع وحدها (`PosController`)، و`create` ترفض أصلًا
         * بندًا لصنفٍ ليس في متجر الفاتورة — فلا تبلغها لقطةُ صنفٍ محذوف.
         *
         * وخصمُ الطلب يُوزَّع على البنود بحصّتها كما وزّعه
         * `PosController::taxFor`: فبلا توزيعٍ تُحسب ضريبةُ السطر على مبلغٍ
         * لم يدفعه أحد، ويقول السطرُ غيرَ ما يقول الذيل ثانيةً.
         */
        $order->loadMissing('items.addons');

        $products = Product::where('business_id', $order->business_id)
            ->whereIn('id', $order->items->pluck('product_id')->filter())
            ->get()->keyBy('id');

        /*
         * والإضافةُ بضريبة بندها: `PosController::taxFor` تحتسب نسبةَ الصنف على
         * `price × qty + addons_total` معًا. فسطرُ الإضافة يحمل نسبةَ منتجه.
         */
        $lines = [];
        foreach ($order->items as $item) {
            $rate = Vat::rateFor($products->get($item->product_id), (int) $order->business_id);

            foreach (self::orderItemLines($item) as $line) {
                $lines[] = $line + ['tax_rate' => $rate];
            }
        }

        /*
         * وحصّةُ الخصم تُقاس على كلّ ما دُفع ثمنُه — الإضافاتُ معه.
         *
         * كما في `PosController::taxFor`: الوعاءُ `price × qty + addons_total`.
         * وكانت تُقاس على ثمن الأصناف وحده يومَ لم تكن الإضافةُ سطرًا هنا.
         */
        $gross = round(collect($lines)->sum(fn ($l) => $l['unit_price'] * $l['quantity']), 3);
        $orderDiscount = round((float) $order->discount, 3);

        $lines = array_map(function (array $line) use ($gross, $orderDiscount) {
            $net = round($line['unit_price'] * $line['quantity'], 3);
            $share = $gross > 0 ? $net / $gross : 0.0;

            return $line + ['discount' => round($orderDiscount * $share, 3)];
        }, $lines);

        /*
         * والإجماليُّ يتبع الطلبَ لا حسابَ البنود.
         *
         * الطلبُ يحمل خصمًا على مستواه وأجرةَ توصيلٍ وضريبةً حُسبت بقواعده.
         * وإعادةُ الحساب هنا تُنتج ورقةً بمبلغٍ غير الذي رُحّل في الدفتر —
         * فتفترق الذمّةُ التشغيليّة عن رصيد `receivable`.
         */
        // ولا استبدالَ على ورقة طلبٍ واحد — خصمُه وقع عند بيعه (انظر `consolidate`)
        unset($data['redeem_points']);

        $invoice = self::create((int) $order->business_id, $customer, $data + [
            'branch_id' => $order->branch_id,
            'issued_at' => $order->ordered_at ?? $order->created_at,
        ], $lines, $userId);

        $invoice->orders()->attach($order->id);

        $invoice->update([
            'subtotal' => round((float) $order->subtotal + (float) $order->delivery_fee, 3),
            'discount_total' => round((float) $order->discount, 3),
            'tax_total' => round((float) $order->tax, 3),
            'total' => round((float) $order->total, 3),
        ]);

        return $invoice->fresh('items');
    }

    /**
     * بندُ طلبٍ كما يُكتب في الورقة — وإضافاتُه من لقطتها لا من الكتالوج.
     *
     * كانت الورقةُ تكتب الصنفَ بثمنه (`price × qty`) وتُسقط إضافاته، والطلبُ
     * يجبيها (`addons_total`). فورقةُ بوكيهٍ بعشرين وشوكولاتةٍ بثلاثة تقول
     * سطورُها عشرين ويقول ذيلُها ثلاثةً وعشرين — والذيلُ من الطلب
     * (`fromOrder` و`consolidate`). فلا تُرى الإضافةُ ولا يُعرف من أين الفرق.
     *
     * ═══ والمالُ يُكتب مرّةً — من `addons_total` ═══
     *
     * `price` ثمنُ الصنف بمقاسه **بلا** إضافاته (انظر `OrderItem::lineTotal`).
     * فالإضافاتُ تُضاف سطورًا مستقلّةً ولا تُضاف إلى سعر الصنف: مرّةً واحدة.
     *
     * والذي يُقرأ ليُعرف هل جُبيت فوق الثمن هو `addons_total` لا مجموعُ
     * اللقطات: الطلبُ المخصَّص بـ«ميزانيةٍ نهائيّة» يكتب إضافاتِه بأثمانها
     * ويجعل `addons_total` صفرًا — هي **داخل** ثمنه (`SaleLines`). فهناك
     * تُسمّى في بيان الصنف ولا تُكتب مالًا، وإلّا دفع الزبونُ ثمنَها مرّتين.
     *
     * ═══ ولا يُقرأ كتالوجُ اليوم ═══
     *
     * الاسمُ والثمنُ والكميّةُ من `order_item_addons` كما كانت ساعةَ البيع.
     * إضافةٌ غُيّر ثمنُها أو حُذفت بعدها لا تُعيد كتابة بيعٍ مضى.
     *
     * @return array<int, array<string, mixed>>
     */
    private static function orderItemLines(OrderItem $item, string $suffix = ''): array
    {
        /*
         * والمقاسُ مع اسمه — من لقطة البيع (`variant_name`).
         *
         * كان يُكتب الاسمُ وحده، فباقةٌ «كبيرة» وأختُها «صغيرة» تخرجان في
         * الفاتورة سطرين بالاسم نفسِه وبثمنين — ولا يُعرف لماذا. نصٌّ لا مال:
         * الثمنُ والكميّةُ كما بيعا، والفواتيرُ الصادرةُ قبله لا تُمسّ.
         */
        /*
         * ونصُّ الوصف لقطةٌ دائمة — بلغة الدفتر الأصليّة لا بلغة شاشة من ضغط.
         *
         * كان `__('بند')` و«إضافات:» و«تشمل:» تُترجَم بلغة الكاشير ساعةَ البيع
         * الآجل، فيكتب كاشيرٌ إنجليزيُّ الواجهة «Add-ons: شوكولاتة» في ورقةٍ
         * عربيّة إلى الأبد. فتُكتب بالعربيّة دائمًا (`'ar'`)، والإضافةُ تحمل
         * اسمَها الإنجليزيّ في لقطتها (`InvoiceLineDetails::fromOrderAddon`).
         */
        $name = ($item->name ?: __('بند', [], 'ar')).(filled($item->variant_name) ? ' — '.$item->variant_name : '');

        $main = [
            'product_id' => $item->product_id,
            // والإضافةُ المبيعةُ وحدَها من شريط الصندوق تحمل هويّتَها هنا كذلك
            'addon_id' => $item->product_id === null ? $item->standalone_addon_id : null,
            'order_item_id' => $item->id,
            'description' => $name.$suffix,
            'quantity' => (float) $item->quantity,
            'unit_price' => (float) $item->price,
            // وملاحظتُه وخياراتُه من لقطة البيع — بلا مال (`InvoiceLineDetails::fromOrderItem`)
            'details' => InvoiceLineDetails::fromOrderItem($item),
            // وإضافاتُه المدفوعةُ تحته في الورقة — والمالُ في سطورها كما كان
            'group' => 'oi'.$item->id,
        ];

        $addons = $item->addons;

        if ($addons->isEmpty()) {
            return [$main];
        }

        $charged = round((float) $item->addons_total, 3);
        $snapshots = round($addons->sum(fn ($a) => (float) $a->total), 3);
        $names = $addons->map(fn ($a) => (int) $a->quantity > 1 ? $a->name.' ×'.(int) $a->quantity : $a->name)->implode('، ');

        // جُبيت فوق الثمن واللقطاتُ تقول كم بالضبط: سطرٌ لكلّ إضافة
        if ($charged > 0 && abs($charged - $snapshots) < 0.0005) {
            return [$main, ...$addons->map(fn ($a) => [
                'product_id' => null,
                'addon_id' => $a->addon_id,
                'order_item_id' => $item->id,
                'description' => $a->name.$suffix,
                'quantity' => (float) $a->quantity,
                'unit_price' => (float) $a->unit_price,
                'details' => InvoiceLineDetails::fromOrderAddon($a),
                'parent' => 'oi'.$item->id,
            ])->all()];
        }

        /*
         * وجُبيت ولا تطابق لقطاتُها ما جُبي — صفٌّ قديمٌ أو مصحَّح.
         *
         * سطرٌ واحدٌ بما جُبي فعلًا، يُسمّي ما فيه. لا يُوزَّع المبلغُ على
         * الأسماء بالظنّ، ولا يُكتب غيرُ ما دُفع.
         */
        if ($charged > 0) {
            return [$main, [
                'product_id' => null,
                'addon_id' => null,
                'order_item_id' => $item->id,
                'description' => Str::limit(__('إضافات: :list', ['list' => $names], 'ar').$suffix, 255, ''),
                'details' => $addons->contains(fn ($a) => filled($a->name_en)) ? ['label_en' => Str::limit('Add-ons: '.$addons->map(
                    fn ($a) => ($a->name_en ?: $a->name).((int) $a->quantity > 1 ? ' ×'.(int) $a->quantity : '')
                )->implode(', ').$suffix, 255, '')] : null,
                'quantity' => 1.0,
                'unit_price' => $charged,
                'parent' => 'oi'.$item->id,
            ]];
        }

        // وداخل الثمن: تُسمّى في بيان الصنف ولا تُكتب مالًا
        $main['description'] = Str::limit($name.' ('.__('تشمل: :list', ['list' => $names], 'ar').')'.$suffix, 255, '');

        return [$main];
    }

    /* ═══════════════════ نقاطُ الولاء على الفاتورة ═══════════════════ */

    /** مفتاحُ حركة الاستبدال — واحدٌ للورقة، وعكسُه بلاحقة */
    public static function redeemKey(CustomerInvoice $invoice): string
    {
        return 'cinv:'.$invoice->id.':redeem';
    }

    /**
     * أساسُ الاستبدال من بنود الورقة — كما يقرؤه الصندوق.
     *
     * `base` مجموعُ البنود قبل خصومها، و`other` ما خُصم منها — مقابلُ
     * المجموع الفرعيّ والكوبون في نقطة البيع. فالقاعدةُ واحدة: نسبةٌ من
     * المجموع، ولا تتجاوز ما بقي بعد خصوم البنود.
     *
     * @param  array<int, array<string, mixed>>  $lines
     * @return array{0: float, 1: float}
     */
    public static function loyaltyBase(array $lines): array
    {
        $base = 0.0;
        $other = 0.0;

        foreach ($lines as $line) {
            $qty = round((float) ($line['quantity'] ?? 1), 3);
            if ($qty <= 0) {
                continue;
            }
            $gross = round($qty * round((float) ($line['unit_price'] ?? 0), 3), 3);
            $base = round($base + $gross, 3);
            $other = round($other + min(max(0.0, round((float) ($line['discount'] ?? 0), 3)), $gross), 3);
        }

        return [$base, $other];
    }

    /**
     * ورقةٌ غطّت نقاطُ العميل إجماليَّها كلَّه — صفرٌ مستحقّ، وهو ما اختاره التاجرُ بسقوفه.
     *
     * المالُ هنا كلُّه خصمُ نقاط: البنودُ تحمل حصصَها حتّى صافيها، فلا إيرادَ
     * ولا ضريبة (`withLoyalty` ثمّ `compute`)، ولا باقيَ يُطلب. وصفرٌ لغير
     * النقاط (بنودٌ بلا قيمة، خصمٌ يدويٌّ كامل) يبقى مردودًا كما كان.
     */
    public static function coveredByPoints(CustomerInvoice $invoice): bool
    {
        return (int) $invoice->loyalty_points > 0
            && (float) $invoice->loyalty_discount > 0
            && abs(round((float) $invoice->total, 3)) < 0.0005;
    }

    /**
     * عرضُ الاستبدال لهذا العميل على هذه البنود — من `Loyalty::quote` وحدَها.
     *
     * @param  array<int, array<string, mixed>>  $lines
     */
    public static function loyaltyQuote(int $businessId, ?Customer $customer, array $lines, ?int $requested = null): array
    {
        [$base, $other] = self::loyaltyBase($lines);

        return Loyalty::quote(Loyalty::rules($businessId), $customer?->points, $base, $other, $requested);
    }

    /**
     * يوزّع خصمَ النقاط على البنود بنسبة صافيها — ثمّ تحسبها `compute` كما هي.
     *
     * ═══ ولمَ في البنود لا في رأس الورقة ═══
     *
     * الضريبةُ تُحسب لكلّ بند، والقيدُ يقرأ المجموعَ الفرعيّ والخصمَ
     * والضريبة، والإشعارُ الدائن يقرأ البنود. فخصمٌ في الرأس وحده يجعل
     * الضريبةَ تُحسب على ما لم يُدفع، والبنودَ لا تجمع إلى إجماليّها. ونصيبُ
     * كلّ بندٍ من الخصم يمرّ بالصيغة نفسِها التي يمرّ بها خصمُه اليدويّ —
     * شاملةً أو غير شاملة — فلا صيغةَ ثانيةً تُكتب للضريبة.
     *
     * والتقريبُ لا يضيع: يُقصّ نصيبُ كلّ بندٍ إلى البيسة، ويُعطى الباقي لأكبر
     * البنود حتى يستوفى — ولا يتجاوز بندٌ صافيه.
     *
     * @param  array<int, array<string, mixed>>  $lines
     * @return array<int, array<string, mixed>>
     */
    public static function withLoyalty(array $lines, float $discount): array
    {
        $discount = round($discount, 3);
        if ($discount <= 0) {
            return $lines;
        }

        $nets = [];
        foreach ($lines as $i => $line) {
            $qty = round((float) ($line['quantity'] ?? 1), 3);
            if ($qty <= 0) {
                continue;
            }
            // صافي البند بالبيسات كما يحسبه `compute` حرفًا — فلا يفترقان على بيسة
            $grossB = Baisa::halfUp(BigInteger::of(Baisa::of($qty))->multipliedBy(Baisa::of((float) ($line['unit_price'] ?? 0))), BigInteger::of(1000))->toInt();
            $ownB = min(Baisa::of((float) ($line['discount'] ?? 0)), $grossB);
            if ($grossB - $ownB > 0) {
                $nets[$i] = ['own' => $ownB, 'net' => $grossB - $ownB];
            }
        }

        /*
         * ═══ والقسمةُ بالبيسات الصحيحة لا بالكسور العائمة ═══
         *
         * الصافي والخصمُ أرقامٌ بثلاث خانات، فيصيران بيساتٍ صحيحة، ونصيبُ كلّ
         * بندٍ قسمةٌ صحيحة (`d × صافيه ÷ المجموع`) مقصوصة — فلا يقع نصيبٌ على
         * حدّ البيسة مرّةً فوقه ومرّةً تحته بحسب تمثيل الرقم. وما بقي من القصّ
         * يذهب إلى أكبر البنود صافيًا كما كان.
         */
        $d = Baisa::of($discount);
        $cents = array_map(fn ($n) => $n['net'], $nets);
        $sum = array_sum($cents);
        if ($sum < $d) {
            throw ValidationException::withMessages([
                'redeem_points' => __('خصم النقاط أكبر من قيمة البنود.'),
            ]);
        }

        // والباقي من القصّ لأكبر البنود صافيًا، ولا يتجاوز بندٌ ما بقي منه —
        // القسمةُ نفسُها التي يوزَّع بها خصمُ بيعة الصندوق (`Baisa::spread`)
        $shares = Baisa::spread($d, $cents);

        foreach ($shares as $i => $share) {
            $lines[$i]['discount'] = Baisa::toMoney($nets[$i]['own'] + $share);
            $lines[$i]['loyalty_discount'] = $share / 1000.0;
        }

        return $lines;
    }

    /**
     * يخصم من رصيد العميل نقاطَ الورقة — عند إصدارها، مرّةً واحدة.
     *
     * يُعاد فحصُ ما وافق عليه التاجرُ حين كتب المسودّة: البرنامجُ عاملٌ
     * والاستبدالُ مفتوح، والرصيدُ يكفي، والقواعدُ ما زالت تعطي النقاطَ نفسَها
     * بالقيمة نفسِها على البنود نفسِها. وما لا يصدق يُردّ بسببه، ولا يُعدَّل
     * مبلغُ الورقة في صمت: من وافق على مبلغٍ لا يُصدَر له غيرُه.
     *
     * والخصمُ تحت قفل صفّ العميل وبشرطٍ في جملة التحديث (`Loyalty::spend`)
     * وبمفتاحٍ فريد — فلا فاتورتان ولا فاتورةٌ وصندوقٌ يصرفان النقاطَ نفسَها.
     */
    private static function spendPoints(CustomerInvoice $invoice): void
    {
        $points = (int) $invoice->loyalty_points;
        if ($points <= 0 || self::pointsSpent($invoice) > 0) {
            return;
        }

        /*
         * والمتجرُ قبل العميل — ترتيبُ الأقفال الذي يأخذه الصندوق.
         *
         * بيعةُ الصندوق تُمسك صفَّ المتجر من أوّل صفٍّ تكتبه (مفتاحُه الأجنبيّ)،
         * ثمّ صفَّ العميل حين تكتب طلبَه. والإصدارُ كان يُمسك العميلَ هنا ثمّ
         * يطلب المتجرَ للترقيم والقيد — فينتظر كلٌّ منهما الآخر، وتُسقط
         * PostgreSQL البيعةَ بـ deadlock. والقفلُ مأخوذٌ بعد سطورٍ على أيّ حال،
         * فأخذُه هنا لا يزيد شيئًا. يحرسه `TwoHandsOnOneCustomersPointsAtOnceTest`.
         */
        Business::whereKey($invoice->business_id)->lockForUpdate()->first();

        $customer = Customer::where('business_id', $invoice->business_id)
            ->whereKey($invoice->customer_id)->lockForUpdate()->first();

        if (! $customer) {
            throw new RuntimeException(__('تغيّر رصيد نقاط العميل أو قواعد الاستبدال منذ كُتبت المسودّة — ألغِ المسودّة وأنشئ فاتورةً جديدة.'));
        }

        $base = 0.0;
        $other = 0.0;
        $shares = 0.0;
        foreach ($invoice->items()->get() as $item) {
            $gross = round((float) $item->quantity * (float) $item->unit_price, 3);
            $base = round($base + $gross, 3);
            $other = round($other + (float) $item->discount - (float) $item->loyalty_discount, 3);
            $shares = round($shares + (float) $item->loyalty_discount, 3);
        }

        /*
         * والبنودُ ما زالت تحمل خصمَ النقاط كما كُتب.
         *
         * الخصمُ موزَّعٌ على البنود داخلَ خصمها (`withLoyalty`)، ومنها يُحسب
         * الإجماليُّ وتُطبع الورقة. وبابٌ يعيد كتابةَ البنود ولا يعرف النقاط
         * (تعديلُ المسودّات في #195) يُسقط حصّتَها: فيُصرف الرصيدُ على ورقةٍ
         * إجماليُّها بلا خصمه، أو يُطبع الخصمُ مرّتين. فلا يُصدَر ما لا تتّفق
         * بنودُه وصفُّه — ولا يُصلَح هنا: من وافق على مبلغٍ لا يُصدَر له غيرُه.
         */
        if (abs($shares - (float) $invoice->loyalty_discount) > 0.0005) {
            throw new RuntimeException(__('تغيّرت بنود المسودّة بعد اختيار النقاط فلم تعد تحمل خصمها — ألغِ المسودّة وأنشئ فاتورةً جديدة.'));
        }

        $rules = Loyalty::rules((int) $invoice->business_id);

        /*
         * والردُّ يقول ما صار — لا «تغيّر» وحدها.
         *
         * الرصيدُ الآن وأقصى ما يجوز على هذه البنود بقواعد اليوم: فيعرف
         * التاجرُ بكم يكتب الفاتورةَ الجديدة، ولا يُخمّن. والمسودّةُ لا تُعدَّل
         * هنا — مبلغُها ما وافق عليه حين كتبها، ولا يُصدَر له غيرُه.
         */
        $refuse = function () use ($rules, $customer, $base, $other, $invoice) {
            $balance = (int) $customer->fresh()?->points;
            $now = Loyalty::quote($rules, $balance, $base, $other, null);

            return new RuntimeException($now['points'] > 0
                ? __('تغيّر رصيد نقاط العميل أو قواعد الاستبدال منذ كُتبت المسودّة — الرصيد الآن :balance نقطة، والخصم المتاح الآن :discount مقابل :points نقطة. ألغِ المسودّة وأنشئ فاتورةً جديدة.', [
                    'balance' => $balance, 'discount' => Money::format($now['discount'], Money::of((int) $invoice->business_id)), 'points' => $now['points'],
                ])
                : __('تغيّر رصيد نقاط العميل أو قواعد الاستبدال منذ كُتبت المسودّة — الرصيد الآن :balance نقطة، ولا خصمَ بالنقاط عليها الآن. ألغِ المسودّة وأنشئ فاتورةً جديدة.', [
                    'balance' => $balance,
                ]));
        };

        $quote = Loyalty::quote($rules, (int) $customer->points, $base, $other, $points);
        if ($quote['points'] !== $points || abs($quote['discount'] - (float) $invoice->loyalty_discount) > 0.0005) {
            throw $refuse();
        }

        try {
            Loyalty::spend($customer, $points, 'استبدال على فاتورة عميل '.($invoice->number ?: '#'.$invoice->id), [
                'customer_invoice_id' => $invoice->id,
                'source_key' => self::redeemKey($invoice),
            ]);
        } catch (ValidationException) {
            throw $refuse();
        }
    }

    /** كم نقطةً صُرفت فعلًا على الورقة — صفرٌ لمسودّةٍ لم تُصدَر */
    public static function pointsSpent(CustomerInvoice $invoice): int
    {
        return (int) abs((int) PointTransaction::where('business_id', $invoice->business_id)
            ->where('customer_invoice_id', $invoice->id)
            ->where('source_key', self::redeemKey($invoice))->value('points'));
    }

    /** كم نقطةً أُعيدت منها — بإشعاراتٍ دائنة أو بإلغاء */
    public static function pointsReturned(CustomerInvoice $invoice): int
    {
        return (int) PointTransaction::where('business_id', $invoice->business_id)
            ->where('customer_invoice_id', $invoice->id)
            ->where('source_key', 'like', self::redeemKey($invoice).':%')->sum('points');
    }

    /**
     * سياسةُ الإعادة الواحدة — كم يعود بعد أن رُدّ من الورقة هذا المبلغ.
     *
     * ═══ تراكميّةٌ لا لكلّ إشعارٍ وحده ═══
     *
     * ما يحقّ للعميل بعد كلّ ردٍّ = `floor(المصروف × مجموعُ ما رُدّ ÷ إجماليّ
     * الورقة)`، محصورًا بالمصروف. ويُعطى الفرقُ عمّا أُعيد قبلُ. فإشعاران
     * بنصفين يعيدان كلَّ النقاط — لا نقطةً أقلّ يأكلها التقريبُ مرّتين — ولا
     * يتجاوز المُعادُ ما صُرف مهما تكرّرت الإشعارات. والإلغاءُ وردُّ الإجماليّ
     * كلِّه يعيدان الباقي كلَّه.
     */
    public static function pointsDueBack(int $spent, float $credited, float $total): int
    {
        if ($spent <= 0 || $credited <= 0 || $total <= 0) {
            return 0;
        }
        // بالبيسات الصحيحة: المبلغان بثلاث خانات، والنسبةُ قسمةٌ صحيحة مقصوصة لا كسرٌ عائم
        $creditedB = (int) round($credited * 1000);
        $totalB = (int) round($total * 1000);
        if ($creditedB >= $totalB) {
            return $spent;
        }

        return min($spent, BigInteger::of($spent)->multipliedBy($creditedB)->quotient($totalB)->toInt());
    }

    /**
     * يعيد ممّا صُرف على الورقة بنسبة مبالغ إشعاراتها — كما كان قبل قواعد نقاط الإرجاع (#292).
     *
     * هو جسمُ main نفسُه بلا تغيير: يسري ما دامت السياسةُ `loyalty_return_rules` مطفأةً
     * لهذا المتجر (`InvoiceLoyalty::returnRulesOn`)، فلا يتغيّر شيءٌ يومَ النشر.
     */
    private static function returnPointsByAmount(CustomerInvoice $invoice, CustomerCreditNote $note): void
    {
        $locked = CustomerInvoice::where('business_id', $invoice->business_id)->lockForUpdate()->find($invoice->id);
        if (! $locked || (int) $locked->loyalty_points <= 0) {
            return;
        }

        $spent = self::pointsSpent($locked);
        if ($spent <= 0) {
            return;
        }

        $credited = round((float) CustomerCreditNote::where('customer_invoice_id', $locked->id)->sum('amount'), 3);
        $give = self::pointsDueBack($spent, $credited, (float) $locked->total) - self::pointsReturned($locked);

        self::givePoints($locked, $give, self::redeemKey($locked).':cn:'.$note->id,
            'إعادة نقاط مستبدلة بنسبة إشعار الدائن '.$note->number.' — فاتورة '.$locked->number);
    }

    /**
     * يعيد بنسبة إشعارٍ دائنٍ صدر الآن — تحت قفل الورقة، مرّةً لكلّ إشعار.
     */
    private static function returnPointsForCredit(CustomerInvoice $invoice, CustomerCreditNote $note): void
    {
        $locked = CustomerInvoice::where('business_id', $invoice->business_id)->lockForUpdate()->find($invoice->id);
        if (! $locked || (int) $locked->loyalty_points <= 0) {
            return;
        }

        $spent = self::pointsSpent($locked);
        if ($spent <= 0) {
            return;
        }

        /*
         * ما تستحقّه البنودُ الآن ناقصًا ما أعادته تصحيحاتٌ قبله — ولا يتجاوز ما بقي
         * من المصروف بعد كلّ ما أُعيد. فما أعادته إشعاراتٌ يدويّةٌ بالنسبة قبل هذه
         * القاعدة يبقى له ولا يُسترجع، ولا يُعطى فوقه ما يتجاوز المصروف: لا نقطةَ مرّتين.
         */
        $give = min(
            self::pointsDueBackFor($locked, $spent) - self::pointsReturnedByLines($locked),
            $spent - self::pointsReturned($locked),
        );

        self::givePoints($locked, $give, self::redeemKey($locked).':cn:'.$note->id,
            'إعادة نقاط مستبدلة بحصة ما رُدّ في إشعار الدائن '.$note->number.' — فاتورة '.$locked->number);
    }

    /**
     * كم يحقّ للعميل أن يعود إليه من نقاطٍ صرفها على الورقة — حتى الآن، تراكميًّا.
     *
     * ═══ بحصّة البنود لا بنسبة المبلغ ═══
     *
     * خصمُ النقاط موزَّعٌ على البنود (`loyalty_discount`)، والتصحيحُ يُنقص حصّةَ كلّ بندٍ
     * بنسبة ما بقي منه (`CustomerInvoiceEdits::pointsShareFollows`) — والبندُ الذي أضافه
     * إشعارٌ مدين لا حصّةَ له. فيعود من المصروف بقدر ما نقص من الحصص:
     *
     *     المصروف × (الحصصُ كما صدرت − الحصصُ الآن) ÷ الحصصُ كما صدرت
     *
     * فبندٌ أُضيف بإشعارٍ مدين ثمّ رُدّ بدائنٍ لا يعيد نقطة: لم يُصرف عليه شيء. وكانت
     * النسبةُ من المبلغ (ما رُدّ ÷ إجماليّ الورقة) تعيد نصفَ النقاط على ردّ بندٍ كهذا.
     *
     * والإشعارُ الدائن اليدويّ بمبلغٍ بلا بنود لا يُعرف بندُه، فلا يدخل هنا (قرارُ المالك
     * 2026-11-28): لا يُخمَّن من مبلغه. والمجموعُ لا يتجاوز المصروف، والقسمةُ بالبيسات.
     */
    public static function pointsDueBackFor(CustomerInvoice $invoice, int $spent): int
    {
        $issued = (int) round(((float) $invoice->items()->sum('loyalty_discount')) * 1000);
        if ($spent <= 0 || $issued <= 0) {
            return 0;
        }

        // والحالُ الآن من آخر تصحيح — وبلا تصحيحٍ هي البنودُ كما صدرت، فلا يعود منها شيء.
        // (ولا يُسأل عدّادُ الورقة: التصحيحُ يكتب مراجعتَه ويصدر إشعاره قبل أن يتقدّم العدّاد)
        $now = (int) round(array_sum(array_map(fn ($l) => (float) ($l['loyalty_discount'] ?? 0), CustomerInvoiceEdits::state($invoice)['lines'])) * 1000);

        return min($spent, BigInteger::of($spent)->multipliedBy(max(0, $issued - $now))->quotient($issued)->toInt());
    }

    /** كم أعادت منها إشعاراتُ التصحيح بالبنود — لا اليدويّةُ ولا الإلغاء */
    private static function pointsReturnedByLines(CustomerInvoice $invoice): int
    {
        $keys = CustomerCreditNote::where('business_id', $invoice->business_id)->where('customer_invoice_id', $invoice->id)
            ->whereNotNull('revision_id')->pluck('id')->map(fn ($id) => self::redeemKey($invoice).':cn:'.$id)->all();

        return $keys === [] ? 0 : (int) PointTransaction::where('business_id', $invoice->business_id)
            ->where('customer_invoice_id', $invoice->id)->whereIn('source_key', $keys)->sum('points');
    }

    /* ═══════════ الإرجاعُ بالبنود ═══════════ */

    /**
     * يضمّ بنودَ الإرجاع بالبنود إلى قطع البوتيك المسمّاة في الإشعار نفسه — فلا يُعدّ بندٌ ولا قطعةٌ مرّتين.
     *
     * قطعةُ بندٍ منفردٍ (`i…`) تُكتب بشكل بند الإرجاع (`change = returned`) فتقرؤها حسابُ النقاط ورصيدُ
     * ما رُدّ كأيّ بندٍ مُرجَع، وتحمل `piece_item` ليُجمع مبلغُها. وبندٌ مُرجَعٌ بالبنود وبالقطع معًا يُردّ
     * بسببه صريحًا — لا يُخمَّن ولا يُحذف أحدُهما بصمت. وقطعُ الباقات (`p…`) لا مالَ فيها: حالٌ فقط.
     *
     * @param  list<array<string, mixed>>  $lineItems
     * @param  list<array<string, mixed>>|null  $pieceItems  من `BoutiqueInvoiceDues::noteItems`
     * @return list<array<string, mixed>>
     *
     * @throws ValidationException
     */
    private static function mergePieces(array $lineItems, ?array $pieceItems): array
    {
        $taken = array_column($lineItems, 'key');
        $out = $lineItems;

        foreach ($pieceItems ?? [] as $row) {
            if (! empty($row['piece_item']) || ! preg_match('/^i\d+$/', (string) ($row['key'] ?? ''))) {
                $out[] = $row;

                continue;
            }
            if (in_array($row['key'], $taken, true)) {
                throw ValidationException::withMessages(['lines' => __('«:d» مُرجَعٌ بالبنود وبالقطع معًا — يُرجَع بأحدهما فلا يُعدّ مرّتين.', ['d' => (string) ($row['description'] ?? '')])]);
            }
            $qty = round((float) $row['quantity_before'] - (float) $row['quantity_after'], 3);
            $out[] = $row + [
                'change_was' => $row['change'] ?? null,
            ] + [];
            $last = array_key_last($out);
            $out[$last]['change'] = 'returned';
            $out[$last]['piece_item'] = true;
            $out[$last]['quantity_returned'] = $qty;
        }

        return array_values($out);
    }

    /**
     * ما يُردّ بإرجاعٍ يسمّي بنودَه وكميّاتِها — من قيم البنود المحفوظة، لا من سعر اليوم.
     *
     * قرارُ المالك (2026-11-28): إشعارُ الإرجاع على ورقةٍ لها أثرٌ في الولاء يحدّد البنودَ
     * وكميّاتِها، فتعود النقاطُ وتُسحب بحصّتها. وهو الإشعارُ الدائن اليدويّ نفسُه الذي يصدر
     * اليوم بسبب «إرجاع» — بقواعده وفترته وضريبته كما هي (`ManualInvoiceAdjustments`) —
     * غيرَ أنّ مبلغَه وضريبتَه تُحسبان من البنود بدل أن تُكتبا بيد.
     *
     * ═══ لكلّ بندٍ ما بقي منه، والتقريبُ تراكميّ ═══
     *
     * البندُ من حال الورقة بعد آخر تصحيح (`CustomerInvoiceEdits::state`)، وما رُدّ منه
     * بإرجاعاتٍ قبله (`returnedQuantities`) لا يُردّ ثانية. ونصيبُ الكمّيّة من إجماليّ البند
     * وضريبته يُحسب تراكميًّا — ما يخصّ «كلَّ ما رُدّ حتى الآن» ناقصًا ما خصّ ما قبله —
     * فثلاثةُ أثلاثٍ تجمع البندَ بالبيسة، والأخيرُ يأخذ ما بقي منه بالضبط.
     *
     * @param  array<int, array{key?: mixed, quantity?: mixed}>  $wanted
     * @return array{amount: float, tax: float, items: list<array<string, mixed>>}
     *
     * @throws ValidationException
     */
    public static function returnLines(CustomerInvoice $invoice, array $wanted, ?array $boutiquePolicy = null): array
    {
        $state = collect(CustomerInvoiceEdits::state($invoice)['lines'])->keyBy('key');
        $returned = self::returnedQuantities($invoice);
        $items = [];
        $seen = [];

        foreach ($wanted as $w) {
            $key = (string) ($w['key'] ?? '');
            $q = round((float) ($w['quantity'] ?? 0), 3);
            if ($q <= 0) {
                continue;
            }

            $line = $state->get($key);
            if (! $line || isset($seen[$key])) {
                throw ValidationException::withMessages(['lines' => __('بندٌ ليس من هذه الفاتورة.')]);
            }
            $seen[$key] = true;

            $qty = round((float) $line['quantity'], 3);
            $before = round((float) ($returned[$key] ?? 0), 3);
            $left = round($qty - $before, 3);
            if ($q > $left + 0.0005) {
                throw ValidationException::withMessages(['lines' => __('لا يُرجَع من «:d» أكثر مما بقي منه (:n).', [
                    'd' => $line['description'], 'n' => rtrim(rtrim(number_format(max(0, $left), 3, '.', ''), '0'), '.'),
                ])]);
            }

            $after = round($before + $q, 3);

            // وقطعُ البوتيك في البند: حالُ كلٍّ منها، أو سببُ ردّه (`BoutiquePartialReturns::plan`)
            $boutique = BoutiquePartialReturns::plan($invoice, $line, $q, $w['pieces'] ?? null, $boutiquePolicy);

            $upTo = fn (float $value, float $cum): float => abs($cum - $qty) < 0.0005 ? round($value, 3) : round($value * $cum / $qty, 3);
            $total = round($upTo((float) $line['line_total'], $after) - $upTo((float) $line['line_total'], $before), 3);
            $tax = round($upTo((float) ($line['tax_amount'] ?? 0), $after) - $upTo((float) ($line['tax_amount'] ?? 0), $before), 3);

            $items[] = [
                'key' => $key,
                'change' => 'returned',
                'description' => (string) $line['description'],
                // ما بقي من البند قبل هذا الإرجاع وبعده — كما يقرؤه المستندُ المطبوع (`DocumentPaper`)
                'quantity_before' => $left,
                'quantity_after' => round($qty - $after, 3),
                'line_quantity' => $qty,
                'returned_before' => $before,
                'quantity_returned' => $q,
                'unit_price' => round((float) $line['unit_price'], 3),
                'tax_rate' => round((float) $line['tax_rate'], 3),
                'taxable' => round($total - $tax, 3),
                'tax' => $tax,
                'total' => $total,
                // بندُ الطلب الذي جاء منه — وقطعُ البوتيك فيه بحالها، إن كانت
                'order_item_id' => isset($line['order_item_id']) ? (int) $line['order_item_id'] : null,
                // والسياستان اللتان صدر بهما — يتبعهما جانبُ البوتيك (`BoutiquePartialReturns::apply`) لا المفتاحَ الساعة
                ...($boutique !== null ? ['boutique' => $boutique, 'boutique_policy' => $boutiquePolicy ?? BoutiquePartialReturns::policy((int) $invoice->business_id)] : []),
            ];
        }

        if ($items === []) {
            throw ValidationException::withMessages(['lines' => __('حدّد البنود المُرجَعة وكمياتها.')]);
        }

        return [
            'amount' => round(array_sum(array_column($items, 'total')), 3),
            'tax' => round(array_sum(array_column($items, 'tax')), 3),
            'items' => $items,
        ];
    }

    /**
     * بندٌ جاء من طلبٍ فيه قطعةُ بوتيك — لا يُرجَع بإشعار.
     *
     * قاعدةُ المالك المعتمدة لإرجاع قطعة البوتيك (مراجعة #177، 2026-10-26) تسأل عن كلّ
     * قطعةٍ وحدها: أعادت إلى الرفّ؟ فيُعكس مستحقُّ صاحبها بسعره المحفوظ — أم لم تعد؟
     * فيبقى له وتتحمّل المتجرُ الخسارة. وهي على مسار الطلب (`order_items.boutique_*`
     * و`boutique_component_dues`)، وهو وحده يسأل. والإشعارُ يردّ المالَ للعميل ولا يسأل،
     * فيبقى المستحقُّ قائمًا عن قطعةٍ رُدّت، أو يُعكس مرّتين إن صُحّح الطلبُ أيضًا.
     * فيُردّ هنا بسببه، وبابُه إلغاءُ الطلب نفسِه.
     *
     * وبندُ الفاتورة اليدويّة لا مستحقَّ عليه في main أصلًا — فلا يُمنع.
     * وتقرؤه الشاشةُ أيضًا فتعطّل البندَ وتقول سببه قبل أن يُطلب.
     *
     * @param  array<string, mixed>  $line
     */
    public static function returnLineRefusal(CustomerInvoice $invoice, array $line): ?string
    {
        // والقطعُ وحالُها ومسارُها المطفأ في موضعٍ واحد (`BoutiquePartialReturns::piecesOf`)
        return BoutiquePartialReturns::piecesOf($invoice, $line)['refused'];
    }

    /**
     * كم رُدّ من كلّ بندٍ بإرجاعاتٍ سمّت بنودَها — بمفتاح البند في حال الورقة.
     *
     * @return array<string, float>
     */
    public static function returnedQuantities(CustomerInvoice $invoice): array
    {
        $out = [];
        foreach (self::returnNotes($invoice)->pluck('items') as $rows) {
            foreach ((array) $rows as $row) {
                if (($row['change'] ?? null) === 'returned') {
                    $out[(string) $row['key']] = round(($out[(string) $row['key']] ?? 0) + (float) $row['quantity_returned'], 3);
                }
            }
        }

        return $out;
    }

    /** إشعاراتُ الإرجاع بالبنود على الورقة — يدويّةٌ بلا تصحيح، وفي بنودها ما رُدّ */
    private static function returnNotes(CustomerInvoice $invoice)
    {
        return CustomerCreditNote::where('business_id', $invoice->business_id)->where('customer_invoice_id', $invoice->id)
            ->whereNull('revision_id')->whereNotNull('items')->where('source', self::NOTE_MANUAL)->orderBy('id')->get(['id', 'items']);
    }

    /**
     * يعيد من النقاط المصروفة بحصّة البنود المُرجَعة — تحت قفل الورقة، مرّةً لكلّ إشعار.
     *
     * حصّةُ كلّ بندٍ من خصم النقاط (`loyalty_discount`، كما في حال الورقة) بنسبة ما رُدّ
     * منه تراكميًّا، ثمّ يُعطى الفرقُ عمّا أعادته إرجاعاتٌ قبله — ولا يتجاوز ما بقي من
     * المصروف بعد كلّ ما أُعيد (تصحيحًا أو إرجاعًا أو بالقاعدة القديمة): لا نقطةَ مرّتين.
     */
    private static function returnPointsForReturn(CustomerInvoice $invoice, CustomerCreditNote $note): void
    {
        $locked = CustomerInvoice::where('business_id', $invoice->business_id)->lockForUpdate()->find($invoice->id);
        if (! $locked || (int) $locked->loyalty_points <= 0) {
            return;
        }

        $spent = self::pointsSpent($locked);
        $issued = (int) round(((float) $locked->items()->sum('loyalty_discount')) * 1000);
        if ($spent <= 0 || $issued <= 0) {
            return;
        }

        $state = collect(CustomerInvoiceEdits::state($locked)['lines'])->keyBy('key');
        $returned = self::returnedQuantities($locked);
        $shareB = 0;
        foreach ($returned as $key => $q) {
            $line = $state->get($key);
            $qty = round((float) ($line['quantity'] ?? 0), 3);
            if (! $line || $qty <= 0) {
                continue;
            }
            $share = (float) ($line['loyalty_discount'] ?? 0);
            $shareB += (int) round((abs($q - $qty) < 0.0005 ? $share : $share * $q / $qty) * 1000);
        }

        $due = min($spent, BigInteger::of($spent)->multipliedBy(min($shareB, $issued))->quotient($issued)->toInt());

        /*
         * وإن رَدَّ هذا الإشعارُ كلَّ ما بقي من كلّ بندٍ فقد رُدّت الورقةُ كلُّها: يعود الباقي من المصروف
         * كلُّه — لا حصّةٌ مقرَّبةٌ تأكل نقطةً (ثلاثةُ أثلاثٍ تعيد 166 + 167 + 166 = 499). وهذا ما كان
         * يفعله الإلغاءُ بعد إشعار (#338 يرفضه)، وما يفعله ردُّ الإجماليّ بالمبلغ (`pointsDueBack`).
         */
        $remaining = $state->filter(fn ($line) => round((float) ($line['quantity'] ?? 0), 3) > 0);
        if ($remaining->isNotEmpty() && $remaining->every(fn ($line, $key) => ($returned[(string) $key] ?? 0) + 0.0005 >= round((float) $line['quantity'], 3))) {
            $due = $spent;
        }
        $keys = self::returnNotes($locked)->pluck('id')->map(fn ($id) => self::redeemKey($locked).':cn:'.$id)->all();
        $byReturns = (int) PointTransaction::where('business_id', $locked->business_id)
            ->where('customer_invoice_id', $locked->id)->whereIn('source_key', $keys)->sum('points');

        self::givePoints($locked, min($due - $byReturns, $spent - self::pointsReturned($locked)), self::redeemKey($locked).':cn:'.$note->id,
            'إعادة نقاط مستبدلة بحصة البنود المُرجَعة في إشعار الدائن '.$note->number.' — فاتورة '.$locked->number);
    }

    /**
     * يعيد إلى العميل ما بقي ممّا صُرف على الورقة — عند إلغائها، مرّةً واحدة.
     *
     * والباقي = المصروفُ − ما أُعيد بإشعاراتٍ قبله. ومسودّةٌ لم تُصدَر لم
     * يُصرف عليها شيء، فلا يُعاد شيء.
     */
    public static function returnPoints(CustomerInvoice $invoice): void
    {
        $spent = self::pointsSpent($invoice);
        if ($spent <= 0) {
            return;
        }

        $label = $invoice->number ?: '#'.$invoice->id;

        self::givePoints($invoice, $spent - self::pointsReturned($invoice), self::redeemKey($invoice).':reverse',
            'إعادة نقاط مستبدلة — إلغاء فاتورة '.$label);
    }

    /** حركةُ إعادةٍ واحدة بمفتاحها الفريد — والمفتاحُ يمنع تكرارَها */
    private static function givePoints(CustomerInvoice $invoice, int $points, string $key, string $note): void
    {
        if ($points <= 0 || ! $invoice->customer_id || PointTransaction::where('source_key', $key)->exists()) {
            return;
        }

        $customer = Customer::withTrashed()->where('business_id', $invoice->business_id)
            ->whereKey($invoice->customer_id)->lockForUpdate()->first();
        if (! $customer) {
            return;
        }

        $customer->increment('points', $points);

        PointTransaction::create([
            'business_id' => (int) $invoice->business_id,
            'customer_id' => $customer->id,
            'customer_invoice_id' => $invoice->id,
            'type' => 'earn',
            'points' => $points,
            'balance_after' => (int) $customer->points,
            'note' => mb_substr($note, 0, 250),
            'source_key' => $key,
        ]);
    }
}
