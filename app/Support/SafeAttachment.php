<?php

namespace App\Support;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * مرفقاتُ المستندات المالية — النوعُ من المحتوى لا من الاسم، وعند التقديم لا يُنفَّذ شيء.
 *
 * ═══ لماذا ═══
 *
 * قاعدةُ `extensions:` تقرأ اسمَ الملفّ الذي كتبه الرافع؛ وملفُّ HTML أو SVG فيه
 * سكربتٌ يُسمّى `invoice.pdf` يمرّ منها. وكان البابُ يردّه `inline` بنوعٍ
 * يُستنتج من محتواه، فيعمل السكربتُ في أصل لوحة الإدارة وبجلسة من فتحه — وقد
 * يكون صاحبَ المتجر والرافعُ موظفًا يملك تعديلَ السند وحده.
 *
 * فللرفع: النوعُ المكتشَف من البايتات يجب أن يكون من القائمة **وأن يوافق
 * الامتداد** (PDF صارم، والصور تتبادل). وللتقديم (وهو خطُّ الدفاع الثاني، ويحمي ما رُفع قبل هذا الإصلاح):
 * الصورُ المسطّحة وPDF وحدها `inline` وبنوعٍ من القائمة لا من التخمين، وكلُّ
 * ما سواها تنزيلٌ بنوعٍ بلا معنى — و`nosniff` دائمًا.
 */
final class SafeAttachment
{
    /** امتدادٌ → أنواعُ المحتوى التي تُقبل له */
    public const TYPES = [
        'jpg' => ['image/jpeg'],
        'jpeg' => ['image/jpeg'],
        'png' => ['image/png'],
        'webp' => ['image/webp'],
        'pdf' => ['application/pdf'],
        'heic' => ['image/heic', 'image/heif', 'image/heic-sequence', 'image/heif-sequence'],
    ];

    /** ما يجوز عرضُه في المتصفّح مباشرةً — لا SVG ولا HTML ولا XML أبدًا */
    private const INLINE = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf'];

    /** علاماتُ HEIC/HEIF في صندوق ftyp — لا نعتمد على إصدار libmagic في الخادم */
    private const HEIF_BRANDS = ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'hevm', 'hevs', 'mif1', 'msf1'];

    /** نوعُ المحتوى من أوّل بايتاته، أو null إن لم يكن من القائمة */
    public static function detect(string $head): ?string
    {
        if (strlen($head) >= 12 && substr($head, 4, 4) === 'ftyp' && in_array(substr($head, 8, 4), self::HEIF_BRANDS, true)) {
            return 'image/heic';
        }

        $mime = (new \finfo(FILEINFO_MIME_TYPE))->buffer($head) ?: null;

        foreach (self::TYPES as $types) {
            if (in_array($mime, $types, true)) {
                return $mime;
            }
        }

        return null;
    }

    /** هل محتوى هذا الملفّ المرفوع من القائمة، وPDF⇔pdf، والصورة بأيّ امتداد صورة؟ */
    public static function accepts(UploadedFile $file): bool
    {
        $ext = strtolower($file->getClientOriginalExtension());
        $path = $file->getRealPath();

        if (! isset(self::TYPES[$ext]) || ! $path || ! is_readable($path)) {
            return false;
        }

        $head = (string) file_get_contents($path, false, null, 0, 8192);
        $type = self::detect($head);

        if ($type === null) {
            return false;
        }

        // ‏PDF صارمٌ في الاتجاهين؛ والصورةُ تُقبل بأيّ امتدادِ صورةٍ مسموح (png يُحفظ باسم jpg كثيرًا)
        return ($ext === 'pdf') === ($type === 'application/pdf');
    }

    /** يقدّم ملفًّا مخزَّنًا بأمان — انظر وصفَ الصنف */
    public static function respond(string $disk, string $path, string $name): StreamedResponse
    {
        $stream = Storage::disk($disk)->readStream($path);
        $head = '';

        if (is_resource($stream)) {
            $head = (string) fread($stream, 8192);
            fclose($stream);
        }

        $type = self::detect($head);
        $inline = $type !== null && in_array($type, self::INLINE, true);

        return Storage::disk($disk)->response($path, $name, [
            'Content-Type' => $inline ? $type : 'application/octet-stream',
            'X-Content-Type-Options' => 'nosniff',
        ], $inline ? 'inline' : 'attachment');
    }
}
