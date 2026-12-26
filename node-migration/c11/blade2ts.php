<?php
/*
 * C11 — محوّلُ قوالب المستندات من Blade إلى TypeScript.
 *   php c11/blade2ts.php [--check]      يكتب server/app/purchases/paper/views.ts
 * يترجم القالبَ بمترجم Blade الذي في Laravel نفسه، ثمّ يقرأ PHP الناتجةَ بـnikic/php-parser ويكتبها TypeScript عبارةً عبارة؛
 * فالمسافاتُ والأسطرُ كما يخرجها Laravel تمامًا. وما لا يعرفه من PHP يُسقط التوليد باسمه وموضعه (لا يُخمَّن).
 * لإضافة قالبٍ: اسمُه في VIEWS (وما يضمّه يُجلب وحدَه)، وما ينقص من دوالّ في paper/runtime.ts.
 */
require dirname(__DIR__).'/t4/boot.php';
use PhpParser\Node;
use PhpParser\Node\{Expr, Stmt, Scalar};
const VIEWS = ['documents.v1.purchase', 'documents.v1.supplier-invoice', 'documents.v1.grn'];

final class Ts
{
    public array $includes = [];
    private array $uses = [];
    public function __construct(private string $view) {}
    private function no(string $what, Node $n): never { throw new RuntimeException("{$this->view}: {$what} (سطر {$n->getStartLine()} في PHP المترجمة)"); }
    private static function str(string $s): string { return json_encode($s, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR); }
    private static function name(string $n): string { return preg_match('/^[A-Za-z_]\w*$/', $n) ? $n : throw new RuntimeException($n); }

