<?php

namespace App\Console\Commands;

use App\Support\InstagramWebhooks;
use Illuminate\Console\Command;

/**
 * ‏‏يحذف الإشعاراتِ الخامَ القديمة — فيها تعليقاتُ الناس ورسائلُهم — وينسى من وصلته الردودُ القديمة.
 *
 * ولا تجديدَ رموز: رمزُ Unified Login لا ينتهي، وما سُحب يقوله أوّلُ نداءٍ (`InstagramLink::needsRelink`).
 * واسمُ الأمر باقٍ لأنّ الجدولة تناديه.
 */
class RefreshInstagramTokens extends Command
{
    protected $signature = 'instagram:refresh-tokens';

    protected $description = 'Prune old raw Instagram webhook events and forget old reply recipients';

    public function handle(): int
    {
        $pruned = InstagramWebhooks::prune();

        $forgotten = InstagramWebhooks::forgetOldRuns();

        $this->info("pruned={$pruned} forgotten={$forgotten}");

        return self::SUCCESS;
    }
}
