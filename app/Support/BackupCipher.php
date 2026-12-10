<?php

namespace App\Support;

/**
 * تشفيرُ نسخ التجّار الاحتياطيّة على القرص — AES-256-CBC على دفعات + HMAC-SHA256.
 *
 * التصميمُ تصميمُ `Purge\Cipher` نفسُه (شفِّر ثمّ وقِّع؛ التوقيعُ يُقرأ قبل الفكّ؛
 * مفتاحان مشتقّان بـHKDF من مفتاحٍ ومِلح)، بثلاثة فروق:
 *
 *   - مفتاحٌ مستقلٌّ `config('backup.encryption_key')` يُردّ إن ساوى `APP_KEY`،
 *     فلا يجتمع سقوطُ الجلساتِ والنسخ في مفتاحٍ واحد.
 *   - ترويسةٌ تحمل معرّفَ المفتاح (ثمانيةَ أحرف من بصمته) — فيُختار المفتاحُ
 *     الصحيحُ من القائمة عند التدوير (`backup.previous_keys`).
 *   - يعمل على نصٍّ في الذاكرة لا ملفّ: النسخةُ مضغوطةٌ ومحدودةٌ بالخمسين
 *     ميجابايت، والنصُّ الصريحُ لا يمرّ بالقرص أبدًا (لا ملفٌّ مؤقّت).
 *
 * ولا يُسكَت عن فشل: مفتاحٌ مفقودٌ أو خاطئٌ أو ملفٌّ مُبدَّل يرمي
 * `BackupDecryptionFailed` — ولا يُكتب شيءٌ ولا يُردّ نصٌّ جزئيّ.
 */
final class BackupCipher
{
    public const MAGIC = "ABAAD-BKP-1\n";

    private const KEYID = 8;

    private const SALT = 32;

    private const IV = 16;

    private const MAC = 32;

    private const CHUNK = 1048576;

    private const CIPHER = 'aes-256-cbc';

    /** أمفعَّلٌ التشفير؟ — أي أُعطي مفتاحٌ في البيئة (صالحًا كان أو لا: الصلاحيّةُ تُرمى عند الكتابة) */
    public static function enabled(): bool
    {
        return (string) config('backup.encryption_key') !== '';
    }

    /** أنصٌّ مشفَّرٌ بهذه الصيغة؟ */
    public static function isEncrypted(string $head): bool
    {
        return str_starts_with($head, self::MAGIC);
    }

    public static function encrypt(string $plain): string
    {
        $key = self::parse((string) config('backup.encryption_key'), true);

        $salt = random_bytes(self::SALT);
        [$enc, $mac] = self::derive($key, $salt);

        $out = self::MAGIC.self::keyId($key).$salt;

        foreach (str_split($plain === '' ? "\0" : $plain, self::CHUNK) as $part) {
            $iv = random_bytes(self::IV);
            $ct = openssl_encrypt($part, self::CIPHER, $enc, OPENSSL_RAW_DATA, $iv);

            if ($ct === false) {
                throw new BackupDecryptionFailed(__('تعذّر تشفير النسخة الاحتياطية.'));
            }

            $out .= $iv.pack('N', strlen($ct)).$ct;
        }

        return $out.hash_hmac('sha256', $out, $mac, true);
    }

