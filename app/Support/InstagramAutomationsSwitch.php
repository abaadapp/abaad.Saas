<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;

/**
 * ‏‏لمن تُفتح أتمتةُ إنستقرام — مفتاحٌ غيرُ مفتاح أتمتة واتساب (`ChannelAutomationsSwitch`).
 *
 * ═══ قبل أن يُضبط: كما كان ═══
 *
 * كان المفتاحُ واحدًا للقناتين. فما لم يُكتب لإنستقرام صفٌّ يُقرأ المشترك — ولا يتغيّر لتاجرٍ شيءٌ بالنشر.
 *
 * ═══ وبعد أوّل تغييرٍ: كلٌّ وحدَه ═══
 *
 * حفظُ إنستقرام من شاشته يكتب صفَّه، فلا يقرأ المشترك بعدها. وتغييرُ واتساب من شاشته يكتب لإنستقرام ما كان
 * عليه قبل التغيير (`setForWhatsApp`) — فمن أقفل أتمتةَ واتساب لا يُسكت إنستقرامَ بصمت، ومن فتحها لا يفتحه.
 */
class InstagramAutomationsSwitch extends ChannelAutomationsSwitch
{
    public const KEY = 'instagram_automations';

    public const PILOT_KEY = 'instagram_automations_pilot';

    protected const NAME = 'أتمتة إنستقرام';

    /** ‏‏أضُبط لإنستقرام مفتاحُه؟ */
    public static function separate(): bool
    {
        try {
            return self::row(self::KEY) !== null;
        } catch (\Throwable $e) {
            report($e);

            return false;
        }
    }

    public static function mode(): string
    {
        return self::separate() ? parent::mode() : ChannelAutomationsSwitch::mode();
    }

    /** @return list<int> */
    public static function pilot(): array
    {
        return self::separate() ? parent::pilot() : ChannelAutomationsSwitch::pilot();
    }

    /** ‏‏وحفظُ القيمة نفسِها قبل الفصل تغيير: يُثبّتها فلا تتبع المشتركَ بعده */
    protected static function settled(): bool
    {
        return self::separate();
    }

    /**
     * ‏‏يضبط مفتاحَ واتساب من شاشته — وإنستقرامُ يبقى على ما كان عليه.
     *
     * @return array{ok: bool, changed: bool, message: ?string}
     */
    public static function setForWhatsApp(string $mode, string $pilot = ''): array
    {
        return DB::transaction(function () use ($mode, $pilot) {
            // ‏‏القفلُ قبل القراءة: ما يُثبَّت لإنستقرام هو ما كان لحظةَ التغيير
            ChannelAutomationsSwitch::lockedRow(ChannelAutomationsSwitch::KEY);
            $was = [self::separate(), self::mode(), self::pilot()];
            $r = ChannelAutomationsSwitch::set($mode, $pilot);

            if ($r['ok'] && $r['changed'] && ! $was[0]) {
                self::write(self::lockedRow(self::KEY), self::KEY, $was[1]);
                self::write(self::lockedRow(self::PILOT_KEY), self::PILOT_KEY, implode(',', $was[2]));
            }

            return $r;
        });
    }

    /** @return array{mode: string, pilot: list<int>, modes: list<string>, pilot_max: int, follows: bool} */
    public static function state(): array
    {
        return parent::state() + ['follows' => ! self::separate()];
    }
}
