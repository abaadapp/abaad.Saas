<?php

namespace App\Logging;

use Illuminate\Log\Logger;
use Monolog\Handler\FormattableHandlerInterface;

/**
 * ‏‏لا سرَّ في سطر سجلّ — مهما كان مستواه، ومهما حمل الخطأ.
 *
 * يُركَّب على قنوات الملفّات (`tap` في config/logging.php)، فيلفّ مُنسِّق كلّ معالج: يُنسَّق السطر كما
 * كان حرفًا، ثمّ تُمحى منه الأسرار قبل أن يُكتب. فيشمل نصَّ الرسالة وسياقَها ورسالةَ الخطأ ومسارَه.
 *
 * ما يُمحى:
 * - **قيمُ الأسرار المضبوطة نفسها:** كلُّ قيمةٍ في الإعداد مفتاحُها ينتهي بـkey أو secret أو token أو
 *   password (APP_KEY، وسرّ تطبيق Meta، ورمز التحقّق، وكلمة مرور القاعدة…)، أينما ظهرت في السطر.
 * - **أنماطٌ معروفة:** `Bearer …`، و`hub.verify_token=…` في رابط، و`"password":"…"` وأخواتها،
 *   و`base64:…` بطول مفتاح.
 *
 * وما لا يُمحى: الأسماء والهواتف والمبالغ — يُفسد محوُها تشخيصَ كلّ خطأ، وحمايتُها في أذونات الملفّ
 * (0640) وفي أنّ رسائل البريد لا تُكتب أصلًا (config/mail.php).
 */
class RedactSecretsInLogs
{
    public const MARK = 'REDACTED';

    public function __invoke(Logger $logger): void
    {
        try {
            $secrets = self::configuredSecrets();
        } catch (\Throwable) {
            // ‏‏سجلٌّ يعمل بالأنماط وحدها خيرٌ من سجلٍّ يسقط
            $secrets = [];
        }

        foreach ($logger->getLogger()->getHandlers() as $handler) {
            if ($handler instanceof FormattableHandlerInterface && ! $handler->getFormatter() instanceof RedactingFormatter) {
                $handler->setFormatter(new RedactingFormatter($handler->getFormatter(), $secrets));
            }
        }
    }

    /**
     * ‏‏قيمُ الأسرار في الإعداد — بطولٍ يكفي ألّا يُمحى بها كلامٌ عاديّ.
     *
     * @return list<string> الأطول أوّلًا، كي لا يُمحى جزءُ سرٍّ ويبقى باقيه
     */
    public static function configuredSecrets(): array
    {
        $found = [];
        $walk = function (array $node) use (&$walk, &$found): void {
            foreach ($node as $key => $value) {
                if (is_array($value)) {
                    // ‏‏app.previous_keys قائمةُ مفاتيح بلا أسماء
                    if (is_string($key) && preg_match('/(key|keys|secret|token|password|passwd)$/i', $key)) {
                        foreach ($value as $v) {
                            if (is_string($v) && self::looksSecret($v)) {
                                $found[] = $v;
                            }
                        }
                    }
                    $walk($value);
                } elseif (is_string($key) && is_string($value)
                    && preg_match('/(key|secret|token|password|passwd)$/i', $key) && self::looksSecret($value)) {
                    $found[] = $value;
                }
            }
        };
        $walk((array) config()->all());

        $found = array_values(array_unique($found));
        usort($found, fn ($a, $b) => strlen($b) <=> strlen($a));

        return $found;
    }

    /** ‏‏طولٌ كافٍ، وليس اسمًا برمجيًّا (order_confirmation) ولا رابطًا ولا مسارًا */
    private static function looksSecret(string $v): bool
    {
        if (strlen($v) < 12 || preg_match('#^(https?://|/)#i', $v)) {
            return false;
        }

        return ! preg_match('/^[a-z_.\-]+$/', $v);
    }

    public static function redact(string $line, array $secrets): string
    {
        foreach ($secrets as $s) {
            $line = str_replace([$s, addcslashes($s, '/'), trim((string) json_encode($s), '"')], self::MARK, $line);
        }

        $patterns = [
            '/\b(Bearer)\s+[A-Za-z0-9\-._~+\/]{8,}=*/i' => '$1 '.self::MARK,
            // ‏‏في الرابط (hub.verify_token=…) وفي مصفوفة الطلب كما يراها لارافيل ("hub_verify_token":"…")
            '/(hub[._]verify_token(?:\\\\?")?\s*[:=]\s*(?:\\\\?")?)(?!'.self::MARK.')[^&\s"\'\\\\,}]+/i' => '$1'.self::MARK,
            '/((?:\\\\?"|\b)(?:password|passwd|client_secret|app_secret|secret|api_key|apikey|access_token|refresh_token|verify_token|reset_token|csrf_token|_token|token)(?:\\\\?")?\s*[:=]\s*(?:\\\\?")?)(?!'.self::MARK.')[^"\\\\&\s,}]+/i' => '$1'.self::MARK,
            '#(base64:)[A-Za-z0-9+/=]{40,}#' => '$1'.self::MARK,
        ];
        foreach ($patterns as $re => $to) {
            $line = preg_replace($re, $to, $line) ?? $line;
        }

        return $line;
    }
}
