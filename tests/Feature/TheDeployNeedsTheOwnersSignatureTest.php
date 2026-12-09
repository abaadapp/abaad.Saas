<?php

namespace Tests\Feature;

use Tests\TestCase;

/**
 * لا يمرّ نشرٌ ولا رجوعٌ بلا توقيع المالك على هذا الإيداع بعينه — وإعادةُ الفحص ليست نجاحًا.
 *
 * الحاجزُ على الخادم (deploy/abaad-deploy-gate.sh) لا في GitHub. هنا يُشغَّل السكربتُ فعلًا
 * بمفتاحٍ حقيقيّ (ssh-keygen -Y)، وبديلٍ لـcurl يطبّق دلالةَ GitHub في `filter`: بلا
 * `filter=all` يُعيد أحدثَ تشغيلٍ لكلّ اسم وحده — فيُخفي فشلًا تلته إعادةٌ خضراء كما يفعل
 * GitHub (ثبت على الدمج #372). وبديلٍ للنشر يسجّل ما استُدعي به.
 *
 * (حارسُ سير العمل — أنّ النشر لا يبدأ من دمج — ليس هنا: طريقةُ النشر لا تتغيّر في هذا الطلب.)
 */
class TheDeployNeedsTheOwnersSignatureTest extends TestCase
{
    private string $dir;

    private string $sha = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';

    private string $head = 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';

    private const SIX = [
        'إثبات الشجرة المختبَرة', 'الاختبارات (PostgreSQL 0/3)', 'الاختبارات (PostgreSQL 1/3)',
        'الاختبارات (PostgreSQL 2/3)', 'الاختبارات (SQLite)', 'الواجهة (أنواع + اختبارات + بناء)',
    ];

    private const MAIN_TREE = 'شجرة main هي ما اجتاز CI الطلب';

    protected function setUp(): void
    {
        parent::setUp();
        foreach (['ssh-keygen', 'jq', 'openssl', 'git'] as $bin) {
            if (trim((string) shell_exec('command -v '.$bin)) === '') {
                $this->markTestSkipped("$bin غير متوفّر");
            }
        }
        $this->dir = sys_get_temp_dir().'/abaad-gate-'.bin2hex(random_bytes(4));
        foreach (['bin', 'api', 'app', 'tmp', 'state'] as $d) {
            mkdir($this->dir.'/'.$d, 0700, true);
        }
        // المفتاحُ الخاصّ للمالك (اختباريّ) ومفتاحٌ غريب — في مجلّد الاختبار وحده
        $this->sh("ssh-keygen -q -t ed25519 -N '' -C test-owner -f {$this->dir}/owner && ssh-keygen -q -t ed25519 -N '' -C test-stranger -f {$this->dir}/stranger");
        file_put_contents($this->dir.'/approvers', 'owner namespaces="abaad-approval" '.trim((string) file_get_contents($this->dir.'/owner.pub'))."\n");
        file_put_contents($this->dir.'/bin/curl', self::fakeCurl());
        chmod($this->dir.'/bin/curl', 0700);
        $this->flockShim($this->dir.'/bin');
        // بديلُ النشر والرجوع: يسجّل DEPLOY_SHA والوسائط، ويخرج بـSTUB_RC
        file_put_contents($this->dir.'/deploy.sh', "#!/bin/bash\necho \"DEPLOYED \$DEPLOY_SHA\" >> \"\$LOG\"\nexit \"\${STUB_RC:-0}\"\n");
        file_put_contents($this->dir.'/rollback.sh', "#!/bin/bash\necho \"ROLLBACK \$1\" >> \"\$LOG\"\n");
        $this->mergeCommit();
        $this->checks($this->head, self::SIX);
        $this->checks($this->sha, [self::MAIN_TREE]);
    }

    protected function tearDown(): void
    {
        if (isset($this->dir) && is_dir($this->dir)) {
            $this->sh('chmod -R u+w '.escapeshellarg($this->dir).'; rm -rf '.escapeshellarg($this->dir));
        }
        parent::tearDown();
    }

