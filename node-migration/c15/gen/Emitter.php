<?php

/**
 * C15 — مترجم PHP → TypeScript للجزء الذي تكتبه أوراقُ أبعاد (قوالبُ Blade وبُناةُ بياناتها). ليس مترجمًا عامًّا:
 * ما لا يعرفه يرمي خطأً باسم الملفّ والسطر ولا يخمّن. القواعدُ في docs/PDF-CUTOVER.md §«كيف وُلدت القوالب».
 */
use PhpParser\Node;
use PhpParser\Node\Expr;
use PhpParser\Node\Scalar;
use PhpParser\Node\Stmt;

final class Scope
{
    /** متغيّراتٌ تُعلَن أعلى الدالّة */ public array $vars = [];
    public array $params = [];
    public bool $await = false;
    public int $tmp = 0;
    public array $mutated = [];
    public array $captured = [];
    public array $statics = [];
    public function __construct(public bool $view = false, public ?Scope $parent = null) {}
}

final class Emitter
{
    public Scope $s;
    public string $class = '';
    public ?string $parentClass = null;
    public string $where = '';
    /** ما يُستورد في هذا الملفّ: الاسمُ المحلّيّ ← الصنف */
    public array $imports = [];
    public array $loop = [];
    private int $label = 0;

    public function __construct(public Program $p) {}

    public function fail(string $m, ?Node $n = null): never
    {
        throw new RuntimeException("{$this->where}".($n ? ':'.$n->getStartLine() : '').": $m");
    }

    public static function js(string $s): string
    {
        return str_replace(["\u{2028}", "\u{2029}"], ['\u2028', '\u2029'], json_encode($s, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR));
    }

    // ── الأصناف
    public function cls(Node\Name|string $n): string
    {
        $name = $n instanceof Node\Name ? $n->toString() : $n;
        if (strtolower($name) === 'static' && $this->p->extended($this->class)) { return 'this'; } // صنفٌ له فرع: ‎static::‎ الفرعُ المنادى لا هذا
        if (in_array(strtolower($name), ['self', 'static'], true)) { return $this->local($this->class); }
        if (strtolower($name) === 'parent') { return $this->local($this->parentClass ?? $this->fail('parent?')); }
        return $this->local($name);
    }

    public function fqcn(Node\Name|string $n): string
    {
        $name = $n instanceof Node\Name ? $n->toString() : $n;
        return in_array(strtolower($name), ['self', 'static'], true) ? $this->class : (strtolower($name) === 'parent' ? $this->parentClass : ltrim($name, '\\'));
    }

    private function local(string $fqcn): string
    {
        $fqcn = ltrim($fqcn, '\\');
        $l = $this->p->localName($fqcn, $this->where);
        $this->imports[$l] = $fqcn;
        return $l;
    }

    // ── المتغيّرات
    public function v(string $name): string
    {
        if ($name === 'this') { return $this->s->view ? 'env' : 'this'; }
        for ($s = $this->s; $s; $s = $s->parent) {
            if (isset($s->params[$name])) { return '$'.$name; }
            if ($s->view) { return $name === '__env' ? 'env' : 'v.'.$name; }
            if (isset($s->vars[$name])) { return '$'.$name; }
        }
        return '$'.$name; // غيرُ معرَّف: يُعلَن عند الإسناد
    }

    private function declare(string $name): void
    {
        for ($s = $this->s; $s; $s = $s->parent) {
            if (isset($s->params[$name]) || isset($s->vars[$name])) { return; }
            if ($s->view) { return; }
        }
        $this->s->vars[$name] = true;
    }

    private function tmp(): string
    {
        $s = $this->s; $n = '_t'.(++$s->tmp).($s->parent ? 'c'.$this->depth() : '');
        $s->vars["\0$n"] = $n;
        return $n;
    }

    private function depth(): int { $d = 0; for ($s = $this->s; $s->parent; $s = $s->parent) { $d++; } return $d; }

    public function await(string $e): string { $this->s->await = true; return "(await $e)"; }

    /** هل يُكتب على هذا المتغيّر كمصفوفة في الدالّة نفسها؟ عندها يُنسخ عند الإسناد (مصفوفاتُ PHP قيمٌ لا مراجع) */
    private function isMutated(?Node $n): bool
    {
        if (! $n instanceof Expr\Variable || ! is_string($n->name)) { return false; }
        for ($s = $this->s; $s; $s = $s->parent) { if (isset($s->mutated[$n->name])) { return true; } }
        return false;
    }

    private function fresh(Expr $e): bool
    {
        return $e instanceof Expr\Array_ || $e instanceof Scalar || $e instanceof Expr\Cast\String_ || $e instanceof Expr\Cast\Int_ || $e instanceof Expr\Cast\Double || $e instanceof Expr\Cast\Bool_
            || $e instanceof Expr\BinaryOp\Concat || $e instanceof Expr\ConstFetch || $e instanceof Expr\Closure || $e instanceof Expr\ArrowFunction || $e instanceof Expr\New_;
    }

    public function copy(Expr $e, bool $need): string { $x = $this->e($e); return $need && ! $this->fresh($e) ? "R.cp($x)" : $x; }

    // ── النوعُ الظاهر من العبارة نفسها (يخفّف الأغلفة، ولا يُخمَّن)
    private function type(Expr $e): string
    {
        return match (true) {
            $e instanceof Scalar\String_, $e instanceof Scalar\InterpolatedString, $e instanceof Expr\Cast\String_, $e instanceof Expr\BinaryOp\Concat => 's',
            $e instanceof Scalar\Int_, $e instanceof Scalar\Float_, $e instanceof Expr\Cast\Int_, $e instanceof Expr\Cast\Double, $e instanceof Expr\BinaryOp\Minus, $e instanceof Expr\BinaryOp\Mul, $e instanceof Expr\BinaryOp\Div, $e instanceof Expr\BinaryOp\Mod, $e instanceof Expr\UnaryMinus => 'n',
            $e instanceof Expr\BinaryOp\Plus => $this->type($e->left) === 'n' && $this->type($e->right) === 'n' ? 'n' : '?',
            $e instanceof Expr\BooleanNot, $e instanceof Expr\BinaryOp\BooleanAnd, $e instanceof Expr\BinaryOp\BooleanOr, $e instanceof Expr\BinaryOp\LogicalAnd, $e instanceof Expr\BinaryOp\LogicalOr, $e instanceof Expr\BinaryOp\Identical, $e instanceof Expr\BinaryOp\NotIdentical, $e instanceof Expr\BinaryOp\Equal, $e instanceof Expr\BinaryOp\NotEqual, $e instanceof Expr\BinaryOp\Smaller, $e instanceof Expr\BinaryOp\SmallerOrEqual, $e instanceof Expr\BinaryOp\Greater, $e instanceof Expr\BinaryOp\GreaterOrEqual, $e instanceof Expr\Isset_, $e instanceof Expr\Empty_, $e instanceof Expr\Instanceof_, $e instanceof Expr\Cast\Bool_ => 'b',
            $e instanceof Expr\FuncCall && $e->name instanceof Node\Name => match (strtolower($e->name->getLast())) {
                'count', 'round', 'floor', 'ceil', 'strlen', 'mb_strlen', 'abs', 'intdiv' => 'n',
                'trim', 'implode', 'number_format', 'rtrim', 'ltrim', 'e', 'str_replace_', 'mb_substr', 'substr', 'strip_tags' => 's',
                'in_array', 'is_array', 'is_string', 'is_numeric', 'filled', 'blank', 'str_contains', 'str_starts_with', 'str_ends_with', 'array_key_exists', 'method_exists' => 'b', default => '?',
            },
            default => '?',
        };
    }

