<?php

/** C15 — تراكيبُ PHP التي يترجمها المولّد: كلُّ دالّةٍ تُشغَّل هنا وفي Node ويُقارن الناتج (c15/lang.mjs). دالّةٌ جديدة = فحصٌ جديد */

namespace App\C15Lang;

final class Lang
{
    private static array $memo = [];
    private static ?array $lazy = null;
    private static int $calls = 0;
    public array $bag = [];
    public int $n = 0;
    public ?Lang $next = null;

    private static function hit(int $v): int { self::$calls++; return $v; }
    private static function memo(string $k): array { return self::$memo[$k] ??= ['k' => $k, 'n' => self::hit(1)]; }
    private static function store(string $k, int $v): int { return self::$memo['x'][$k] = $v; }
    private static function defaults(int $a, string $b = 'b', ?array $c = null, int ...$rest): array { return [$a, $b, $c, $rest]; }

    public static function assignValue(): array { $a = []; $r = $a['k'] = 5; $s = $a['l']['m'] = 'v'; $o = new self; $p = $o->n = 7; $q = $o->bag['z'] = 9; return [$r, $s, $p, $q, $a, $o->bag, self::store('one', 3)]; }
    public static function assignOpValue(): array { $a = ['n' => 1, 's' => 'x']; $r = $a['n'] += 4; $s = $a['s'] .= 'y'; $t = $a['m'] ??= 8; $u = $a['m'] ??= 9; $o = new self; $v = $o->n += 2; $w = $o->bag['q'] ??= 3; return [$r, $s, $t, $u, $v, $w, $a, $o->bag]; }
    public static function chain(): array { $a = $b = $c = [1]; $b[] = 2; $x = $y['k'] = $z = 4; return [$a, $b, $c, $x, $y, $z]; }
    public static function memoised(): array { self::$calls = 0; $a = self::memo('p'); $b = self::memo('p'); return [$a, $b, self::$calls]; }
    public static function lazy(): array { self::$lazy ??= ['a' => 1]; self::$lazy['b'] = 2; $x = self::$lazy ??= []; return $x; }
    public static function copies(): array { $a = ['x' => [1, 2]]; $b = $a; $b['x'][] = 3; $f = function () use ($a) { $a['x'][] = 9; return $a; }; $c = $f(); return [$a, $b, $c]; }
    public static function references(): array { $a = [1]; $f = function () use (&$a) { $a[] = 'use'; }; $f(); foreach ($a as &$v) { $v = "[$v]"; } unset($v); $r = ['k' => []]; $p = &$r['k']; $p[] = 1; $p[] = 2; unset($p); return [$a, $r]; }
    public static function objects(): array { $o = new self; $p = $o; $p->n = 3; $q = clone $o; $q->n = 4; $o->next = $q; return [$o->n, $p->n, $q->n, $o->next?->n, $q->next?->n, $q->next?->next->n ?? 'none']; }
    public static function keys(): array { return ['1' => 'a', 1.7 => 'b', true => 'c', null => 'd', '01' => 'e', ' 1' => 'f', '-5' => 'g', 'z' => 'h'] + ['z' => 'no', 'y' => 'yes']; }
    public static function append(): array { $a = [5 => 'a']; $a[] = 'b'; $a['x'] = 'c'; $a[] = 'd'; unset($a[7]); $a[] = 'e'; $n = [-3 => 'm']; $n[] = 'n'; return [$a, $n]; }
    public static function spread(): array { $a = [1, 2]; $b = ['k' => 1, 'l' => 2]; return [[...$a, 3, ...$a], [...$b, 'k' => 9], self::defaults(1), self::defaults(...[1, 'z']), self::defaults(1, 'q', [2], 3, 4), self::defaults(c: ['n'], a: 2)]; }
    public static function truth(): array { return array_map(fn ($v) => (bool) $v, [0, 0.0, '0', '', '0.0', ' ', [], [0], null, 'false', -1, '00']); }
    public static function loose(): array { return ['0' == 'a', 0 == 'a', '1' == '01', '10' == '1e1', 100 == '1e2', null == false, [] == false, '0' == false, '' == null, 'abc' == 0, null == 0, '1' == ' 1', '1' == '1 ' , [1, 2] == [2 => 1], ['a' => 1, 'b' => 2] == ['b' => 2, 'a' => 1], ['a' => 1, 'b' => 2] === ['b' => 2, 'a' => 1]]; }
    public static function spaceship(): array { return [1 <=> 2, 'a' <=> 'b', '10' <=> '9', 'a10' <=> 'a9', [1, 2] <=> [1, 3], [1, 2, 3] <=> [9], null <=> 1, true <=> false, 1.5 <=> 1.5]; }
    public static function numbers(): array { return [7 / 2, 6 / 2, 7 % 3, -7 % 3, intdiv(-7, 2), 2 ** 10, 2 ** -1, 0.1 + 0.2, 1e3, (int) '12abc', (int) 3.99, (int) -3.99, (float) '1.5e3', '5' + '6.5', 10 % 3.9, 1.0, 100000000000000000000, round(2.5), round(-2.5), round(1.005, 2), floor(-1.5), 9.0 . '', 1.10 . '', 1e25 . '', 0.1 + 0.7]; }
    public static function strings(): array { $n = 3; $a = ['k' => 'v', 2 => 'two']; $o = new self; $o->n = 8; return ["a{$n}b $a[k] {$a['k']} $a[2] $o->n", 'a\n\'b', "x\ty\u{0639}\x41\$", substr('abcdef', -3, 2), 'abc'[-1], str_repeat('=', 3).PHP_EOL, <<<TXT
        نصٌّ {$n}
          مزاح
        TXT, (string) true, (string) false, (string) null, 1 . 2, -1 . '']; }
    public static function matches(): array { $f = fn ($x) => match (true) { $x === null => 'null', is_int($x) && $x > 5 => 'big', is_string($x), is_array($x) => 'sa', default => 'other' }; $g = fn ($x) => match ($x) { 1, 2 => 'low', '1' => 'string', default => 'none' }; $h = null; try { $h = match (99) { 1 => 'x' }; } catch (\UnhandledMatchError $e) { $h = 'unhandled'; } return [$f(null), $f(6), $f(5), $f('a'), $f([]), $g(1), $g('1'), $g(3), $h]; }
    public static function switches(): array { $o = []; foreach ([1, '1', 'a', 3, null] as $x) { switch ($x) { case 1: $o[] = 'one'; case 2: $o[] = 'fall'; break; case 'a': $o[] = 'a'; continue 2; default: $o[] = 'def'; } $o[] = 'end'; } return $o; }
    public static function loops(): array { $o = []; for ($i = 0, $j = 10; $i < $j; $i += 3, $j--) { if ($i === 3) { continue; } $o[] = "$i-$j"; } $k = 0; while (true) { foreach ([1, 2, 3] as $v) { if ($v === 2) { $k++; if ($k > 2) { break 2; } continue 2; } $o[] = $v; } } do { $k--; } while ($k > 0); foreach (['a' => [1, 2], 'b' => [3, 4]] as $key => [$x, $y]) { $o[] = "$key$x$y"; } $o[] = $key; return [$o, $k]; }
    public static function mutateWhileLooping(): array { $a = [1, 2, 3]; foreach ($a as $i => $v) { if ($v === 2) { $a[] = 4; unset($a[0]); } $a[$i] = $v * 10; } return $a; }
    public static function lists(): array { [$a, , $b] = [1, 2, 3]; ['x' => $x, 'y' => [$y, $z]] = ['x' => 1, 'y' => [2, 3]]; [$a, $b] = [$b, $a]; [, $m] = [1, null]; $t = []; [$t['q'], $t['w']] = [5, 6]; return [$a, $b, $x, $y, $z, $m, $t]; }
    public static function nulls(): array { $a = ['n' => null, 'z' => 0, 'd' => ['e' => 5]]; $o = null; return [$a['n'] ?? 'd1', $a['z'] ?? 'd2', $a['q']['w'] ?? 'd3', isset($a['n']), isset($a['z'], $a['d']['e']), isset($a['d']['x']), empty($a['z']), empty($a['q']), $a['z'] ?: 'elvis', $o?->bag['x'] ?? 'chain', array_key_exists('n', $a)]; }
    public static function tries(): array { $o = []; $f = function (int $k) use (&$o) { try { $o[] = "t$k"; if ($k === 1) { throw new \InvalidArgumentException('bad'); } if ($k === 2) { return 'ret'; } if ($k === 3) { throw new \RuntimeException('rt'); } return 'ok'; } catch (\InvalidArgumentException $e) { return 'caught '.$e->getMessage(); } finally { $o[] = "f$k"; } }; foreach ([0, 1, 2, 3] as $k) { try { $o[] = $f($k); } catch (\Throwable $e) { $o[] = $e->getMessage(); } } return $o; }
    public static function increments(): array { $i = 5; $a = [$i++, $i, ++$i, $i--, --$i]; $b = ['n' => 1]; $b['n']++; ++$b['n']; $c = $b['n']++; $o = new self; $d = $o->n++; $e = ++$o->n; return [$a, $b, $c, $d, $e, $o->n]; }
    public static function closures(): array { $n = 1; $f = fn ($x) => $x + $n; $n = 10; $g = function ($x) use ($n) { $n++; return $x + $n; }; $fs = []; foreach ([1, 2] as $i) { $fs[] = fn () => $i; $gs[] = function () use ($i) { return $i * 10; }; } $arr = [1]; $k = fn () => $arr; $arr[] = 2; return [$f(1), $g(1), $g(1), $fs[0](), $fs[1](), $gs[0](), $k(), $arr]; }
    private static function counter(): int { static $c = 0; return ++$c; }
    public static function statics(): array { return [self::counter(), self::counter()]; }
    public static function publicTwice(int $x): int { return $x * 2; }
    public static function sorts(): array { $a = ['b' => 2, 'a' => 2, 'c' => 1]; $b = $a; asort($a); ksort($b); $c = [10, '9', 'x', 1.5]; sort($c); $d = ['x10', 'x9', 'X1']; sort($d); $e = [3, 1, 2]; usort($e, fn ($p, $q) => $q <=> $p); $f = ['b' => 1, 'a' => 1]; uasort($f, fn ($p, $q) => $p <=> $q); return [$a, $b, $c, $d, $e, $f]; }
    public static function arrays(): array { $a = [3 => 'a', 5 => 'b', 'k' => 'c']; return [array_merge($a, [1]), $a + [3 => 'z', 9 => 'q'], array_values($a), array_slice($a, 1, 2), array_slice($a, 1, 2, true), array_filter([1, 0, null, 'x', '']), array_unique([1, '1', 2, 2.0, 'a', 'A']), array_combine(['x', 'y'], [1, 2]), array_fill_keys(['a', 'b'], 0), array_flip(['a', 'b']), array_reverse($a, true), array_reverse([1, 2, 'k' => 3]), array_search('1', [0, 1, '1']), in_array('abc', [0]), in_array(0, ['abc']), array_diff_key($a, ['k' => 1]), array_intersect_key($a, [3 => 0]), array_column([['i' => 1, 'v' => 'a'], ['i' => 2, 'v' => 'b']], 'v', 'i'), array_chunk([1, 2, 3], 2), array_sum([1, '2', 3.5]), range('a', 'd'), range(5, 1, 2), array_pad([1], 3, 0), compact('a')]; }
    public static function formats(): array { return [number_format(1234.5678, 3), number_format(-0.4), number_format(0.5), number_format(1234567.891, 2, ',', '.'), sprintf('%05.2f|%5s|%-5s|%03d|%x|%%|%s|%2$s', 3.14159, 'ab', 'cd', 7, 255, true), ucfirst('abc'), trim(" \u{00A0}x\t"), rtrim('1.500', '0'), nl2br("a\nb"), json_encode(['a' => 1.0, 'b' => 'ع/"<', 'c' => [], 'd' => null]), json_encode((object) []), implode(',', [true, false, null, 1.0]), strrev('abc'), str_pad('5', 3, '0', STR_PAD_LEFT), htmlspecialchars('<a href="x">\'&amp;</a>'), strcmp('a', 'b')]; }
    public static function precedence(): array { $a = true; $b = false; $c = $a && $b || $a; $d = $a and $b; return [$c, $d, ! $a instanceof self, -2 ** 2, 1 + 2 .'x', 'n: '.(1 + 2), true ? 'a' : (false ? 'b' : 'c'), 5 & 3 | 8, 1 << 3, 7 <=> 7.0, null ?? false ?: 'z', (int) '5' + 1, ! empty([1]) && isset($a)]; }
}
