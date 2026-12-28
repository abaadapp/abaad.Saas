<?php

namespace App\Support;

use App\Models\Business;
use App\Models\User;
use App\Models\WhatsAppChat;
use App\Models\WhatsAppConnection;
use Illuminate\Database\Query\Builder;

/**
 * ‏‏قنواتُ صفحة «المحادثات» — ما ربطه المتجر فعلًا، وأيُّها أمام القارئ.
 *
 * اليوم رقما واتساب: «واتساب API» و«واتساب بزنس». والمفتاحُ محايدٌ لا اسمُ نوعٍ في واتساب، فقناةٌ لاحقة (إنستقرام) تدخل
 * هنا بصفٍّ في `of` ومصدرِ محادثاتها، لا بقسمٍ ثانٍ في القائمة. ولا شيءَ منها يُعرض قبل أن يُبنى.
 *
 * والقناةُ ترشيحُ قراءةٍ وحدها: من أين يخرج الردُّ يحسمه رقمُ المحادثة (`WhatsAppInbox::check`)، لا ما في الرابط.
 */
final class ConversationChannels
{
    public const WHATSAPP_API = 'whatsapp_api';

    public const WHATSAPP_BUSINESS = 'whatsapp_business';

    private const KINDS = [
        self::WHATSAPP_API => WhatsAppConnection::KIND_API,
        self::WHATSAPP_BUSINESS => WhatsAppConnection::KIND_BUSINESS_APP,
    ];

    /**
     * قنواتُ المتجر المربوطة — والمعطَّلةُ منها تظهر بحالها، والمفصولةُ لا تظهر. ومن على رقم أبعاد لا قناةَ له يُبدّل إليها.
     *
     * @return list<array{key: string, provider: string, label: string, number: ?string, state: string, state_label: string, sends: bool, unread: int, settings_url: string}>
     */
    public static function of(Business $business, User $user): array
    {
        $lines = self::lines($business);
        $out = [];

        foreach ($lines as $key => $line) {
            $state = WhatsAppLink::state($line);
            $out[] = [
                'key' => $key,
                'provider' => 'whatsapp',
                'label' => $key === self::WHATSAPP_BUSINESS ? __('واتساب بزنس') : __('واتساب API'),
                'number' => $line->display_phone_number,
                'state' => $state,
                'state_label' => WhatsAppLink::label($state),
                'sends' => WhatsAppConnections::resolveConnection($business, $line) !== null,
                'unread' => WhatsAppInbox::unreadChats($business, $user, count($lines) > 1 ? $key : null),
                'settings_url' => route($key === self::WHATSAPP_BUSINESS ? 'admin.integrations.whatsapp.business' : 'admin.integrations.whatsapp'),
            ];
        }

        return $out;
    }

    /**
     * القناةُ أمام القارئ — `null` لمن له أقلُّ من قناتين: لا ترشيحَ، فلا تختفي محادثةٌ على رقمٍ سبق.
     *
     * والمحادثةُ المفتوحةُ تأتي بقناتها: رابطُها في الإشعارات والسجلّ يحمل معرّفَها وحده.
     */
    public static function active(Business $business, mixed $asked, ?WhatsAppChat $open = null): ?string
    {
        $lines = self::lines($business);

        if (count($lines) < 2) {
            return null;
        }

        if ($open !== null) {
            return self::ofChat($lines, $open);
        }

        return is_string($asked) && isset($lines[$asked]) ? $asked : array_key_first($lines);
    }

    /**
     * يُبقي ما يخصّ قناةً — وكلُّ صفٍّ في واحدةٍ منهما لا في اثنتين ولا في لا شيء.
     *
     * الرقمُ الحاليُّ أوّلًا، ثمّ الوصلةُ لرقمٍ سبق على الصفّ نفسِه. وما لا يُنسب (رقمُ أبعاد المشترك، ووصلةٌ لم تُكتب) عند
     * API: البيتُ الافتراضيّ. و`$phone` و`$connection` تعبيرا العمودين، و`$aggregate` لقائمةٍ مجموعةٍ (`having`).
     *
     * @param  \Illuminate\Database\Eloquent\Builder<WhatsAppChat>|Builder  $query
     */
    public static function narrow(Business $business, $query, ?string $channel, string $phone, string $connection, bool $aggregate = false): void
    {
        $lines = $channel === null ? [] : self::lines($business);

        if (count($lines) < 2) {
            return;
        }

        $app = $lines[self::WHATSAPP_BUSINESS];
        $sql = "({$phone} = ? or ({$phone} <> ? and coalesce({$connection}, 0) = ?))";
        $bind = [(string) $app->phone_number_id, (string) $lines[self::WHATSAPP_API]->phone_number_id, $app->id];
        $sql = $channel === self::WHATSAPP_BUSINESS ? $sql : 'not '.$sql;

        $aggregate ? $query->havingRaw($sql, $bind) : $query->whereRaw($sql, $bind);
    }

    /** @param  array<string, WhatsAppConnection>  $lines */
    private static function ofChat(array $lines, WhatsAppChat $chat): string
    {
        $phone = (string) $chat->phone_number_id;
        $app = $lines[self::WHATSAPP_BUSINESS];

        return $phone === (string) $app->phone_number_id
            || ($phone !== (string) $lines[self::WHATSAPP_API]->phone_number_id && (int) $chat->whatsapp_connection_id === (int) $app->id)
                ? self::WHATSAPP_BUSINESS
                : self::WHATSAPP_API;
    }

    /** @return array<string, WhatsAppConnection> المربوطُ من رقمَي المتجر بمفتاح قناته */
    private static function lines(Business $business): array
    {
        if (WhatsAppFeature::effectiveMode($business) !== WhatsAppMode::BUSINESS_OWN) {
            return [];
        }

        $all = WhatsAppConnections::allForBusiness((int) $business->id);

        return array_filter(array_map(
            fn (string $kind) => $all->first(fn (WhatsAppConnection $c) => $c->kind() === $kind && $c->status !== WhatsAppConnection::INACTIVE),
            self::KINDS,
        ));
    }
}
