<?php

namespace App\Support;

use App\Models\Business;
use App\Models\PurgeRun;
use App\Support\Purge\Offsite;
use App\Support\Purge\Worker;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use Throwable;
use ZipArchive;

/**
 * محوُ شركةٍ من النظام — أرشفةٌ أوّلًا، ثمّ حذف.
 *
 * ═══ ولمَ لا يُترك الأمرُ للتتالي ═══
 *
 * خمسةٌ وسبعون جدولًا تحمل `business_id`، سبعةٌ وستّون منها بقيد
 * `ON DELETE CASCADE`. ولو حُذف صفُّ الشركة وحدَه لبقي ثلاثةٌ ووقع رابع:
 *
 * ١) **ثمانيةُ جداولَ بلا قيدٍ أجنبيٍّ أصلًا** — `users` و`settings`
 *    و`activity_logs` و`branch_stocks` و`point_transactions`
 *    و`import_batches` و`order_prep_checks` و`notification_states`. تبقى
 *    صفوفُها يتيمةً تشير إلى شركةٍ لا وجودَ لها، وأخطرُها `users`: بابُ
 *    دخولٍ مفتوحٌ لحسابٍ بلا شركة.
 *
 * ٢) **`journal_lines → accounts` قيدُه RESTRICT** — وهو القيدُ الوحيد من
 *    نوعه في النظام. والحساباتُ وقيودُها تُحذفان بالتتالي معًا، ولا تضمن
 *    PostgreSQL ترتيبًا بينهما — فقد يقع `foreign key violation` ويُترك
 *    المحوُ ناقصًا. فتُحذف السطورُ قبل الحسابات صراحةً.
 *
 * ٣) **الملفّاتُ على القرص لا يمسّها قيد** — تبقى بلا صفٍّ يشير إليها، فلا
 *    تُقرأ ولا تُحذف بعدها أبدًا.
 *
 * ٤) **الأرشفة** لا يفعلها قيد. ودفاترُ التاجر تُحفظ عشر سنين بحكم قانون
 *    ضريبة القيمة المضافة وقانون ضريبة الدخل في عُمان — فلا تُمحى قبل أن
 *    تُكتب في أرشيفٍ يُتحقّق منه.
 *
 * ═══ والترتيب ═══
 *
 * أرشفةٌ ← تحقّقٌ من الأرشيف ← معاملةُ قاعدةٍ واحدة ← ملفّات ← سجلّ.
 *
 * والملفّاتُ بعد المعاملة لا داخلَها: تراجعُ المعاملة يُعيد الصفوف ولا
 * يُعيد ملفًّا مُحي. فما يُحذف منها بعد أن يستقرّ المحوُ في القاعدة، وما
 * يسقط منها يُقال في النتيجة ولا يُبتلع.
 */
final class BusinessPurge
{
    /** قرصُ الأرشيف ومجلّده — بعيدًا عن `public`، لا يُفتح برابط */
    public const DISK = 'local';

    public const DIR = 'business-purges';

    /**
     * دفاترُ تُؤرشَف قبل المحو.
     *
     * ═══ ولمَ هذه دون غيرها ═══
     *
     * ما يُقرأ في مراجعةٍ محاسبيّةٍ أو ضريبيّة: المستنداتُ وسطورُها، والقيودُ
     * وحساباتُها، وما يلزم لقراءتها (العملاءُ والمورّدون والأصنافُ والفروعُ
     * والعملة). وعدادُ صفوف **كلّ** جدولٍ مشمولٍ يُكتب في البيان على كلّ
     * حال — فالأرشيفُ يقول ما حُفظ وما مُحي.
     *
     * @var list<string>
     */
    public const BOOKS = [
        'businesses', 'branches', 'currencies',
        'customers', 'suppliers', 'products', 'product_variants',
        'orders', 'order_items',
        'customer_invoices', 'customer_invoice_items', 'customer_invoice_orders', 'customer_invoice_attachments',
        'customer_payments', 'customer_payment_allocations', 'customer_credit_notes', 'customer_credit_note_orders',
        // وما رُدّ من قطع البوتيك بإشعارٍ قبل ورقته وخُصم منها — سندُ ما نقص من مستحقّها
        'boutique_return_nettings',
        'customer_invoice_revisions', 'customer_debit_notes', 'financial_corrections',
        'customer_payment_links', 'paymob_settlements', 'paymob_settlement_items',
        'purchase_orders', 'purchase_order_items', 'supplier_invoices',
        'goods_receipt_notes', 'goods_receipt_note_items',
        'delivery_notes', 'delivery_note_items',
        'projects', 'quotations', 'quotation_items',
        'accounts', 'journal_entries', 'journal_lines',
        'expenses', 'expense_types',
        'payroll_runs', 'payroll_lines',
        'bank_accounts', 'bank_statement_lines',
        'inventory_movements', 'stock_adjustments',
        'invoices', 'subscriptions', 'transactions',
    ];

