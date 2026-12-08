<?php

namespace App\Support;

use App\Models\Boutique;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * بوتيكٌ له سجلٌّ ماليّ لا يُحذف نهائيًّا — ولو سُدِّد كلُّ ما له. يُؤرشَف بدلًا منه.
 *
 * ═══ لمَ لا يُحذف ═══
 *
 * حذفُ صفّ البوتيك يمحو بالمفتاح أوراقَ تسويته (`boutique_settlements.boutique_id`
 * بـ`cascadeOnDelete`)، ومعها مرتجعاتُها (`boutique_returns.boutique_settlement_id`).
 * فيبقى المصروفُ والقيدُ بلا ورقة، وتشير بنودُ البيع إلى ورقةٍ لم تعد. ثمّ إنّ
 * ما لم تحمله ورقةٌ بعد يضيع بحذفه: لا كشفَ يُفتح لرقمه ولا ورقةَ تُصدر له، ولا
 * بابَ يسدّد جزءَ القطع الباقي في 2160.
 *
 * ═══ ما يُعدّ سجلًّا ═══
 *
 * كلُّ جدولٍ يحمل مالَ بوتيكٍ أو أثرَه سطرٌ في `checks()` — قائمةٌ واحدة. وصفٌّ واحدٌ في
 * أيٍّ منها يمنع الحذف، ويُذكر في الرسالة بعدده. والحارس
 * `ABoutiqueWithAMoneyRecordIsStoppedNotDeletedTest::test_every_table_that_points_to_a_boutique_is_counted_or_named`
 * يقرأ المخطّط بعد الهجرات: كلُّ جدولٍ فيه `boutique_id`، أو مفتاحٌ إلى `boutiques` أو إلى
 * جدولٍ من `boutique_*`، أو اسمُه يبدأ بـ`boutique` — إمّا له سطرٌ هنا وإمّا اسمُه في
 * `NOT_MONEY` بسببه. فجدولُ مالٍ جديدٌ للبوتيكات يُسقط CI حتى يُضاف هنا.
 *
 * والبوتيكُ بلا صفٍّ في أيٍّ منها يُحذف كما كان. وأصنافُه المربوطةُ سجلٌّ تجاريّ: تُفكّ أوّلًا
 * من شاشته فتبقى على الرفّ للمتجر، ثمّ يُحذف إن لم يبقَ له غيرُها.
 *
 * ═══ والأرشفة ═══
 *
 * «نشط» القائمُ في بطاقته (`boutiques.active`) — بلا هجرة. ولا يُخفي شيئًا ولا يمنعه:
 * لا يقرأه كشفٌ ولا ورقةٌ ولا سدادٌ ولا مرتجعٌ ولا سجلّ. ويمنع ربطًا جديدًا وحده —
 * صنفٌ يُسنَد إليه من شاشته أو من بطاقة الصنف (`newLinkRefusal`). وما رُبط به قبلُ
 * يبقى ويُباع ويُنسب إليه كما كان، حتى يقرّر المالك.
 */
final class BoutiqueHistory
{
    /**
     * جداولُ لا مالَ فيها وإن أشارت إلى بوتيك — كلٌّ بسببه. وما سواها يُعدّ في `checks()`.
     *
     * @var array<string, string>
     */
    public const NOT_MONEY = [
        // البوتيكُ نفسُه — الصفُّ الذي يُسأل عنه
        'boutiques' => 'الصفُّ الذي يُحذف',
        // سجلُّ إجابات التصنيف: لا مالَ فيه — ما قُيّد لبوتيكٍ يمنع حذفَه من بابٍ آخر، وما لا قيدَ له يُحذف معه بالمفتاح
        'boutique_classifications' => 'إجاباتُ التصنيف: لا مالَ فيها',
    ];