    public static function decrypt(string $blob): string
    {
        $head = strlen(self::MAGIC) + self::KEYID + self::SALT;

        if (! self::isEncrypted($blob) || strlen($blob) < $head + self::MAC) {
            throw new BackupDecryptionFailed(__('النسخة المشفَّرة ليست بالصيغة المعروفة أو ناقصة.'));
        }

        $keyId = substr($blob, strlen(self::MAGIC), self::KEYID);
        $salt = substr($blob, strlen(self::MAGIC) + self::KEYID, self::SALT);
        $key = self::keyFor($keyId);
        [$enc, $mac] = self::derive($key, $salt);

        $body = substr($blob, 0, -self::MAC);

        /* التوقيعُ أوّلًا — ولا يُفكّ حرفٌ من ملفٍّ لم يُوقَّع */
        if (! hash_equals(hash_hmac('sha256', $body, $mac, true), substr($blob, -self::MAC))) {
            throw new BackupDecryptionFailed(__('توقيع النسخة لا يطابق محتواها — تالفةٌ أو مُبدَّلة، أو المفتاحُ غيرُ مفتاحها.'));
        }

        $plain = '';
        $at = $head;
        $end = strlen($body);

        while ($at < $end) {
            if ($at + self::IV + 4 > $end) {
                throw new BackupDecryptionFailed(__('النسخة المشفَّرة مقطوعة.'));
            }

            $iv = substr($body, $at, self::IV);
            $n = (int) unpack('N', substr($body, $at + self::IV, 4))[1];
            $ct = substr($body, $at + self::IV + 4, $n);

            if (strlen($ct) !== $n) {
                throw new BackupDecryptionFailed(__('النسخة المشفَّرة مقطوعة.'));
            }

            $part = openssl_decrypt($ct, self::CIPHER, $enc, OPENSSL_RAW_DATA, $iv);

            if ($part === false) {
                throw new BackupDecryptionFailed(__('تعذّر فكّ تشفير النسخة.'));
            }

            $plain .= $part;
            $at += self::IV + 4 + $n;
        }

        /* النصُّ الفارغ شُفّر بايتًا صفريًّا واحدًا — انظر encrypt() */
        return $plain === "\0" ? '' : $plain;
    }

    /** المفتاحُ الذي كُتب به الملفّ — من الحاليّ ثمّ السابقة */
    private static function keyFor(string $keyId): string
    {
        $configured = (string) config('backup.encryption_key');
        $candidates = $configured === '' ? [] : [$configured];

        foreach ((array) config('backup.previous_keys', []) as $old) {
            $candidates[] = (string) $old;
        }

        if ($candidates === []) {
            throw new BackupDecryptionFailed(__('النسخة مشفَّرة ولا مفتاحَ تشفيرٍ مضبوطٌ على هذا الخادم.'));
        }

        foreach ($candidates as $raw) {
            $key = self::parse($raw, false);

            if ($key !== null && hash_equals(self::keyId($key), $keyId)) {
                return $key;
            }
        }

        throw new BackupDecryptionFailed(__('لا مفتاحَ بين المفاتيح المضبوطة يطابق مفتاحَ هذه النسخة.'));
    }

    /**
     * يفكّ ترميزَ المفتاح — ويردّ `APP_KEY` ومفتاحًا غيرَ ٣٢ بايتًا.
     * في الوضع غير الصارم يردّ `null` بدل الرمي (قائمةُ المفاتيح السابقة).
     */
    private static function parse(string $raw, bool $strict): ?string
    {
        $body = str_starts_with($raw, 'base64:') ? substr($raw, 7) : $raw;
        $key = base64_decode($body, true);

        if ($key === false || strlen($key) !== 32) {
            if ($strict) {
                throw new BackupDecryptionFailed(__('مفتاح تشفير النسخ غير صالح — يجب أن يكون ٣٢ بايتًا بترميز base64.'));
            }

            return null;
        }

        $app = (string) config('app.key');
        $appRaw = str_starts_with($app, 'base64:') ? base64_decode(substr($app, 7), true) : $app;

        if ($appRaw !== false && $appRaw !== '' && hash_equals($appRaw, $key)) {
            if ($strict) {
                throw new BackupDecryptionFailed(__('مفتاح تشفير النسخ هو APP_KEY نفسه — ولا بدّ من مفتاحٍ مستقلّ.'));
            }

            return null;
        }

        return $key;
    }

    private static function keyId(string $key): string
    {
        return substr(hash_hmac('sha256', 'abaad-backup-keyid-v1', $key), 0, self::KEYID);
    }

    /** @return array{0:string,1:string} */
    private static function derive(string $key, string $salt): array
    {
        return [
            hash_hkdf('sha256', $key, 32, 'abaad-backup-v1-enc', $salt),
            hash_hkdf('sha256', $key, 32, 'abaad-backup-v1-mac', $salt),
        ];
    }
}