    /**
     * مجلّداتُ الملفّات المملوكةُ لهذه الشركة وحدَها — تُؤرشَف ثمّ تُحذف.
     *
     * ومجلّدٌ باسم المعرّف لا نمطٌ يُطابَق: الحذفُ يقع على مسارٍ يُبنى من
     * رقمٍ صحيح، فلا يبلغ ملفَّ جارٍ بحال.
     *
     * @var list<string>
     */
    private const KEPT_DIRS = ['customer-invoices', 'expenses', 'supplier-invoices', 'receipts'];

    /** ملفّاتٌ تُحذف ولا تُؤرشَف — لا وزنَ محاسبيَّ لها */
    /** ‏وفهرسُ بصمات صوره (`ImageFingerprints`) — دليلٌ لا سجلّ، يذهب معه */
    private const DROP_DIRS = ['gift-cards/kept', 'image-fingerprints', ChannelAutomations::FILES_DIR];

    /**
     * أعمدةُ ملفّاتٍ على قرص `public` — تُقرأ قيمُها فتُحذف ملفّاتُها.
     *
     * وهي مجلّداتٌ مشتركةٌ بين الشركات (`logos/`, `products/`)، فلا يُحذف
     * مجلّدٌ ولا نمط: يُقرأ مسارُ كلّ صفٍّ من صفوف هذه الشركة وحدَها.
     *
     * @var list<array{0:string,1:string}>
     */
    private const PUBLIC_FILES = [
        ['businesses', 'logo'],
        ['products', 'image'],
        ['product_images', 'path'],
        ['users', 'avatar'],
    ];

    public static function enabled(): bool
    {
        return (bool) config('purge.enabled', false);
    }

    /**
     * بوّابةُ الطلب — تُسأل قبل أن يُنشأ صفٌّ أو تُصفَّ مهمّة.
     *
     * ثلاثٌ معًا: المفتاحُ مفتوح، وعاملُ طابورٍ يسحب، وتخزينٌ مستقلٌّ
     * يُكتب عليه ويُقرأ. وتُسأل في المتحكّم ليقرأ من ضغط ما ينقص في
     * شاشته — لا أن يُصفَّ عملٌ ينتظر ما لا يأتي.
     *
     * @throws RuntimeException بكلمةٍ تُقرأ على الشاشة
     */
    public static function gate(): void
    {
        self::assertOpen();

        Worker::assertReady();
        Offsite::assertReady();
    }

    /**
     * وبوّابةُ التنفيذ — والعاملُ لا يُسأل عن نفسه.
     *
     * ═══ ولمَ سؤالان لا سؤال ═══
     *
     * بين الضغطة والتنفيذ طابور: عاملٌ يلتقط المهمّةَ بعد دقائقَ قد تكون
     * الإعداداتُ فيها تبدّلت — أُقفل المفتاح، أو سُحبت مفاتيحُ التخزين.
     * فيُسأل المفتاحُ والتخزينُ ثانيةً عند الفعل.
     *
     * أمّا «أثمّ عاملٌ يسحب من الطابور؟» فسؤالٌ لا معنى له في جوف العامل
     * وهو يسحب: جوابُه ماثلٌ في أنّ هذا السطرَ يُنفَّذ. وسؤالُه هنا كان
     * يُسقط الحذفَ بجوابٍ خاطئ — `pgrep` من داخل المهمّة ردّ صفرًا وعاملُها
     * قائمٌ يعمل. وحارسٌ يمنع الفعلَ الصحيحَ ليس حراسة.
     *
     * @throws RuntimeException بكلمةٍ تُقرأ على الشاشة
     */
    public static function gateAtRun(): void
    {
        self::assertOpen();

        Offsite::assertReady();
    }

    private static function assertOpen(): void
    {
        if (! self::enabled()) {
            throw new RuntimeException(__('الحذف النهائي مُقفل على هذا الخادم.'));
        }
    }

