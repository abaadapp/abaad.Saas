<?php

namespace App\Exceptions;

use App\Models\CustomerPayment;
use App\Models\User;
use Illuminate\Support\Carbon;
use RuntimeException;

/**
 * تحصيلٌ مطابقٌ سُجّل قبل قليل بمفتاحٍ آخر — يُسأل عنه ولا يُكتب حتى يؤكَّد.
 *
 * المفتاحُ يحرس النافذةَ الواحدة: ضغطةٌ ثانية، أو إعادةٌ بعد ردٍّ ضاع، أو نافذةٌ
 * أُغلقت ثمّ فُتحت (تحفظ مفتاحَها حتّى يُرى النجاح). فإن جاء التحصيلُ نفسُه بمفتاحٍ
 * آخر — تبويبٌ آخر، جهازٌ آخر، ذاكرةُ متصفّحٍ مُسحت — فقد يكون الأوّلَ نفسَه لم يُرَ
 * ردُّه. فيُقال للموظّف ما سُجّل ومتى وبيد مَن، ويختار «هذا تحصيل جديد» إن كان جديدًا.
 *
 * يُرمى داخل معاملة التحصيل، بعد قفل صفّ المتجر وقبل القيد: فلا يُكتب صفٌّ ولا رقمٌ ولا قيد.
 */
class CollectionLooksRepeated extends RuntimeException
{
    public function __construct(public readonly CustomerPayment $earlier)
    {
        parent::__construct(self::say($earlier));
    }

    private static function say(CustomerPayment $earlier): string
    {
        $who = $earlier->created_by
            ? (User::whereKey($earlier->created_by)->value('name') ?? __('مستخدم'))
            : __('مستخدم');

        return __('سُجّل قبل قليل تحصيلٌ مطابق: :n الساعة :time بيد :who — بالمبلغ والوسيلة نفسيهما. لم يُكتب شيء. إن كان هذا تحصيلًا جديدًا فاختر «هذا تحصيل جديد».', [
            'n' => $earlier->number,
            'time' => Carbon::parse($earlier->created_at)->timezone(config('app.timezone'))->format('H:i'),
            'who' => $who,
        ]);
    }
}