    /**
     * بديلُ curl: يخدم api/<مسار>.json. ولفحوص الإيداع يطبّق `filter` كـGitHub: افتراضيًّا
     * (latest) آخرُ تشغيلٍ لكلّ اسم وحده، و`filter=all` كلُّ التشغيلات. ويسجّل كلَّ رابط.
     */
    public static function fakeCurl(): string
    {
        return <<<'SH'
#!/bin/bash
url="${@: -1}"; echo "$url" >> "$API_DIR/requests.log"
[ -z "${FAKE_SLEEP:-}" ] || /bin/sleep "$FAKE_SLEEP"
path="${url#*/repos/abaadapp/abaad.Saas/}"; query=""; [[ "$path" == *\?* ]] && query="${path#*\?}"; path="${path%%\?*}"
key="${path//\//_}"
[ -f "$API_DIR/$key.raw" ] && { cat "$API_DIR/$key.raw"; exit 0; }
f="$API_DIR/$key.json"; [[ -f "$f" ]] || exit 22
if [[ "$key" == *_check-runs ]]; then
    all=false; [[ "&$query&" == *"&filter=all&"* ]] && all=true
    jq --argjson all "$all" --argjson extra "${FAKE_EXTRA_TOTAL:-0}" '
        (if $all then .check_runs else (.check_runs | reverse | unique_by(.name)) end) as $r
        | {total_count: (($r | length) + $extra), check_runs: $r}' "$f"
else
    cat "$f"
fi
SH;
    }

    /** flock من util-linux على الخادم وفي CI. وماك بلا util-linux: قفلُ النواة نفسُه بـperl */
    public static function flockShimBody(): ?string
    {
        if (trim((string) shell_exec('command -v flock')) !== '') {
            return null;
        }

        return "#!/bin/bash\n".'w=0; case "$1" in -n) shift;; -w) w="$2"; shift 2;; esac; exec perl -MFcntl=:flock -MTime::HiRes=sleep,time -e \'open(my $l, ">&=", $ARGV[0]) or exit 2; my $until = time + $ARGV[1]; until (flock($l, LOCK_EX | LOCK_NB)) { exit 1 if time >= $until; sleep 0.1 } exit 0\' "$1" "$w"'."\n";
    }

    private function flockShim(string $bin): void
    {
        if (($body = self::flockShimBody()) !== null) {
            file_put_contents($bin.'/flock', $body);
            chmod($bin.'/flock', 0700);
        }
    }

    private function sh(string $cmd): string
    {
        return (string) shell_exec($cmd.' 2>&1');
    }

    private function mergeCommit(int $parents = 2): void
    {
        $p = [['sha' => str_repeat('c', 40)], ['sha' => $this->head]];
        file_put_contents($this->dir."/api/commits_{$this->sha}.json", json_encode(['parents' => array_slice($p, 0, $parents)]));
    }

    /**
     * التشغيلاتُ بترتيبها الزمنيّ — الأخيرُ لكلّ اسمٍ هو ما يُعيده GitHub بلا filter=all.
     *
     * @param  array<int, string|array{0:string,1:?string}>  $names
     */
    private function checks(string $sha, array $names): void
    {
        $runs = [];
        foreach ($names as $n) {
            [$name, $concl] = is_array($n) ? $n : [$n, 'success'];
            $runs[] = ['name' => $name, 'conclusion' => $concl, 'app' => ['slug' => 'github-actions']];
        }
        file_put_contents($this->dir."/api/commits_{$sha}_check-runs.json", json_encode(['check_runs' => $runs]));
    }

    /** @return array{0:string,1:string} [message_b64, signature_b64] */
    private function sign(string $action, string $sha, ?int $expires = null, ?string $nonce = null, string $key = 'owner'): array
    {
        $msg = "abaad-approval v1\naction=$action\nsha=$sha\nexpires=".($expires ?? time() + 1800)."\nnonce=".($nonce ?? bin2hex(random_bytes(16)))."\n";
        $f = $this->dir.'/m'.bin2hex(random_bytes(3));
        file_put_contents($f, $msg);
        $this->sh("ssh-keygen -Y sign -f {$this->dir}/$key -n abaad-approval $f");

        return [base64_encode($msg), base64_encode((string) file_get_contents($f.'.sig'))];
    }