    /**
     * يُنفَّذ الحذفُ على مراحل، وصفُّه يقول أين وصل.
     *
     * ═══ والترتيبُ حارسٌ لا تنظيم ═══
     *
     * أرشفةٌ ← تحقّقٌ محلّيّ ← نسخةٌ مشفَّرةٌ بعيدة ← **استعادةٌ حقيقيّة**
     * ← محوُ صفوفٍ ← محوُ ملفّاتٍ ← سجلّ. ولا يُمحى صفٌّ واحدٌ قبل أن
     * تُنزَّل النسخةُ البعيدةُ وتُفكّ ويُفتح ملفُّها ويُقرأ بيانُه — فما
     * لم يُستعَد الأرشيفُ بالفعل لم يُثبت أنّه أرشيف.
     *
     * @return array{archive:string, sha256:string, bytes:int, rows:array<string,int>, users:int, files:int, failures:list<string>}
     */
    public static function execute(PurgeRun $run): array
    {
        self::gateAtRun();

        $bid = (int) $run->business_id;

        /*
         * ولا تُنفَّذ مرّتين بالتزامن.
         *
         * ضغطتان على الزرّ، أو عاملان يلتقطان مهمّتين، يُشغّلان مساريَن على
         * الصفوف نفسِها: الثاني يقرأ ما محاه الأوّل فيكتب أرشيفًا ناقصًا
         * ويسجّل نجاحًا لم يقع. والقفلُ لا يُنتظر — الثاني يُردّ بكلمته.
         *
         * وفريدُ `business_id` في القاعدة هو الحارسُ الدائم؛ وهذا يمنع
         * التزامنَ في اللحظة. ولكلٍّ موضعُه.
         */
        $lock = Cache::lock('business-purge:'.$bid, 3600);

        if (! $lock->get()) {
            throw new RuntimeException(__('حذفُ هذه الشركة جارٍ الآن — انتظر حتّى ينتهي.'));
        }

        try {
            $business = Business::find($bid);

            /*
             * شركةٌ لا وجودَ لها ومحاولةٌ تُعاد: تمّ الفعلُ في مرّةٍ سابقة.
             *
             * وإعادةُ محاولةٍ على ما تمّ لا تُعيد محوًا ولا تُنشئ أرشيفًا
             * ثانيًا — تقول «تمّ» وتسكت. وهذا معنى أن تكون الإعادةُ آمنة.
             */
            if ($business === null) {
                $run->update([
                    'status' => PurgeRun::DONE,
                    'stage' => PurgeRun::FINISHED,
                    'finished_at' => $run->finished_at ?? now(),
                    'error' => null,
                ]);

                return [
                    'archive' => (string) $run->archive_path,
                    'sha256' => (string) $run->archive_sha256,
                    'bytes' => (int) $run->archive_bytes,
                    'rows' => [],
                    'users' => (int) $run->users_deleted,
                    'files' => (int) $run->files_deleted,
                    'failures' => $run->failures ?? [],
                ];
            }

            $name = (string) $business->name;

            $run->update([
                'status' => PurgeRun::RUNNING,
                'started_at' => $run->started_at ?? now(),
                'error' => null,
            ]);

            $counts = self::counts($bid);

            /*
             * وأرشيفٌ ثبتت استعادتُه لا يُعاد بناؤه.
             *
             * محاولةٌ سقطت وهي تمحو الصفوفَ وقد تمّ أرشيفُها: إعادةُ الأرشفة
             * تقرأ صفوفًا نصفَ ممحوّةٍ فتكتب أرشيفًا أنقصَ من الأوّل، ثمّ
             * تدفع الأوّلَ الصحيحَ عن مكانه. فيُقرأ الصفُّ ويُكمل من حيث وقف.
             */
            if ($run->archiveProven()) {
                $archive = [
                    'path' => (string) $run->archive_path,
                    'sha256' => (string) $run->archive_sha256,
                    'bytes' => (int) $run->archive_bytes,
                    'entries' => 0,
                ];
            } else {
                $run->update(['stage' => PurgeRun::ARCHIVING]);

                $archive = self::archive($business, [
                    'id' => $run->requested_by,
                    'name' => (string) ($run->requested_by_name ?? '—'),
                ], $counts);

                self::verify($archive['path']);

                $run->update([
                    'archive_path' => $archive['path'],
                    'archive_sha256' => $archive['sha256'],
                    'archive_bytes' => $archive['bytes'],
                    'rows_total' => array_sum($counts),
                ]);

                $run->update(['stage' => PurgeRun::UPLOADING]);

                $offsite = Offsite::store(
                    Storage::disk(self::DISK)->path($archive['path']),
                    $archive['sha256'],
                    $bid,
                );

                $run->update([
                    'offsite_disk' => Offsite::disk(),
                    'offsite_path' => $offsite['path'],
                    'offsite_sha256' => $offsite['sha256'],
                    'offsite_bytes' => $offsite['bytes'],
                ]);

                /* واستعادةٌ حقيقيّةٌ من البعيد — تُنزَّل وتُفكّ وتُفتح وتُقرأ */
                $run->update(['stage' => PurgeRun::VERIFYING]);

                Offsite::assertRestorable((string) Offsite::disk(), $offsite['path'], $archive['sha256']);

                $run->update(['verified_at' => now()]);
            }

            /*
             * وحارسٌ أخيرٌ قبل أوّل حذف.
             *
             * الشروطُ أعلاه تكفي، وهذا يسألها مرّةً أخرى من القاعدة لا من
             * الذاكرة: فرعٌ جديدٌ يُكتب غدًا فوق هذا الملفّ وينسى خطوةً
             * يجد هنا بابًا مغلقًا. وما لا تراجعَ فيه يُسأل مرّتين.
             */
            if (! $run->fresh()?->archiveProven()) {
                throw new RuntimeException(__('لم يثبت الأرشيف ولا نسخته — أُلغي الحذف ولم يُمسّ شيء.'));
            }

            /* مساراتُ `public` تُقرأ قبل المحو — بعده لا صفَّ يُقرأ منه مسار */
            $shared = self::publicPaths($bid);

            $run->update(['stage' => PurgeRun::DELETING]);

            $users = self::wipe($bid);

            $run->update(['stage' => PurgeRun::FILES, 'users_deleted' => $users]);

            $files = self::files($bid, $shared);

            Activity::log('deleted', self::record($name, $bid, $archive, $counts, $users, $files), [
                /* خارجَ نطاق الشركة — صفٌّ يبقى بعد أن يزول صاحبُه */
                'business_id' => null,
                'subject_type' => Business::class,
                'subject_id' => $bid,
            ]);

            $run->update([
                'status' => PurgeRun::DONE,
                'stage' => PurgeRun::FINISHED,
                'files_deleted' => $files['deleted'],
                'failures' => $files['failures'] === [] ? null : $files['failures'],
                'finished_at' => now(),
            ]);

            return [
                'archive' => $archive['path'],
                'sha256' => $archive['sha256'],
                'bytes' => $archive['bytes'],
                'rows' => $counts,
                'users' => $users,
                'files' => $files['deleted'],
                'failures' => $files['failures'],
            ];
        } catch (Throwable $e) {
            /*
             * والسقوطُ يُكتب في الصفّ ثمّ يُرفع كما هو.
             *
             * يُكتب ليقرأه من ينظر في الشاشة، ويُرفع ليراه الطابورُ فيضع
             * المهمّةَ في الفاشلات — فلا تُقرأ «فشلت» في مكانٍ و«نجحت» في آخر.
             * وعطبُ القاعدة يُكتب «أعد المحاولة»، ونصُّه في السجلّ وحدَه (`Refusal`).
             */
            $run->update([
                'status' => PurgeRun::FAILED,
                'error' => mb_substr(Refusal::message($e), 0, 480),
                'finished_at' => now(),
            ]);

            throw $e;
        } finally {
            $lock->release();
        }
    }

