<?php

namespace App\Support;

use Illuminate\Database\Connection;
use Illuminate\Database\Eloquent\Builder as EloquentBuilder;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * البحث لا يفرّق بين حرفٍ كبيرٍ وصغير — والمحرّك يفرّق.
 *
 * كلّ بحثٍ في اللوحة مكتوبٌ بـ`like`. وهي في SQLite — وعليها تجري الاختبارات —
 * لا تفرّق بين `Ahmed` و`ahmed`، وفي PostgreSQL — وعليها يجري الإنتاج — تفرّق.
 * فالحارس أخضرُ عندنا والبحث أعمى عند التاجر:
 *
 *   'Ahmed' LIKE  '%ahmed%'  →  لا شيء
 *   'Ahmed' ILIKE '%ahmed%'  →  يُوجَد
 *
 * وأثرُه على قسم العملاء مباشر: الاسم الإنجليزيّ يُكتب كما يشاء كاتبه،
 * والبريد يُكتب بحروفٍ كبيرة في نصف البطاقات — فمن بحث عن عميلٍ يعرف أنّه
 * موجود لا يجده، فيضيفه ثانيةً. سجلّان لشخصٍ واحد، ونقاطُ ولائه بينهما.
 *
 * ولا يظهر هذا في أيّ اختبار ما دامت الاختبارات على محرّكٍ لا يفرّق.
 */
class Search
{
    /** المُعامِل الذي يفهمه محرّك القاعدة الجاري */
    public static function like(?string $connection = null): string
    {
        return self::operatorFor(DB::connection($connection)->getDriverName());
    }

    /**
     * نصّ البحث كما يُبحث به — لا كما وصل.
     *
     * `%` في `LIKE` تعني «أيّ شيء»، وهي تصل من صندوق البحث كما يكتبها صاحبها.
     * فمن كتب `%` وحده رأى **كلّ** ما يُؤذن له به: المنتجات والطلبات والعملاء
     * والموردين دفعةً واحدة. ولا تسرّب في ذلك — القيود على المتجر والصلاحية
     * قائمة — لكنّه بحثٌ لا يبحث.
     *
     * وأسوأ منه أنّ ما يُطلب لا يُوجد: صنفٌ اسمه «خصم 50%» يُكتب اسمه كاملًا
     * فتُرَدّ الشاشة بكلّ شيءٍ إلّاه.
     *
     * و`_` تبقى: هي «أيّ حرفٍ واحد»، ونزعُها يمنع إيجاد ما فيه شرطةٌ سفليّة
     * أصلًا — `SKU_12` يصير `SKU12` فلا يطابق شيئًا. وإبقاؤها يوسّع المطابقة
     * حرفًا واحدًا لا أكثر، وذلك أهون من ألّا يُوجد ما هو موجود.
     */
    public static function term(Request $request, string $key = 'q'): string
    {
        return trim(str_replace('%', '', (string) $request->query($key)));
    }

    /** مفصولٌ عن الاتصال ليُختبَر لكل محرّك دون قاعدةٍ منه */
    public static function operatorFor(string $driver): string
    {
        return $driver === 'pgsql' ? 'ilike' : 'like';
    }

    /*
     * ═══ القاعدةُ الواحدة: لغةُ الواجهة لا شأن لها بالبحث ═══
     *
     * كان كلُّ موضعٍ يكتب بحثَه بيده: هذا يقرأ الاسمين وذاك الاسمَ الظاهر
     * وحده، وهذا يساوي «أحمد» بـ«احمد» وذاك لا. فيُوجَد الصنفُ في شاشةٍ ولا
     * يُوجَد في أخرى بالكلمات نفسها.
     *
     * والقاعدةُ هنا، ونظيرتُها حرفًا بحرف في الواجهة (`resources/js/lib/search.ts`)،
     * يحرسهما ملفُّ أمثلةٍ واحد (`tests/fixtures/search-fold.json`):
     *
     * - **التطبيعُ للمطابقة وحدها** (`fold`): حالةُ الأحرف، والأرقامُ العربيّة،
     *   والتشكيلُ والتطويل، و«أ إ آ ٱ ى ة ؤ ئ». ولا يُكتب منه شيءٌ في القاعدة:
     *   ما كتبه المستخدمُ يُحفظ ويُعرض كما كتبه.
     * - **كلماتٌ تُطلب جميعًا بأيّ ترتيب** (`match`): «ورد Large» تجد
     *   «باقة ورد Large» و«Large باقة ورد»، وجزءُ الكلمة يكفي.
     * - **التطابقُ التامّ أوّلًا** (`rank`): الرمزُ والباركودُ كما كُتبا، ثمّ
     *   الاسمُ كما كُتب، ثمّ ما يبدأ به، ثمّ الباقي.
     * - **ولا ترجمة**: الاسمُ الإنجليزيّ يُبحث فيه إن حفظه التاجر — ولا يُخترع
     *   له اسمٌ لم يكتبه.
     */

    /** ما يُستبدل حرفًا بحرف — والأرقامُ العربيّة والفارسيّة إلى إنجليزيّة */
    private const FOLD_FROM = 'أإآٱىةؤئ٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹';