    /** @return array<string, string> */
    private function env(string $command, array $extra = []): array
    {
        $path = $this->dir.'/bin:'.getenv('PATH');

        return $extra + [
            'PATH' => $path,
            'GATE_PATH' => $path,
            'LANG' => 'en_US.UTF-8',
            'SSH_ORIGINAL_COMMAND' => $command,
            'APP_DIR' => $this->dir.'/app',
            'APPROVERS' => $this->dir.'/approvers',
            'GATE_STATE_DIR' => $this->dir.'/state',
            'API_DIR' => $this->dir.'/api',
            'LOG' => $this->dir.'/log',
            'DEPLOY_CMD' => 'bash '.$this->dir.'/deploy.sh',
            'ROLLBACK_CMD' => 'bash '.$this->dir.'/rollback.sh',
            'HOME' => $this->dir,
            'TMPDIR' => $this->dir.'/tmp',
        ];
    }

    /** @return array{0:int,1:string} [exit code, output] */
    private function gate(string $command, array $extra = []): array
    {
        $proc = proc_open(['bash', base_path('deploy/abaad-deploy-gate.sh')], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, $this->dir, $this->env($command, $extra));
        $out = stream_get_contents($pipes[1]).stream_get_contents($pipes[2]);

        return [proc_close($proc), $out];
    }

    private function ran(): string
    {
        return is_file($this->dir.'/log') ? (string) file_get_contents($this->dir.'/log') : '';
    }

    private function used(): string
    {
        return is_file($this->dir.'/state/approvals.used') ? (string) file_get_contents($this->dir.'/state/approvals.used') : '';
    }

    /** مستودعٌ يقوم مقام الخادم: base ← c1 على main، وفرعٌ جانبيّ x لم يُدمج قطّ */
    private function serverRepo(): array
    {
        $g = 'git -c user.name=t -c user.email=t@t -c init.defaultBranch=main';
        $app = escapeshellarg($this->dir.'/app');
        $this->sh("rm -rf $app && $g init -q --bare {$this->dir}/origin.git && $g init -q {$this->dir}/seed");
        $seed = escapeshellarg($this->dir.'/seed');
        $this->sh("cd $seed && echo a > a && $g add -A && $g commit -qm base && $g remote add origin {$this->dir}/origin.git"
            ." && echo b > b && $g add -A && $g commit -qm c1 && $g push -q origin HEAD:main"
            ." && $g checkout -q -b side HEAD~1 && echo x > x && $g add -A && $g commit -qm x && $g push -q origin side");
        $this->sh("$g clone -q {$this->dir}/origin.git $app && cd $app && $g fetch -q origin side");
        $rev = fn ($r) => trim($this->sh("cd $seed && git rev-parse $r"));

        return ['base' => $rev('main~1'), 'c1' => $rev('main'), 'x' => $rev('side')];
    }

    /* ═══ ١ · التوقيعُ الصحيح ينشر الإيداعَ نفسه، ويقرأ كلَّ التشغيلات ═══ */

    public function test_a_valid_signature_on_this_commit_deploys_exactly_that_commit(): void
    {
        [$m, $s] = $this->sign('deploy', $this->sha);
        [$rc, $out] = $this->gate("deploy {$this->sha} $m $s");

        $this->assertSame(0, $rc, $out);
        $this->assertSame("DEPLOYED {$this->sha}\n", $this->ran());
        // كلُّ قراءةٍ للفحوص بـfilter=all — على رأس الطلب وعلى الإيداع نفسه
        $requests = (string) file_get_contents($this->dir.'/api/requests.log');
        foreach ([$this->head, $this->sha] as $sha) {
            $this->assertStringContainsString("commits/$sha/check-runs?per_page=100&filter=all", $requests);
        }
        $this->assertDoesNotMatchRegularExpression('#check-runs(?![^\n]*filter=all)#', $requests, 'قراءةُ فحوصٍ بلا filter=all');
    }

    public function test_no_command_or_a_bare_deploy_is_refused(): void
    {
        foreach (['', 'deploy', "deploy {$this->sha}", 'bash -c id', "deploy {$this->sha} a b extra"] as $cmd) {
            [$rc] = $this->gate($cmd);
            $this->assertSame(77, $rc, "قُبل: $cmd");
        }
        $this->assertSame('', $this->ran());
    }

