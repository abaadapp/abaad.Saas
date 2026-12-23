<?php

namespace C1;

/** نظير lib/codec.mjs */
final class Codec
{
    public static function enc($v)
    {
        if (is_array($v)) {
            $o = [];
            foreach ($v as $k => $x) {
                $o[] = [self::enc($k), self::enc($x)];
            }

            return ['$a' => $o];
        }
        if (is_float($v)) {
            return ['$f' => is_nan($v) ? 'NaN' : (is_infinite($v) ? ($v > 0 ? 'INF' : '-INF') : ($v == 0 && fdiv(1, $v) === -INF ? '-0' : json_encode($v, JSON_PRESERVE_ZERO_FRACTION)))];
        }
        if (is_int($v) && abs($v) > 9007199254740991) {
            return ['$i' => (string) $v];
        }
        if (is_string($v) && ! mb_check_encoding($v, 'UTF-8')) {
            return ['$b' => base64_encode($v)];
        }
        if ($v instanceof \Symfony\Component\HttpFoundation\File\UploadedFile) {
            return ['$file' => ['name' => $v->getClientOriginalName()]];
        }

        return $v;
    }

    public static function dec($v, ?callable $file = null)
    {
        if (! is_array($v)) {
            return $v;
        }
        if (array_key_exists('$a', $v)) {
            $o = [];
            foreach ($v['$a'] as [$k, $x]) {
                $o[self::dec($k)] = self::dec($x, $file);
            }

            return $o;
        }
        if (isset($v['$f'])) {
            return match ($v['$f']) { 'Infinity', 'INF' => INF, '-Infinity', '-INF' => -INF, 'NaN' => NAN, default => (float) $v['$f'] };
        }
        if (isset($v['$i'])) {
            return (int) $v['$i'];
        }
        if (isset($v['$b'])) {
            return base64_decode($v['$b']);
        }
        if (isset($v['$file'])) {
            return $file($v['$file']);
        }
        throw new \RuntimeException('codec '.json_encode($v));
    }
}