    public function S(Expr $e): string { $x = $this->e($e); return $this->type($e) === 's' ? $x : "R.s($x)"; }
    public function N(Expr $e): string { $x = $this->e($e); return $this->type($e) === 'n' ? $x : "R.num($x)"; }
    public function T(Expr $e): string { $x = $this->e($e); return $this->type($e) === 'b' ? $x : "R.t($x)"; }

    /** شرطُ فرعٍ: في نسخة الطفرات يُلفّ برقمٍ يقلبه المشغِّل */
    public function C(Expr $e): string { return $this->p->cond($this->T($e), $this->where, $e->getStartLine()); }

    private function prec(string $x): string { return '('.$x.')'; }

    // ── العبارات
    public function e(Expr $e): string
    {
        switch (true) {
            case $e instanceof Scalar\String_: return self::js($e->value);
            case $e instanceof Scalar\Int_: return (string) $e->value;
            case $e instanceof Scalar\Float_: return is_infinite($e->value) ? 'Infinity' : json_encode($e->value);
            case $e instanceof Scalar\InterpolatedString:
                return '('.implode(' + ', array_merge(['""'], array_map(fn ($p) => $p instanceof Node\InterpolatedStringPart ? self::js($p->value) : $this->S($p), $e->parts))).')';
            case $e instanceof Scalar\MagicConst\Class_: return self::js($this->class);
            case $e instanceof Expr\Variable:
                if (! is_string($e->name)) { $this->fail('variable variable', $e); }
                return $this->v($e->name);
            case $e instanceof Expr\ConstFetch:
                $n = strtolower($e->name->toString());
                return match ($n) { 'true' => 'true', 'false' => 'false', 'null' => 'null', default => $this->p->phpConst($e->name->getLast()) ?? $this->fail('const '.$e->name, $e) };
            case $e instanceof Expr\ClassConstFetch: return $this->classConst($e);
            case $e instanceof Expr\Array_: return $this->arr($e);
            case $e instanceof Expr\BinaryOp: return $this->bin($e);
            case $e instanceof Expr\BooleanNot: return '!'.$this->T($e->expr);
            case $e instanceof Expr\UnaryMinus: return '(-'.$this->N($e->expr).')';
            case $e instanceof Expr\UnaryPlus: return $this->N($e->expr);
            case $e instanceof Expr\Cast\String_: return $this->S($e->expr);
            case $e instanceof Expr\Cast\Int_: return 'R.int('.$this->e($e->expr).')';
            case $e instanceof Expr\Cast\Double: return 'R.num('.$this->e($e->expr).')';
            case $e instanceof Expr\Cast\Bool_: return $this->T($e->expr);
            case $e instanceof Expr\Cast\Array_: return 'R.arr('.$this->e($e->expr).')';
            case $e instanceof Expr\Cast\Object_: return 'R.obj('.$this->e($e->expr).')';
            case $e instanceof Expr\Ternary:
                if ($e->if === null) { $t = $this->tmp(); return '('.$this->p->cond("R.t($t = ".$this->e($e->cond).')', $this->where, $e->getStartLine())." ? $t : ".$this->e($e->else).')'; }
                return '('.$this->C($e->cond).' ? '.$this->e($e->if).' : '.$this->e($e->else).')';
            case $e instanceof Expr\Match_: return $this->match($e);
            case $e instanceof Expr\Isset_:
                return '('.implode(' && ', array_map(fn ($x) => $this->e($x).' != null', $e->vars)).')';
            case $e instanceof Expr\Empty_: return '!'.$this->T($e->expr);
            case $e instanceof Expr\Assign: return $this->valued($e->var) ? '('.$this->assign($e->var, $e->expr).')' : $this->assigned1($e->var, $this->copy($e->expr, true));
            case $e instanceof Expr\AssignRef: // ‎$at = &$out[$k]‎: المصفوفةُ الداخليّةُ نفسُها تُكتب في مكانها
                if (! $e->var instanceof Expr\Variable || ! $e->expr instanceof Expr\ArrayDimFetch || ! $e->expr->var instanceof Expr\Variable || $e->expr->dim === null) { $this->fail('assign by ref', $e); }
                $this->declare($e->var->name); return '('.$this->v($e->var->name).' = R.ref('.$this->v($e->expr->var->name).', '.$this->e($e->expr->dim).'))';
            case $e instanceof Expr\AssignOp: return '('.$this->assignOp($e, true).')';
            case $e instanceof Expr\PreInc: case $e instanceof Expr\PostInc: case $e instanceof Expr\PreDec: case $e instanceof Expr\PostDec:
                $d = $e instanceof Expr\PreInc || $e instanceof Expr\PostInc ? 1 : -1;
                if ($e->var instanceof Expr\Variable) { $x = $this->v($e->var->name); return $e instanceof Expr\PreInc || $e instanceof Expr\PreDec ? "($x = R.num($x) + $d)" : "(($x = R.num($x) + $d) - $d)"; }
                // ‎$c = $a['n']++‎: قيمتُه الرقمُ قبل الزيادة، لا المصفوفة
                $x = $this->assigned1($e->var, 'R.num('.$this->e($e->var).") + $d");

                return $e instanceof Expr\PreInc || $e instanceof Expr\PreDec ? $x : "($x - $d)";
            case $e instanceof Expr\ArrayDimFetch:
                if ($e->dim === null) { $this->fail('[] read', $e); }
                return 'R.at('.$this->e($e->var).', '.$this->e($e->dim).')';
            case $e instanceof Expr\PropertyFetch: case $e instanceof Expr\NullsafePropertyFetch: return $this->prop($e);
            case $e instanceof Expr\StaticPropertyFetch: return $this->cls($e->class).'.'.$this->p->staticProp($this->fqcn($e->class), $e->name->toString());
            case $e instanceof Expr\MethodCall: case $e instanceof Expr\NullsafeMethodCall: return $this->method($e);
            case $e instanceof Expr\StaticCall: return $this->staticCall($e);
            case $e instanceof Expr\FuncCall: return $this->func($e);
            case $e instanceof Expr\New_: return $this->newObj($e);
            case $e instanceof Expr\Instanceof_: return 'R.isA('.$this->e($e->expr).', '.($e->class instanceof Node\Name ? self::js($this->fqcn($e->class)) : $this->e($e->class)).')';
            case $e instanceof Expr\Closure: case $e instanceof Expr\ArrowFunction: return $this->closure($e)[0];
            case $e instanceof Expr\Throw_: return 'R.raise('.$this->e($e->expr).')';
            case $e instanceof Expr\Clone_: return 'R.clone('.$this->e($e->expr).')';
            case $e instanceof Expr\ErrorSuppress: return $this->e($e->expr);
            case $e instanceof Expr\Print_: return 'env.w('.$this->S($e->expr).')';
            case $e instanceof Expr\Exit_: $this->fail('exit', $e);
        }
        $this->fail(get_class($e), $e);
    }