    /* ═══════════════════ العدّ ═══════════════════ */

    /**
     * عددُ صفوف كلّ جدولٍ يحمل معرّف هذه الشركة.
     *
     * يُقرأ من المخطَّط لا من قائمةٍ مكتوبة: جدولٌ يُستحدَث غدًا بعمود
     * `business_id` يدخل العدَّ والمحوَ بلا سطرٍ يُكتب له هنا.
     *
     * @return array<string,int>
     */
    public static function counts(int $bid): array
    {
        $out = [];

        foreach (self::scoped() as $table) {
            $n = DB::table($table)->where('business_id', $bid)->count();

            if ($n > 0) {
                $out[$table] = $n;
            }
        }

        return $out;
    }

    /** @return list<string> */
    public static function scoped(): array
    {
        /*
         * وجداولُ تُستثنى — ومنها ما يوثّق الفعلَ نفسَه.
         *
         * `business_purges` يحمل `business_id` ككلّ جدولٍ آخر، فكان يدخل
         * المحوَ فيمحو صفَّه الذي يقول «مُحيت هذه الشركة ومن محاها ومتى».
         * وهو الخطرُ عينُه الذي جُعل من أجله `business_id = null` في سطر
         * سجلّ النشاط: دليلٌ يُمحى مع المدلول لا يُقرأ بعد.
         *
         * وكشفه حارسٌ لا مراجعة: المحوُ نجح، ثمّ لم يبقَ ما يقول إنّه نجح.
         */
        $skip = ['migrations', 'cache', 'cache_locks', 'jobs', 'job_batches', 'failed_jobs',
            'sessions', 'password_reset_tokens', 'businesses', 'business_purges'];

        return collect(Schema::getTableListing())
            ->map(fn ($t) => str_contains($t, '.') ? substr(strrchr($t, '.'), 1) : $t)
            ->reject(fn ($t) => in_array($t, $skip, true) || str_starts_with($t, 'sqlite_'))
            ->filter(fn ($t) => Schema::hasColumn($t, 'business_id'))
            ->values()
            ->all();
    }

