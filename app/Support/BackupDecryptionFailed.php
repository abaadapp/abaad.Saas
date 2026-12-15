<?php

namespace App\Support;

/** نسخةٌ مشفَّرةٌ تعذّر فكُّها: مفتاحٌ مفقود، أو غير صالح، أو ملفٌّ مُبدَّل */
class BackupDecryptionFailed extends \RuntimeException {}