    private function classConst(Expr\ClassConstFetch $e): string
    {
        $name = $e->name->toString();
        if ($name === 'class') { if ($e->class instanceof Node\Name && $this->p->isApp($f = $this->fqcn($e->class)) && class_exists($f) && ($this->p->isModel($f) || str_contains($f, 'Controller'))) { $this->p->instantiated[$f] = true; $this->p->localName($f, $this->where); } return $e->class instanceof Node\Name ? self::js($this->fqcn($e->class)) : 'R.cls('.$this->e($e->class).')'; }
        if (! $e->class instanceof Node\Name) { $this->fail('dynamic class const', $e); }
        $this->p->useConst($this->fqcn($e->class), $name);
        return $this->cls($e->class).'.'.$name;
    }

    private function arr(Expr\Array_ $e): string
    {
        $plain = true;
        foreach ($e->items as $i) { if ($i->key !== null || $i->unpack || $i->byRef) { $plain = false; } }
        if ($plain) { return 'R.l('.implode(', ', array_map(fn ($i) => $this->copy($i->value, $this->isMutated($i->value)), $e->items)).')'; }
        $out = [];
        foreach ($e->items as $i) {
            if ($i->byRef) { $this->fail('array by ref', $i); }
            if ($i->unpack) { $out[] = 'R.spread('.$this->e($i->value).')'; continue; }
            if ($i->key instanceof Scalar\String_ && ($i->value instanceof Expr\Closure || $i->value instanceof Expr\ArrowFunction) ) { [$x, $a] = $this->closure($i->value); if ($a) { $this->p->asyncVars[$i->key->value] = true; } }
            else { $x = $this->copy($i->value, $this->isMutated($i->value)); }
            $out[] = '['.($i->key === null ? 'R.NEXT' : $this->e($i->key)).', '.$x.']';
        }
        return 'R.m('.implode(', ', $out).')';
    }

    private function bin(Expr\BinaryOp $e): string
    {
        $l = $e->left; $r = $e->right;
        $lit = fn (Expr $x) => $x instanceof Scalar\String_ || $x instanceof Scalar\Int_ || ($x instanceof Expr\ConstFetch && in_array(strtolower($x->name->toString()), ['true', 'false'], true));
        $null = fn (Expr $x) => $x instanceof Expr\ConstFetch && strtolower($x->name->toString()) === 'null';
        $num = $this->type($l) === 'n' && $this->type($r) === 'n';
        switch (true) {
            case $e instanceof Expr\BinaryOp\Concat: return '('.$this->S($l).' + '.$this->S($r).')';
            case $e instanceof Expr\BinaryOp\Plus: return $num ? '('.$this->e($l).' + '.$this->e($r).')' : 'R.add('.$this->e($l).', '.$this->e($r).')';
            case $e instanceof Expr\BinaryOp\Minus: return '('.$this->N($l).' - '.$this->N($r).')';
            case $e instanceof Expr\BinaryOp\Mul: return '('.$this->N($l).' * '.$this->N($r).')';
            case $e instanceof Expr\BinaryOp\Div: return 'R.div('.$this->N($l).', '.$this->N($r).')';
            case $e instanceof Expr\BinaryOp\Mod: return '(R.int('.$this->e($l).') % R.int('.$this->e($r).'))';
            case $e instanceof Expr\BinaryOp\Pow: return '('.$this->N($l).' ** '.$this->N($r).')';
            case $e instanceof Expr\BinaryOp\BitwiseAnd: return '(R.int('.$this->e($l).') & R.int('.$this->e($r).'))';
            case $e instanceof Expr\BinaryOp\BitwiseOr: return '(R.int('.$this->e($l).') | R.int('.$this->e($r).'))';
            case $e instanceof Expr\BinaryOp\ShiftRight: return '(R.int('.$this->e($l).') >> R.int('.$this->e($r).'))';
            case $e instanceof Expr\BinaryOp\ShiftLeft: return '(R.int('.$this->e($l).') << R.int('.$this->e($r).'))';
            case $e instanceof Expr\BinaryOp\BooleanAnd: case $e instanceof Expr\BinaryOp\LogicalAnd: return '('.$this->T($l).' && '.$this->T($r).')';
            case $e instanceof Expr\BinaryOp\BooleanOr: case $e instanceof Expr\BinaryOp\LogicalOr: return '('.$this->T($l).' || '.$this->T($r).')';
            case $e instanceof Expr\BinaryOp\Coalesce: return '('.$this->e($l).' ?? '.$this->e($r).')';
            case $e instanceof Expr\BinaryOp\Identical: case $e instanceof Expr\BinaryOp\NotIdentical:
                $not = $e instanceof Expr\BinaryOp\NotIdentical;
                if ($null($r)) { return '('.$this->e($l).($not ? ' != ' : ' == ').'null)'; }
                if ($null($l)) { return '('.$this->e($r).($not ? ' != ' : ' == ').'null)'; }
                if ($lit($l) || $lit($r)) { return '('.$this->e($l).($not ? ' !== ' : ' === ').$this->e($r).')'; }
                return ($not ? '!' : '').'R.same('.$this->e($l).', '.$this->e($r).')';
            case $e instanceof Expr\BinaryOp\Equal: return 'R.eq('.$this->e($l).', '.$this->e($r).')';
            case $e instanceof Expr\BinaryOp\NotEqual: return '!R.eq('.$this->e($l).', '.$this->e($r).')';
            case $e instanceof Expr\BinaryOp\Spaceship: return 'R.cmp('.$this->e($l).', '.$this->e($r).')';
        }
        foreach ([Expr\BinaryOp\SmallerOrEqual::class => '<=', Expr\BinaryOp\GreaterOrEqual::class => '>=', Expr\BinaryOp\Smaller::class => '<', Expr\BinaryOp\Greater::class => '>'] as $c => $op) {
            if ($e instanceof $c) { return $num ? '('.$this->e($l)." $op ".$this->e($r).')' : '(R.cmp('.$this->e($l).', '.$this->e($r).") $op 0)"; }
        }
        $this->fail(get_class($e), $e);
    }

    private function match(Expr\Match_ $e): string
    {
        $isTrue = $e->cond instanceof Expr\ConstFetch && strtolower($e->cond->name->toString()) === 'true';
        $t = $isTrue ? null : $this->tmp();
        $out = ''; $default = 'R.unmatched()';
        foreach ($e->arms as $arm) {
            if ($arm->conds === null) { $default = $this->e($arm->body); continue; }
            $c = implode(' || ', array_map(fn ($x) => $isTrue ? $this->T($x) : ($x instanceof Scalar\String_ || $x instanceof Scalar\Int_ ? "$t === ".$this->e($x) : "R.same($t, ".$this->e($x).')'), $arm->conds));
            $out .= $this->p->cond("($c)", $this->where, $arm->getStartLine()).' ? '.$this->e($arm->body).' : ';
        }
        return $isTrue ? "($out$default)" : "($t = ".$this->e($e->cond).", $out$default)";
    }

    // ── الإسناد
    private function assign(Expr $var, Expr $rhs): string
    {
        if ($var instanceof Expr\List_ || $var instanceof Expr\Array_) { $t = $this->tmp(); return "($t = ".$this->e($rhs).', '.implode(', ', $this->destructure($var, $t)).", $t)"; }
        if ($var instanceof Expr\Variable && ($rhs instanceof Expr\Closure || $rhs instanceof Expr\ArrowFunction)) {
            $this->declare($var->name);
            [$x, $async] = $this->closure($rhs);
            if ($async) { $this->p->asyncVars[$var->name] = true; }
            return $this->v($var->name).' = '.$x;
        }
        return $this->write($var, $this->copy($rhs, $this->isMutated($rhs) || $this->isMutated($var) || ($var instanceof Expr\ArrayDimFetch) || $rhs instanceof Expr\Assign));
    }

