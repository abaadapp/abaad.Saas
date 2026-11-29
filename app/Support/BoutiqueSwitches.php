<?php

namespace App\Support;

use LogicException;

/**
 * مفاتيحُ سياسات السلسلة لكلّ متجر — يُقرأ منها هنا وحدها، وكلُّها مطفأة.
 *
 * ═══ قارئٌ لا مخزن ═══
 *
 * مخزنُ المفاتيح وسجلُّها وبابُ تشغيلها لصاحب النشاط (صلاحيةٌ في #294، وتحذيرٌ وسجلّ تدقيق)
 * طلبٌ مستقلّ يصل قبل السلسلة. وإلى أن يصل: لا مخزنَ هنا ولا باب، فالمفتاحُ الغائب مطفأ
 * لكلّ متجرٍ قائمٍ وقادم — وهو main حرفًا. ويُوصَل `on()` بقارئ ذلك الطلب حين يصل، ولا
 * يتغيّر موضعٌ واحدٌ من المواضع التي تسأله.
 *
 * - `CASH_ROWS` (#276، القرار 15): سدادُ القطع واستردادُ الرصيد وقبضُ المطالبة صفوفٌ في «الحركات».
 *   مطفأ: القيدُ في الدفتر وحده، و«الداخل/الخارج» كما main.
 *
 * وما صدر وهو مُشعَل يبقى بما حُفظ له يومَها: القراءةُ تتبع المحفوظ لا المفتاحَ الساعة.
 */
final class BoutiqueSwitches
{
    public const CASH_ROWS = 'boutique.cash_rows';

    /** @var array<int, array<string, bool>> */
    private array $set = [];

    /** أمُشعَلٌ لهذا المتجر؟ — والغائبُ مطفأ */
    public static function on(int $businessId, string $key): bool
    {
        return app()->bound(self::class) && (app(self::class)->set[$businessId][$key] ?? false);
    }

    /** للاختبار وحده: يُشعل مفتاحًا أو يطفئه لمتجرٍ في هذا التطبيق — ويزول معه */
    public static function testing(int $businessId, string $key, bool $on = true): void
    {
        if (! app()->runningUnitTests()) {
            throw new LogicException('BoutiqueSwitches::testing is for tests only — the switches are written by their own door.');
        }
        if (! app()->bound(self::class)) {
            app()->instance(self::class, new self);
        }
        app(self::class)->set[$businessId][$key] = $on;
    }
}