    public function stmts(array $list): string { return implode("\n", array_filter(array_map($this->stmt(...), $list))); }
    private function stmt(Stmt $s): string
    {
        return match (true) {
            $s instanceof Stmt\InlineHTML => 'env.out('.self::str($s->value).')',
            $s instanceof Stmt\Echo_ => implode("\n", array_map(fn ($e) => 'env.out('.$this->text($e).')', $s->exprs)),
            $s instanceof Stmt\Expression => ';'.$this->expr($s->expr), // الفاصلةُ أوّلًا: سطرٌ يبدأ بقوسٍ لا يلتصق بما قبله
            $s instanceof Stmt\Nop => '',
            $s instanceof Stmt\Use_ => $this->useNames($s),
            $s instanceof Stmt\Return_ => 'return '.($s->expr ? $this->expr($s->expr) : 'null'),
            $s instanceof Stmt\If_ => $this->ifs($s),
            $s instanceof Stmt\Foreach_ => $this->loop($s),
            default => $this->no($s->getType(), $s),
        };
    }
    private function useNames(Stmt\Use_ $s): string { foreach ($s->uses as $u) { $this->uses[$u->getAlias()->toString()] = $u->name->toString(); } return ''; }
    private function ifs(Stmt\If_ $s): string
    {
        $out = "if ({$this->bool($s->cond)}) {\n{$this->stmts($s->stmts)}\n}";
        foreach ($s->elseifs as $e) { $out .= " else if ({$this->bool($e->cond)}) {\n{$this->stmts($e->stmts)}\n}"; }
        return $out.($s->else ? " else {\n{$this->stmts($s->else->stmts)}\n}" : '');
    }
    private function loop(Stmt\Foreach_ $s): string
    {
        $key = $s->keyVar ? $this->expr($s->keyVar).' = k; ' : '';
        return "for (const [k, item] of rt.entries({$this->expr($s->expr)})) {\n{$key}{$this->expr($s->valueVar)} = item\n{$this->stmts($s->stmts)}\n}";
    }
    /** تعبيرٌ في موضع شرط */
    private function bool(Expr $e): string
    {
        return match (true) {
            $e instanceof Expr\BinaryOp\Identical, $e instanceof Expr\BinaryOp\NotIdentical, $e instanceof Expr\BooleanNot, $e instanceof Expr\Cast\Bool_, $e instanceof Expr\Isset_, $e instanceof Expr\Empty_,
            $e instanceof Expr\BinaryOp\Greater, $e instanceof Expr\BinaryOp\Smaller, $e instanceof Expr\BinaryOp\BooleanAnd, $e instanceof Expr\BinaryOp\BooleanOr => $this->expr($e),
            default => "rt.bool({$this->expr($e)})",
        };
    }
    /** تعبيرٌ في موضع نصّ */
    private function text(Expr $e): string
    {
        $plain = $e instanceof Scalar\String_ || $e instanceof Expr\Cast\String_ || $e instanceof Expr\BinaryOp\Concat || ($e instanceof Expr\FuncCall && $e->name instanceof Node\Name && in_array($e->name->toString(), ['e', '__', 'trim', 'strip_tags', 'str_replace'], true));
        return $plain ? $this->expr($e) : "rt.str({$this->expr($e)})";
    }
    private function const(Expr $e): mixed
    {
        if ($e instanceof Expr\ClassConstFetch) { return constant($this->cls($e->class).'::'.$e->name->toString()); }
        if ($e instanceof Expr\ArrayDimFetch && $e->dim instanceof Scalar\String_) { return $this->const($e->var)[$e->dim->value]; }
        throw new LogicException;
    }
    private function cls(Node\Name $n): string { return $this->uses[$n->toString()] ?? ltrim($n->toString(), '\\'); }
    private function fn(array $params, string $body): string
    {
        $names = [];
        foreach ($params as $i => $p) { $names[] = "{$p->var->name}: a[{$i}]".($p->default ? " ?? {$this->expr($p->default)}" : ''); }
        return "((...a) => ((v) => {$body})({ ...v, ".implode(', ', $names).' }))';
    }
    private function args(array $args): string { return implode(', ', array_map(fn ($a) => ($a->unpack ? '...' : '').$this->expr($a->value), $args)); }
    private function arr(Expr\Array_ $e): string
    {
        $keyed = array_filter($e->items, fn ($i) => $i->key !== null);
        if (! $keyed) { return '['.implode(', ', array_map(fn ($i) => ($i->unpack ? '...' : '').$this->expr($i->value), $e->items)).']'; }
        return '{ '.implode(', ', array_map(fn ($i) => $i->key instanceof Scalar\String_ ? self::str($i->key->value).': '.$this->expr($i->value) : $this->no('مفتاحٌ محسوب في مصفوفة', $i), $e->items)).' }';
    }
    private function call(Expr\FuncCall $e): string
    {
        if (! $e->name instanceof Node\Name) { return $this->expr($e->name).'('.$this->args($e->args).')'; }
        $n = $e->name->toString();
        if ($n === 'get_defined_vars') { return 'v'; }
        if ($n === 'array_diff_key') { return 'v'; } // ما يمرّره ‎@include‎: متغيّراتُ القالب كلُّها
        if ($n === 'preg_match' && count($e->args) === 3) { return "({$this->expr($e->args[2]->value)} = rt.fn.preg_match({$this->args(array_slice($e->args, 0, 2))}))"; }
        return ($n === 'e' ? 'rt.e' : 'rt.fn.'.self::name($n)).'('.$this->args($e->args).')';
    }
    public function expr(Expr $e): string
    {
        $bin = fn (string $op, string $wrap = 'rt.num') => "({$wrap}({$this->expr($e->left)}) {$op} {$wrap}({$this->expr($e->right)}))";
        $op = $e instanceof Expr\BinaryOp ? $e->getOperatorSigil() : null;
        return match (true) {
            $e instanceof Scalar\String_ => self::str($e->value),
            $e instanceof Scalar\Int_, $e instanceof Scalar\Float_ => json_encode($e->value),
            $e instanceof Scalar\InterpolatedString => '('.implode(' + ', array_map(fn ($p) => $p instanceof Node\InterpolatedStringPart ? self::str($p->value) : $this->text($p), $e->parts)).')',
            $e instanceof Expr\ConstFetch => strtolower($e->name->toString()),
            $e instanceof Expr\Variable => 'v.'.self::name($e->name),
            $e instanceof Expr\Array_ => $this->arr($e),
            $e instanceof Expr\Assign && ($e->var instanceof Expr\Array_ || $e->var instanceof Expr\List_) => '['.implode(', ', array_map(fn ($i) => $this->expr($i->value), $e->var->items))."] = {$this->expr($e->expr)}",
            $e instanceof Expr\Assign && $e->var instanceof Expr\Variable => "{$this->expr($e->var)} = {$this->expr($e->expr)}",
            $e instanceof Expr\ClassConstFetch => json_encode($this->const($e), JSON_UNESCAPED_UNICODE),
            $e instanceof Expr\ArrayDimFetch && $this->isConst($e) => json_encode($this->const($e), JSON_UNESCAPED_UNICODE),
            $e instanceof Expr\ArrayDimFetch => "rt.at({$this->expr($e->var)}, {$this->expr($e->dim)})",
            $e instanceof Expr\Ternary && $e->if === null => "rt.or({$this->expr($e->cond)}, {$this->expr($e->else)})",
            $e instanceof Expr\Ternary => "({$this->bool($e->cond)} ? {$this->expr($e->if)} : {$this->expr($e->else)})",
            $e instanceof Expr\BooleanNot => "!{$this->bool($e->expr)}",
            $e instanceof Expr\Cast\String_ => "rt.str({$this->expr($e->expr)})",
            $e instanceof Expr\Cast\Bool_ => "rt.bool({$this->expr($e->expr)})",
            $e instanceof Expr\Cast\Int_ => "rt.int({$this->expr($e->expr)})",
            $e instanceof Expr\Cast\Double => "rt.num({$this->expr($e->expr)})",
            $e instanceof Expr\Isset_ => '('.implode(' && ', array_map(fn ($x) => "({$this->expr($x)} ?? null) !== null", $e->vars)).')',
            $e instanceof Expr\Empty_ => "!rt.bool({$this->expr($e->expr)})",
            $op === '.' => "({$this->text($e->left)} + {$this->text($e->right)})",
            $op === '??' => "({$this->expr($e->left)} ?? {$this->expr($e->right)})",
            $op === '===' || $op === '!==' => "({$this->expr($e->left)} {$op} {$this->expr($e->right)})",
            $op === '&&' || $op === '||' => "({$this->bool($e->left)} {$op} {$this->bool($e->right)})",
            in_array($op, ['+', '-', '*', '/', '<', '>', '<=', '>=', '%'], true) => $bin($op),
            $e instanceof Expr\ArrowFunction => $this->fn($e->params, "({$this->expr($e->expr)})"),
            $e instanceof Expr\Closure => $this->fn($e->params, "{\n{$this->stmts($e->stmts)}\n}"),
            $e instanceof Expr\FuncCall => $this->call($e),
            $e instanceof Expr\StaticCall => 'rt.'.class_basename($this->cls($e->class)).".{$e->name}({$this->args($e->args)})",
            $e instanceof Expr\MethodCall && $e->var instanceof Expr\Variable && $e->var->name === '__env' => $this->env($e),
            $e instanceof Expr\MethodCall => "{$this->expr($e->var)}.{$e->name}({$this->args($e->args)})",
            $e instanceof Expr\PropertyFetch && $e->name instanceof Node\Identifier => "{$this->expr($e->var)}.{$e->name}",
            default => $this->no($e->getType(), $e),
        };
    }
    private function isConst(Expr $e): bool { while ($e instanceof Expr\ArrayDimFetch) { if (! $e->dim instanceof Scalar\String_) { return false; } $e = $e->var; } return $e instanceof Expr\ClassConstFetch; }
    private function env(Expr\MethodCall $e): string
    {
        if ($e->name->toString() === 'make') { $e->args[0]->value instanceof Scalar\String_ || $this->no('اسمُ قالبٍ محسوب', $e); $this->includes[] = $e->args[0]->value->value; }
        return "env.{$e->name}({$this->args($e->args)})";
    }
}

