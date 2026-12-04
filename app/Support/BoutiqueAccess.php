<?php

namespace App\Support;

use App\Models\Boutique;
use App\Models\Business;
use App\Models\User;

/**
 * من يقرأ مالَ البوتيكات، ومن يُصدر ورقتَه، ومن يسدّدها.
 *
 * ═══ وثلاثةٌ لا واحد ═══
 *
 * شاشةُ البوتيك تُفتح بصلاحيّة «المنتجات» — لمن يُدخل أصنافه. وكان بها يُقرأ
 * الكشفُ والعمولةُ والصافي وتُصدر ورقةُ التسوية، فموظفُ مبيعاتٍ أو موظّفٌ يُدخل
 * أصنافَ البوتيكات يُصدرها. فصارت ثلاثةَ أسئلة، كلٌّ بصلاحيّةٍ قائمة:
 *
 *   القراءة — قسمُ «المصروفات»: وهو ما تُقرَّر به مرتجعاتُ البوتيك أصلًا
 *     (`reviewReturn`)، ومستحقُّ البوتيك مصروفٌ على المتجر.
 *   الإصدار — «اعتماد سند المورّد»: ورقةٌ تُقيّد مستحقًّا على المتجر.
 *   السداد والاسترداد والاستلام والمقاصّة — «سداد سندات الموردين»: مالٌ يخرج أو يدخل.
 *     ومنه سدادُ مصروف الورقة من شاشة «المصروفات» (`ExpenseController::markPaid`).
 *
 * ولا يُفهم من القراءة إصدارٌ ولا من الإصدار سداد.
 *
 * ═══ وثمانيةُ أفعالٍ بأسمائها (2027-01) ═══
 *
 * ثمّ صار لكلّ عمليّةٍ فعلُها في `Permissions::BOUTIQUE_ACTIONS`: الشاشة، والإنشاءُ
 * والتعديلُ والأرشفة، والنسبةُ والسعرُ المتّفق عليه، والربط، والكشوف، والإصدار، والسداد،
 * وقرارُ المرتجع. ومن حُفظت صلاحياتُه قبلها يرثها من الأقسام والأفعال التي كانت تفتحها
 * (`INHERITED_FROM_SECTIONS`) — فيبقى على ما كان بابًا بباب. ومن يُحفظ بعدها لا يمنحه
 * «المصروفات» ولا «المنتجات» وحدهما شيئًا منها: يمنحها صاحبُ النشاط بالاسم.
 *
 * والسؤالُ هنا وحده — كلُّ بابٍ وكلُّ زرٍّ يقرأ دالّةً من هذه، فلا يفترقان.
 */
final class BoutiqueAccess
{
    /** الشاشةُ وأصنافُ كلّ بوتيك — بلا مال */
    public static function view(?User $user): bool
    {
        return $user !== null && $user->may(Permissions::BOUTIQUE_VIEW);
    }

    /** الإنشاءُ وتعديلُ البيانات والإيقافُ والأرشفةُ والحذف — على الشاشة */
    public static function manage(?User $user): bool
    {
        return self::view($user) && $user->may(Permissions::BOUTIQUE_MANAGE);
    }

    /** نسبةُ العمولة والسعرُ المتّفق عليه وشرطُ المرتجع — مالٌ يسري على ما يُباع بعده */
    public static function terms(?User $user): bool
    {
        return self::view($user) && $user->may(Permissions::BOUTIQUE_TERMS);
    }

    /** إسنادُ صنفٍ إلى بوتيكٍ ونزعُه — من شاشته أو من نموذج المنتج */
    public static function products(?User $user): bool
    {
        return $user !== null && $user->may(Permissions::BOUTIQUE_PRODUCTS);
    }

    /** الكشوفُ والمستحقّاتُ والأوراق، والعمولةُ والصافي حيث تُقرأ */
    public static function read(?User $user): bool
    {
        return $user !== null && $user->may(Permissions::BOUTIQUE_DUES);
    }

    public static function issue(?User $user): bool
    {
        return self::read($user) && $user->may(Permissions::BOUTIQUE_SETTLE);
    }

    public static function pay(?User $user): bool
    {
        return self::read($user) && $user->may(Permissions::BOUTIQUE_PAY);
    }

