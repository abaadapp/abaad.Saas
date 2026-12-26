<?php

namespace C1;

require_once dirname(__DIR__, 2).'/t4/boot.php';

use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ConditionalRules;
use Illuminate\Validation\Rules\Exists;
use Illuminate\Validation\Rules\Unique;
use PhpParser\Node;
use PhpParser\NodeFinder;
use PhpParser\NodeTraverser;
use PhpParser\NodeVisitor\ParentConnectingVisitor;
use PhpParser\ParserFactory;
use PhpParser\PrettyPrinter\Standard;

/** طلبٌ يسجّل ما تقرؤه القواعد منه */
final class TracedRequest extends \Illuminate\Http\Request
{
    public array $read = [];

    private bool $tracing = false;

    public function trace(bool $on): void
    {
        $this->tracing = $on;
    }

    public function input($key = null, $default = null)
    {
        if ($this->tracing) {
            $this->read[(string) $key] = true;
        }

        return parent::input($key, $default);
    }

    public function all($keys = null)
    {
        if ($this->tracing) {
            foreach ((array) ($keys ?? '*') as $k) {
                $this->read[$k] = true;
            }
        }

        return parent::all($keys);
    }
}

/** المستخدم الحاليّ، ويسجّل ما يُقرأ من حقوله (ما عدا المتجر) */
final class TracedUser extends \App\Models\User
{
    protected $table = 'users';

    public static array $read = [];

    public static bool $tracing = false;

    public function getAttribute($key)
    {
        if (self::$tracing && $key !== 'business_id') {
            self::$read[$key] = true;
        }

        return parent::getAttribute($key);
    }
}

/** مسحُ مواضع التحقّق وتقييمُ قواعدها — مشترك بين inventory.php وoracle.php */
final class Sites
{
    public static array $extends = [];

    /** 1: متجر 1 وصفوفه 990001؛ 2: متجر 2 وصفوفه 990003 — مقارنتُهما تُظهر ما يتبدّل بالمتجر والصفّ (c1/generate.mjs) */
    public static int $env = 1;

    /** «الآن» مجمَّد كي يثبت الناتج: today/after:today تُقرأ منه على الجانبين */
    public const NOW = '2026-12-23 12:00:00';

    /** وقتُ البيئة الثانية: ما يُحسب من اليوم في نصّ القاعدة يظهر اختلافًا */
    public const LATER = '2028-03-04 12:00:00';

    /** ما قرأه تقييمُ الموضع الأخير: ‎['db' => جداول, 'input' => مفاتيح, 'config' => مفاتيح]‎ */
    public static array $reads = [];

