<?php

/** C15 — البرنامج كلّه: أيُّ صنفٍ ودالّةٍ وقالبٍ يُبلَغ من الجذور، وأيُّها غيرُ متزامن (يبلغ القاعدة). يُعاد الترجمةُ حتى تستقرّ المجموعات. */
use PhpParser\Node;
use PhpParser\Node\Stmt;

final class Program
{
    /** 'Cls::method' ← مطلوبة */ public array $methods = [];
    public array $classes = [];
    public array $consts = [];
    public array $names = [];
    public array $views = [];
    public array $asyncStatic = [];
    public array $asyncNames = [];
    public array $asyncProps = [];
    public array $asyncVars = [];
    public array $instantiated = [];
    public array $statics = [];
    public array $functions = [];
    public array $missing = [];
    public array $configKeys = ['app.env' => true, 'filesystems.disks.public.url' => true];
    public int $mutants = 0;
    public bool $mutate = false;
    public array $mutantList = [];
    private array $ast = [];
    private array $local = [];
    private \PhpParser\Parser $parser;

    /** @param array $cfg natives, externals, functions, asyncRuntime, skipMethods */
    public function __construct(public array $cfg)
    {
        $this->parser = (new PhpParser\ParserFactory)->createForHostVersion();
        foreach ($cfg['asyncRuntime'] as $n) { $this->asyncNames[$n] = true; }
    }

    public function cond(string $js, string $where, int $line): string
    {
        if (! $this->mutate) { return $js; }
        $id = $this->mutants++; $this->mutantList[$id] = "$where:$line";
        return "R.mut($id, $js)";
    }