    /** أتساوي كتابةُ الهدف في JS قيمةَ ما كُتب؟ ‎`return $a[$k] = $v`‎ قيمتُه ‎$v‎، وR.put يعيد المصفوفةَ كلَّها */
    private function valued(Expr $var): bool { return ! ($var instanceof Expr\ArrayDimFetch || $var instanceof Expr\PropertyFetch); }
    private function assigned1(Expr $var, string $x): string { $t = $this->tmp(); return "($t = $x, ".$this->write($var, $t).", $t)"; }

    private function destructure(Expr $list, string $from): array
    {
        $out = []; $i = 0;
        foreach ($list->items as $it) {
            if ($it === null) { $i++; continue; }
            $k = $it->key ? $this->e($it->key) : (string) $i++;
            if ($it->value instanceof Expr\List_ || $it->value instanceof Expr\Array_) { $t = $this->tmp(); $out[] = "$t = R.at($from, $k)"; array_push($out, ...$this->destructure($it->value, $t)); }
            else { $out[] = $this->write($it->value, "R.at($from, $k)"); }
        }
        return $out;
    }

    /** كتابةٌ على هدفٍ: متغيّر، أو مفتاحٌ (ولو متداخل)، أو خاصّيّة */
    public function write(Expr $var, string $x): string
    {
        if ($var instanceof Expr\Variable) { $this->declare($var->name); return $this->v($var->name).' = '.$x; }
        if ($var instanceof Expr\ArrayDimFetch) {
            $keys = []; $n = $var;
            while ($n instanceof Expr\ArrayDimFetch) { array_unshift($keys, $n->dim === null ? 'R.NEXT' : $this->e($n->dim)); $n = $n->var; }
            if ($n instanceof Expr\Variable) { $this->declare($n->name); $b = $this->v($n->name); return "$b = R.put($b, [".implode(', ', $keys)."], $x)"; }
            if ($n instanceof Expr\StaticPropertyFetch) { $b = $this->e($n); return "$b = R.put($b, [".implode(', ', $keys)."], $x)"; }
            if ($n instanceof Expr\PropertyFetch) { return $this->write($n, 'R.put(R.cp('.$this->e($n).'), ['.implode(', ', $keys)."], $x)"); }
            $this->fail('dim write base '.get_class($n), $var);
        }
        if ($var instanceof Expr\PropertyFetch) { return 'R.setProp('.$this->e($var->var).', '.($var->name instanceof Node\Identifier ? self::js($var->name->toString()) : $this->e($var->name)).", $x)"; }
        if ($var instanceof Expr\StaticPropertyFetch) { return $this->e($var).' = '.$x; }
        $this->fail('write '.get_class($var), $var);
    }

    private function assignOp(Expr\AssignOp $e, bool $used = false): string
    {
        $cur = $this->e($e->var);
        if ($e instanceof Expr\AssignOp\Coalesce) {
            if ($e->var instanceof Expr\Variable) { $this->declare($e->var->name); return $this->v($e->var->name).' ??= '.$this->e($e->expr); }
            $t = $this->tmp();
            return "($cur ?? ($t = ".$this->e($e->expr).', '.$this->write($e->var, $t).", $t))";
        }
        $op = match (true) {
            $e instanceof Expr\AssignOp\Concat => "R.s($cur) + ".$this->S($e->expr),
            $e instanceof Expr\AssignOp\Plus => "R.add($cur, ".$this->e($e->expr).')',
            $e instanceof Expr\AssignOp\Minus => "R.num($cur) - ".$this->N($e->expr),
            $e instanceof Expr\AssignOp\Mul => "R.num($cur) * ".$this->N($e->expr),
            $e instanceof Expr\AssignOp\Div => "R.div(R.num($cur), ".$this->N($e->expr).')',
            $e instanceof Expr\AssignOp\Mod => "R.int($cur) % R.int(".$this->e($e->expr).')',
            $e instanceof Expr\AssignOp\BitwiseXor => "R.int($cur) ^ R.int(".$this->e($e->expr).')',
            $e instanceof Expr\AssignOp\BitwiseOr => "R.int($cur) | R.int(".$this->e($e->expr).')',
            default => $this->fail(get_class($e), $e),
        };
        return $used && ! $this->valued($e->var) ? $this->assigned1($e->var, $op) : $this->write($e->var, $op);
    }

    // ── الخصائص والدوالّ
    private function prop(Expr\PropertyFetch|Expr\NullsafePropertyFetch $e): string
    {
        if (! $e->name instanceof Node\Identifier) { return $this->await('R.propd('.$this->e($e->var).', '.$this->e($e->name).')'); }
        $n = $e->name->toString();
        if ($e->var instanceof Expr\Variable && $e->var->name === 'this' && ! $this->s->view && $this->p->declaredProp($this->class, $n)) { return 'this.'.$this->p->propName($this->class, $n); }
        $this->p->useName($n);
        $x = 'R.prop('.$this->e($e->var).', '.self::js($n).')';
        return $this->p->asyncProp($n) ? $this->await($x) : $x;
    }

    /** أسماءُ العلاقات في ‎with('a.b')‎ وأخواتها تُدخل دوالَّها */
    private const REL = ['with', 'load', 'loadMissing', 'whereHas', 'orWhereHas', 'whereDoesntHave', 'withCount', 'withSum', 'has', 'doesntHave', 'loadCount', 'relationLoaded', 'withMax'];

    private function relNames(string $m, array $args): void
    {
        if (! in_array($m, self::REL, true)) { return; }
        $take = function ($v) use (&$take) {
            if ($v instanceof Scalar\String_) { foreach (explode('.', preg_replace('/(:| as ).*/', '', $v->value)) as $p) { if ($p !== '') { $this->p->useName($p); } } }
            if ($v instanceof Expr\Array_) { foreach ($v->items as $i) { $take($i->key ?? $i->value); } }
        };
        foreach ($args as $a) { if ($a instanceof Node\Arg) { $take($a->value); } }
    }

    /** وسائطُ النداء: المسمّاةُ تُرتَّب على توقيع الدالّة */
    public function args(array $args, ?array $sig = null, bool &$async = false): string
    {
        $out = []; $named = [];
        foreach ($args as $a) {
            if ($a instanceof Node\VariadicPlaceholder) { $this->fail('first-class callable', $a); }
            $val = $a->value;
            if ($val instanceof Expr\Closure || $val instanceof Expr\ArrowFunction) { [$x, $as] = $this->closure($val); $async = $async || $as; }
            else { $x = $this->copy($val, $this->isMutated($val)); if ($val instanceof Expr\Variable && is_string($val->name) && isset($this->p->asyncVars[$val->name])) { $async = true; } }
            if ($a->unpack) { $out[] = '...R.vals('.$x.')'; } elseif ($a->name) { $named[$a->name->toString()] = $x; } else { $out[] = $x; }
        }
        if ($named) {
            if ($sig === null) { return implode(', ', array_merge($out, ['R.named('.implode(', ', array_map(fn ($k) => '['.self::js($k).', '.$named[$k].']', array_keys($named))).')'])); }
            for ($i = count($out); $named; $i++) { if (! isset($sig[$i])) { $this->fail('named arg '.implode(',', array_keys($named))); } $out[] = $named[$sig[$i]] ?? 'undefined'; unset($named[$sig[$i]]); }
        }
        return implode(', ', $out);
    }