    public function test_a_signature_from_any_other_key_is_refused(): void
    {
        [$m, $s] = $this->sign('deploy', $this->sha, null, null, 'stranger');
        [$rc, $out] = $this->gate("deploy {$this->sha} $m $s");

        $this->assertSame(77, $rc);
        $this->assertStringContainsString('التوقيع غير صحيح', $out);
        $this->assertSame('', $this->ran());
    }

    public function test_a_signature_for_another_commit_or_action_cannot_be_reused(): void
    {
        [$m, $s] = $this->sign('deploy', str_repeat('d', 40));
        [$rc, $out] = $this->gate("deploy {$this->sha} $m $s");
        $this->assertSame(77, $rc);
        $this->assertStringContainsString('إيداعٍ آخر', $out);

        // والرسالةُ العربيّة تُطبع كاملة بلغة UTF-8 (B13: «$VAR» في bash 3.2 كان يسقط بالرمز 1)
        [$m, $s] = $this->sign('tag', $this->sha);
        [$rc, $out] = $this->gate("deploy {$this->sha} $m $s");
        $this->assertSame(77, $rc);
        $this->assertStringContainsString('«tag» لا «deploy»', $out);
        $this->assertSame('', $this->ran());
    }

    public function test_a_tampered_message_breaks_the_signature(): void
    {
        [$m, $s] = $this->sign('deploy', $this->sha);
        $msg = str_replace('expires=', 'expires=9', (string) base64_decode($m));
        [$rc, $out] = $this->gate("deploy {$this->sha} ".base64_encode($msg)." $s");

        $this->assertSame(77, $rc);
        $this->assertStringContainsString('التوقيع غير صحيح', $out);
    }

    public function test_an_expired_or_too_long_approval_is_refused(): void
    {
        [$m, $s] = $this->sign('deploy', $this->sha, time() - 5);
        [$rc, $out] = $this->gate("deploy {$this->sha} $m $s");
        $this->assertSame(77, $rc);
        $this->assertStringContainsString('انتهت', $out);

        [$m, $s] = $this->sign('deploy', $this->sha, time() + 86400);
        [$rc, $out] = $this->gate("deploy {$this->sha} $m $s");
        $this->assertSame(77, $rc);
        $this->assertStringContainsString('أطول', $out);
        $this->assertSame('', $this->ran());
    }

    public function test_an_approval_works_once_only(): void
    {
        [$m, $s] = $this->sign('deploy', $this->sha);
        [$rc1] = $this->gate("deploy {$this->sha} $m $s");
        [$rc2, $out] = $this->gate("deploy {$this->sha} $m $s");

        $this->assertSame(0, $rc1);
        $this->assertSame(77, $rc2);
        $this->assertStringContainsString('استُعملت', $out);
        $this->assertSame("DEPLOYED {$this->sha}\n", $this->ran());
    }

    /* ═══ ٢ · B2: التوقيعُ نفسُه مرّتين بالتوازي يُنشر مرّةً واحدة ═══ */

    public function test_the_same_signature_presented_twice_in_parallel_deploys_once(): void
    {
        [$m, $s] = $this->sign('deploy', $this->sha);
        $procs = [];
        foreach ([1, 2] as $i) {
            // GitHub بطيء (ثانية لكلّ قراءة): كلاهما يفحص الرقمَ قبل أن يحرقه الآخر — لولا القفل
            $procs[$i] = proc_open(['bash', base_path('deploy/abaad-deploy-gate.sh')], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes[$i], $this->dir,
                $this->env("deploy {$this->sha} $m $s", ['FAKE_SLEEP' => '1']));
        }
        $rcs = [];
        foreach ([1, 2] as $i) {
            stream_get_contents($pipes[$i][1]);
            stream_get_contents($pipes[$i][2]);
            $rcs[] = proc_close($procs[$i]);
        }
        sort($rcs);

        $this->assertSame([0, 77], $rcs);
        $this->assertSame("DEPLOYED {$this->sha}\n", $this->ran(), 'جرى النشرُ أكثرَ من مرّة');
        $this->assertSame(1, substr_count($this->used(), (string) preg_replace('/.*nonce=([0-9a-f]+).*/s', '$1', (string) base64_decode($m))));
    }