    // ── المصادر
    public function native(string $c): ?string { return $this->cfg['natives'][$c] ?? null; }
    private static function ours(string $c): bool { return str_starts_with($c, 'App\\'); }
    public function isApp(string $c): bool { return self::ours($c) && ! $this->native($c); }
    /** أللصنف (غيرِ النماذج) فرعٌ في app/ ينادي دوالَّه الساكنة باسمه؟ — فتبقى ‎static::‎ و‎parent::‎ عنده كما في PHP */
    private ?array $parents = null;
    public function extended(?string $c): bool
    {
        if ($this->parents === null) {
            $this->parents = [];
            foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator(app_path(), FilesystemIterator::SKIP_DOTS)) as $f) {
                if ($f->getExtension() !== 'php' || ! preg_match('/^(?:final |abstract )*class \w+ extends \w+/m', $code = file_get_contents($f->getPathname()))) { continue; }
                $c1 = 'App\\'.strtr(substr($f->getPathname(), strlen(app_path()) + 1, -4), '/', '\\');
                if (class_exists($c1) && ($p = get_parent_class($c1)) && self::ours($p)) { $this->parents[$p][] = $c1; }
            }
        }
        return $c !== null && isset($this->parents[$c]) && ! $this->isModel($c) && ! (new ReflectionClass($c))->isAbstract();
    }
    /** فروعُه التي دخلت المولَّد: ما أعادت تعريفَه يُنادى بـ‎static::‎ من أصلها فيُكتب معها */
    private function heirs(string $c): array { return $this->extended($c) ? array_filter($this->parents[$c], fn ($h) => isset($this->classes[$h])) : []; }
    public function isModel(string $c): bool { return is_subclass_of($c, Illuminate\Database\Eloquent\Model::class); }

    public function parse(string $code): array
    {
        $t = new PhpParser\NodeTraverser(new PhpParser\NodeVisitor\NameResolver); $ast = $this->parser->parse($code);
        return $t->traverse($ast);
    }

    private function file(string $path): array
    {
        if (! isset($this->ast[$path])) {
            $m = []; $find = new PhpParser\NodeFinder;
            foreach ($find->findInstanceOf($this->parse(file_get_contents($path)), Stmt\ClassLike::class) as $c) {
                $fq = $c->namespacedName?->toString(); if (! $fq) { continue; }
                foreach ($c->stmts as $s) {
                    if ($s instanceof Stmt\ClassMethod) { $m[$fq]['m'][strtolower($s->name->toString())] = $s; }
                    if ($s instanceof Stmt\ClassConst) { foreach ($s->consts as $k) { $m[$fq]['c'][$k->name->toString()] = $k->value; } }
                    if ($s instanceof Stmt\EnumCase) { $m[$fq]['e'][$s->name->toString()] = $s->expr; }
                    if ($s instanceof Stmt\Property) { foreach ($s->props as $k) { $m[$fq]['p'][$k->name->toString()] = [$k->default, $s->isStatic()]; } }
                }
            }
            $this->ast[$path] = $m;
        }
        return $this->ast[$path];
    }

    private function part(string $c, string $kind, string $name): mixed
    {
        foreach ([$c, ...array_filter(array_values(class_uses($c) ?: []), self::ours(...))] as $x) {
            $f = (new ReflectionClass($x))->getFileName(); $a = $f ? ($this->file($f)[$x][$kind] ?? []) : [];
            $k = $kind === 'm' ? strtolower($name) : $name;
            if (array_key_exists($k, $a)) { return $a[$k] ?? false; }
        }
        return null;
    }

    /** الصنفُ الذي يعرّف الدالّة فعلًا (هو أو سلفٌ من App) */
    private function owner(string $c, string $m): ?string
    {
        for ($x = $c; $x && self::ours($x); $x = get_parent_class($x)) { if ($this->part($x, 'm', $m)) { return $x; } }
        return null;
    }

    // ── ما يسأله المترجم
    public function localName(string $fqcn, string $where): string
    {
        if (isset($this->local[$fqcn])) { return $this->local[$fqcn]; }
        if (! self::ours($fqcn) && ! isset($this->cfg['externals'][$fqcn]) && ! $this->native($fqcn)) { $this->missing["class $fqcn"][] = $where; return 'MISSING'; }
        if (self::ours($fqcn) && ! class_exists($fqcn) && ! enum_exists($fqcn)) { $this->missing["class $fqcn"][] = $where; return 'MISSING'; }
        $n = $this->cfg['externals'][$fqcn] ?? class_basename($fqcn);
$shadow = fn (string $ns) => $fqcn !== "$ns\\$n" && class_exists("$ns\\$n");
        if (! isset($this->cfg['externals'][$fqcn]) && ($shadow('App\\Support') || $shadow('App\\Models') || in_array($n, $this->local, true))) { $n = str_replace('\\', '_', preg_replace('/^App\\\\(Support\\\\|Http\\\\Controllers\\\\)?/', '', $fqcn)); }
        if ($this->isApp($fqcn)) { $this->classes[$fqcn] = true; for ($p = get_parent_class($fqcn); $p && $this->isApp($p); $p = get_parent_class($p)) { $this->localName($p, $where); } }
        return $this->local[$fqcn] = $n;
    }

    public function phpConst(string $n): ?string { return $this->cfg['consts'][$n] ?? null; }

    public function useConst(string $c, string $name): void
    {
        if (! $this->isApp($c)) { return; }
        for ($x = $c; $x && $this->isApp($x); $x = get_parent_class($x)) { if ($this->part($x, 'c', $name) !== null || $this->part($x, 'e', $name) !== null) { $this->consts[$x][$name] = true; $this->classes[$x] = true; foreach ($this->heirs($x) as $h) { if ($this->part($h, 'c', $name) !== null) { $this->consts[$h][$name] = true; } } return; } }
        $this->missing["const $c::$name"][] = '';
    }

    public function staticProp(string $c, string $name): string
    {
        for ($x = $c; $x && $this->isApp($x); $x = get_parent_class($x)) { if ($this->part($x, 'p', $name) !== null) { $this->statics[$x][$name] = true; return '_'.$name; } }
        return $name;
    }

    public function declaredProp(string $c, string $n): bool { return ! $this->isModel($c) && property_exists($c, $n); }
    /** خاصّيّةٌ ودالّةٌ باسمٍ واحد جائزةٌ في PHP لا في JS */
    public function propName(string $c, string $n): string { return method_exists($c, $n) ? 'p$'.$n : $n; }
    public function useName(string $n): void { $this->names[$n] = true; }
    public function asyncProp(string $n): bool { return isset($this->asyncProps[$n]); }
    public function asyncMethod(string $n): bool { return isset($this->asyncNames[$n]); }
    public function ownMethod(string $c, string $m): bool { return $this->owner($c, $m) !== null; }

    public function methodSig(?string $c, string $m): ?array
    {
        if (! $c || ! (class_exists($c) || enum_exists($c)) || ! method_exists($c, $m)) {
            foreach (array_keys($this->classes) as $x) { if (method_exists($x, $m) && str_starts_with($x, 'App\\')) { return array_map(fn ($p) => $p->getName(), (new ReflectionMethod($x, $m))->getParameters()); } }
            return null;
        }
        return array_map(fn ($p) => $p->getName(), (new ReflectionMethod($c, $m))->getParameters());
    }

    public function funcSig(string $n): ?array { return function_exists($n) ? array_map(fn ($p) => $p->getName(), (new ReflectionFunction($n))->getParameters()) : null; }

    /** static · instance · query (نداءٌ ساكنٌ على نموذجٍ يصير استعلامًا) */
    public function useStatic(string $c, string $m, string $where): string
    {
        if (! self::ours($c) || $this->native($c)) { return 'static'; }
        if (! class_exists($c) && ! enum_exists($c)) { $this->missing["class $c"][] = $where; return 'static'; }
        if ($o = $this->owner($c, $m)) {
            if (isset($this->cfg['natives']["$o::$m"])) { return 'static'; }
            $this->methods["$o::".$this->part($o, 'm', $m)->name->toString()] ??= $where; $this->classes[$o] = true;
            foreach ($this->heirs($o) as $h) { if ($d = $this->part($h, 'm', $m)) { $this->methods["$h::".$d->name->toString()] ??= $where; } }
            return (new ReflectionMethod($o, $m))->isStatic() ? 'static' : 'instance';
        }
        return $this->isModel($c) && ! in_array($m, ['query'], true) ? 'query' : 'static';
    }

    public function asyncStatic(string $c, string $m): bool
    {
        $o = $this->isApp($c) ? $this->owner($c, $m) : null;
        return isset($this->asyncStatic[($o ?? $c).'::'.strtolower($m)]) || in_array("$c::$m", $this->cfg['asyncStatics'], true) || in_array(($o ?? $c)."::$m", $this->cfg['asyncStatics'], true);
    }

    public function useNew(string $c, string $where): void { $this->instantiated[$c] = true; if ($this->isApp($c) && $o = $this->owner($c, '__construct')) { $this->methods["$o::__construct"] ??= $where; } }

    public function useFunction(string $n, string $where): string
    {
        $this->functions[$n] = true;
        if (! isset($this->cfg['functions'][$n])) { $this->missing["function $n"][] = $where; return 'sync'; }
        return $this->cfg['functions'][$n];
    }

    // ── الجولات
    /** @return array{classes: array<string,string>, views: array<string,string>} */
    public function run(array $roots, array $views, array $classes = []): array
    {
        foreach ($classes as $c) { $this->localName($c, 'root'); }
        foreach ($roots as $r) { [$c, $m] = explode('::', $r); $this->localName($c, 'root'); $this->useStatic($c, $m, 'root'); $this->instantiated[$c] = true; }
        foreach ($views as $v) { $this->views[$v] = true; }
        for ($i = 0, $was = ''; $i < 40; $i++) {
            $this->missing = []; $this->mutants = 0; $this->mutantList = [];
            $out = ['classes' => [], 'views' => []];
            foreach (array_keys($this->views) as $v) { $out['views'][$v] = $this->view($v); }
            $this->spread();
            $cs = array_keys($this->classes); sort($cs);
            foreach ($cs as $c) { $out['classes'][$c] = $this->klass($c); }
            $now = md5(serialize([$this->methods, $this->classes, $this->consts, $this->names, $this->views, $this->asyncStatic, $this->asyncNames, $this->asyncProps, $this->asyncVars, $this->statics, $this->instantiated]));
            if ($now === $was) { fwrite(STDERR, "stable after $i rounds\n"); return $out; }
            $was = $now;
        }
        throw new RuntimeException('no fixpoint');
    }

    /** دوالُّ الكائن تُعرف بأسمائها: كلُّ صنفٍ في النطاق يعرّف اسمًا يُنادى يُدخِله (علاقةً أو محسوبًا أو نطاقًا أو دالّة) */
    private function spread(): void
    {
        foreach (array_keys($this->classes) as $c) {
            if (! $this->isApp($c)) { continue; }
            $model = $this->isModel($c); if (str_ends_with($c, 'Controller') || (! $model && ! isset($this->instantiated[$c]) && ! enum_exists($c))) { continue; } // أفعالُ المتحكّم تُطلب بأسمائها لا بتشابه الأسماء
            $r = new ReflectionClass($c);
            foreach ($r->getMethods() as $m) {
                if (! self::ours($m->getDeclaringClass()->getName())) { continue; }
                $n = $m->getName();
                if (in_array($n, ['booted', 'boot', 'casts'], true) || in_array($n, $this->cfg['skipMethods'], true)) { continue; }
                $acc = preg_match('/^get(.+)Attribute$/', $n, $x) ? Illuminate\Support\Str::snake($x[1]) : null;
                $scope = preg_match('/^scope([A-Z].*)$/', $n, $x) ? lcfirst($x[1]) : null;
                $attr = $m->getReturnType() instanceof ReflectionNamedType && $m->getReturnType()->getName() === Illuminate\Database\Eloquent\Casts\Attribute::class;
                $hit = $acc ? isset($this->names[$acc]) : ($scope ? isset($this->names[$scope]) : isset($this->names[$n]) || ($attr && isset($this->names[Illuminate\Support\Str::snake($n)])));
                if (! $hit || $m->isStatic()) { continue; }
                $o = $this->owner($c, $n); if ($o) { $this->methods["$o::$n"] ??= 'name'; $this->classes[$o] = true; }
                $rel = $m->getReturnType() instanceof ReflectionNamedType && is_subclass_of($m->getReturnType()->getName(), Illuminate\Database\Eloquent\Relations\Relation::class);
                if ($model && ($rel || $this->looksRelation($o, $n))) { $this->asyncProps[$n] = true; }
                if ($acc && isset($this->asyncNames[$n])) { $this->asyncProps[$acc] = true; }
            }
        }
    }

    private function looksRelation(string $o, string $n): bool
    {
        $m = $this->part($o, 'm', $n); if (! $m || $m->params) { return false; }
        foreach ((new PhpParser\NodeFinder)->findInstanceOf($m->stmts ?? [], Node\Expr\MethodCall::class) as $x) {
            if ($x->var instanceof Node\Expr\Variable && $x->var->name === 'this' && $x->name instanceof Node\Identifier && in_array($x->name->toString(), ['hasMany', 'hasOne', 'belongsTo', 'belongsToMany', 'morphTo', 'morphMany', 'morphOne', 'hasManyThrough', 'hasOneThrough'], true)) { return true; }
        }
        return false;
    }

    private function head(array $imports, string $self, string $dir, string $body): string
    {
        $use = array_filter(['R', 'F'], fn ($x) => preg_match("/\\b$x\\./", $body));
        $o = "// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php\n/* eslint-disable */\n";
        $ext = array_fill_keys($use, true); $nat = [];
        foreach ($imports as $l => $f) {
            if ($f === $self || $l === 'MISSING') { continue; }
            if (! preg_match('/\b'.$l.'\b/', $body)) { continue; }
            if (isset($this->cfg['externals'][$f])) { $ext[$l] = true; } elseif ($n = $this->native($f)) { $nat[$n][] = $l; }
            else { $o .= "import { $l } from '".($self === '' ? '../classes' : '.')."/$l.js'\n"; }
        }
        if ($ext) { $o .= 'import { '.implode(', ', array_keys($ext))." } from '{$dir}runtime/index.js'\n"; }
        foreach ($nat as $f => $ls) { $o .= 'import { '.implode(', ', $ls)." } from '{$dir}$f'\n"; }
        return $o;
    }

    private function view(string $name): string
    {
        $path = view()->getFinder()->find($name);
        $php = app('blade.compiler')->compileString(file_get_contents($path));
        $em = new Emitter($this); $em->where = "view:$name"; $em->s = new Scope(true);
        $body = $em->stmts($this->parse($php));
        foreach ((new PhpParser\NodeFinder)->findInstanceOf($this->parse($php), Node\Expr\MethodCall::class) as $m) {
            $i = $m->name instanceof Node\Identifier && $m->var instanceof Node\Expr\Variable && $m->var->name === '__env' ? match ($m->name->toString()) { 'make' => 0, 'renderWhen', 'renderUnless' => 1, default => null } : null;
            if ($i !== null && $m->args[$i]->value instanceof Node\Scalar\String_) { $this->views[$m->args[$i]->value->value] = true; }
        }
        return $this->head($em->imports, '', '../../', $body)."\nexport default async function (env: any, v: any): Promise<void> {\n".Emitter::decls($em->s)."\n".(preg_match('/\bv\b/', $body) ? '' : "void v\n")."$body\n}\n";
    }

    private function klass(string $c): string
    {
        $l = $this->localName($c, ''); $em = new Emitter($this); $em->class = $c; $em->parentClass = get_parent_class($c) ?: null;
        $r = new ReflectionClass($c); $body = '';
        $ext = $this->isModel($c) ? (get_parent_class($c) !== Illuminate\Database\Eloquent\Model::class && $this->isApp(get_parent_class($c)) ? $em->cls(get_parent_class($c)) : 'R.Model') : (($p = get_parent_class($c)) && $this->isApp($p) ? $em->cls($p) : ($p && isset($this->cfg['externals'][$p]) ? $em->cls($p) : ''));
        $body .= '  static fqcn = '.Emitter::js($c)."\n";
        if ($this->isModel($c)) { $body .= '  static meta = '.$this->meta($c)."\n"; $body .= $this->scopes($c, $em); }
        if (enum_exists($c)) { foreach ($c::cases() as $k) { $body .= "  static get {$k->name}() { return R.enumCase(this, '{$k->name}', ".json_encode($k->value ?? null, JSON_UNESCAPED_UNICODE).") }\n"; } $body .= "  static cases() { return R.l(".implode(', ', array_map(fn ($k) => "this.{$k->name}", $c::cases())).") }\n  name: any; value: any\n"; }
        foreach ($this->consts[$c] ?? [] as $n => $_) {
            $v = $this->part($c, 'c', $n); if ($v === null) { continue; }
            $em->s = new Scope; $em->where = "$c::$n"; $body .= "  static get $n(): any { return R.once(this, '$n', () => ".$em->e($v).") }\n";
        }
        foreach ($this->statics[$c] ?? [] as $n => $_) { $em->s = new Scope; $em->where = "$c::\$$n"; $v = $this->part($c, 'p', $n); $body .= "  static get _$n(): any { return R.sget(this, '$n', () => ".($v[0] ? $em->e($v[0]) : 'null').") }\n  static set _$n(v: any) { R.sset(this, '$n', v) }\n"; }
        if (! $this->isModel($c) && ! enum_exists($c)) {
            foreach ($r->getProperties() as $p) { if (! $p->isStatic() && $p->getDeclaringClass()->getName() === $c) { $em->s = new Scope; $em->where = "$c->{$p->getName()}"; $v = $this->part($c, 'p', $p->getName()); $body .= "  {$this->propName($c, $p->getName())}: any".($v && $v[0] ? ' = '.$em->e($v[0]) : '')."\n"; } }
        }
        $ms = array_filter(array_keys($this->methods), fn ($k) => str_starts_with($k, "$c::")); sort($ms);
        foreach ($ms as $k) {
            $n = substr($k, strlen($c) + 2); $m = $this->part($c, 'm', $n);
            $em->where = $k; $em->s = new Scope; $em->s->mutated = Mutations::of($m->stmts ?? []); $em->multi = Mutations::multi($m->stmts ?? []); $em->loop = [];
            try {
            [$ps, $pre] = $em->params($m->params);
            if ($n === '__construct') { foreach ($m->params as $p) { if ($p->flags) { $pre .= "this.{$this->propName($c, $p->var->name)} = \${$p->var->name}; "; } } }
            $b = isset($this->cfg['stubs'][$k]) ? $this->cfg['stubs'][$k] : $em->stmts($m->stmts ?? []);
            } catch (RuntimeException $x) { $this->missing['untranslatable '.$x->getMessage()][] = $this->methods[$k]; $em->s = new Scope; $ps = '..._: any[]'; $pre = ''; $b = 'return R.raise(new Error('.Emitter::js("C15: $k لم يُترجَم").'))'; }
            $decl = Emitter::decls($em->s).Emitter::unread($em->s, $b); $async = $em->s->await;
            if ($em->s->statics) { $bag = implode(', ', array_map(fn ($k, $x) => "\$$k: $x", array_keys($em->s->statics), $em->s->statics)); foreach (array_keys($em->s->statics) as $x) { $b = preg_replace('/(?<![\w.])\$'.$x.'(?!\w)/', "_s.\$$x", $b); $decl = str_replace("\$$x: any", '_unused: any', $decl); } $pre .= "const _s = R.bag('$k', () => ({ $bag })); "; }
            if ($async) { if ($m->isStatic()) { $this->asyncStatic["$c::".strtolower($n)] = true; } else { $this->asyncNames[$n] = true; $this->asyncStatic["$c::".strtolower($n)] = true; } }
            $name = $n === '__construct' ? 'constructor' : ($m->isStatic() ? 'static ' : '').($async ? 'async ' : '').$n;
            $body .= "\n  $name($ps)".($n === '__construct' ? '' : ': '.($async ? 'Promise<any>' : 'any'))." {\n".($n === '__construct' && $ext ? "super()\n" : '')."$decl$pre\n$b\n  }\n";
        }
        return $this->head($em->imports, $c, '../../', "$body $ext R.")."\nexport class $l".($ext ? " extends $ext" : '')." {\n$body}\n"."R.register($l)\n";
    }

    /** ‎static::addGlobalScope('x', fn)‎ في booted ← ‎static globalScopes‎ */
    private function scopes(string $c, Emitter $em): string
    {
        $b = $this->part($c, 'm', 'booted'); $o = [];
        foreach ($b ? (new PhpParser\NodeFinder)->findInstanceOf($b->stmts, Node\Expr\StaticCall::class) : [] as $x) {
            if ($x->name->toString() !== 'addGlobalScope') { continue; }
            $em->s = new Scope; $em->where = "$c::booted"; $o[] = Emitter::js($x->args[0]->value->value).': '.$em->closure($x->args[1]->value)[0];
        }
        return $o ? '  static globalScopes: Record<string, any> | null = { '.implode(', ', $o)." }\n" : '';
    }

    private function meta(string $c): string
    {
        $o = new $c; $s = in_array(Illuminate\Database\Eloquent\SoftDeletes::class, class_uses_recursive($c), true);
        return json_encode(['table' => $o->getTable(), 'key' => $o->getKeyName(), 'incrementing' => $o->getIncrementing(), 'timestamps' => $o->usesTimestamps(), 'casts' => (object) array_map('strval', $o->getCasts()), 'defaults' => (object) $o->getAttributes(), 'softDeletes' => $s, 'morph' => $o->getMorphClass(), 'foreign' => $o->getForeignKey(), 'fillable' => $o->getFillable(), 'with' => (new ReflectionProperty($o, 'with'))->getValue($o), 'appends' => $o->getAppends(), 'events' => ($b = $this->part($c, 'm', 'booted')) && array_filter((new PhpParser\NodeFinder)->findInstanceOf($b->stmts, Node\Expr\StaticCall::class), fn ($x) => in_array($x->name->toString(), ['creating', 'created', 'saving', 'saved', 'updating', 'updated', 'observe'], true))], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }
}