    /**
     * سطرٌ لكلّ جدولٍ يحمل مالَ بوتيكٍ أو أثرَه: عمودُه، وما يقيّده بالمتجر، واسمُه في الرسالة.
     *
     * والسلسلةُ وما بعدها تضيف هنا سطرًا لكلّ جدول مالٍ جديد — والحارسُ يطلبه منها.
     *
     * @return array<string, array{column: string, scope: \Closure, label: \Closure(int): string}>
     */
    private static function checks(int $businessId): array
    {
        $own = fn ($q) => $q->where('business_id', $businessId);

        return [
            // صنفٌ مربوطٌ به — على الرفّ أو محذوفٌ حذفًا ناعمًا: سجلٌّ تجاريّ، ومنه وحده يُكتب له مالٌ
            // في بيعٍ أو باقة. يُفكّ الربطُ أوّلًا (فيبقى الصنفُ على الرفّ للمتجر) ثمّ يُحذف
            'products' => ['column' => 'boutique_id', 'scope' => $own, 'label' => fn (int $n) => __(':n صنفًا مربوطًا به', ['n' => $n])],
            // بندُ بيعٍ في طلبٍ وقع — مكتملٍ أو ملغًى؛ والسلّةُ المعلَّقة ليست بيعًا (تُنسب عند إتمامها)
            'order_items' => [
                'column' => 'boutique_id',
                'scope' => fn ($q) => $q->whereIn('order_id', Order::where('business_id', $businessId)->where('is_held', false)->select('id')),
                'label' => fn (int $n) => __(':n بند بيع باسمه', ['n' => $n]),
            ],
            // ورقةٌ أو سندُ استرداد، مسدَّدةً أو لا — وجزءُ قطعها فيها
            'boutique_settlements' => ['column' => 'boutique_id', 'scope' => $own, 'label' => fn (int $n) => __(':n ورقة تسوية، مسدَّدةً أو لا', ['n' => $n])],
            // قطعُه في باقاتٍ وإضافات، وعكسُها، وأرصدتُه
            'boutique_component_dues' => ['column' => 'boutique_id', 'scope' => $own, 'label' => fn (int $n) => __(':n قيدًا لقطعه في باقاتٍ أو إضافات', ['n' => $n])],
            // رصيدٌ له قُوصّ به على ورقة
            'boutique_credit_offsets' => ['column' => 'boutique_id', 'scope' => $own, 'label' => fn (int $n) => __(':n مقاصّة رصيد على ورقة', ['n' => $n])],
            // مرتجعٌ بعد الورقة، أو مطالبةٌ عليه في 1370
            'boutique_returns' => ['column' => 'boutique_id', 'scope' => $own, 'label' => fn (int $n) => __(':n مرتجعًا أو مطالبة', ['n' => $n])],
            // قطعةٌ له رُدّت بإشعارٍ قبل ورقتها، تُخصم من ورقته القادمة أو خُصمت منها (#304)
            'boutique_return_nettings' => ['column' => 'boutique_id', 'scope' => $own, 'label' => fn (int $n) => __(':n قطعةً رُدّت قبل ورقتها لتُخصم منها', ['n' => $n])],
            // قطعةٌ له أُلغي طلبُها بعد خروجها قبل ورقتها — حالُها كمّيّةٌ بلا مال (`BoutiquePieceCheck`)
            'boutique_piece_checks' => ['column' => 'boutique_id', 'scope' => $own, 'label' => fn (int $n) => __(':n قطعةً أُلغي طلبُها بعد خروجها', ['n' => $n])],
            // ما استُلم منه عن مطالبة
            'boutique_return_recoveries' => ['column' => 'boutique_id', 'scope' => $own, 'label' => fn (int $n) => __(':n استلامًا عن مطالبة', ['n' => $n])],
            // بنودُ فواتير العملاء التي له، وما رُدّ منها، وما عُلّق من أوراقه
            'boutique_invoice_lines' => ['column' => 'boutique_id', 'scope' => $own, 'label' => fn (int $n) => __(':n بند مستحقّ في فواتير عملاء', ['n' => $n])],
            'boutique_invoice_returns' => ['column' => 'boutique_invoice_line_id', 'by' => fn ($q, int $id) => $q->whereIn('boutique_invoice_line_id', DB::table('boutique_invoice_lines')->where('boutique_id', $id)->select('id')), 'scope' => $own, 'label' => fn (int $n) => __(':n مرتجع على بند في فاتورة عميل', ['n' => $n])],
            'boutique_sheet_holds' => ['column' => 'boutique_id', 'scope' => $own, 'label' => fn (int $n) => __(':n مبلغًا معلّقًا من أوراقه', ['n' => $n])],
            // سدادُ جزءٍ من ورقته — مفتاحُه الورقةُ لا البوتيك
            'boutique_sheet_payments' => [
                'column' => 'boutique_settlement_id',
                'by' => fn ($q, int $id) => $q->whereIn('boutique_settlement_id', DB::table('boutique_settlements')->where('boutique_id', $id)->select('id')),
                'scope' => $own,
                'label' => fn (int $n) => __(':n سدادًا على أوراقه', ['n' => $n]),
            ],
            // سعرٌ متّفقٌ عليه لصنفٍ بتاريخه ومرجعه — يحكم ما استُحقّ له بعده (`boutique_price_agreements`)
            'boutique_price_agreements' => ['column' => 'boutique_id', 'scope' => $own, 'label' => fn (int $n) => __(':n سعرًا متّفقًا عليه', ['n' => $n])],
            // إنهاءُ سعرٍ متّفقٍ عليه — سطرٌ يُضاف (`boutique_price_agreement_endings`)
            'boutique_price_agreement_endings' => ['column' => 'boutique_id', 'scope' => $own, 'label' => fn (int $n) => __(':n إنهاءً لسعر متّفقٍ عليه', ['n' => $n])],
            // أثرُ تصحيحِ فاتورةٍ حصّةُ هذا البوتيكِ فيه (`order_edits.boutique_share`)
            'order_edits' => ['column' => 'boutique_id', 'scope' => $own, 'label' => fn (int $n) => __(':n أثر تصحيح فاتورة بحصّته', ['n' => $n])],
            // قيدٌ في الدفتر مصدرُه البوتيكُ نفسُه
            'journal_entries' => [
                'column' => 'sourceable_id',
                'scope' => fn ($q) => $own($q)->where('sourceable_type', Boutique::class),
                'label' => fn (int $n) => __(':n قيدًا في الدفتر', ['n' => $n]),
            ],
        ];
    }