    private function method(Expr\MethodCall|Expr\NullsafeMethodCall $e): string
    {
        $ns = $e instanceof Expr\NullsafeMethodCall;
        for ($b = $e->var; $b instanceof Expr\MethodCall || $b instanceof Expr\PropertyFetch || $b instanceof Expr\ArrayDimFetch || $b instanceof Expr\NullsafeMethodCall || $b instanceof Expr\NullsafePropertyFetch; $b = $b->var) { $ns = $ns || $b instanceof Expr\NullsafeMethodCall || $b instanceof Expr\NullsafePropertyFetch; } // ‎?->‎ يقطع السلسلةَ كلَّها
        if ($e->name instanceof Expr) { return $this->await('R.calld('.$this->e($e->var).', '.$this->e($e->name).', ['.$this->args($e->args).'])'); }
        $m = $e->name->toString();
        // قالبُ Blade المترجَم: ‎$__env->make('x', …)->render()‎
        if ($this->s->view && $e->var instanceof Expr\Variable && $e->var->name === '__env') { return $this->env($m, $e); }
        if ($m === 'render' && $e->var instanceof Expr\MethodCall && $e->var->var instanceof Expr\Variable && $e->var->var->name === '__env') { return $this->await('env.render('.$this->envArgs($e->var).')'); }
        // ‎->map->count()‎: الدالّةُ على كلّ عنصر
        if ($e->var instanceof Expr\PropertyFetch && $e->var->name instanceof Node\Identifier && in_array($h = $e->var->name->toString(), ['map', 'each', 'sum', 'filter', 'reject', 'every', 'contains', 'sortBy', 'groupBy', 'keyBy'], true) && ! ($e->var->var instanceof Expr\Variable && $e->var->var->name === 'this')) {
            $it = new Expr\ArrowFunction(['params' => [new Node\Param(new Expr\Variable('it'))], 'expr' => new Expr\MethodCall(new Expr\Variable('it'), $m, $e->args)]);
            return $this->method(new Expr\MethodCall($e->var->var, $h, [new Node\Arg($it)], $e->getAttributes()));
        }
        $async = false; $this->p->useName($m); $this->relNames($m, $e->args);
        if ($e->var instanceof Expr\Variable && $e->var->name === 'this' && ! $this->s->view && ! $this->p->isModel($this->class)) { $this->p->useStatic($this->class, $m, $this->where); }
        $sig = $this->p->methodSig($e->var instanceof Expr\Variable && $e->var->name === 'this' ? $this->class : null, $m);
        $args = $this->args($e->args, $sig, $async);
        if ($e->var instanceof Expr\Variable && $e->var->name === 'this' && ! $this->s->view) {
            $x = 'this.'.$m."($args)";
            if ($this->p->isModel($this->class)) { $x = "R.call(this, ".self::js($m).", [$args])"; }
        } else { $x = 'R.call('.$this->e($e->var).', '.self::js($m).", [$args]".($ns ? ', true' : '').')'; }
        $lit = $m === 'getAttribute' && ($e->args[0]->value ?? null) instanceof Scalar\String_ ? $e->args[0]->value->value : null;
        if ($lit !== null) { $this->p->useName($lit); }
        return $async || $this->p->asyncMethod($m) || ($lit !== null && $this->p->asyncProp($lit)) ? $this->await($x) : $x;
    }

    private function envArgs(Expr\MethodCall $e): string
    {
        $vars = fn (Node\Arg $a) => $a->value instanceof Expr\FuncCall ? '{ ...v }' : $this->e($a->value); // array_diff_key(get_defined_vars(), …)
        return $this->e($e->args[0]->value).', '.(isset($e->args[2]) ? $this->e($e->args[1]->value).', '.$vars($e->args[2]) : 'null, '.(isset($e->args[1]) ? $vars($e->args[1]) : '{}'));
    }

    private function env(string $m, Expr\MethodCall $e): string
    {
        if (in_array($m, ['renderWhen', 'renderUnless'], true)) {
            $c = $this->T($e->args[0]->value); $rest = new Expr\MethodCall($e->var, 'make', array_slice($e->args, 1));
            return '('.$this->p->cond(($m === 'renderUnless' ? '!' : '').$c, $this->where, $e->getStartLine()).' ? '.$this->await('env.render('.$this->envArgs($rest).')').' : "")';
        }
        if (! in_array($m, ['yieldContent', 'startSection', 'stopSection', 'yieldSection', 'startPush', 'stopPush', 'yieldPushContent', 'hasSection', 'sectionMissing', 'addLoop', 'incrementLoopIndices', 'popLoop', 'getLastLoop', 'hasRenderedOnce', 'markAsRenderedOnce'], true)) { $this->fail('$__env->'.$m, $e); }
        return "env.$m(".implode(', ', array_map(fn ($a) => $this->e($a->value), $e->args)).')';
    }

    private function staticCall(Expr\StaticCall $e): string
    {
        if ($e->class instanceof Expr && $e->name instanceof Node\Identifier) { $this->p->useName($e->name->toString()); return $this->await('R.dyn('.$this->e($e->class).', '.self::js($e->name->toString()).', ['.$this->args($e->args).'])'); }
        if (! $e->name instanceof Node\Identifier) { return $this->await($this->cls($e->class).'['.$this->e($e->name).']('.$this->args($e->args).')'); }
        $c = $this->fqcn($e->class); $m = $e->name->toString(); $this->relNames($m, $e->args);
        $async = false;
        if (strtolower($e->class->toString()) === 'parent') { $x = "super.$m(".$this->args($e->args, null, $async).')'; return $this->p->extended($c) && ($async || $this->p->asyncStatic($c, $m)) ? $this->await($x) : $x; }
        $kind = $this->p->useStatic($c, $m, $this->where.':'.$e->getStartLine());
        if (isset($e->args[0]) && $e->args[0] instanceof Node\VariadicPlaceholder) { return '((...a: any[]) => '.$this->cls($e->class).".$m(...a))"; }
        $args = $this->args($e->args, $this->p->methodSig($c, $m), $async);
        if ($kind === 'query') { $x = $this->cls($e->class).".query().$m($args)"; $this->p->useName($m); if (! method_exists($c, 'scope'.ucfirst($m)) ) {} else { $x = 'R.call('.$this->cls($e->class).'.query(), '.self::js($m).", [$args])"; } return $async || $this->p->asyncMethod($m) ? $this->await($x) : $x; }
        if ($kind === 'instance') { $x = "this.$m($args)"; return $async || $this->p->asyncMethod($m) ? $this->await($x) : $x; } // دالّةُ كائنٍ تُنادى بصيغة ‎self::‎ من كائنها
        $x = $this->cls($e->class).".$m($args)";
        if (str_starts_with($x, 'this.')) { return $this->await($x); } // الفرعُ قد ينتظر حيث لا ينتظر أصلُه
        return $async || $this->p->asyncStatic($c, $m) ? $this->await($x) : $x;
    }

    private const BYREF = ['sort', 'rsort', 'usort', 'uasort', 'uksort', 'ksort', 'krsort', 'asort', 'arsort', 'array_shift', 'array_unshift', 'array_push', 'array_pop', 'array_splice', 'array_walk', 'array_walk_recursive', 'shuffle'];