$done = []; $queue = VIEWS;
$parser = (new PhpParser\ParserFactory)->createForNewestSupportedVersion();
while ($view = array_shift($queue)) {
    if (isset($done[$view])) { continue; }
    $php = app('blade.compiler')->compileString(file_get_contents(app('view')->getFinder()->find($view)));
    $ts = new Ts($view);
    $body = $ts->stmts($parser->parse($php));
    $done[$view] = "  ".json_encode($view).": (env, rt, v) => {\n{$body}\n},";
    array_push($queue, ...$ts->includes);
}
ksort($done);
$text = "// @ts-nocheck\n/* مولَّد من c11/blade2ts.php — لا يُحرَّر باليد */\n/* eslint-disable */\nexport const VIEWS = {\n".implode("\n", $done)."\n}\n";
$file = dirname(__DIR__).'/server/app/purchases/paper/views.ts';
if (in_array('--check', $argv, true)) { $ok = @file_get_contents($file) === $text; echo $ok ? "PASS views\n" : "FAIL views: paper/views.ts يخالف قوالب Laravel — أعد التوليد\n"; exit($ok ? 0 : 1); }
file_put_contents($file, $text); echo count($done).' قالبًا، '.strlen($text)." بايت: ".implode(' ', array_keys($done))."\n";