    /**
     * الجداولُ التي تُعدّ — للحارس الذي يقرأ المخطّط.
     *
     * @return list<string>
     */
    public static function tables(): array
    {
        return array_keys(self::checks(0));
    }

    /** عمودُ كلّ جدولٍ يُعدّ — للحارس */
    public static function column(string $table): ?string
    {
        return self::checks(0)[$table]['column'] ?? null;
    }

    /**
     * أسبابُ المنع بلغة التاجر — فارغةٌ إن لم يكن له سجلّ.
     *
     * @return list<string>
     */
    public static function reasons(Boutique $boutique): array
    {
        $businessId = (int) $boutique->business_id;
        $id = (int) $boutique->id;
        $why = [];

        foreach (self::checks($businessId) as $table => $check) {
            $base = isset($check['by']) ? $check['by'](DB::table($table), $id) : DB::table($table)->where($check['column'], $id);
            $n = $check['scope']($base)->count();
            if ($n > 0) {
                $why[] = $check['label']($n);
            }

            // ومن بنود البيع: ما لم تحمله ورقةٌ بعد (والملغى لا ينتظر ورقة)
            if ($table === 'order_items' && $n > 0) {
                $unsettled = OrderItem::where('boutique_id', $id)->whereNull('boutique_settlement_id')
                    ->whereIn('order_id', Order::where('business_id', $businessId)->sold()->select('id'))
                    ->count();
                if ($unsettled > 0) {
                    $why[] = __('منها :n لم تحمله ورقة تسوية بعد', ['n' => $unsettled]);
                }
            }
        }

        return $why;
    }

    /** رسالةُ الرفض كاملة — أو null إن جاز حذفُه */
    public static function refusal(Boutique $boutique): ?string
    {
        $why = self::reasons($boutique);

        return $why === [] ? null : __('لا يُحذف «:name» لأنّ له سجلًّا ماليًّا أو تجاريًّا: :why. حذفُه يمحو أوراقه ويُضيّع ما له. أوقفه بدل الحذف: افتح «تعديل» وألغِ «نشط»، فيبقى سجلُّه كما هو.', [
            'name' => $boutique->name,
            'why' => implode(app()->getLocale() === 'en' ? ', ' : '، ', $why),
        ]);
    }

    /**
     * يُحذف إن لم يكن له سجلّ — وإلّا تُعاد رسالةُ الرفض ولا يتحرّك شيء.
     *
     * ويُسأل تحت قفل صفّه (`FOR UPDATE`)، ولا يقفل غيرَه — فلا يدخل ترتيبَ أقفال البيع والمال:
     *
     *   - لا يُكتب مالٌ لبوتيكٍ إلّا عن صنفٍ مربوطٍ به، والصنفُ المربوط سجلٌّ يمنع الحذف
     *     (`checks()['products']`). فبيعٌ يقع لحظةَ الحذف صنفُه معدودٌ قبله.
     *   - وما يُكتب بمفتاحٍ إلى صفّه — ربطُ صنفٍ (`products.boutique_id`) وورقةٌ
     *     (`boutique_settlements.boutique_id`) — يمسك الصفَّ بقفل المفتاح (`KEY SHARE`)
     *     فيتعارض مع قفلنا: إن سبقنا انتظرناه ورأيناه فرفضنا، وإن سبقناه انتظرنا ثمّ
     *     سقط بمفتاحه — لا يُكتب شيءٌ باسم بوتيكٍ لم يعد.
     *   - والأرشفةُ تعديلٌ لا يمسّ المفتاح (`NO KEY UPDATE`) فلا تتعارض مع ورقةٍ أو ربط.
     */
    public static function destroy(Boutique $boutique): ?string
    {
        return DB::transaction(function () use ($boutique): ?string {
            $locked = Boutique::where('business_id', $boutique->business_id)->lockForUpdate()->findOrFail($boutique->id);

            if ($why = self::refusal($locked)) {
                return $why;
            }

            $locked->delete();
            Activity::log('deleted', 'حُذف البوتيك '.$locked->name.' — لا سجلَّ له', [
                'business_id' => $locked->business_id, 'subject_id' => $locked->id, 'subject_type' => 'boutique',
            ]);

            return null;
        });
    }