    private function func(Expr\FuncCall $e): string
    {
        $async = false;
        if ($e->name instanceof Expr) {
            $f = $this->e($e->name); $args = $this->args($e->args, null, $async);
            $name = $e->name instanceof Expr\Variable ? $e->name->name : null;
            $x = $name !== null ? "$f($args)" : "R.fn($f)($args)";
            $callable = $name !== null && $this->isCallableParam($name);
            if ($callable) { $x = "R.fn($f)($args)"; }
            return $async || $name === null || $callable || isset($this->p->asyncVars[$name]) ? $this->await($x) : $x;
        }
        $n = strtolower($e->name->getLast());
        if ($this->s->view || true) {
            if ($n === 'get_defined_vars') { return '{ ...v }'; }
            if ($n === 'compact') { return 'R.m('.implode(', ', array_map(fn ($a) => '['.$this->e($a->value).', '.$this->v($a->value->value).']', $e->args)).')'; }
            if ($n === 'extract') { $this->fail('extract', $e); }
        }
        if ($n === 'preg_match' || $n === 'preg_match_all') {
            $a = array_map(fn ($x) => $this->e($x->value), array_slice($e->args, 0, 2));
            if (isset($e->args[2])) { $this->declare($e->args[2]->value->name); $a[] = '(m: any) => ('.$this->v($e->args[2]->value->name).' = m)'; foreach (array_slice($e->args, 3) as $x) { $a[] = $this->e($x->value); } }
            return "F.$n(".implode(', ', $a).')';
        }
        if ($n === 'func_get_args' || $n === 'eval') { $this->fail($n, $e); }
        if (in_array($n, self::BYREF, true)) {
            $t = $e->args[0]->value;
            if (! $t instanceof Expr\Variable) { $tmp = $this->tmp(); return "($tmp = R.cp(".$this->e($t)."), F.$n($tmp".(($r = $this->args(array_slice($e->args, 1), null, $async)) !== '' ? ", $r" : '').'), '.$this->write($t, $tmp).')'; }
            $r = $this->args(array_slice($e->args, 1), null, $async); $b = $this->v($t->name);
            $x = "F.$n($b".($r !== '' ? ", $r" : '').')';
            return $async ? $this->await($x) : $x;
        }
        if ($n === 'view' && ($e->args[0]->value ?? null) instanceof Scalar\String_) { $this->p->views[$e->args[0]->value->value] = true; }
        if ($n === 'config' && ($e->args[0]->value ?? null) instanceof Scalar\String_) { $this->p->configKeys[$e->args[0]->value->value] = true; }
        $kind = $this->p->useFunction($n, $this->where.':'.$e->getStartLine());
        $args = $this->args($e->args, $this->p->funcSig($n), $async);
        $x = "F.$n($args)";
        return $async || $kind === 'async' ? $this->await($x) : $x;
    }

    private function isCallableParam(string $n): bool
    {
        for ($s = $this->s; $s; $s = $s->parent) { if (isset($s->params[$n])) { return $s->params[$n] === 'callable'; } if (isset($s->vars[$n])) { return false; } }
        return false;
    }

    private function newObj(Expr\New_ $e): string
    {
        if ($e->class instanceof Stmt\Class_) { // موضوعٌ في الذاكرة لا يُحفظ: صنفٌ مجهولٌ لا يغيّر غيرَ save()
            $ms = $e->class->getMethods(); if (count($ms) !== 1 || $ms[0]->name->toString() !== 'save' || ! $e->class->extends || count($e->class->stmts) !== 1) { $this->fail('anonymous class', $e); }
            $this->p->useNew($this->fqcn($e->class->extends), $this->where); return 'R.unsavable(new '.$this->cls($e->class->extends).'())';
        }
        if (! $e->class instanceof Node\Name) { $this->fail('dynamic new', $e); }
        $c = $this->fqcn($e->class);
        $this->p->useNew($c, $this->where.':'.$e->getStartLine());
        return 'new '.$this->cls($e->class).'('.$this->args($e->args, $this->p->methodSig($c, '__construct')).')';
    }

    /** @var array<string, true> ما يُسند في الدالّة الحاليّة أكثرَ من مرّة أو داخل حلقة */
    public array $multi = [];

    /** @return array{0: string, 1: bool} */
    public function closure(Expr\Closure|Expr\ArrowFunction $e): array
    {
        $outer = $this->s; $s = new Scope(false, $outer); $s->mutated = Mutations::of($e instanceof Expr\Closure ? $e->stmts : [new Stmt\Expression($e->expr)]);
        $wrap = [];
        if ($e instanceof Expr\Closure) {
            $assigned = Mutations::assigned($e->stmts);
            foreach ($e->uses as $u) { if (! $u->byRef && isset($assigned[$u->var->name])) { $wrap[$u->var->name] = $this->v($u->var->name); } elseif ($u->byRef) { $this->declare($u->var->name); } }
        }
        // الالتقاطُ بالقيمة: متغيّرٌ يُسند في الخارج أكثرَ من مرّة (أو في حلقة) تُؤخذ قيمتُه الآن لا حين تُنادى الدالّة
        $free = $e instanceof Expr\Closure ? array_map(fn ($u) => $u->var->name, array_filter($e->uses, fn ($u) => ! $u->byRef)) : Mutations::free($e);
        $kept = array_values(array_filter($free, fn ($n) => isset($this->multi[$n]) && ! isset($wrap[$n]) && $n !== 'this' && ! $outer->view));
        $this->s = $s;
        $was = array_map(fn ($n) => $this->isMutated(new Expr\Variable($n)) ? 'R.cp('.$this->v($n).')' : $this->v($n), $kept);
        foreach (array_keys($wrap) as $w) { $s->params[$w] = 'use'; }
        [$ps, $pre] = $this->params($e->params, true);
        // وما يُعدَّل في الداخل يبدأ من القيمة الملتقَطة في كلّ نداء
        foreach (array_keys($wrap) as $w) { $pre .= "let \$$w: any = R.cp(\$$w\$0); "; }
        $loop = $this->loop; $this->loop = [];
        $body = $e instanceof Expr\ArrowFunction ? 'return '.$this->e($e->expr) : $this->stmts($e->stmts);
        $this->loop = $loop;
        $decl = self::decls($s).self::unread($s, $body);
        $this->s = $outer;
        $a = $s->await ? 'async ' : '';
        $js = $e instanceof Expr\ArrowFunction && $decl === '' && $pre === '' ? "($a($ps)".($s->await ? '' : ': any').' => '.substr($body, 7).')' : "($a($ps)".($s->await ? '' : ': any').' => { '.$decl.$pre.$body.' })';
        if ($e->params && $e->params[0]->byRef) { if (count($e->params) !== 1) { $this->fail('by-ref closure', $e); } $js = 'R.byref('.preg_replace('/ \}\)$/', '; return $'.$e->params[0]->var->name.' })', $js).')'; }
        if ($wrap) { $js = '(('.implode(', ', array_map(fn ($w) => '$'.$w.'$0: any', array_keys($wrap)))."): any => $js)(".implode(', ', array_map(fn ($x) => "R.cp($x)", $wrap)).')'; }
        foreach ($kept as $i => $w) { if (! preg_match('/\$'.preg_quote($w, '/').'(?![\w$])/', $js)) { unset($kept[$i], $was[$i]); } }
        if ($kept) { $js = '(('.implode(', ', array_map(fn ($w) => '$'.$w.': any', $kept))."): any => $js)(".implode(', ', $was).')'; }
        return [$js, $s->await];
    }

