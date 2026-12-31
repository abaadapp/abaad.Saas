# يقرؤه drill.sh وvm-inside.sh: رسالةٌ يكتبها Laravel، وحزمةٌ جديدةٌ من القائمة، وبابُ GitHub. يلزمه قبلَه: R وW وH وA وS وfresh
# مهمّةُ بريدٍ واحدةٌ يكتبها Laravel ما دام هنا: يقرأ Node شكلَها نفسَه بعد رحيله
letter() {
  systemctl stop abaad-node-background; (cd $A && runuser -u www-data -- php -r 'require "vendor/autoload.php"; $a = require "bootstrap/app.php"; $a->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap(); Illuminate\Support\Facades\Mail::to("m999999@drill.test")->queue(new App\Mail\WebsiteLeadMail(1, ["name" => "x", "business_name" => "x", "phone" => "96890000000", "email" => "s@poc.test", "activity" => "x", "message" => "x", "locale" => "ar", "received_at" => "2026-03-01 09:00", "source" => "x", "lead_url" => "https://x.test/1"]));') > $W/job 2>&1; tail -c 1200 $A/storage/logs/laravel*.log >> $W/job 2>/dev/null; S "select queue, left(payload, 300) from jobs" >> $W/job
  S "select payload from jobs order by id desc limit 1" > /tmp/job.json; S "delete from jobs" > /dev/null; systemctl start abaad-node-background; }
q=$W/repo; packs() { git init -q -b node-production $q; }
g() { git -C $q -c user.name=t -c user.email=t@t -c commit.gpgsign=false "$@"; }; REL="$(readlink -f $H/current)"; cur() { cat $H/current/SOURCE_COMMIT; }
# make <اسم> <تعديل>: شجرةٌ من المركَّبة بروابطَ صلبة، وعليها التعديل، ثمّ الفرقُ بأداة المستودع نفسِها
make() { local t=$W/tree; [ ! -d $t ] || rm -rf "${t:?}"; cp -al "$(readlink -f $H/current)" $t; rm -rf "${t:?}/app/tmp"; mkdir $t/app/tmp; g commit -q --allow-empty -m "$1"; SHA=$(g rev-parse HEAD); rm -f "${t:?}/SOURCE_COMMIT" "${t:?}/SHA256SUMS"; echo "$SHA" > $t/SOURCE_COMMIT; (cd $t && eval "$2"); (cd $t && find . -type f ! -name SHA256SUMS -printf '%P\0' | LC_ALL=C sort -z | xargs -0 sha256sum > SHA256SUMS); bash "$R/node-migration/deploy/server/next/mknext.sh" "$(readlink -f $H/current)" $t "$1" $W > $W/mk 2>&1 || cat $W/mk; PK=$W/$1.txz; }
edit() { sed "$2" "$1" > $W/e && rm -f -- "${1:?}" && cp $W/e "$1"; }
door() { fresh; env REMOTE_URL=$q BACKUP_CMD=true bash /usr/local/sbin/abaad-node-deploy "deploy $SHA $(sha256sum < $PK | cut -c1-64)" < $PK > $W/door 2>&1; }
