<?php

namespace App\Rules;

use App\Support\SafeAttachment;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Http\UploadedFile;

/**
 * مرفقٌ نوعُه من محتواه يوافق امتدادَ اسمه — انظر `SafeAttachment`.
 * تُضاف إلى `extensions:` ولا تحلّ محلّها.
 */
class RealAttachment implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if ($value instanceof UploadedFile && ! SafeAttachment::accepts($value)) {
            $fail(__('محتوى الملفّ لا يطابق صيغته — ارفع صورةً أو PDF حقيقيًّا (JPG، PNG، PDF، WEBP، HEIC).'));
        }
    }
}