    /**
     * صنفٌ بِيع لبوتيكٍ لا يُمحى نهائيًّا — يبقى في المحذوفات بسجلّه (`TrashController::purgeRow`).
     *
     * بيعُه منفردًا (`order_items.boutique_id`) أو قطعةً في باقةٍ أو إضافة (`boutique_component_dues`)
     * مالٌ لبوتيكٍ يُقرأ به. ولقطةُ البيع تبقى ولو مُحي الصنف، لكنّ الصنفَ صلتُها بالرفّ وبصاحبه.
     * وصنفٌ لم يبعه بوتيكٌ قطّ يُمحى كما كان — فمتجرٌ بلا بوتيكاتٍ لا يتغيّر عليه شيء.
     */
    public static function productRefusal(Product $product): ?string
    {
        return self::productSold((int) $product->id)
            ? __('«:name» بيع لبوتيك — لا يُمحى نهائيًّا، ويبقى في المحذوفات بسجلّه.', ['name' => $product->name])
            : null;
    }

    public static function productSold(int $productId): bool
    {
        return DB::table('order_items')->where('product_id', $productId)->whereNotNull('boutique_id')->exists()
            || DB::table('boutique_component_dues')->where('product_id', $productId)->exists();
    }

    /** الشرطُ نفسُه في استعلام — لشاشة المحذوفات: ما لا يُمحى لا يُخفى بانقضاء المهلة */
    public static function productSoldSql(string $alias = 'products'): string
    {
        return "(EXISTS (SELECT 1 FROM order_items oi WHERE oi.product_id = {$alias}.id AND oi.boutique_id IS NOT NULL)"
            ." OR EXISTS (SELECT 1 FROM boutique_component_dues bcd WHERE bcd.product_id = {$alias}.id))";
    }

    /**
     * البوتيكاتُ المؤرشَفة في المتجر — لشارة «مؤرشف» في شاشات التاجر وحدها (`HandleInertiaRequests`).
     *
     * `ids` أرقامُها. و`names` أسماؤها بلغتيها، ما لا يحمله بوتيكٌ نشطٌ في المتجر نفسه — لشاشةٍ لا تحمل
     * إلّا الاسم (بندٌ أو قطعةٌ أو مصروفُ ورقة): فلا تقع الشارةُ على بوتيكٍ نشطٍ يشاركه اسمَه.
     * والشارةُ عرضٌ وحده: لا تمسّ بيعًا ولا مالًا، ولا تصل إلى قناةٍ يراها العميل.
     *
     * @return array{ids: list<int>, names: list<string>}
     */
    public static function archived(int $businessId): array
    {
        $all = Boutique::where('business_id', $businessId)->get(['id', 'name', 'name_en', 'active']);
        $archived = $all->where('active', false);
        // والاسمُ بلغتيه: الشاشةُ الإنجليزيّة تُسمّيه `name_en` (`Boutique::label`)
        $names = fn ($rows) => $rows->flatMap(fn (Boutique $b) => [$b->name, $b->name_en])->filter(fn ($n) => is_string($n) && $n !== '');
        $activeNames = $names($all->where('active', true))->all();

        return [
            'ids' => $archived->pluck('id')->map(fn ($id) => (int) $id)->sort()->values()->all(),
            'names' => $names($archived)->reject(fn ($n) => in_array($n, $activeNames, true))->unique()->sort()->values()->all(),
        ];
    }