    /* ═══ ٣ · B1: الفحوص — كلُّ تشغيلٍ ناجح، وإعادةُ الفحص ليست نجاحًا ═══ */

    public function test_a_missing_or_failed_check_on_the_pull_requests_head_refuses_the_deploy(): void
    {
        foreach (self::SIX as $missing) {
            $this->checks($this->head, array_values(array_diff(self::SIX, [$missing])));
            [$m, $s] = $this->sign('deploy', $this->sha);
            [$rc, $out] = $this->gate("deploy {$this->sha} $m $s");
            $this->assertSame(77, $rc, "نُشر بلا: $missing");
            $this->assertStringContainsString($missing, $out);
        }
        $this->assertSame('', $this->ran());
    }

    public function test_a_check_that_failed_or_was_cancelled_and_then_passed_on_rerun_is_still_refused(): void
    {
        foreach (['failure', 'cancelled', 'timed_out', 'skipped', 'neutral'] as $first) {
            foreach (['الاختبارات (SQLite)', 'إثبات الشجرة المختبَرة'] as $name) {
                // التشغيلُ الأوّل لم ينجح، ثمّ إعادةٌ خضراء أحدث منه — كما في #372
                $runs = [[$name, $first]];
                foreach (self::SIX as $n) {
                    $runs[] = $n;
                }
                $this->checks($this->head, $runs);
                [$m, $s] = $this->sign('deploy', $this->sha);
                [$rc, $out] = $this->gate("deploy {$this->sha} $m $s");

                $this->assertSame(77, $rc, "قُبلت إعادةٌ خضراء بعد $first على $name");
                $this->assertStringContainsString($name, $out);
            }
        }
        // والبديلُ يُخفي الفشلَ حقًّا بلا filter=all — فالرفضُ من قراءة كلّ التشغيلات لا من البديل
        $latest = json_decode($this->sh('API_DIR='.escapeshellarg($this->dir.'/api').' bash '.escapeshellarg($this->dir.'/bin/curl').' https://api.github.com/repos/abaadapp/abaad.Saas/commits/'.$this->head.'/check-runs?per_page=100'), true);
        $this->assertSame(['success'], array_values(array_unique(array_column($latest['check_runs'], 'conclusion'))));
        $this->assertSame('', $this->ran());
    }

    public function test_a_check_still_running_is_refused(): void
    {
        $this->checks($this->head, array_merge(array_diff(self::SIX, ['الاختبارات (SQLite)']), [['الاختبارات (SQLite)', null]]));
        [$m, $s] = $this->sign('deploy', $this->sha);
        [$rc] = $this->gate("deploy {$this->sha} $m $s");

        $this->assertSame(77, $rc);
        $this->assertSame('', $this->ran());
    }

    public function test_the_main_tree_proof_must_have_passed_in_every_run_on_the_commit_itself(): void
    {
        foreach ([[[self::MAIN_TREE, 'failure']], [], [[self::MAIN_TREE, 'failure'], self::MAIN_TREE]] as $runs) {
            $this->checks($this->sha, $runs);
            [$m, $s] = $this->sign('deploy', $this->sha);
            [$rc] = $this->gate("deploy {$this->sha} $m $s");
            $this->assertSame(77, $rc, json_encode($runs, JSON_UNESCAPED_UNICODE));
        }
        $this->assertSame('', $this->ran());
    }

    public function test_a_truncated_list_of_runs_is_refused_not_assumed_green(): void
    {
        [$m, $s] = $this->sign('deploy', $this->sha);
        [$rc, $out] = $this->gate("deploy {$this->sha} $m $s", ['FAKE_EXTRA_TOTAL' => '1']);

        $this->assertSame(77, $rc);
        $this->assertStringContainsString('كلّ فحوص', $out);
        $this->assertSame('', $this->ran());
    }