    /* ═══════════════════ الأرشيف ═══════════════════ */

    /**
     * ملفٌّ واحدٌ يحمل الدفاترَ والمرفقاتِ وبيانًا بما فيه.
     *
     * @param  array{id:int|null, name:string}  $actor  من طلب الحذف — اسمٌ ومعرّف، لا أكثر
     * @param  array<string,int>  $counts
     * @return array{path:string, sha256:string, bytes:int, entries:int}
     */
    private static function archive(Business $business, array $actor, array $counts): array
    {
        $disk = Storage::disk(self::DISK);
        $disk->makeDirectory(self::DIR);

        $rel = self::DIR.'/'.$business->id.'-'.now()->format('Ymd-His').'.zip';
        $abs = $disk->path($rel);

        /*
         * والمجلَّدُ يُسأل عنه قبل الفتح.
         *
         * `ZipArchive::open` على مسارٍ لا مجلَّدَ له يرفع تحذيرَ PHP قبل أن
         * يردّ كذبًا — ويصير التحذيرُ استثناءً لا يقوله أحد. فيُسأل هنا
         * ويُقال بكلمةٍ تُقرأ.
         */
        if (! is_dir(dirname($abs))) {
            throw new RuntimeException(__('تعذّر تهيئة مجلّد الأرشيف — أُلغي الحذف ولم يُمسّ شيء.'));
        }

        $zip = new ZipArchive;

        if ($zip->open($abs, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
            throw new RuntimeException(__('تعذّر إنشاء ملفّ الأرشيف — أُلغي الحذف ولم يُمسّ شيء.'));
        }

        $bid = (int) $business->id;
        $sheets = [];

        foreach (self::BOOKS as $table) {
            if (! Schema::hasTable($table)) {
                continue;
            }

            $rows = $table === 'businesses'
                ? DB::table($table)->where('id', $bid)->get()
                : (Schema::hasColumn($table, 'business_id')
                    ? DB::table($table)->where('business_id', $bid)->get()
                    : self::viaParent($table, $bid));

            if ($rows === null) {
                continue;
            }

            $csv = self::csv($rows->map(fn ($r) => (array) $r)->all());
            $zip->addFromString("books/{$table}.csv", $csv);
            $sheets[$table] = ['rows' => $rows->count(), 'sha256' => hash('sha256', $csv)];
        }

        $files = self::copyInto($zip, $bid);

        $manifest = [
            'schema' => 1,
            'business' => ['id' => $bid, 'name' => $business->name, 'created_at' => (string) $business->created_at],
            'purged_at' => now()->toIso8601String(),
            'purged_by' => ['id' => $actor['id'], 'name' => $actor['name']],
            'retention' => 'سجلات محاسبية — تُحفظ ولا تُحذف. انظر config/purge.php وتقرير المهمة.',
            'books' => $sheets,
            'files' => $files,
            /* وعدّادُ كلّ جدولٍ مشمولٍ — الأرشيفُ يقول ما حُفظ وما مُحي */
            'row_counts' => $counts,
        ];

        $zip->addFromString('manifest.json', json_encode($manifest, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));
        $zip->close();

        return [
            'path' => $rel,
            'sha256' => hash_file('sha256', $abs),
            'bytes' => (int) filesize($abs),
            'entries' => count($sheets) + count($files) + 1,
        ];
    }

    /**
     * جدولٌ يُكتب نصًّا — رؤوسٌ ثمّ صفوف.
     *
     * وCSV لا JSON: يُفتح في أيّ برنامج جداولَ يفتحه محاسب، ويُقرأ بعد عشر
     * سنين بلا أداةٍ خاصّة. و`\xEF\xBB\xBF` في صدره ليُقرأ العربيُّ في
     * Excel — بدونها تصير أسماءُ الأصناف رموزًا.
     *
     * @param  list<array<string,mixed>>  $rows
     */
    private static function csv(array $rows): string
    {
        if ($rows === []) {
            return '';
        }

        $out = fopen('php://temp', 'r+');
        fputcsv($out, array_keys($rows[0]));

        foreach ($rows as $row) {
            fputcsv($out, array_map(
                fn ($v) => $v === null ? '' : (is_scalar($v) ? (string) $v : json_encode($v, JSON_UNESCAPED_UNICODE)),
                $row,
            ));
        }

        rewind($out);
        $csv = (string) stream_get_contents($out);
        fclose($out);

        return "\xEF\xBB\xBF".$csv;
    }

    /** بنودٌ لا تحمل المعرّف — تُقرأ عبر أبيها */
    private static function viaParent(string $table, int $bid): ?Collection
    {
        $links = [
            'order_items' => ['orders', 'order_id'],
            'purchase_order_items' => ['purchase_orders', 'purchase_order_id'],
            'delivery_note_items' => ['delivery_notes', 'delivery_note_id'],
            'goods_receipt_note_items' => ['goods_receipt_notes', 'goods_receipt_note_id'],
            'payroll_lines' => ['payroll_runs', 'payroll_run_id'],
            'journal_lines' => ['journal_entries', 'journal_entry_id'],
            'customer_invoice_items' => ['customer_invoices', 'customer_invoice_id'],
            'quotation_items' => ['quotations', 'quotation_id'],
            'customer_invoice_orders' => ['customer_invoices', 'customer_invoice_id'],
            'customer_payment_allocations' => ['customer_payments', 'customer_payment_id'],
        ];

        if (! isset($links[$table])) {
            return null;
        }

        [$parent, $key] = $links[$table];

        if (! Schema::hasTable($parent) || ! Schema::hasColumn($table, $key)) {
            return null;
        }

        return DB::table($table)
            ->whereIn($key, DB::table($parent)->where('business_id', $bid)->pluck('id'))
            ->get();
    }

    /**
     * مرفقاتُ الدفاتر تُنسَخ إلى الأرشيف قبل أن تُحذف نسختُها العاملة.
     *
     * @return list<array{path:string, bytes:int, sha256:string}>
     */
    private static function copyInto(ZipArchive $zip, int $bid): array
    {
        $disk = Storage::disk(self::DISK);
        $out = [];

        foreach (self::KEPT_DIRS as $dir) {
            $folder = $dir.'/'.$bid;

            if (! $disk->directoryExists($folder)) {
                continue;
            }

            foreach ($disk->allFiles($folder) as $file) {
                $bytes = $disk->get($file);

                if ($bytes === null) {
                    continue;
                }

                $zip->addFromString('files/'.$file, $bytes);
                $out[] = ['path' => $file, 'bytes' => strlen($bytes), 'sha256' => hash('sha256', $bytes)];
            }
        }

        return $out;
    }

    /**
     * ولا يُمحى شيءٌ قبل أن يُفتح الأرشيفُ ويُقرأ.
     *
     * «كُتب الملفُّ» ليست «الأرشيفُ سليم»: قرصٌ امتلأ في منتصف الكتابة يترك
     * ZIP مبتورًا يُفتح ولا يُقرأ. فيُعاد فتحُه، ويُتحقَّق أنّ البيانَ فيه
     * وأنّه يُقرأ — وإلّا فلا محو.
     */
    private static function verify(string $rel): void
    {
        $abs = Storage::disk(self::DISK)->path($rel);
        $zip = new ZipArchive;

        if ($zip->open($abs, ZipArchive::RDONLY) !== true) {
            throw new RuntimeException(__('الأرشيف لا يُفتح — أُلغي الحذف ولم يُمسّ شيء.'));
        }

        $manifest = $zip->getFromName('manifest.json');
        $bad = $zip->numFiles < 2 || $manifest === false || json_decode((string) $manifest, true) === null;
        $zip->close();

        if ($bad) {
            throw new RuntimeException(__('الأرشيف ناقص — أُلغي الحذف ولم يُمسّ شيء.'));
        }
    }

    /* ═══════════════════ المحو ═══════════════════ */

    /**
     * صفوفُ القاعدة — في معاملةٍ واحدة، الأبناءُ قبل الآباء.
     *
     * @return int عددُ الحسابات التي مُحيت
     */
    private static function wipe(int $bid): int
    {
        return DB::transaction(function () use ($bid) {
            /*
             * أبناءٌ لا يحملون المعرّف — يُحذفون عبر آبائهم أوّلًا.
             *
             * و`journal_lines` أوّلُ السطر لا صدفةً: قيدُها إلى `accounts`
             * هو الـRESTRICT الوحيد في النظام، وحذفُ الحسابات قبلها يُسقط
             * المحوَ كلَّه.
             */
            $viaParent = [
                'journal_lines' => ['journal_entries', 'journal_entry_id'],
                'order_items' => ['orders', 'order_id'],
                'purchase_order_items' => ['purchase_orders', 'purchase_order_id'],
                'delivery_note_items' => ['delivery_notes', 'delivery_note_id'],
                'goods_receipt_note_items' => ['goods_receipt_notes', 'goods_receipt_note_id'],
                'payroll_lines' => ['payroll_runs', 'payroll_run_id'],
                'customer_invoice_items' => ['customer_invoices', 'customer_invoice_id'],
                'quotation_items' => ['quotations', 'quotation_id'],
            'quotation_items' => ['quotations', 'quotation_id'],
                'customer_invoice_orders' => ['customer_invoices', 'customer_invoice_id'],
                'customer_payment_allocations' => ['customer_payments', 'customer_payment_id'],
                'customer_addresses' => ['customers', 'customer_id'],
                'custom_order_fields' => ['custom_order_templates', 'custom_order_template_id'],
                'support_messages' => ['support_conversations', 'conversation_id'],
                'support_reads' => ['support_conversations', 'conversation_id'],
            ];

            foreach ($viaParent as $child => [$parent, $key]) {
                if (! Schema::hasTable($child) || ! Schema::hasTable($parent) || ! Schema::hasColumn($child, $key)) {
                    continue;
                }

                DB::table($child)
                    ->whereIn($key, DB::table($parent)->where('business_id', $bid)->pluck('id'))
                    ->delete();
            }

            $users = self::users($bid);

            foreach (self::scoped() as $table) {
                DB::table($table)->where('business_id', $bid)->delete();
            }

            DB::table('businesses')->where('id', $bid)->delete();

            return $users;
        });
    }

    /**
     * حساباتُ هذه الشركة وحدَها — وجلساتُها ورموزُها معها.
     *
     * ═══ ومديرُ المنصّة محميٌّ بالبناء ═══
     *
     * `users.business_id` عمودٌ واحد: الحسابُ لشركةٍ واحدة، و`null` لمن هو
     * فوق الشركات. فالاختيارُ بـ`where('business_id', $bid)` لا يبلغ مديرَ
     * منصّةٍ أبدًا — والشرطُ الصريحُ `whereNotNull` مكتوبٌ فوقه على كلّ حال،
     * فحارسٌ يُقرأ خيرٌ من حارسٍ يُستنتج.
     *
     * ولا عضويّةَ متعدّدةَ الشركات في هذا المخطَّط: لا جدولَ وصلٍ بين
     * المستخدم والشركة. فمتى أُضيفت وجب أن يُعاد النظرُ هنا — وحارسٌ في
     * الاختبارات يقف لها.
     *
     * @return int عددُ الحسابات المحذوفة
     */
    private static function users(int $bid): int
    {
        $ids = DB::table('users')->whereNotNull('business_id')->where('business_id', $bid)->pluck('id');

        if ($ids->isEmpty()) {
            return 0;
        }

        $emails = DB::table('users')->whereIn('id', $ids)->pluck('email');

        /* الجلسةُ قبل الحساب: جلسةٌ حيّةٌ لحسابٍ محذوف بابٌ يبقى مفتوحًا لحظة */
        if (Schema::hasTable('sessions')) {
            DB::table('sessions')->whereIn('user_id', $ids)->delete();
        }

        if (Schema::hasTable('password_reset_tokens')) {
            DB::table('password_reset_tokens')->whereIn('email', $emails)->delete();
        }

        if (Schema::hasTable('dismissed_notifications')) {
            DB::table('dismissed_notifications')->whereIn('user_id', $ids)->delete();
        }

        if (Schema::hasTable('branch_user')) {
            DB::table('branch_user')->whereIn('user_id', $ids)->delete();
        }

        /* وحذفٌ صريحٌ لا ناعم: `users` تحمل `deleted_at`، والمحوُ محوٌ */
        DB::table('users')->whereIn('id', $ids)->delete();

        return $ids->count();
    }

    /* ═══════════════════ الملفّات ═══════════════════ */

    /**
     * ملفّاتُ الشركة على القرص — بعد أن استقرّ المحوُ في القاعدة.
     *
     * وما يسقط منها يُجمع ويُقال: ملفٌّ بقي ليس سببًا لإعادة صفوفٍ مُحيت،
     * وسكوتٌ عنه يترك على القرص ما لا يعرف أحدٌ أنّه هناك.
     *
     * @param  list<string>  $publicPaths  مقروءةٌ قبل المحو — انظر `publicPaths`
     * @return array{deleted:int, failures:list<string>}
     */
    private static function files(int $bid, array $publicPaths): array
    {
        $deleted = 0;
        $failures = [];
        $local = Storage::disk(self::DISK);

        foreach ([...self::KEPT_DIRS, ...self::DROP_DIRS] as $dir) {
            $folder = $dir.'/'.$bid;

            try {
                if ($local->directoryExists($folder)) {
                    $deleted += count($local->allFiles($folder));
                    $local->deleteDirectory($folder);
                }
            } catch (Throwable $e) {
                $failures[] = $folder.' — '.$e->getMessage();
            }
        }

        $public = Storage::disk('public');

        foreach ($publicPaths as $path) {
            try {
                if ($public->exists($path)) {
                    $public->delete($path);
                    $deleted++;
                }

                // ‏ونسخُه الأخفّ معه — لا تبقى بعد المتجر نسخةٌ بلا أصل
                ImageVariants::forget($path);
            } catch (Throwable $e) {
                $failures[] = $path.' — '.$e->getMessage();
            }
        }

        return ['deleted' => $deleted, 'failures' => $failures];
    }

    /**
     * ملفّاتُ `public` التي يشير إليها صفٌّ من صفوف هذه الشركة.
     *
     * تُقرأ **قبل** المحو وتُحذف بعده: بعد المحو لا صفَّ يُقرأ منه المسار.
     *
     * @return list<string>
     */
    public static function publicPaths(int $bid): array
    {
        $out = [];

        foreach (self::PUBLIC_FILES as [$table, $column]) {
            if (! Schema::hasTable($table) || ! Schema::hasColumn($table, $column)) {
                continue;
            }

            $q = $table === 'businesses'
                ? DB::table($table)->where('id', $bid)
                : DB::table($table)->where('business_id', $bid);

            foreach ($q->pluck($column) as $path) {
                if (is_string($path) && $path !== '' && ! str_starts_with($path, 'http')) {
                    $out[] = $path;
                }
            }
        }

        $out = array_values(array_unique($out));

        /*
         * ولا يُحذف مسارٌ يشير إليه صفُّ شركةٍ أخرى.
         *
         * مجلّداتُ `public` مشتركة، وصورةٌ نُسخ مسارُها إلى صفٍّ في متجرٍ
         * آخر — باستنساخِ صنفٍ أو ببذرةٍ قديمة — تُحذف من تحته. والسؤالُ
         * يقع قبل المحو، حيث ما زالت الصفوفُ كلُّها تُقرأ.
         */
        return array_values(array_filter($out, fn (string $path) => ! self::sharedPath($path, $bid)));
    }

    /** أيشير إلى هذا المسار صفٌّ لا يخصّ هذه الشركة؟ */
    private static function sharedPath(string $path, int $bid): bool
    {
        foreach (self::PUBLIC_FILES as [$table, $column]) {
            if (! Schema::hasTable($table) || ! Schema::hasColumn($table, $column)) {
                continue;
            }

            $q = DB::table($table)->where($column, $path);

            $q = $table === 'businesses'
                ? $q->where('id', '!=', $bid)
                : $q->where(fn ($w) => $w->where('business_id', '!=', $bid)->orWhereNull('business_id'));

            if ($q->exists()) {
                return true;
            }
        }

        return false;
    }

    /* ═══════════════════ السجلّ ═══════════════════ */

    /**
     * سطرُ السجلّ — أقلُّ ما يُثبت الواقعة.
     *
     * مَن، ومتى (بختم الصفّ)، وأيُّ شركة، وكم صفًّا وحسابًا وملفًّا، وأين
     * الأرشيفُ وبصمتُه. ولا كلمةَ مرورٍ ولا رمزَ ولا بياناتِ زبونٍ: السجلُّ
     * يُثبت الفعلَ ولا ينسخ ما مُحي.
     *
     * @param  array{path:string, sha256:string, bytes:int, entries:int}  $archive
     * @param  array<string,int>  $counts
     * @param  array{deleted:int, failures:list<string>}  $files
     */
    private static function record(string $name, int $bid, array $archive, array $counts, int $users, array $files): string
    {
        return __('حذف الشركة نهائيًا: :name (#:id) — الصفوف: :rows، الجداول: :tables، الحسابات: :users، الملفّات: :files. الأرشيف :path بصمة :hash:fail', [
            'name' => $name,
            'id' => $bid,
            'rows' => array_sum($counts),
            'tables' => count($counts),
            'users' => $users,
            'files' => $files['deleted'],
            'path' => $archive['path'],
            'hash' => substr($archive['sha256'], 0, 16),
            'fail' => $files['failures'] === [] ? '' : ' — تعذّر حذف: '.implode(' / ', $files['failures']),
        ]);
    }
}
