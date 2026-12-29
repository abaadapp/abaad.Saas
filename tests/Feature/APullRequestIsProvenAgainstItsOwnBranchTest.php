<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\File;
use Symfony\Component\Process\Process;
use Tests\TestCase;

/**
 * الطلبُ يُقارَن بالفرع الذي يُدمج فيه، لا بـmain دائمًا.
 *
 * كان «إثبات الشجرة المختبَرة» يجلب main ويقارن به أساسَ كلّ طلب. وطلبُ فرع التكامل
 * أساسُه ذلك الفرع، فيسقط أبدًا ولو نجح كلُّ ما قبله — ويُتعوَّد على فحصٍ أحمر.
 *
 * وتُشغَّل هنا الخطوةُ نفسُها كما هي في `ci.yml` على مستودعٍ مؤقّت:
 *   - main لم يتحرّك → إثبات. وتحرّك بكودٍ → يُرفض كما كان. وبوثيقةٍ وحدَها → يُقبل.
 *   - وفرعُ التكامل بالقاعدة نفسها: يُرفض إن تحرّك هو، ولا يعنيه أين main.
 */
class APullRequestIsProvenAgainstItsOwnBranchTest extends TestCase
{
    private string $dir;

    protected function setUp(): void
    {
        parent::setUp();

        $this->dir = sys_get_temp_dir().'/abaad-proof-'.bin2hex(random_bytes(6));
        File::ensureDirectoryExists($this->dir.'/up/.github/scripts');
        File::copy(base_path('.github/scripts/docs-only-change.sh'), $this->dir.'/up/.github/scripts/docs-only-change.sh');
        $this->sh('git init -q -b main . && git add -A && git commit -qm main', 'up');
        $this->sh('git checkout -qb integration && echo i > i.txt && git add -A && git commit -qm integration', 'up');
    }

    protected function tearDown(): void
    {
        File::deleteDirectory($this->dir);

        parent::tearDown();
    }

    public function test_a_request_for_main_is_proven_while_main_stands_still(): void
    {
        $proof = $this->proof('main');

        $this->assertSame('main', $proof['base_ref']);
        $this->assertSame($this->sh('git rev-parse main', 'up'), $proof['tested_base_sha']);
    }

    public function test_a_request_for_main_is_refused_when_code_reaches_main_meanwhile(): void
    {
        $this->assertRefused('main', fn () => $this->push('main', 'app.php'));
    }

    public function test_a_document_reaching_main_meanwhile_does_not_void_the_result(): void
    {
        $this->assertSame('main', $this->proof('main', fn () => $this->push('main', 'docs/plan.md'))['base_ref']);
    }

    public function test_a_request_for_the_integration_branch_is_compared_with_that_branch(): void
    {
        $proof = $this->proof('integration', fn () => $this->push('main', 'app.php'));

        $this->assertSame('integration', $proof['base_ref']);
        $this->assertSame($this->sh('git rev-parse integration', 'up'), $proof['tested_base_sha']);
    }

    public function test_a_request_for_the_integration_branch_is_refused_when_that_branch_moves(): void
    {
        $this->assertRefused('integration', fn () => $this->push('integration', 'app.ts'));
    }

    // ─── الأدوات ───

    /** @return array<string, mixed> */
    private function proof(string $base, ?callable $meanwhile = null): array
    {
        $run = $this->step($base, $meanwhile);
        $this->assertSame(0, $run->getExitCode(), $run->getOutput().$run->getErrorOutput());

        return json_decode((string) file_get_contents($this->dir.'/ci/pr-proof.json'), true, 512, JSON_THROW_ON_ERROR);
    }

    private function assertRefused(string $base, callable $meanwhile): void
    {
        $run = $this->step($base, $meanwhile);

        $this->assertSame(1, $run->getExitCode(), $run->getOutput().$run->getErrorOutput());
        $this->assertStringContainsString("{$base} moved while this PR was being tested", $run->getOutput());
        $this->assertFileDoesNotExist($this->dir.'/ci/pr-proof.json');
    }

    /** طلبٌ على `$base` يُدمج فيه تجريبًا كما يفعل GitHub، ثمّ يقع ما يقع، ثمّ تُشغَّل الخطوة */
    private function step(string $base, ?callable $meanwhile): Process
    {
        $this->sh("git checkout -q {$base} && git checkout -qb work && echo w > w.txt && git add -A && git commit -qm work", 'up');
        $this->sh("git checkout -q --detach {$base} && git merge -q --no-ff --no-edit work && git update-ref refs/pull/7/merge HEAD", 'up');
        $this->sh('git init -q ci && cd ci && git remote add origin ../up && git fetch -q --depth=2 origin refs/pull/7/merge && git checkout -q FETCH_HEAD');

        if ($meanwhile !== null) {
            $meanwhile();
        }

        $tested = $this->sh('git rev-parse HEAD', 'ci');
        // نصُّ الخطوة كما هو في الملفّ — لا نسخةٌ منه تفترق عنه
        $this->assertSame(1, preg_match('/- name: كتابة الإثبات\n.*?\n {8}run: \|\n((?: {10}[^\n]*\n|\n)+)/su', (string) file_get_contents(base_path('.github/workflows/ci.yml')), $found));
        $script = preg_replace('/^ {10}/m', '', $found[1]);

        $run = new Process(['bash', '-c', $script], $this->dir.'/ci', [
            'PR_NUMBER' => '7',
            'HEAD_SHA' => $this->sh('git rev-parse work', 'up'),
            'BASE_SHA' => $this->sh("git rev-parse {$base}", 'up'),
            'BASE_REF' => $base,
            'TESTED_SHA' => $tested,
            'RUN_ID' => '1',
            'RUN_ATTEMPT' => '1',
            'GITHUB_REF' => 'refs/pull/7/merge',
            'GITHUB_STEP_SUMMARY' => $this->dir.'/summary.md',
        ]);
        $run->run();

        return $run;
    }

    private function push(string $branch, string $file): void
    {
        $this->sh("git checkout -q {$branch} && mkdir -p \$(dirname {$file}) && echo x > {$file} && git add -A && git commit -qm later", 'up');
    }

    private function sh(string $command, string $in = ''): string
    {
        $git = ['GIT_AUTHOR_NAME' => 'ci', 'GIT_AUTHOR_EMAIL' => 'ci@example.invalid', 'GIT_COMMITTER_NAME' => 'ci', 'GIT_COMMITTER_EMAIL' => 'ci@example.invalid', 'GIT_CONFIG_COUNT' => '1', 'GIT_CONFIG_KEY_0' => 'commit.gpgsign', 'GIT_CONFIG_VALUE_0' => 'false'];

        return trim((new Process(['bash', '-c', $command], $this->dir.'/'.$in, $git))->mustRun()->getOutput());
    }
}