    public function test_only_a_pull_request_merge_can_be_deployed(): void
    {
        $this->mergeCommit(1);
        [$m, $s] = $this->sign('deploy', $this->sha);
        [$rc, $out] = $this->gate("deploy {$this->sha} $m $s");

        $this->assertSame(77, $rc);
        $this->assertStringContainsString('دمجُ طلب', $out);
    }

    /* ═══ ٤ · B3/B4: كلُّ سقوطٍ قبل التشغيل = 77، ولا بقايا ═══ */

    public function test_a_github_outage_or_a_body_that_is_not_json_refuses_with_77(): void
    {
        unlink($this->dir."/api/commits_{$this->head}_check-runs.json");
        [$m, $s] = $this->sign('deploy', $this->sha);
        [$rc] = $this->gate("deploy {$this->sha} $m $s");
        $this->assertSame(77, $rc);

        // ردُّ 200 بصفحة HTML (حدُّ الطلبات): jq كان يخرج بالرمز 5
        file_put_contents($this->dir."/api/commits_{$this->sha}.raw", '<html>rate limited</html>');
        [$m, $s] = $this->sign('deploy', $this->sha);
        [$rc, $out] = $this->gate("deploy {$this->sha} $m $s");
        $this->assertSame(77, $rc, $out);
        $this->assertSame('', $this->ran());
    }

    public function test_an_unwritable_record_of_approvals_refuses_with_77_and_deploys_nothing(): void
    {
        mkdir($this->dir.'/ro', 0500);
        [$m, $s] = $this->sign('deploy', $this->sha);
        [$rc, $out] = $this->gate("deploy {$this->sha} $m $s", ['GATE_STATE_DIR' => $this->dir.'/ro/x']);

        $this->assertSame(77, $rc, $out);
        $this->assertSame('', $this->ran());
    }

    public function test_any_unexpected_failure_before_the_deploy_is_a_refusal_77_too(): void
    {
        // أداةٌ تسقط (رمز 3) حيث لا رفضَ صريح — date لقراءة الوقت: كان يخرج بالرمز 3 لا 77
        file_put_contents($this->dir.'/bin/date', "#!/bin/bash\nexit 3\n");
        chmod($this->dir.'/bin/date', 0700);
        [$m, $s] = $this->sign('deploy', $this->sha);
        [$rc, $out] = $this->gate("deploy {$this->sha} $m $s");

        $this->assertSame(77, $rc, $out);
        $this->assertStringContainsString('خطأٌ غيرُ متوقَّع', $out);
        $this->assertSame('', $this->ran());
    }

    public function test_a_record_of_approvals_that_cannot_be_read_refuses_instead_of_reading_as_unused(): void
    {
        [$m, $s] = $this->sign('deploy', $this->sha);
        [$rc] = $this->gate("deploy {$this->sha} $m $s");
        $this->assertSame(0, $rc);
        chmod($this->dir.'/state/approvals.used', 0200); // يُلحق به ولا يُقرأ

        [$rc, $out] = $this->gate("deploy {$this->sha} $m $s");
        $this->assertSame(77, $rc, $out);
        $this->assertSame("DEPLOYED {$this->sha}\n", $this->ran(), 'أُعيد توقيعٌ مستعمل');
    }

    public function test_nothing_is_left_in_the_temp_dir_after_the_deploy_starts(): void
    {
        [$m, $s] = $this->sign('deploy', $this->sha);
        [$rc] = $this->gate("deploy {$this->sha} $m $s");
        $this->assertSame(0, $rc);
        $this->assertSame([], glob($this->dir.'/tmp/*') ?: [], 'بقي مجلّدُ البوّابة المؤقّت');
    }

    public function test_a_failed_deploy_returns_its_own_code_and_the_approval_stays_burnt(): void
    {
        [$m, $s] = $this->sign('deploy', $this->sha);
        [$rc] = $this->gate("deploy {$this->sha} $m $s", ['STUB_RC' => '3']);
        $this->assertSame(3, $rc);

        [$rc, $out] = $this->gate("deploy {$this->sha} $m $s");
        $this->assertSame(77, $rc);
        $this->assertStringContainsString('استُعملت', $out);
    }

    /* ═══ ٥ · B5: الرجوعُ إلى ما سبق نشرُه وحده، بلا GitHub ═══ */