    public static function unread(Scope $s, string $body): string
    {
        $o = '';
        foreach ($s->vars as $k => $v) { $x = is_string($v) ? $v : '$'.$k; if (! preg_match('/'.preg_quote($x, '/').'(?![\w$])(?! = )/u', $body)) { $o .= "void $x; "; } }
        return $o;
    }

    public static function decls(Scope $s): string
    {
        $n = [];
        foreach ($s->vars as $k => $v) { $n[] = is_string($v) ? $v : '$'.$k; }
        return $n ? 'let '.implode(', ', array_map(fn ($x) => "$x: any", $n)).'; ' : '';
    }

    /** @return array{0: string, 1: string} */
    public function params(array $params, bool $closure = false): array
    {
        $ps = []; $pre = '';
        foreach ($params as $p) {
            $n = $p->var->name; $t = $p->type instanceof Node\NullableType ? $p->type->type : $p->type;
            $tn = $t instanceof Node\Identifier || $t instanceof Node\Name ? strtolower($t->toString()) : '';
            $this->s->params[$n] = in_array($tn, ['callable', 'closure'], true) ? 'callable' : 'p';
            $x = '$'.$n.': any';
            // وسيطٌ بالمرجع يضيع أثرُه على المنادي: يُرفض عند التوليد ولا يُخمَّن (الإغلاقاتُ لها R.byref)
            if ($p->byRef && ! $closure) { $this->fail('by-ref parameter', $p); }
            if ($p->variadic) { $ps[] = '...$'.$n.'$: any[]'; $pre .= "let \$$n: any = R.l(...\$$n\$); "; continue; }
            if ($p->default) { $x .= ' = '.$this->e($p->default); }
            $ps[] = $x;
            // تحويلُ PHP الضمنيّ للوسيط المكتوب نوعُه (بلا strict_types)
            $null = $p->type instanceof Node\NullableType || ($p->default instanceof Expr\ConstFetch && strtolower($p->default->name->toString()) === 'null');
            $co = match ($tn) { 'int' => 'R.int', 'float' => 'R.num', 'string' => 'R.s', 'bool' => 'R.t', default => null };
            if ($co) { $pre .= $null ? "if (\$$n != null) \$$n = $co(\$$n); " : "\$$n = $co(\$$n); "; }
            if (isset($this->s->mutated[$n]) && ! $p->byRef && ! $co) { $pre .= "\$$n = R.cp(\$$n); "; }
        }
        return [implode(', ', $ps), $pre];
    }

    // ── الجمل
    public function stmts(array $stmts): string { return implode("\n", array_map(fn ($x) => str_ends_with($x, '}') && ! str_ends_with($x, ' }') ? $x : $x.';', array_filter(array_map(fn ($s) => $this->st($s), $stmts), fn ($x) => $x !== ''))); }

    public function st(Stmt $s): string
    {
        switch (true) {
            case $s instanceof Stmt\Nop: case $s instanceof Stmt\Use_: case $s instanceof Stmt\GroupUse: return '';
            case $s instanceof Stmt\InlineHTML: return 'env.w('.self::js($s->value).')';
            case $s instanceof Stmt\Echo_: return implode('; ', array_map(fn ($x) => 'env.w('.$this->S($x).')', $s->exprs));
            case $s instanceof Stmt\Expression:
                if ($s->expr instanceof Expr\Assign && $s->expr->var instanceof Expr\Variable && $s->expr->var->name === '__currentLoopData') { return 'v.__currentLoopData = '.$this->e($s->expr->expr); }
                if ($s->expr instanceof Expr\Assign) { return $this->assign($s->expr->var, $s->expr->expr); }
                if ($s->expr instanceof Expr\AssignOp) { return $this->assignOp($s->expr); }
                if (($s->expr instanceof Expr\PostInc || $s->expr instanceof Expr\PreInc || $s->expr instanceof Expr\PostDec || $s->expr instanceof Expr\PreDec) && ! $s->expr->var instanceof Expr\Variable) { return $this->write($s->expr->var, 'R.num('.$this->e($s->expr->var).') '.($s->expr instanceof Expr\PostInc || $s->expr instanceof Expr\PreInc ? '+' : '-').' 1'); }
                return $this->e($s->expr);
            case $s instanceof Stmt\Return_: return $s->expr ? 'return '.$this->e($s->expr) : 'return null';
            case $s instanceof Stmt\If_:
                $o = 'if ('.$this->C($s->cond).') {'."\n".$this->stmts($s->stmts)."\n}";
                foreach ($s->elseifs as $x) { $o .= ' else if ('.$this->C($x->cond).') {'."\n".$this->stmts($x->stmts)."\n}"; }
                return $o.($s->else ? " else {\n".$this->stmts($s->else->stmts)."\n}" : '');
            case $s instanceof Stmt\Foreach_: return $this->foreach_($s);
            case $s instanceof Stmt\For_:
                $l = $this->enter(false);
                $r = "$l: for (".implode(', ', array_map(fn ($x) => $this->e($x), $s->init)).'; '.implode(', ', array_map(fn ($x) => $this->T($x), $s->cond)).'; '.implode(', ', array_map(fn ($x) => $this->e($x), $s->loop)).") {\n".$this->stmts($s->stmts)."\n}";
                array_pop($this->loop); return $r;
            case $s instanceof Stmt\While_: $l = $this->enter(false); $r = "$l: while (".$this->T($s->cond).") {\n".$this->stmts($s->stmts)."\n}"; array_pop($this->loop); return $r;
            case $s instanceof Stmt\Do_: $l = $this->enter(false); $r = "$l: do {\n".$this->stmts($s->stmts)."\n} while (".$this->T($s->cond).')'; array_pop($this->loop); return $r;
            case $s instanceof Stmt\Switch_:
                $t = $this->tmp(); $l = $this->enter(true); $o = "$t = ".$this->e($s->cond)."\n$l: switch (true) {\n";
                foreach ($s->cases as $c) { $o .= ($c->cond ? "case R.eq($t, ".$this->e($c->cond).'):' : 'default:')."\n".$this->stmts($c->stmts)."\n"; }
                array_pop($this->loop); return $o.'}';
            case $s instanceof Stmt\Break_: return 'break '.$this->target($s->num);
            case $s instanceof Stmt\Continue_: [$l, $sw] = $this->loop[count($this->loop) - ($s->num ? $s->num->value : 1)]; return ($sw ? 'break ' : 'continue ').$l;
            case $s instanceof Stmt\TryCatch: return $this->try_($s);
            case $s instanceof Stmt\Unset_:
                return implode('; ', array_map(function ($x) {
                    if ($x instanceof Expr\Variable) { return $this->v($x->name).' = undefined'; }
                    if ($x instanceof Expr\ArrayDimFetch) { $keys = []; $n = $x; while ($n instanceof Expr\ArrayDimFetch) { array_unshift($keys, $this->e($n->dim)); $n = $n->var; } return 'R.unset('.$this->e($n).', ['.implode(', ', $keys).'])'; }
                    $this->fail('unset', $x);
                }, $s->vars));
            case $s instanceof Stmt\Static_:
                foreach ($s->vars as $x) { $this->s->statics[$x->var->name] = $x->default ? $this->e($x->default) : 'null'; }
                return '';
            case $s instanceof Stmt\Block: return $this->stmts($s->stmts);
        }
        $this->fail(get_class($s), $s);
    }