    /** نتيجة الحساب الأخير: القواعد الحيّة (كائنات PHP) — يستعملها الأوراكل */
    public static function scan(): array
    {
        $parser = (new ParserFactory)->createForNewestSupportedVersion();
        $finder = new NodeFinder;
        $printer = new Standard;
        $sites = [];
        $files = [];
        foreach (['app', 'routes'] as $d) {
            foreach (new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator(base_path($d), \FilesystemIterator::SKIP_DOTS)) as $f) {
                if ($f->getExtension() === 'php') {
                    $files[] = $f->getPathname();
                }
            }
        }
        sort($files);
        foreach ($files as $file) {
            $code = file_get_contents($file);
            if (! preg_match('/validate|Validator/i', $code)) {
                continue;
            }
            $ast = $parser->parse($code);
            (new NodeTraverser(new ParentConnectingVisitor))->traverse($ast);
            $rel = ltrim(substr($file, strlen(base_path())), '/');
            foreach ($finder->findInstanceOf($ast, Node\Expr::class) as $n) {
                $kind = null;
                if ($n instanceof Node\Expr\MethodCall && $n->name instanceof Node\Identifier && in_array($n->name->name, ['validate', 'validateWithBag'], true)) {
                    $args = $n->getArgs();
                    if ($n->name->name === 'validateWithBag') {
                        array_shift($args);
                    }
                    if (! $args) {
                        continue; // ‎$validator->validate()‎ — موضعُه Validator::make
                    }
                    $on = $printer->prettyPrintExpr($n->var);
                    if ($on === '$this' && count($args) >= 1 && $args[0]->value instanceof Node\Expr\Variable && $args[0]->value->name === 'request') {
                        array_shift($args); // ‎$this->validate($request, [...])
                    }
                    $kind = 'request';
                } elseif ($n instanceof Node\Expr\StaticCall && $n->class instanceof Node\Name && str_ends_with($n->class->toString(), 'Validator') && $n->name instanceof Node\Identifier) {
                    if ($n->name->name === 'make') {
                        $args = $n->getArgs();
                        $data = array_shift($args);
                        $kind = 'make';
                    } else {
                        if (in_array($n->name->name, ['extend', 'extendImplicit', 'extendDependent', 'replacer'], true)) {
                            self::$extends[] = $rel.':'.$n->getStartLine();
                        }

                        continue;
                    }
                } elseif ($n instanceof Node\Expr\FuncCall && $n->name instanceof Node\Name && $n->name->toString() === 'validator' && count($n->getArgs()) > 1) {
                    $args = $n->getArgs();
                    array_shift($args);
                    $kind = 'helper';
                }
                if (! $kind) {
                    continue;
                }
                $fn = $n;
                while ($fn && ! $fn instanceof Node\Stmt\ClassMethod && ! $fn instanceof Node\Stmt\Function_) {
                    $fn = $fn->getAttribute('parent');
                }
                $cls = $n;
                while ($cls && ! $cls instanceof Node\Stmt\ClassLike) {
                    $cls = $cls->getAttribute('parent');
                }
                $ns = $n;
                while ($ns && ! $ns instanceof Node\Stmt\Namespace_) {
                    $ns = $ns->getAttribute('parent');
                }
                $sites[] = [
                    'file' => $rel, 'line' => $n->getStartLine(), 'pos' => $n->getStartFilePos(), 'kind' => $kind,
                    'class' => $cls ? ($ns ? $ns->name->toString().'\\' : '').$cls->name : null, 'function' => $fn?->name->name,
                    'source' => implode(', ', array_map(fn ($a) => substr($code, $a->getStartFilePos(), $a->getEndFilePos() - $a->getStartFilePos() + 1), $args)),
                    '_args' => $args, '_fn' => $fn, '_ns' => $ns, '_node' => $n,
                ];
            }
        }
        // معرّف ثابت لا يتبدّل بتبدّل الأسطر: الصنف@الدالّة#ترتيبه فيها
        $n = [];
        foreach ($sites as &$s) {
            $k = preg_replace('/^App\\\\(Http\\\\Controllers\\\\)?/', '', (string) $s['class']).'@'.$s['function'];
            $n[$k] = ($n[$k] ?? 0) + 1;
            $s['id'] = $k.'#'.$n[$k];
        }

