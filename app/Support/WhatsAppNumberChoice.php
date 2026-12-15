<?php

namespace App\Support;

use App\Models\Setting;
use App\Models\WhatsAppConnection;

/**
 * ‏‏من أيّ رقمٍ تخرج رسائل المحلّ حين يكون له رقمان — اختيارُ صاحب النشاط، لا افتراضٌ يتبدّل.
 *
 * غرضان: الإشعارات (الطلبات والفواتير وإنذارات المتجر)، والحملات. والقيمةُ نوعُ الرقم
 * (`WhatsAppConnection::KIND_*`) أو لا شيء = الافتراضيُّ كما كان (`WhatsAppConnections::forBusiness`).
 *
 * سطرٌ في `settings` لكلّ متجر — بلا هجرة. ورقمٌ مختارٌ مفصولٌ يُهمَل اختيارُه؛ أمّا رقمٌ مختارٌ
 * مربوطٌ لا يصلح للإرسال فيبقى هو المختار: يقف الإرسالُ بسببه ويُقال للتاجر، ولا تخرج رسائلُه
 * من الرقم الآخر بصمت.
 */
class WhatsAppNumberChoice
{
    public const NOTIFICATIONS = 'notifications';

    public const CAMPAIGNS = 'campaigns';

    public const PURPOSES = [self::NOTIFICATIONS, self::CAMPAIGNS];

    public const KINDS = [WhatsAppConnection::KIND_API, WhatsAppConnection::KIND_BUSINESS_APP];

    private static function key(string $purpose): string
    {
        return 'whatsapp_number_'.$purpose;
    }

    /** النوعُ المختار لهذا الغرض، أو `null` = الافتراضيّ */
    public static function kind(int $businessId, string $purpose): ?string
    {
        if (! in_array($purpose, self::PURPOSES, true)) {
            return null;
        }

        $value = Setting::where('business_id', $businessId)->where('key', self::key($purpose))->value('value');

        return in_array($value, self::KINDS, true) ? $value : null;
    }

    /** وصلةُ الرقم المختار — إن اختير نوعٌ وله وصلةٌ غيرُ مفصولة؛ وإلّا `null` فيُقرأ الافتراضيّ */
    public static function connection(int $businessId, string $purpose): ?WhatsAppConnection
    {
        $kind = self::kind($businessId, $purpose);

        if ($kind === null) {
            return null;
        }

        $c = WhatsAppConnections::forBusinessKind($businessId, $kind);

        return $c !== null && $c->status !== WhatsAppConnection::INACTIVE ? $c : null;
    }

    /** يحفظ الاختيار؛ `null` أو فارغ يمحوه فيعود الافتراضيّ */
    public static function set(int $businessId, string $purpose, ?string $kind): void
    {
        if (! in_array($purpose, self::PURPOSES, true)) {
            return;
        }

        if (! in_array($kind, self::KINDS, true)) {
            Setting::where('business_id', $businessId)->where('key', self::key($purpose))->delete();

            return;
        }

        Setting::updateOrCreate(['business_id' => $businessId, 'key' => self::key($purpose)], ['value' => $kind]);
    }
}
