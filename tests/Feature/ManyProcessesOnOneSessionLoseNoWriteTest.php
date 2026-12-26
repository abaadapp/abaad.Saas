<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Tests\Support\RacesInRealProcesses;
use Tests\TestCase;

/** `session.merge` بعمليّاتٍ حقيقيّةٍ على PostgreSQL: القفلُ على صفّ الجلسة يُسلسل الكتّاب فلا تضيع كتابة. */
class ManyProcessesOnOneSessionLoseNoWriteTest extends TestCase
{
    use DatabaseTruncation;
    use RacesInRealProcesses;

    private const HANDS = 8;

    /** كلُّ يدٍ طلبٌ: يقرأ، ويمكث حتى يقرأ غيرُه، ثمّ يكتب مفتاحَه */
    private const REQUEST = 'config(["session.driver" => "database", "session.merge" => $ids["merge"]]);'."\n"
        .'$h = app("session")->driver()->getHandler(); $d = json_decode($h->read($ids["sid"]) ?: "[]", true);'."\n"
        .'usleep(400000); $d["k".$hand] = $hand; $h->write($ids["sid"], json_encode($d));';

    protected function setUp(): void
    {
        parent::setUp();
        $this->skipUnlessPostgres();
    }

    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }

        parent::tearDown();
    }

    /** @return array<string, mixed>|null */
    private function race(bool $merge, bool $exists = true, array $more = []): ?array
    {
        $sid = str_repeat('s', 40);
        DB::table('sessions')->where('id', $sid)->delete();
        if ($exists) {
            DB::table('sessions')->insert(['id' => $sid, 'payload' => base64_encode('{"start":1}'), 'last_activity' => time()]);
        }
        $outs = $this->raceInProcesses([...array_fill(0, self::HANDS, self::REQUEST), ...$more], ['sid' => $sid, 'merge' => $merge]);
        $this->assertSame(array_fill(0, count($outs), 'ok'), $outs);
        $payload = DB::table('sessions')->where('id', $sid)->value('payload');

        return $payload === null ? null : json_decode(base64_decode($payload), true);
    }

    private function written(?array $data): int
    {
        return count(array_filter(array_keys((array) $data), fn ($k) => preg_match('/^k\d$/', (string) $k)));
    }

    public function test_on_every_process_keeps_its_write(): void
    {
        $end = $this->race(true);

        $this->assertSame(self::HANDS, $this->written($end));
        $this->assertSame(1, $end['start']);
    }

    /** ضابط: السباقُ نفسُه والدمجُ مطفأ يُضيع — فلولاه لنجح الاختبارُ فوقه بلا سباق */
    public function test_off_the_same_race_loses_writes(): void
    {
        $this->assertLessThan(self::HANDS, $this->written($this->race(false)));
    }

    public function test_on_first_visits_at_once_end_in_one_row_with_every_write(): void
    {
        $this->assertSame(self::HANDS, $this->written($this->race(true, false)));
    }

    /** الإلغاءُ أثناءها يغلب: لا يعود الصفُّ أيًّا كان ترتيبُ الكتّاب */
    public function test_on_a_session_revoked_meanwhile_stays_revoked(): void
    {
        $revoke = 'usleep(400000 + 1000); Illuminate\Support\Facades\DB::table("sessions")->where("id", $ids["sid"])->delete();';

        $this->assertNull($this->race(true, true, [$revoke]));
    }
}