    private function enter(bool $switch): string { $l = 'L'.(++$this->label); $this->loop[] = [$l, $switch]; return $l; }

    private function target(?Expr $num): string { return $this->loop[count($this->loop) - ($num ? $num->value : 1)][0]; }

    private function foreach_(Stmt\Foreach_ $s): string
    {
        $src = $this->e($s->expr); $l = $this->enter(false); $id = $this->label;
        $k = $s->keyVar ? $this->write($s->keyVar, "k$id").";\n" : '';
        if ($s->byRef) {
            $w = $this->write(new Expr\ArrayDimFetch($s->expr, new Expr\Variable("\0k")), $this->v($s->valueVar->name));
            $this->declare($s->valueVar->name); $val = $this->v($s->valueVar->name); $base = $this->v($s->expr->name);
            $r = "$l: for (const [k$id] of R.each($src)) {\n$val = R.cp(R.at($base, k$id))\n{$k}try {\n".$this->stmts($s->stmts)."\n} finally { $base = R.put($base, [k$id], $val) }\n}";
            array_pop($this->loop); return $r;
        }
        $v = $s->valueVar;
        $set = $v instanceof Expr\List_ || $v instanceof Expr\Array_ ? implode('; ', $this->destructure($v, "v$id")) : $this->write($v, $this->isMutated($v) ? "R.cp(v$id)" : "v$id");
        $r = "$l: for (const [".($k === '' ? '' : "k$id").", v$id] of R.each($src)) {\n$k$set;\n".$this->stmts($s->stmts)."\n}";
        array_pop($this->loop);
        return $r;
    }

    private function try_(Stmt\TryCatch $s): string
    {
        $o = "try {\n".$this->stmts($s->stmts)."\n}";
        if ($s->catches) {
            $o .= ' catch (err: any) {'."\n".(($this->p->cfg['caught'] ?? false) ? "err = R.caught(err)\n" : ''); $first = true; $all = false;
            foreach ($s->catches as $c) {
                $names = array_map(fn ($t) => $this->fqcn($t), $c->types);
                $any = in_array('Throwable', $names, true) || in_array('Exception', $names, true); $all = $all || $any;
                $o .= ($first ? '' : ' else ').($any ? ($first ? '{' : '{') : 'if ('.implode(' || ', array_map(fn ($n) => 'R.isA(err, '.self::js($n).')', $names)).') {')."\n";
                if ($c->var) { $o .= $this->write($c->var, 'err')."\n"; }
                $o .= $this->stmts($c->stmts)."\n}"; $first = false;
            }
            $o .= ($all ? '' : ' else throw err')."\n}";
        }
        return $o.($s->finally ? " finally {\n".$this->stmts($s->finally->stmts)."\n}" : '');
    }
}

/** ما يُكتب عليه في جسم الدالّة: كمصفوفة (mutated) أو بإسناد (assigned) */
final class Mutations
{
    public static function of(array $stmts): array
    {
        $out = [];
        self::walk($stmts, function (Node $n) use (&$out) {
            $target = match (true) {
                $n instanceof Expr\Assign, $n instanceof Expr\AssignOp, $n instanceof Expr\PostInc, $n instanceof Expr\PreInc, $n instanceof Expr\PostDec, $n instanceof Expr\PreDec => $n->var,
                $n instanceof Stmt\Unset_ => $n->vars[0], default => null,
            };
            if ($target instanceof Expr\ArrayDimFetch) { while ($target instanceof Expr\ArrayDimFetch) { $target = $target->var; } if ($target instanceof Expr\Variable && is_string($target->name)) { $out[$target->name] = true; } }
            if ($n instanceof Expr\AssignOp\Plus && $n->var instanceof Expr\Variable) { $out[$n->var->name] = true; }
            if ($n instanceof Expr\FuncCall && $n->name instanceof Node\Name && in_array(strtolower($n->name->getLast()), ['sort', 'rsort', 'usort', 'uasort', 'uksort', 'ksort', 'krsort', 'asort', 'arsort', 'array_shift', 'array_unshift', 'array_push', 'array_pop', 'array_splice', 'array_walk_recursive', 'shuffle'], true) && $n->args[0]->value instanceof Expr\Variable) { $out[$n->args[0]->value->name] = true; }
            if ($n instanceof Stmt\Foreach_ && $n->byRef) { $out[$n->expr->name] = true; $out[$n->valueVar->name] = true; }
        });
        return $out;
    }

    /** ما يُسند أكثرَ من مرّة أو داخل حلقة */
    public static function multi(array $stmts): array
    {
        $n = []; $add = function ($v, int $by) use (&$n, &$add) { while ($v instanceof Expr\ArrayDimFetch) { $v = $v->var; } if ($v instanceof Expr\Variable && is_string($v->name)) { $n[$v->name] = ($n[$v->name] ?? 0) + $by; } elseif ($v instanceof Expr\List_ || $v instanceof Expr\Array_) { foreach ($v->items as $i) { if ($i) { $add($i->value, $by); } } } };
        $go = function ($x, int $by) use (&$go, $add) {
            if (is_array($x)) { foreach ($x as $y) { $go($y, $by); } return; }
            if (! $x instanceof Node) { return; }
            $in = $x instanceof Stmt\Foreach_ || $x instanceof Stmt\For_ || $x instanceof Stmt\While_ || $x instanceof Stmt\Do_ ? 2 : $by;
            if ($x instanceof Stmt\Foreach_) { $add($x->valueVar, 2); if ($x->keyVar) { $add($x->keyVar, 2); } }
            if ($x instanceof Expr\Assign || $x instanceof Expr\AssignOp || $x instanceof Expr\PostInc || $x instanceof Expr\PreInc || $x instanceof Expr\PostDec || $x instanceof Expr\PreDec) { $add($x->var, $in); }
            foreach ($x->getSubNodeNames() as $k) { $go($x->$k, $in); }
        };
        $go($stmts, 1);

        return array_filter($n, fn ($c) => $c > 1);
    }

    /** ما تلتقطه الدالّةُ السهميّة من خارجها */
    public static function free(Expr\ArrowFunction $e): array
    {
        $in = self::assigned([new Stmt\Expression($e->expr)]); $use = []; $find = new \PhpParser\NodeFinder;
        foreach ($find->findInstanceOf([$e], \PhpParser\Node\Param::class) as $p) { $in[$p->var->name] = true; }
        foreach ($find->findInstanceOf([$e->expr], Expr\Variable::class) as $v) { if (is_string($v->name) && ! isset($in[$v->name])) { $use[$v->name] = true; } }

        return array_keys($use);
    }

    public static function assigned(array $stmts): array
    {
        $out = self::of($stmts);
        self::walk($stmts, function (Node $n) use (&$out) {
            if (($n instanceof Expr\Assign || $n instanceof Expr\AssignOp || $n instanceof Expr\PostInc || $n instanceof Expr\PreInc) && $n->var instanceof Expr\Variable) { $out[$n->var->name] = true; }
        });
        return $out;
    }

    private static function walk(array $nodes, callable $f): void
    {
        foreach ($nodes as $n) {
            if (is_array($n)) { self::walk($n, $f); continue; }
            if (! $n instanceof Node) { continue; }
            $f($n);
            foreach ($n->getSubNodeNames() as $k) { $c = $n->$k; self::walk(is_array($c) ? $c : [$c], $f); }
        }
    }
}