    private const FOLD_TO = 'اااايهوي01234567890123456789';

    /** ما يسقط: التشكيلُ (U+064B–U+065F) والألفُ الخنجريّة (U+0670) والتطويل (U+0640) */
    private const FOLD_DROP = '/[\x{064B}-\x{065F}\x{0670}\x{0640}]/u';

    /** أكثرُ الكلمات التي يُبحث بها — ما بعدها لا يزيد البحثَ دقّةً بل كلفة */
    private const MAX_WORDS = 8;

    /** حرفُ الهروب في `LIKE` — لا معنى له في الأسماء ولا في الرموز */
    private const ESCAPE = '!';

    /** النصُّ كما يُقارَن — لا كما يُحفظ */
    public static function fold(?string $text): string
    {
        $text = mb_strtolower((string) $text, 'UTF-8');
        $text = strtr($text, self::pairs());
        $text = (string) preg_replace(self::FOLD_DROP, '', $text);

        return trim((string) preg_replace('/\s+/u', ' ', $text));
    }

    /**
     * كلماتُ المكتوب بعد التطبيع.
     *
     * @return list<string>
     */
    public static function words(?string $text): array
    {
        $folded = self::fold($text);

        return $folded === '' ? [] : array_slice(explode(' ', $folded), 0, self::MAX_WORDS);
    }

    /**
     * هل يطابق الصفُّ ما كُتب؟ — للقوائم التي تُرشَّح في الذاكرة لا في القاعدة.
     *
     * كلُّ كلمةٍ في أحد الحقول. والحقولُ يفصلها سطرٌ جديد: الكلمةُ بلا مسافة،
     * فلا تقع مطابقةٌ تبدأ في آخر الاسم وتنتهي في أوّل الرمز.
     */
    public static function matches(?string $term, ?string ...$fields): bool
    {
        $hay = implode("\n", array_map(fn ($f) => self::fold($f), $fields));

        foreach (self::words($term) as $word) {
            if (! str_contains($hay, $word)) {
                return false;
            }
        }

        return true;
    }

    /**
     * شرطُ البحث في الاستعلام — كلُّ كلمةٍ في أحد الأعمدة.
     *
     * والعمودُ يُطبَّع داخل الاستعلام نفسه (`folded`) لا في القاعدة: لا عمودَ
     * جديد ولا هجرة ولا صفَّ يُعاد كتابتُه. و`$also` لما يطابق الكلمةَ من
     * غير الأعمدة (علاقةٌ أو أرقامُ هاتف) — يُضاف «أو» داخل كلّ كلمة.
     *
     * @template TQuery of EloquentBuilder|QueryBuilder
     *
     * @param  TQuery  $query
     * @param  list<string>  $columns
     * @param  (\Closure(EloquentBuilder|QueryBuilder, string): void)|null  $also
     * @return TQuery
     */
    public static function match(EloquentBuilder|QueryBuilder $query, array $columns, ?string $term, ?\Closure $also = null): EloquentBuilder|QueryBuilder
    {
        foreach (self::words($term) as $word) {
            $query->where(function ($w) use ($columns, $word, $also) {
                self::any($w, $columns, $word);
                if ($also !== null) {
                    $also($w, $word);
                }
            });
        }

        return $query;
    }

    /**
     * كلمةٌ واحدة في أيّ عمودٍ من الأعمدة — «أو» بينها.
     *
     * والكلمةُ مطبَّعةٌ أصلًا (`words`)، فلا تُطبَّع ثانية. و`%` و`_` فيها
     * حرفان كما كُتبا — تُهرَّب، فـ`SKU_12` يطابق `SKU_12` وحده.
     *
     * @param  list<string>  $columns
     */
    public static function any(EloquentBuilder|QueryBuilder $query, array $columns, string $word): EloquentBuilder|QueryBuilder
    {
        [$grammar, $driver] = self::engine($query);
        $pattern = '%'.self::escape($word).'%';

        foreach ($columns as $column) {
            $query->orWhereRaw(self::folded($grammar->wrap($column), $driver).' '.self::operatorFor($driver).' ? escape \''.self::ESCAPE.'\'', [$pattern]);
        }

        return $query;
    }

    /**
     * الأقربُ أوّلًا — ترتيبٌ يسبق ترتيبَ الاستعلام نفسه.
     *
     *   0  الرمزُ أو الباركودُ كما كُتب (قارئُ الباركود يكتبه ثمّ Enter)
     *   1  الاسمُ كما كُتب
     *   2  الاسمُ يبدأ بالمكتوب
     *   3  ما سوى ذلك ممّا طابق
     *
     * ويُنادى قبل `orderBy` الأصليّ ليكون هو الأوّل، وذاك يفصل بين المتساويين.
     *
     * @param  list<string>  $codes
     * @param  list<string>  $names
     */
    public static function rank(EloquentBuilder|QueryBuilder $query, array $codes, array $names, ?string $term): EloquentBuilder|QueryBuilder
    {
        $rank = self::rankSql($query, $codes, $names, $term);

        return $rank === null ? $query : $query->orderByRaw($rank[0], $rank[1]);
    }