    /** من يتحمّل مرتجعًا بعد ورقته — يحرّك المستحقَّ أو المطالبة */
    public static function decide(?User $user): bool
    {
        return self::read($user) && $user->may(Permissions::BOUTIQUE_RETURNS);
    }

    /**
     * من يفتح «المنتجات» وحدها — كموظّفٍ في المتجر يُدخل أصنافَ البوتيكات ويرتّبها.
     *
     * لا مبيعاتٍ ولا مخزونًا ولا مصروفاتٍ ولا ماليّةً ولا تقارير: فليس له بابٌ يقرأ
     * منه كم بيع. ومن يملك واحدًا منها يقرأه من بابه أصلًا، فلا يتغيّر عليه شيء.
     */
    public static function productsOnly(?User $user): bool
    {
        return $user !== null && ! collect(['orders', 'inventory', 'expenses', 'finance', 'reports'])
            ->contains(fn (string $section) => $user->allows($section));
    }

    /** أيُحجب ما بيع من صنفٍ عن هذا الجالس؟ — في متجرٍ يؤوي بوتيكاتٍ وحده */
    public static function hidesSales(?User $user, ?Business $business): bool
    {
        return self::productsOnly($user) && Boutiques::holds($business);
    }

    /**
     * أرقامُ نطاق بوتيكٍ في تقرير المبيعات كما تُرسَل: العمولةُ والصافي لمن يقرأ المال وحده.
     *
     * والمبيعُ والكميّةُ والطلباتُ تقريرٌ عاديّ يقرؤه من يملك «التقارير». والمفتاحان
     * يُحذفان من الحمولة ولا يُصفَّران: صفرٌ يُقرأ رقمًا. ومنها تُبنى الشاشةُ والتغذيةُ
     * وCSV وXLSX وPDF كلُّها (`Reports::salesReport`)، فلا بابَ يبقى خارجها.
     *
     * و«منتجات المتجر» ليس فيها مالُ بوتيكٍ فلا يُحذف منها شيء.
     *
     * @param  array<string, mixed>  $totals
     * @return array<string, mixed>
     */
    public static function totals(string|Boutique $scope, array $totals, ?User $user): array
    {
        return $scope === Boutiques::OWN || self::read($user) ? $totals : array_intersect_key($totals, array_flip(self::OPEN_TOTALS));
    }

    /** ما يقرؤه من يملك «التقارير» من نطاق بوتيك — وما زيد بعده محجوبٌ حتّى يُذكر هنا */
    public const OPEN_TOTALS = ['gross', 'quantity', 'orders', 'lines', 'invoices'];

    /** سجلُّ النشاط: ما يكتب مبلغَ ورقةٍ أو شرطَ اتّفاقية — بنوع موضوعه */
    public const ACTIVITY_SUBJECTS = ['boutique_settlement', 'boutique'];

    /**
     * سطرُ النشاط كما يُقرأ: بلا مبلغ الورقة ولا شرط الاتّفاقية لمن لا يقرأ المال.
     *
     * السطرُ باقٍ — من فعل وماذا ومتى — والمكتوبُ في القاعدة لا يُمسّ. وسجلُّ النشاط
     * يُفتح بـ«الإعدادات» و«لوحة التحكم» و«الموظفين»، وليس شيءٌ منها قراءةَ مال.
     */
    public static function activity(?string $subjectType, ?string $text, ?User $user): string
    {
        $text = (string) $text;

        if (! in_array($subjectType, self::ACTIVITY_SUBJECTS, true) || self::read($user)) {
            return $text;
        }

        return (string) preg_replace(['/ بمبلغ .*$/us', '/^(شرط مرتجع البوتيك [^:]*):.*$/us'], ['', '$1'], $text);
    }

    /**
     * قطعُ البوتيك في صفحة الطلب كما تُرسَل: يُسأل عن حالها من يلغي، وثمنُها
     * (وهو مستحقُّها) لمن يقرأ المال وحده — والشاشةُ لا ترسمه أصلًا.
     *
     * @param  list<array<string, mixed>>  $pieces
     * @return list<array<string, mixed>>
     */
    public static function pieces(array $pieces, ?User $user): array
    {
        return self::read($user) ? $pieces : array_map(fn (array $p) => array_diff_key($p, ['unit_price' => 1]), $pieces);
    }
}