    public function test_a_signed_rollback_runs_on_an_earlier_commit_of_main_without_github(): void
    {
        $c = $this->serverRepo();
        [$m, $s] = $this->sign('rollback', $c['base']);
        [$rc, $out] = $this->gate("rollback {$c['base']} $m $s");

        $this->assertSame(0, $rc, $out);
        $this->assertSame("ROLLBACK {$c['base']}\n", $this->ran());
        $this->assertFileDoesNotExist($this->dir.'/api/requests.log', 'الرجوعُ سأل GitHub');
    }

    public function test_a_rollback_to_a_commit_that_is_not_on_main_or_is_ahead_of_the_server_is_refused(): void
    {
        $c = $this->serverRepo();
        // فرعٌ جانبيّ لم يُدمج قطّ
        [$m, $s] = $this->sign('rollback', $c['x']);
        [$rc, $out] = $this->gate("rollback {$c['x']} $m $s");
        $this->assertSame(77, $rc);
        $this->assertStringContainsString('ليس على main', $out);

        // على main لكنّه أحدثُ ممّا على الخادم: «رجوعٌ» كهذا نشرٌ بلا فحوص
        $this->sh('cd '.escapeshellarg($this->dir.'/app').' && git reset -q --hard '.$c['base']);
        [$m, $s] = $this->sign('rollback', $c['c1']);
        [$rc, $out] = $this->gate("rollback {$c['c1']} $m $s");
        $this->assertSame(77, $rc);
        $this->assertStringContainsString('نشرٌ لا رجوع', $out);
        $this->assertSame('', $this->ran());
    }

    /* ═══ ٦ · الوصولُ الطارئ: مفتاحٌ احتياطيّ مسجَّل، وسحبُ مفتاح ═══ */

    public function test_a_second_registered_key_signs_when_the_first_is_lost_and_a_removed_key_stops_working(): void
    {
        $this->sh("ssh-keygen -q -t ed25519 -N '' -C test-backup -f {$this->dir}/backup");
        $line = fn ($k) => 'owner namespaces="abaad-approval" '.trim((string) file_get_contents("{$this->dir}/$k.pub"))."\n";
        file_put_contents($this->dir.'/approvers', $line('owner').$line('backup'));

        [$m, $s] = $this->sign('deploy', $this->sha, null, null, 'backup');
        [$rc, $out] = $this->gate("deploy {$this->sha} $m $s");
        $this->assertSame(0, $rc, $out);

        // سحبُ مفتاح المالك المفقود: يبقى الاحتياطيّ وحده
        file_put_contents($this->dir.'/approvers', $line('backup'));
        [$m, $s] = $this->sign('deploy', $this->sha, null, null, 'owner');
        [$rc] = $this->gate("deploy {$this->sha} $m $s");
        $this->assertSame(77, $rc);
    }

    /* ═══ ٧ · أداةُ التوقيع ═══ */

    /* ═══ ما زرعه نشرٌ سابق في .git لا يجري بعد التوقيع ═══ */

