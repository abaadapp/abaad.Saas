<?php

namespace App\Exceptions;

use RuntimeException;

/**
 * بوتيكٌ له سجلٌّ ماليّ لا يُحذف — والرسالةُ تقول لماذا (`App\Support\BoutiqueHistory`).
 *
 * صنفٌ خاصٌّ لا `RuntimeException` كما في `SettlementRefused`: من يلتقطه يلتقط
 * هذا الرفض وحده، ولا يبتلع معه خطأَ قاعدةٍ يرث `RuntimeException`.
 */
class BoutiqueKeepsItsHistory extends RuntimeException {}