    /**
     * ربطٌ جديدٌ بصنفٍ لبوتيكٍ مؤرشَف يُرفض — وما كان مربوطًا به يبقى.
     *
     * `$keep` بوتيكُ الصنف اليوم: حفظُ بطاقته بلا تغييرٍ ليس ربطًا جديدًا.
     */
    public static function newLinkRefusal(int $businessId, mixed $boutiqueId, ?int $keep = null): ?string
    {
        if ($boutiqueId === null || $boutiqueId === '' || (int) $boutiqueId === $keep) {
            return null;
        }

        $archived = Boutique::where('business_id', $businessId)->whereKey((int) $boutiqueId)->where('active', false)->first();

        return $archived === null ? null : self::archivedRefusal($archived);
    }

    private static function archivedRefusal(Boutique $archived): string
    {
        return __('«:name» موقوف — لا تُربط به أصنافٌ جديدة، وما رُبط به قبلُ يبقى. فعِّله من «تعديل» إن أردت ربطه.', ['name' => $archived->name]);
    }

    /**
     * يمسك صفَّ البوتيك قبل أن يُربط به صنف — ويرفض ربطًا ببوتيكٍ حُذف أو أُرشف لحظتَها.
     *
     * ═══ لماذا ═══
     *
     * بابُ الربط يقرأ البوتيكَ ثمّ يكتب `products.boutique_id`. وحذفُ بوتيكٍ فارغٍ (`destroy`)
     * قد يقع بين القراءة والكتابة: فتصل الكتابةُ إلى مفتاحٍ لم يبقَ، فتسقط بخطأ المفتاح
     * الأجنبيّ صفحةَ خطأ (500). لم يُكتب شيء ولم يضع شيء، لكنّ التاجر لا يعرف ما جرى.
     *
     * فيُسأل الصفُّ هنا بقفل المشاركة (`FOR SHARE`) داخل معاملة الكتابة نفسها، قبل الكتابة:
     *
     *   - الحذفُ يقفل الصفَّ للتعديل (`FOR UPDATE`) فيتعارضان: من سبق انتظره الآخر.
     *   - سبق الربطُ: يكتب ويُتمّ، ثمّ يصل الحذفُ فيرى الصنفَ المربوط فيُرفض برسالته (`refusal`).
     *   - سبق الحذفُ: ينتظر الربطُ حتى يُتمّ الحذف، فلا يجد الصفّ فيُرفض برسالةٍ واضحة —
     *     لا صفحةَ خطأ، ولا يُكتب شيء، ويبقى الصنفُ بلا بوتيك.
     *   - والأرشفةُ تعديلٌ للصفّ يتعارض مع المشاركة أيضًا: فبوتيكٌ أُرشف لحظتَها يُسأل عنه
     *     بعد قفله، فيُرفض الربطُ الجديد به كما يُرفض قبلها (`newLinkRefusal`).
     *
     * ولا يتعارض مع البيع: البيعُ يكتب إلى البوتيك بمفتاحه (`KEY SHARE`)، والمشاركةُ لا تردّه.
     *
     * ═══ العقد ═══
     *
     *   - داخل معاملة الكتابة — قفلٌ خارجها يُفكّ لحظةَ أخذه.
     *   - قبل الكتابة، وبعد قفل رفوف الأصناف القائمة التي ستُكتب (`StockLedger::lockShelves`):
     *     الترتيبُ الواحد، الرفوفُ أوّلًا. ويحرسه `TheShelvesAreLockedBeforeTheShopTest`.
     *
     * `$keep` بوتيكُ الصنف اليوم: حفظُ بطاقته بلا تغييرٍ ليس ربطًا جديدًا ببوتيكٍ مؤرشَف.
     *
     * @throws ValidationException
     */
    public static function holdForLink(int $businessId, mixed $boutiqueId, string $field, ?int $keep = null): void
    {
        if (DB::transactionLevel() === 0) {
            throw new \LogicException('ربطُ صنفٍ ببوتيك يُمسك صفَّه داخل معاملة الكتابة، أو لا يُمسكه.');
        }

        if ($boutiqueId === null || $boutiqueId === '') {
            return;
        }

        $held = Boutique::where('business_id', $businessId)->whereKey((int) $boutiqueId)->sharedLock()->first(['id', 'name', 'active']);

        if ($held === null) {
            throw ValidationException::withMessages([
                $field => __('حُذف هذا البوتيك قبل أن يصل حفظك — لم يُربط به شيء. اختر بوتيكًا آخر.'),
            ]);
        }

        if ((int) $held->id !== $keep && ! $held->active) {
            throw ValidationException::withMessages([$field => self::archivedRefusal($held)]);
        }
    }
}