    /**
     * عبارةُ الدرجة وقيمُها — `null` إن لم يُكتب شيء.
     *
     * @param  list<string>  $codes
     * @param  list<string>  $names
     * @return array{0: string, 1: list<string>}|null
     */
    public static function rankSql(EloquentBuilder|QueryBuilder $query, array $codes, array $names, ?string $term): ?array
    {
        $folded = self::fold($term);
        if ($folded === '') {
            return null;
        }

        [$grammar, $driver] = self::engine($query);
        $op = self::operatorFor($driver);
        $exact = self::escape($folded);
        $test = fn (array $columns, string $pattern) => $columns === [] ? ['1 = 0', []] : [
            '('.implode(' or ', array_map(fn ($c) => self::folded($grammar->wrap($c), $driver)." {$op} ? escape '".self::ESCAPE."'", $columns)).')',
            array_fill(0, count($columns), $pattern),
        ];

        [$code, $codeBind] = $test($codes, $exact);
        [$name, $nameBind] = $test($names, $exact);
        [$start, $startBind] = $test($names, $exact.'%');

        return ["case when {$code} then 0 when {$name} then 1 when {$start} then 2 else 3 end", [...$codeBind, ...$nameBind, ...$startBind]];
    }

    /**
     * العمودُ مطبَّعًا بلغة المحرّك — القاعدةُ نفسُها التي في `fold`.
     *
     * PostgreSQL (الإنتاج) يفعلها بـ`translate` واحدة: ما في الأوّل بلا مقابلٍ
     * في الثاني يسقط، وحالةُ الأحرف يتولّاها `ilike`. وSQLite (الاختبارات
     * والتطوير) بلا `translate`، وخمسون `replace` متداخلة تفيض بمحلّله — فتُعلَّم
     * دالّةً واحدة هي `fold` نفسُها (`teach`). والمسافاتُ لا تعني شيئًا هنا:
     * كلُّ كلمةٍ تُطلب وحدها.
     */
    public static function folded(string $wrapped, string $driver): string
    {
        if ($driver === 'pgsql') {
            return "translate({$wrapped}, '".self::FOLD_FROM.implode('', self::dropped())."', '".self::FOLD_TO."')";
        }

        if ($driver === 'sqlite') {
            return self::SQLITE_FOLD."({$wrapped})";
        }

        return "lower({$wrapped})";
    }

    /** اسمُ الدالّة التي تُعلَّمها اتصالاتُ SQLite */
    private const SQLITE_FOLD = 'abaad_fold';

    /** @var \WeakMap<\PDO, true>|null اتصالاتٌ عُلِّمت الدالّة — تُنسى مع اتصالها */
    private static ?\WeakMap $taught = null;

    /**
     * يُعلّم اتصالَ SQLite دالّةَ التطبيع مرّةً — `fold` نفسُها لا نسخةٌ منها.
     *
     * وتُعلَّم عند أوّل بحث على الاتصال، فاتصالٌ جديد (بعد تفريغ القاعدة في
     * اختبار) يُعلَّم من جديد. والدالّةُ ثابتةُ الجواب (`DETERMINISTIC`).
     */
    private static function teach(Connection $connection): void
    {
        if ($connection->getDriverName() !== 'sqlite') {
            return;
        }

        self::$taught ??= new \WeakMap;
        $fold = static fn ($value) => $value === null ? null : self::fold((string) $value);

        foreach ([$connection->getPdo(), $connection->getReadPdo()] as $pdo) {
            if (! $pdo instanceof \PDO || isset(self::$taught[$pdo])) {
                continue;
            }
            if ($pdo instanceof \Pdo\Sqlite) {
                $pdo->createFunction(self::SQLITE_FOLD, $fold, 1, \Pdo\Sqlite::DETERMINISTIC);
            } else {
                $pdo->sqliteCreateFunction(self::SQLITE_FOLD, $fold, 1, \PDO::SQLITE_DETERMINISTIC); // @phpstan-ignore method.notFound
            }
            self::$taught[$pdo] = true;
        }
    }

    /** @return array<string, string> */
    private static function pairs(): array
    {
        return array_combine(mb_str_split(self::FOLD_FROM), mb_str_split(self::FOLD_TO));
    }

    /** @return list<string> */
    private static function dropped(): array
    {
        $chars = [];
        foreach ([...range(0x064B, 0x065F), 0x0670, 0x0640] as $code) {
            $chars[] = mb_chr($code, 'UTF-8');
        }

        return $chars;
    }

    private static function escape(string $text): string
    {
        return str_replace([self::ESCAPE, '%', '_'], [self::ESCAPE.self::ESCAPE, self::ESCAPE.'%', self::ESCAPE.'_'], $text);
    }

    /** @return array{0: \Illuminate\Database\Grammar, 1: string} */
    private static function engine(EloquentBuilder|QueryBuilder $query): array
    {
        $base = $query instanceof EloquentBuilder ? $query->getQuery() : $query;
        self::teach($base->getConnection());

        return [$base->getGrammar(), $base->getConnection()->getDriverName()];
    }
}