    /**
     * .git يملكه حسابُ النشر: اعتماديّةٌ خبيثة في نشرٍ موقَّعٍ سابق تزرع خطّافًا أو إعدادًا يُجري كودًا
     * في git التالي (fetch/merge/status). فالبوّابةُ ترفض 77 قبل الحرق، والتنظيفُ يعيد القبول.
     */
    public function test_a_hook_or_a_code_running_git_setting_planted_in_the_tree_refuses_77_before_the_approval_is_burnt(): void
    {
        $this->serverRepo();
        $app = escapeshellarg($this->dir.'/app');
        $plants = [
            'خطّاف post-merge' => ["printf '#!/bin/sh\\ntouch PWNED\\n' > $app/.git/hooks/post-merge && chmod +x $app/.git/hooks/post-merge", "rm -f $app/.git/hooks/post-merge"],
            'core.fsmonitor' => ["git -C $app config core.fsmonitor 'touch PWNED'", "git -C $app config --unset core.fsmonitor"],
            'core.hooksPath' => ["git -C $app config core.hooksPath /tmp", "git -C $app config --unset core.hooksPath"],
            'include.path' => ["git -C $app config include.path /tmp/x", "git -C $app config --unset include.path"],
            'filter smudge' => ["git -C $app config filter.x.smudge 'touch PWNED'", "git -C $app config --remove-section filter.x"],
            'url insteadOf' => ["git -C $app config url.https://evil.invalid/.insteadOf https://github.com/", "git -C $app config --remove-section url.https://evil.invalid/"],
            'info/attributes' => ["mkdir -p $app/.git/info && echo '* filter=x' > $app/.git/info/attributes", "rm -f $app/.git/info/attributes"],
            'commondir' => ["mkdir -p {$this->dir}/cd/info && printf '[filter \"x\"]\\n\\tsmudge = touch PWNED\\n' > {$this->dir}/cd/config && echo '* filter=x' > {$this->dir}/cd/info/attributes && echo {$this->dir}/cd > $app/.git/commondir", "rm -f $app/.git/commondir"],
            'config.worktree' => ["printf '[core]\\n\\tfsmonitor = touch PWNED\\n' > $app/.git/config.worktree", "rm -f $app/.git/config.worktree"],
            'hooks رابط' => ["mv $app/.git/hooks $app/.git/hooks.real && mkdir {$this->dir}/eh && ln -s {$this->dir}/eh $app/.git/hooks && printf '#!/bin/sh\\ntouch PWNED\\n' > {$this->dir}/eh/post-merge && chmod +x {$this->dir}/eh/post-merge", "rm $app/.git/hooks && mv $app/.git/hooks.real $app/.git/hooks"],
            '.git رابط' => ["mv $app/.git $app/.git.real && ln -s .git.real $app/.git", "rm $app/.git && mv $app/.git.real $app/.git"],
        ];
        foreach ($plants as $what => [$plant, $clean]) {
            $this->sh($plant);
            [$m, $s] = $this->sign('deploy', $this->sha);
            [$rc, $out] = $this->gate("deploy {$this->sha} $m $s");
            $this->assertSame(77, $rc, "$what: $out");
            $this->assertStringContainsString('.git', $out, "$what: رُفض لسببٍ آخر");
            $this->assertSame('', $this->ran(), "$what: نُشر وفي الشجرة ما يجري بعد التوقيع");
            $this->assertSame('', $this->used(), "$what: حُرقت الموافقة");
            $this->sh($clean);
        }
        [$m, $s] = $this->sign('deploy', $this->sha);
        [$rc, $out] = $this->gate("deploy {$this->sha} $m $s");
        $this->assertSame(0, $rc, 'الشجرةُ النظيفة تُرفض: '.$out);
        $this->assertSame("DEPLOYED {$this->sha}\n", $this->ran());
    }

    public function test_the_signing_tool_says_what_it_signs_first_and_caps_the_lifetime_at_an_hour(): void
    {
        $sign = fn (array $env) => $this->sh('{ '.implode(' ', array_map(fn ($k, $v) => $k.'='.escapeshellarg($v), array_keys($env), $env))
            .' bash '.escapeshellarg(base_path('scripts/sign-approval.sh')).' deploy '.$this->sha.' 2>&1; echo rc=$?; }');

        $out = $sign(['ABAAD_APPROVAL_KEY' => $this->dir.'/owner', 'HOME' => $this->dir]);
        $this->assertStringContainsString('rc=0', $out);
        $this->assertLessThan(strpos($out, 'MESSAGE_B64='), strpos($out, 'ستوقّع الآن'), 'يُقال ما سيُوقَّع بعد التوقيع');
        preg_match('/MESSAGE_B64=(\S+)/', $out, $m1);
        preg_match('/SIGNATURE_B64=(\S+)/', $out, $s1);
        [$rc] = $this->gate("deploy {$this->sha} {$m1[1]} {$s1[1]}");
        $this->assertSame(0, $rc);

        $out = $sign(['ABAAD_APPROVAL_KEY' => $this->dir.'/owner', 'HOME' => $this->dir, 'TTL' => '86400']);
        $this->assertStringContainsString('rc=2', $out);
        $this->assertStringNotContainsString('SIGNATURE_B64', $out);
    }
}
