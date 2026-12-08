<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;

/**
 * شروطٌ تعتمد عليها السياسةُ غيرُ السياسات نفسِها — تُقال في لوحتها ولا تُشغّل شيئًا ولا تُطفئه.
 *
 * `depends_on` في السجلّ لسياساتٍ أخرى. وهذا لما سواها: مفتاحُ مكوّنات البوتيك في المتجر
 * (`businesses.boutique_components_enabled`) تشترطه قطعُ الباقات (`BoutiqueDues::active`)، وبلا قيامه
 * لا يُكتب شيءٌ والمفتاحُ مشغّل. والنصُّ هنا لا في السجلّ: السجلُّ نصوصُه تُحرَّر في غير هذا الطلب.
 */
final class AccountingPolicyNotes
{
    /** السياساتُ التي تشترط مكوّناتِ البوتيك */
    private const NEEDS_COMPONENTS = [BoutiqueSwitches::INVOICE_PIECES];

    public static function for(int $businessId, string $key): ?string
    {
        if (! in_array($key, self::NEEDS_COMPONENTS, true)) {
            return null;
        }

        $on = DB::table('businesses')->where('id', $businessId)->where('boutique_components_enabled', true)->exists();

        return $on
            ? __('تتطلب تفعيل مكوّنات البوتيك في هذا المتجر — وهي مفعّلة.')
            : __('تتطلب تفعيل مكوّنات البوتيك في هذا المتجر — وهي غير مفعّلة الآن، فإن شُغّلت السياسةُ لا يُكتب شيء حتى تُفعَّل.');
    }
}
