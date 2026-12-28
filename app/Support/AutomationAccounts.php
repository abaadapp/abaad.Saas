<?php

namespace App\Support;

use App\Models\ChannelAutomation;
use App\Models\InstagramConnection;
use App\Models\WhatsAppConnection;
use Illuminate\Support\Collection;

/**
 * ‏‏لمن كُتبت الأتمتة: للحساب المربوط لا للمتجر وحده (طلبُ المالك 2026-12-28).
 *
 * من فصل حسابه وربط غيرَه لا تردّ أتمتةُ الأوّل باسم الثاني ولا تُعرض، ولا تُحذف: يعود الحسابُ نفسُه
 * إلى المتجر نفسِه فتعود كما كانت، العاملةُ عاملةً والموقوفةُ موقوفة. ولا تنتقل مع الحساب إلى متجرٍ آخر.
 *
 * ولمتجرٍ برقمَي واتساب: ما كُتب لأحدهما يردّ على الاثنين كما كان، ما دام أحدُ أرقامه مربوطًا.
 *
 * وما كُتب قبل أن يُربط حسابٌ (`accounts` فارغ) يخصّ أوّلَ حسابٍ يصل منه شيء (`claim`).
 */
class AutomationAccounts
{
    /**
     * ‏‏حساباتُ المتجر على القناة الآن. والمفصولُ يبقى حسابَه حتى يُربط غيرُه — فلا تختفي أتمتتُه بمجرّد الفصل.
     *
     * @return list<string>
     */
    public static function of(int $businessId, string $channel): array
    {
        if ($channel === ChannelAutomations::INSTAGRAM) {
            return InstagramConnection::where('business_id', $businessId)->pluck('ig_user_id')
                ->filter(fn ($id) => filled($id))->map(fn ($id) => self::key($channel, (string) $id))->values()->all();
        }

        $all = WhatsAppConnections::allForBusiness($businessId);
        $linked = self::numbers($all->filter(fn (WhatsAppConnection $c) => $c->status !== WhatsAppConnection::INACTIVE));

        return $linked !== [] ? $linked : self::numbers($all);
    }

    /**
     * ‏‏أتمتاتُ الحساب المربوط — وهي وحدها ما يُعرض ويُعدّ ويُعدَّل ويردّ.
     *
     * @return Collection<int, ChannelAutomation>
     */
    public static function automations(int $businessId, string $channel): Collection
    {
        $accounts = self::of($businessId, $channel);

        return self::all($businessId, $channel)->filter(fn (ChannelAutomation $a) => self::owns($a, $accounts))->values();
    }

    /** ‏‏كم أتمتةً محفوظةً لحسابٍ سابق — لتقول الشاشةُ إنّها لم تضِع */
    public static function parked(int $businessId, string $channel): int
    {
        $accounts = self::of($businessId, $channel);

        return self::all($businessId, $channel)->reject(fn (ChannelAutomation $a) => self::owns($a, $accounts))->count();
    }

    /** @return array{published: int, total: int} */
    public static function counts(int $businessId, string $channel): array
    {
        $rows = self::automations($businessId, $channel);

        return ['published' => $rows->where('status', ChannelAutomation::PUBLISHED)->count(), 'total' => $rows->count()];
    }

    /**
     * ‏‏ما يُكتب على أتمتةٍ تُحفظ الآن: ما كان لها، ومعه حساباتُ المتجر المربوطة. و`null` ما لم يُربط شيء.
     *
     * @return list<string>|null
     */
    public static function stamp(?ChannelAutomation $automation, int $businessId, string $channel): ?array
    {
        $accounts = array_values(array_unique([...(array) ($automation?->accounts ?? []), ...self::of($businessId, $channel)]));

        return $accounts === [] ? null : $accounts;
    }

    /** ‏‏رسالةٌ وصلت من حسابٍ مربوط: ما كُتب قبل الربط صار له. ومن سبق إليه لا يُكتب فوقه */
    public static function claim(int $businessId, string $channel): void
    {
        $accounts = self::of($businessId, $channel);

        if ($accounts !== []) {
            ChannelAutomation::where('business_id', $businessId)->where('channel', $channel)->whereNull('accounts')
                ->update(['accounts' => json_encode($accounts)]);
        }
    }

    /** ‏‏بصمةٌ لا المعرّفُ نفسُه: الأتمتةُ تبقى للتاجر بعد أن يطلب صاحبُ الحساب محوَ بياناته، فلا يبقى فيها معرّفُه */
    private static function key(string $channel, string $id): string
    {
        return substr(hash('sha256', $channel.'|'.$id), 0, 32);
    }

    /** @return Collection<int, ChannelAutomation> */
    private static function all(int $businessId, string $channel): Collection
    {
        return ChannelAutomation::where('business_id', $businessId)->where('channel', $channel)->orderBy('id')->get();
    }

    /** @param  list<string>  $accounts */
    private static function owns(ChannelAutomation $automation, array $accounts): bool
    {
        $mine = (array) ($automation->accounts ?? []);

        return $mine === [] || array_intersect($mine, $accounts) !== [];
    }

    /**
     * ‏‏الرقمُ بمعرّفه عند Meta وبأرقامه: نقلُه من تطبيق الأعمال إلى API يبدّل معرّفَه، وهو عند صاحبه الرقمُ نفسُه.
     *
     * @param  Collection<int, WhatsAppConnection>  $connections
     * @return list<string>
     */
    private static function numbers(Collection $connections): array
    {
        $keys = [];

        foreach ($connections as $c) {
            $digits = (string) preg_replace('/\D+/', '', (string) $c->display_phone_number);

            if (filled($c->phone_number_id)) {
                $keys[] = self::key(ChannelAutomations::WHATSAPP, (string) $c->phone_number_id);
            }

            if (strlen($digits) >= 8) {
                $keys[] = self::key(ChannelAutomations::WHATSAPP, 'n:'.$digits);
            }
        }

        return array_values(array_unique($keys));
    }
}
