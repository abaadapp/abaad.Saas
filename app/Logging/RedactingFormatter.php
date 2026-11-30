<?php

namespace App\Logging;

use Monolog\Formatter\FormatterInterface;
use Monolog\LogRecord;

/**
 * ‏‏المُنسِّقُ الأصليّ كما هو، ثمّ المحو — فلا يتغيّر شكلُ السطر ولا حقولُه.
 */
class RedactingFormatter implements FormatterInterface
{
    public function __construct(private FormatterInterface $inner, private array $secrets) {}

    public function format(LogRecord $record)
    {
        return $this->clean($this->inner->format($record));
    }

    public function formatBatch(array $records)
    {
        return $this->clean($this->inner->formatBatch($records));
    }

    private function clean(mixed $out): mixed
    {
        if (is_string($out)) {
            return RedactSecretsInLogs::redact($out, $this->secrets);
        }
        if (is_array($out)) {
            return array_map(fn ($v) => $this->clean($v), $out);
        }

        return $out;
    }
}