        return $sites;
    }

    /** أسماء المتغيّرات الحرّة في عقدة (بلا معاملات الإغلاقات ولا $this) */
    private static function freeVars(array $nodes): array
    {
        $finder = new NodeFinder;
        $vars = [];
        foreach ($finder->findInstanceOf($nodes, Node\Expr\Variable::class) as $v) {
            if (! is_string($v->name) || $v->name === 'this') {
                continue;
            }
            // معاملُ إغلاقٍ يحيط به؟
            $p = $v;
            $bound = false;
            while ($p = $p->getAttribute('parent')) {
                if ($p instanceof Node\Expr\ArrowFunction || $p instanceof Node\Expr\Closure) {
                    foreach ($p->params as $pp) {
                        $bound = $bound || $pp->var->name === $v->name;
                    }
                    if ($p instanceof Node\Expr\Closure && ! $bound) {
                        $bound = ! in_array($v->name, array_map(fn ($u) => $u->var->name, $p->uses), true);
                    }
                }
                if ($p instanceof Node\Stmt\ClassMethod || $bound) {
                    break;
                }
            }
            if (! $bound) {
                $vars[$v->name] = true;
            }
        }

        return array_keys($vars);
    }

    /** شريحةٌ خلفيّة: الجمل التي تسبق الموضع وتُسنِد متغيّرًا يقرؤه تعبير القواعد (تعدّيًا) */
    private static function slice(array $site): array
    {
        $need = array_flip(self::freeVars($site['_args']));
        if (! $site['_fn']) {
            return [[], array_keys($need)];
        }
        $finder = new NodeFinder;
        $stmts = [];
        $assigns = $finder->find($site['_fn']->stmts ?? [], fn ($n) => ($n instanceof Node\Expr\Assign || $n instanceof Node\Expr\AssignOp) && $n->getEndFilePos() < $site['pos']);
        usort($assigns, fn ($a, $b) => $b->getStartFilePos() <=> $a->getStartFilePos());
        foreach ($assigns as $a) {
            // إسنادٌ داخل إغلاق أو يحيط بالموضع نفسه ليس من الشريحة
            for ($p = $a, $in = false; $p; $p = $p->getAttribute('parent')) {
                $in = $in || $p instanceof Node\Expr\Closure || $p instanceof Node\Expr\ArrowFunction;
            }
            if ($in) {
                continue;
            }
            $target = $a->var;
            while ($target instanceof Node\Expr\ArrayDimFetch) {
                $target = $target->var;
            }
            $names = $target instanceof Node\Expr\Variable ? [$target->name] : ($target instanceof Node\Expr\Array_ || $target instanceof Node\Expr\List_ ? self::freeVars([$target]) : []);
            if (! array_intersect_key(array_flip($names), $need)) {
                continue;
            }
            // الجملة الشرطيّة بلا كتل (‎if (x) { $rules[..] = .. }‎) تُؤخذ كاملةً كي يبقى شرطُها
            $stmt = $a;
            while ($stmt->getAttribute('parent') !== $site['_fn'] && ($q = $stmt->getAttribute('parent'))) {
                if ($q instanceof Node\Stmt\If_ && $q->getEndFilePos() > $site['pos']) {
                    break; // الموضع داخل هذا الشرط: لا يُعاد تنفيذه
                }
                $stmt = $q;
            }
            $stmts[$stmt->getStartFilePos()] = $stmt;
            foreach (self::freeVars([$stmt]) as $v) {
                $need[$v] = true;
            }
        }
        ksort($stmts);

        return [array_values($stmts), array_keys($need)];
    }

    public static function contexts(string $id): array
    {
        static $all;
        $GLOBALS['c1_env'] = self::$env;
        $all ??= require dirname(__DIR__).'/contexts.php';

        return $all[$id] ?? ['default' => []];
    }

    /** ما قرأته قواعد الموضع وقت التقييم ⇒ أين ذهب في الإعلان المولَّد (سياقٌ أو معاملٌ أو سببُ تركه) */
    public static function reviewed(string $id): array
    {
        self::contexts($id);

        return (require dirname(__DIR__).'/reads.php')[$id] ?? [];
    }

    /** يقيّم الموضع في كلّ سياقٍ معلَن: قائمة مجموعاتٍ مسلسَلة. ‎$live‎ يستقبل القواعد الحيّة لكلّ لغة */
    public static function evaluate(array $site, ?array &$live = null): array
    {
        $sets = [];
        $live = [];
        foreach (self::contexts($site['id']) as $name => $ctx) {
            $set = ['context' => $name];
            foreach (['ar', 'en'] as $loc) {
                DB::beginTransaction();
                try {
                    [$rules, $messages, $attributes] = self::run($site, $ctx, $loc);
                    $live[$name][$loc] = [$rules, $messages, $attributes];
                    if ($loc === 'ar') {
                        if (self::$reads) {
                            $set['reads'] = self::$reads;
                        }
                        if (isset($ctx['params'])) {
                            $set['params'] = ($ctx['params'])();
                        }
                        $set['rules'] = [];
                        foreach ($rules as $k => $r) {
                            $set['rules'][] = [(string) $k, self::node($r, $loc)];
                        }
                    }
                    if ($messages) {
                        $set['messages'][$loc] = self::pairs($messages);
                    }
                    if ($attributes) {
                        $set['attributes'][$loc] = self::pairs($attributes);
                    }
                } catch (\Throwable $e) {
                    $set = ['context' => $name, 'error' => get_class($e).': '.mb_substr($e->getMessage(), 0, 200).' @'.basename($e->getFile()).':'.$e->getLine()];
                } finally {
                    DB::rollBack();
                }
                if (isset($set['error'])) {
                    break;
                }
            }
            $sets[] = $set;
        }

        return $sets;
    }

    private static function pairs(array $a): array
    {
        $o = [];
        foreach ($a as $k => $v) {
            $o[] = [(string) $k, $v];
        }

        return $o;
    }

    private static function run(array $site, array $ctx, string $loc): array
    {
        $printer = new Standard;
        app()->setLocale($loc);
        \Carbon\Carbon::setLocale($loc);
        \Illuminate\Support\Facades\Date::setTestNow(self::$env === 1 ? self::NOW : self::LATER);
        $super = str_contains((string) $site['class'], 'SuperAdmin');
        $super = $super || ($ctx['as'] ?? null) === 'platform';
        $user = $super ? \App\Models\User::where('role', \App\Support\Roles::PLATFORM[0])->orderBy('id')->firstOrFail()
            : \App\Models\User::where('business_id', self::$env)->where('role', 'admin')->orderBy('id')->firstOrFail();
        if ($super && self::$env === 2) {
            $user = \App\Models\User::findOrFail(990009);
        }
        $user = (new TracedUser)->newFromBuilder($user->getAttributes());
        auth()->setUser($user);
        $request = TracedRequest::create('/x', 'POST', $ctx['input'] ?? []);
        $request->setUserResolver(fn () => $user);
        app()->instance('request', $request);
        $request->setLaravelSession(app('session')->driver('array'));

        (new \ReflectionProperty(\App\Support\AccountingPolicies::class, 'fake'))->setValue(null, null);
        if (isset($ctx['setup'])) {
            $ctx['setup']();
        }
        [$stmts, $need] = self::slice($site);
        $vars = [];
        foreach ($site['_fn']?->params ?? [] as $p) {
            $name = $p->var->name;
            $type = $p->type instanceof Node\NullableType ? $p->type->type : $p->type;
            $t = $type ? ltrim($type instanceof Node\Name ? $type->toString() : ($type instanceof Node\Identifier ? $type->name : ''), '\\') : '';
            $vars[$name] = match (true) {
                str_ends_with($t, 'Request') => $request,
                in_array($name, ['bid', 'businessId'], true) => $user->business_id ?? 1,
                $t === 'int', $t === '', str_contains($t, '|') => self::$env === 1 ? 990001 : 990003, // معرّف الصفّ المزروع (c1/seed.php)
                $t === 'string' => '',
                $t === 'array' => [],
                $t === 'bool' => false,
                default => null,
            };
        }
        $vars['bid'] ??= $user->business_id ?? 1;
        foreach ($ctx['vars'] ?? [] as $k => $v) {
            $vars[$k] = $v instanceof \Closure ? $v($user) : $v;
        }
        $code = '';
        if ($site['_ns']) {
            $code .= 'namespace '.$site['_ns']->name->toString().";\n";
            foreach ($site['_ns']->stmts as $s) {
                if ($s instanceof Node\Stmt\Use_ || $s instanceof Node\Stmt\GroupUse) {
                    $code .= $printer->prettyPrint([$s])."\n";
                }
            }
        }
        $skip = array_flip(array_keys($ctx['vars'] ?? []));
        $code .= "return function (array \$__vars) {\nextract(\$__vars);\n";
        foreach ($stmts as $s) {
            // متغيّرٌ ثبّته السياق لا يُعاد حسابه
            if ($s instanceof Node\Stmt\Expression && $s->expr instanceof Node\Expr\Assign && $s->expr->var instanceof Node\Expr\Variable && isset($skip[$s->expr->var->name])) {
                continue;
            }
            $code .= $printer->prettyPrint([$s])."\n";
        }
        $args = array_map(fn ($a) => $printer->prettyPrintExpr($a->value), $site['_args']);
        $code .= 'return ['.implode(', ', array_slice($args, 0, 3))."];\n};";
        $fn = eval($code);
        $cls = $ctx['class'] ?? $site['class'];
        $obj = null;
        if ($cls && class_exists($cls)) {
            $rc = new \ReflectionClass($cls);
            if ($rc->isInstantiable()) {
                try {
                    $obj = app($cls);
                } catch (\Throwable) {
                    $obj = $rc->newInstanceWithoutConstructor();
                }
            }
            $fn = $obj && ! $site['_fn']->isStatic() ? \Closure::bind($fn, $obj, $site['class']) : \Closure::bind($fn, null, $cls);
        }
        // ما تقرؤه القواعد وقت التشغيل: كلُّ جدولٍ ومدخلٍ وإعدادٍ يجب أن يكون سياقًا أو معاملًا (c1/generate.mjs يرفض ما لم يُراجَع)
        \Illuminate\Support\Facades\Cache::flush();
        (new \ReflectionProperty(\App\Support\MarketingSettings::class, 'memo'))->setValue(null, []);
        DB::flushQueryLog();
        DB::enableQueryLog();
        $config = config();
        $traced = new class($config->all()) extends \Illuminate\Config\Repository
        {
            public array $read = [];

            public function get($key, $default = null)
            {
                foreach ((array) $key as $k) {
                    $this->read[(string) $k] = true;
                }

                return parent::get($key, $default);
            }
        };
        app()->instance('config', $traced);
        $request->trace(true);
        TracedUser::$read = [];
        TracedUser::$tracing = true;
        try {
            $r = $fn($vars);
        } finally {
            $request->trace(false);
            TracedUser::$tracing = false;
            app()->instance('config', $config);
            $tables = [];
            foreach (DB::getQueryLog() as $q) {
                preg_match_all('/(?:from|join|into|update) "(\w+)"/', $q['query'], $m);
                $tables += array_flip($m[1]);
            }
            DB::disableQueryLog();
            $sorted = function (array $a) { ksort($a); return array_keys($a); };
            self::$reads = array_filter(['db' => $sorted(array_diff_key($tables, ['cache' => 1])), 'input' => $sorted($request->read), 'user' => $sorted(TracedUser::$read), 'config' => array_values(array_filter($sorted($traced->read), fn ($k) => ! preg_match('/^(app|cache|database|auth|session|logging|view|filesystems)\b/', $k)))]);
        }

        return [$r[0], $r[1] ?? [], $r[2] ?? []];
    }

    /** تسلسلُ قاعدةٍ (أو قائمتها) إلى صيغةٍ يقرؤها TypeScript */
    public static function node($r, string $loc = 'ar')
    {
        if ($r === null || is_string($r)) {
            return $r;
        }
        if (is_scalar($r)) {
            return (string) $r;
        }
        if (is_array($r)) {
            return array_values(array_map(fn ($x) => self::node($x, $loc), $r));
        }
        if ($r instanceof \Closure) {
            $f = new \ReflectionFunction($r);

            return ['closure' => self::closureAt($f), 'vars' => (object) array_filter($f->getStaticVariables(), fn ($v) => $v === null || is_scalar($v))];
        }
        if ($r instanceof ConditionalRules) {
            $g = fn ($p) => (new \ReflectionProperty($r, $p))->getValue($r);
            $c = $g('condition');

            return ['when' => is_bool($c) ? $c : 'closure', 'rules' => self::node($g('rules')), 'else' => self::node($g('defaultRules'))];
        }
        if (($r instanceof Exists || $r instanceof Unique) && $r->queryCallbacks()) {
            return ['db' => (string) $r, 'using' => array_map(function ($cb) {
                $q = DB::table('__t');
                $cb($q);

                return self::wheres($q->wheres);
            }, $r->queryCallbacks())];
        }
        if ($r instanceof \Stringable && ! $r instanceof \Illuminate\Contracts\Validation\Rule) {
            return (string) $r;
        }
        $props = [];
        foreach ((new \ReflectionObject($r))->getProperties() as $p) {
            if (! $p->isStatic() && $p->isInitialized($r)) {
                $v = $p->getValue($r);
                if (is_scalar($v) || is_array($v)) {
                    $props[$p->getName()] = $v;
                }
            }
        }

        return ['class' => get_class($r), 'props' => (object) $props];
    }

    /** اسمٌ ثابت للإغلاق: الصنف::الدالّة التي كُتب فيها (‎{inline}‎ لما كُتب في موضع التحقّق نفسه؛ يميَّز بحقله) */
    private static function closureAt(\ReflectionFunction $f): string
    {
        return preg_match('/^\{closure:(?!.*eval\(\))(.+?)\(\):\d+\}$/', $f->getName(), $m) ? $m[1] : '{inline}';
    }

    private static function wheres(array $w): array
    {
        return array_map(fn ($x) => match ($x['type']) {
            'Basic' => ['t' => 'basic', 'c' => $x['column'], 'o' => $x['operator'], 'v' => $x['value'], 'b' => $x['boolean']],
            'Null' => ['t' => 'null', 'c' => $x['column'], 'b' => $x['boolean']],
            'NotNull' => ['t' => 'notnull', 'c' => $x['column'], 'b' => $x['boolean']],
            'In' => ['t' => 'in', 'c' => $x['column'], 'v' => $x['values'], 'b' => $x['boolean']],
            'NotIn' => ['t' => 'notin', 'c' => $x['column'], 'v' => $x['values'], 'b' => $x['boolean']],
            'Nested' => ['t' => 'nested', 'w' => self::wheres($x['query']->wheres), 'b' => $x['boolean']],
            default => throw new \RuntimeException('where type '.$x['type']),
        }, array_values($w));
    }

    /** أسماء القواعد في عقدةٍ مسلسَلة */
    public static function ruleNames($node): array
    {
        if ($node === null || $node === '') {
            return [];
        }
        if (is_string($node)) {
            // في قائمةٍ النصُّ قاعدةٌ واحدة؛ ومنفردًا تُفصل بـ|
            return array_map(fn ($p) => \Illuminate\Support\Str::snake(\Illuminate\Validation\ValidationRuleParser::parse($p)[0]), preg_match('/^(not_)?regex:/', $node) ? [$node] : explode('|', $node));
        }
        if (isset($node['closure'])) {
            return ['{closure}'];
        }
        if (isset($node['class'])) {
            return ['{'.class_basename($node['class']).'}'];
        }
        if (isset($node['db'])) {
            return [explode(':', $node['db'])[0], '{where-closure}'];
        }
        if (array_key_exists('when', $node)) {
            return array_merge(['{when}'], self::ruleNames($node['rules']), self::ruleNames($node['else']));
        }

        return array_merge([], ...array_map(self::ruleNames(...), $node));
    }
}
