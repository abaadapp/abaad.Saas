#!/bin/bash
# خروجُ PHP وكودِ Laravel من الخادم، بيد المالك، خطوةً خطوة. ولكلّ خطوةٍ رجوع. لا يُحذف كودٌ: يُنقل إلى مجلّدٍ محفوظ. والحزمُ تُحفظ مطابقةً قبل حذفها.
#   bash php-exit.sh plan        قراءةٌ وحدها: ما يُحذف، وما يبقى، وما يتأثّر، ومحاكاةُ الحذف
#   bash php-exit.sh keep        يحفظ حزمَ PHP وإعدادَها كما هي في /root. لا يحذف شيئًا
#   bash php-exit.sh code        ينقل كودَ Laravel وما يخصّه وحدَه من إعداد. لا يمسّ ‎.env ولا storage ولا public ولا القاعدة
#   bash php-exit.sh packages    يحذف حزمَ PHP وحدَها. يلزمه keep وcode قبله
#   bash php-exit.sh undo        يعيد ما أُخذ: الحزمُ بإصداراتها نفسِها، ثمّ الكود. ويبقى PHP متوقّفًا كما كان
# ما لا يجيب بعد خطوةٍ يُعاد وحدَه إلى ما قبلها.
set -uo pipefail
umask 022; export LC_ALL=C DEBIAN_FRONTEND=noninteractive NEEDRESTART_SUSPEND=1 UCF_FORCE_CONFFOLD=1; cd /
A="${ABAAD_DIR:-/var/www/abaad}"; K="${KEEP:-/root/abaad-php-exit}"; H=/opt/abaad; LIVE=/usr/local/lib/abaad-node/live.sh; HOST="${APP_HOST:-app.abaadapp.om}"; NEED_MB=250; WORK=/root/abaad-node-deploy
# ما يخصّ Laravel وحدَه خارج مجلّده. ما ليس هنا يُقال في plan ولا يُمسّ
CONF=(/etc/systemd/system/abaad-queue.service /etc/systemd/system/abaad-queue.service.d /etc/systemd/system/abaad-queue-alert@.service /etc/sudoers.d/abaad-deploy /etc/nginx/abaad/app-laravel.conf /etc/nginx/abaad/app-php.conf /etc/nginx/abaad/app-try.conf /etc/cron.d/abaad)
bad=0; ck() { if [ "$1" = 0 ]; then echo "OK    $2"; else echo "STOP  $2"; bad=1; fi; }; stop() { echo "STOP  $*"; exit 1; }
php_now() { dpkg-query -W -f='${db:Status-Abbrev}|${Package}|${Version}|${Architecture}\n' 'php*' 'libapache2-mod-php*' 2> /dev/null | awk -F'|' '$1 ~ /^.i/{print $2, $3, $4}' | sort; }
names() { awk '{print $1}'; }
procs() { ps -eo pid=,comm= | awk '$2 ~ /^php/'; }
stays() { case "$1" in .env | storage | public | .deploy-hold) return 0 ;; esac; return 1; }
moving() { local x; for x in "$A"/* "$A"/.[!.]*; do { [ -e "$x" ] || [ -L "$x" ]; } && ! stays "${x##*/}" && echo "$x"; done; [ ! -e "$A/public/index.php" ] || echo "$A/public/index.php"; }
# ملفُّ إعدادٍ يُنقل إن لم يبقَ فيه عملٌ لغير Laravel، ولم يذكره غيرُه
conf() {
  local x; for x in "${CONF[@]}"; do [ -e "$x" ] || continue
    case "$x" in
      /etc/cron.d/*) ! grep -vE '^[[:space:]]*(#|$)|^[A-Z_]+ *=' "$x" | grep -qv 'schedule:run' || continue ;;
      */abaad-queue-alert@.service) ! grep -rl 'abaad-queue-alert@' /etc/systemd/system 2> /dev/null | grep -qv '/abaad-queue' || continue ;; esac
    echo "$x"; done; }
site() { curl -sk --noproxy '*' -o /dev/null -m 20 --resolve "$HOST:443:127.0.0.1" -w '%{http_code}' "https://$HOST$1"; }
image() { local f; f=$(find "$A/storage/app/public" -type f \( -name '*.webp' -o -name '*.jpg' -o -name '*.png' \) -print -quit 2> /dev/null); [ -z "$f" ] && echo 200 || site "/storage/$(sed "s#^$A/storage/app/public/##; s# #%20#g" <<< "$f")"; }
# ما يعمل الآن، بأرقام بدئه: خطوةٌ لا تعيد بدءَ شيء
running() { local u; for u in $(systemctl list-units --type=service --state=running --no-legend --plain 'abaad-web@*' abaad-worker.service abaad-watch.service nginx.service 'postgresql@*' cron.service | awk '{print $1}'); do echo "$u $(systemctl show -p MainPID --value "$u")"; done | sort; }
whole() {
  local i r; for i in 1 2 3 4 5; do r="$(site /health) $(site /login) $(site /admin/orders) $(image)"; [ "$r" = '200 200 302 200' ] && break; sleep 2; done
  [ "$r" = '200 200 302 200' ]; ck $? "the site: health, login, orders, an image ($r)"; nginx -t -q 2> /dev/null; ck $? "nginx reads its settings"; visudo -c -q 2> /dev/null; ck $? "sudo reads its settings"
  bash "$LIVE" show | grep -q '^ONE OWNER FOR EACH: yes'; ck $? "one owner for each"; bash "$LIVE" can-read > /dev/null 2>&1; ck $? "Node reads the database"; }
ready() {
  local n; [ ! -e "$H/PAUSED" ] && [ ! -s /var/lib/abaad-backup/restore.state ]; ck $? "nothing is paused, and no restore is in the middle"; [ -z "$(procs)" ]; ck $? "PHP does not run"
  # المتاحُ يتأرجح من نفسه: يُنتظر دقيقةً أن يبلغ الحدّ، ولا يُنزل الحدّ
  for _ in $(seq "${WAIT:-12}"); do n=$(awk '/^MemAvailable/{print int($2/1024)}' /proc/meminfo); [ "$n" -lt $NEED_MB ] || break; sleep 5; done; [ "$n" -ge $NEED_MB ]; ck $? "memory available: $n MB ($NEED_MB needed)"; n=$(df -m --output=avail /root | tail -1 | tr -d ' '); [ "$n" -ge 1500 ]; ck $? "free disk: $n MB (1500 needed)"
  [ "$(find /var/backups/abaad -name 'abaad-*.dump.cms' -mmin -90 2> /dev/null | wc -l)" -gt 0 ]; ck $? "a backup of the last hour and a half (abaad-backup create)"; whole; }
# من يمسك ملفًّا في ما يُنقل، أو يذكره
held() { local x p; for p in /proc/[0-9]*; do { readlink "$p/cwd" "$p/exe" "$p"/fd/*; awk '{print $6}' "$p/maps"; } 2> /dev/null | sort -u | while IFS= read -r x; do case "$x" in "$A"/*) stays "$(cut -d/ -f1 <<< "${x#"$A"/}")" || echo "$(cat "$p/comm" 2> /dev/null) $x" ;; esac; done; done | sort -u; }
named() { # إعدادٌ حيٌّ يذكر مسارًا يُنقل، أو PHP. ما يُنقل نفسُه لا يُعدّ
  local c; c=$(conf); { nginx -T 2> /dev/null | awk '/^# configuration file /{f=$4} !/^[[:space:]]*#/{print f $0}'; grep -rHsE '' /etc/systemd/system /etc/cron.d /etc/crontab /var/spool/cron /etc/cron.daily /etc/cron.hourly /etc/cron.weekly /etc/cron.monthly /etc/logrotate.d /etc/sudoers.d /etc/letsencrypt/renewal /etc/letsencrypt/renewal-hooks 2> /dev/null | grep -vE '^[^:]*:[[:space:]]*(#|;)'; } | grep -E "${1}" | cut -c1-170 | while IFS= read -r l; do for x in $c; do [[ "$l" != "$x"[:/]* ]] || continue 2; done; echo "$l"; done | sort -u; }
REFS="$A/(artisan|vendor|bootstrap|app|config|database|resources|routes|deploy|ops|node_modules|\.git)([/ ;\"']|\$)|${A}([ ;\"']|\$)"

simulate() { # ما يحذفه النظامُ لو طُلب: الحزمُ المطلوبةُ وحدَها، بلا تركيبِ شيء
  local want sim; want=$(php_now | names); [ -n "$want" ] || { echo "no package of PHP is installed"; return 1; }
  sim=$(apt-get -s -o APT::Get::AutomaticRemove=false purge $want 2>&1) || { tail -5 <<< "$sim"; return 1; }
  ! grep -q '^Inst' <<< "$sim" && [ "$(awk '/^(Remv|Purg) /{print $2}' <<< "$sim" | sed 's/:.*//' | sort -u)" = "$(sort -u <<< "$want")" ] && return 0
  echo "others are affected:"; { grep '^Inst' <<< "$sim"; comm -13 <(sort -u <<< "$want") <(awk '/^(Remv|Purg) /{print $2}' <<< "$sim" | sort -u); } | head -20; return 1; }

plan() {
  local x p l n; renice -n 19 $$ > /dev/null; ionice -c3 -p $$ 2> /dev/null; echo "== $(date -u '+%F %T') UTC, $(uname -n), nothing is changed by this"; echo "== the packages of PHP"; php_now; echo "== taking them out, simulated"; simulate; ck $? "only these $(php_now | wc -l) are taken out; nothing else is taken out, and nothing is put in"
  echo "== left alone by the packages above, and NOT taken out (libraries nobody asks for afterwards)"; l=$(apt-get -s --autoremove purge $(php_now | names) 2> /dev/null | awk '/^(Remv|Purg) /{print $2}' | sort -u | comm -23 - <(php_now | names | sort -u)); tr '\n' ' ' <<< "$l"; echo
  n=$(for x in $l; do dpkg -L "$x" 2> /dev/null | sed 's#.*/##' | sort -u | comm -12 - <(for p in "$H"/current/chromium/chrome-headless-shell "$H/current/runtime/node" /usr/sbin/nginx /usr/lib/postgresql/16/bin/postgres; do ldd "$p" 2> /dev/null; done | awk '{print $1}' | sed 's#.*/##' | sort -u) | grep -q . && echo "$x"; done | tr '\n' ' '); [ -z "$n" ] && echo "OK    none of those is used by Node, the PDF browser, nginx or PostgreSQL" || echo "LOOK  used by Abaad, so never to be cleaned: $n"
  echo "== other packages that came from the source of PHP (they stay, and so does the source)"; dpkg-query -W -f='${db:Status-Abbrev}|${Package} ${Version}\n' | awk -F'|' '$1 ~ /^ii/ && $2 ~ /sury/ && $2 !~ /^php/{print $2}' | tr '\n' ';'; echo; grep -rlsE 'ondrej|sury' /etc/apt/sources.list /etc/apt/sources.list.d
  echo "== left by older packages (settings alone)"; dpkg-query -W -f='${db:Status-Abbrev}|${Package}\n' 'php*' 2> /dev/null | awk -F'|' '$1 ~ /c /{print $2}' | tr '\n' ' '; echo; echo "== commands that begin with php or composer"; for x in $(compgen -c | grep -E '^(php|composer|phar)' | sort -u); do p=$(command -v "$x"); echo "$p   ($(dpkg -S "$(readlink -f "$p")" 2> /dev/null | cut -d: -f1 | head -1))"; done
  echo "== $A: what goes to the kept folder"; moving | while IFS= read -r x; do echo "$(du -sm "$x" 2> /dev/null | cut -f1) MB  $x"; done; echo "== $A: what stays"; for x in .env .deploy-hold storage public; do [ ! -e "$A/$x" ] || echo "$(du -sm "$A/$x" | cut -f1) MB  $A/$x"; done; ls -A "$A/public" | tr '\n' ' '; echo
  echo "== in it, and not from the repository"; git -c safe.directory='*' -C "$A" --no-optional-locks status --porcelain --ignored 2> /dev/null | grep -vE ' (vendor|node_modules|storage|public|bootstrap/cache|\.env$)' | head -40
  echo "== links into or out of what goes"; { find /etc /opt /usr/local /srv /home /root /var/www -xdev -type l -not -path '*/node_modules/*' -printf '%p -> %l\n' 2> /dev/null | grep -F -- "-> $A"; find "$A/public" "$A/storage" -type l -printf '%p -> %l\n'; } | sort -u | head -40
  echo "== settings that go"; conf; echo "== live settings that name what goes"; n=$(named "$REFS"); echo "$n"; [ -z "$n" ]; ck $? "no live setting names the code"; echo "== live settings that name PHP (not of its own packages)"; named 'php|artisan|fastcgi_pass' | grep -vE '^/etc/(cron\.d/php|logrotate\.d/php)|/etc/nginx/(mime|fastcgi)' ; echo "== tools that name PHP"; grep -rlE '\bphp\b|artisan' /usr/local/sbin /usr/local/bin /usr/local/lib 2> /dev/null | head -20
  echo "== who holds a file of what goes"; n=$(held); echo "$n" | head; [ -z "$n" ]; ck $? "nobody holds a file of the code"; echo "== who holds a file of PHP"; n=$(grep -lsE '/usr/(lib|sbin|bin)/php' /proc/[0-9]*/maps | wc -l); [ "$n" = 0 ]; ck $? "nobody holds a file of PHP"
  echo "== how it is now"; ready; [ -L "$H/previous" ] && [ -d "$H/previous/" ]; ck $? "there is a package before, for live.sh back"; for x in php8.4-fpm.service php8.3-fpm.service phpsessionclean.timer; do echo "$x $(systemctl is-enabled $x 2> /dev/null) $(systemctl is-active $x)"; done; ls -d "$K" 2> /dev/null; echo "== END"; }

repack() { # حزمةٌ من ملفّاتها القائمة: الإصدارُ نفسُه، ولو رفعه الناشرُ من موقعه
  local p=$1 v=$2 a=$3 t f x; t=$(mktemp -d "$K/.pack.XXXXXX") && chmod 755 "$t" && mkdir "$t/DEBIAN" || return 1
  dpkg-query -s "$p" | awk '/^(Status|Config-Version|Conffiles):/{skip=1;next} /^[^ ]/{skip=0} !skip' > "$t/DEBIAN/control"
  for f in /var/lib/dpkg/info/"$p".* /var/lib/dpkg/info/"$p:$a".*; do x=${f##*.}; [ -f "$f" ] && [ "$x" != list ] && cp -p "$f" "$t/DEBIAN/$x"; done
  [ ! -f "$t/DEBIAN/conffiles" ] || { while IFS= read -r f; do [ ! -f "$f" ] || echo "$f"; done < "$t/DEBIAN/conffiles" > "$t/c"; cat "$t/c" > "$t/DEBIAN/conffiles"; rm -f "$t/c"; }
  dpkg -L "$p" | grep -vxE '/\.|/(lib|bin|sbin|lib64)|(diverted|package diverts) .*' | while IFS= read -r f; do if [ -e "$f" ] || [ -L "$f" ]; then echo "${f#/}"; else case "$f" in /usr/share/doc/* | /usr/share/man/* | /usr/share/lintian/*) ;; *) echo "$f" >> "$K/missing" ;; esac; fi; done > "$K/.files"
  tar -C / --no-recursion -cf - -T "$K/.files" | tar -C "$t" -xpf - && nice -n 19 dpkg-deb --build -Zgzip "$t" "$K/debs.new/${p}_${v//:/%3a}_$a.deb" > /dev/null; x=$?; rm -rf "${t:?}" "$K/.files"
  [ $x = 0 ] && dpkg-deb --fsys-tarfile "$K/debs.new/${p}_${v//:/%3a}_$a.deb" | tar -C / --compare -f - > "$K/.diff" 2>&1; x=$?; [ $x = 0 ] || head -5 "$K/.diff"; rm -f "$K/.diff"; return $x; }
SAVED=(/etc/php /var/lib/php)
keep() {
  local p v a n; [ -n "$(php_now)" ] || stop "no PHP here"; [ ! -e "$K/packages.done" ] || stop "the packages were taken out already"; install -d -m 700 "$K"; rm -rf "${K:?}/debs.new" "${K:?}"/.pack.*; mkdir "$K/debs.new"; : > "$K/missing"
  while read -r p v a; do repack "$p" "$v" "$a" || stop "not kept whole: $p"; done < <(php_now); [ ! -s "$K/missing" ] || { head "$K/missing"; stop "files are missing from the packages as they are"; }
  php_now > "$K/list.new"; apt-mark showmanual 2> /dev/null | grep -xF -f <(php_now | names) > "$K/manual"; update-alternatives --get-selections | grep -E 'php|phar' > "$K/alternatives"
  for p in php8.4-fpm.service php8.3-fpm.service phpsessionclean.timer; do echo "$p $(systemctl is-enabled $p 2> /dev/null)"; done > "$K/enabled"
  tar -C / --ignore-failed-read -czpf "$K/config.tgz" $(for p in "${SAVED[@]}" /etc/systemd/system/php* /etc/cron.d/php; do [ ! -e "$p" ] || echo "${p#/}"; done) && tar -tzf "$K/config.tgz" > /dev/null || stop "the settings were not kept"
  rm -rf "${K:?}/debs"; mv "$K/debs.new" "$K/debs"; mv "$K/list.new" "$K/list"; (cd "$K" && sha256sum debs/*.deb config.tgz list manual alternatives enabled > SUMS); n=$(ls "$K/debs" | wc -l); [ "$n" = "$(wc -l < "$K/list")" ] || stop "$n packages were kept of $(wc -l < "$K/list")"; echo "KEEP-OK: $n packages and their settings, $(du -sm "$K" | cut -f1) MB in $K. Nothing was taken out"; }
kept() { [ -s "$K/SUMS" ] && (cd "$K" && sha256sum -c --quiet SUMS > /dev/null 2>&1); }

put_away() { local x="$1" t="$K/code$1"; [ -e "$x" ] || [ -L "$x" ] || return 0; [ ! -e "$t" ] && [ ! -L "$t" ] || { echo "it is in the kept folder already: $x"; return 1; }; mkdir -p "$(dirname "$t")" && echo "$x" >> "$K/moved" && mv -T "$x" "$t"; }
code_back() { local x r=0; [ -f "$K/moved" ] || return 0; while IFS= read -r x; do [ -e "$K/code$x" ] || [ -L "$K/code$x" ] || continue; [ ! -e "$x" ] && [ ! -L "$x" ] && mv -T "$K/code$x" "$x" || { echo "not put back: $x"; r=1; }; done < <(sort -u "$K/moved"); systemctl daemon-reload; [ $r = 0 ] && rm -f "$K/moved" "$K/code.done" && [ -z "$(find "$K/code" ! -type d -print -quit 2> /dev/null)" ] && rm -rf "${K:?}/code"; touch /etc/cron.d; nginx -t -q && systemctl reload nginx; return $r; }
code() {
  local x was now; [ ! -e "$K/code.done" ] || { echo "CODE-OK already"; return 0; }; ready; x=$(named "$REFS"); [ -z "$x" ]; ck $? "no live setting names the code"; echo "$x"; x=$(held); [ -z "$x" ]; ck $? "nobody holds a file of the code"; echo "$x" | head -5
  [ $bad = 0 ] || stop "nothing was changed"; install -d -m 700 "$K"; [ "$(stat -c %d "$K")" = "$(stat -c %d "$A")" ] || stop "$K and $A are on two disks. Nothing was changed"; was=$(running)
  { moving; conf; } > "$K/.list"; while IFS= read -r x; do put_away "$x" || { bad=1; break; }; done < "$K/.list"; rm -f "$K/.list"; systemctl daemon-reload; touch /etc/cron.d; [ $bad = 0 ] && nginx -t -q && systemctl reload nginx || bad=1
  sleep 3; whole; now=$(running); [ "$was" = "$now" ]; ck $? "nothing of what runs was started again"; [ ! -e "$A/artisan" ] && [ -f "$A/.env" ] && [ -d "$A/storage/app" ] && [ -d "$A/public" ]; ck $? "the code is away; .env, storage and public stay"
  if [ $bad != 0 ]; then echo "not as it should be: everything goes back"; code_back && echo "CODE-BACK"; exit 1; fi; touch "$K/code.done"; echo "CODE-OK: $(wc -l < "$K/moved") things are in $K/code. The way back: bash $ME undo"; }

packages_back() {
  local u s r p; kept || { echo "the kept packages are not whole"; return 1; }; rm -f "$K/policy"; [ ! -e /usr/sbin/policy-rc.d ] || mv /usr/sbin/policy-rc.d "$K/policy"; printf '#!/bin/sh\nexit 101\n' > /usr/sbin/policy-rc.d; chmod 755 /usr/sbin/policy-rc.d
  tar -C / -xzpf "$K/config.tgz"; apt-get install -y -qq --no-install-recommends --no-remove --allow-downgrades -o DPkg::Lock::Timeout=120 -o Dpkg::Options::=--force-confold "$K"/debs/*.deb > "$K/back.log" 2>&1; r=$?; rm -f /usr/sbin/policy-rc.d; [ ! -e "$K/policy" ] || mv "$K/policy" /usr/sbin/policy-rc.d
  [ $r = 0 ] || { tail -8 "$K/back.log"; return 1; }; tar -C / -xzpf "$K/config.tgz"
  # ما زاده التركيبُ في إعداد PHP ولم يكن فيه (نسخٌ للمقارنة يكتبها النظام)
  comm -13 <(tar -tzf "$K/config.tgz" | sed 's#/$##' | sort) <(find /etc/php ! -type d | sed 's#^/##' | sort) | while IFS= read -r u; do rm -f -- "/${u:?}"; done; apt-mark auto $(names < "$K/list") > /dev/null; [ ! -s "$K/manual" ] || apt-mark manual $(cat "$K/manual") > /dev/null; update-alternatives --set-selections < "$K/alternatives" > /dev/null 2>&1
  # يعود كما كان: متوقّفًا إن كان متوقّفًا
  while read -r u s; do [ "$s" = enabled ] && systemctl enable --quiet "$u" 2> /dev/null || systemctl disable --quiet "$u" 2> /dev/null; done < "$K/enabled"; systemctl daemon-reload; [ ! -e "$K/bin/composer" ] || mv "$K/bin/composer" /usr/local/bin/composer
  cmp -s <(php_now) "$K/list"; ck $? "the same packages, at the same versions ($(php_now | wc -l))"; tar -C / --compare -zf "$K/config.tgz" > "$K/back.diff" 2>&1; ck $? "the same settings"; head -5 "$K/back.diff"; [ -z "$(comm -13 <(tar -tzf "$K/config.tgz" | sed 's#/$##' | sort) <(find /etc/php | sed 's#^/##' | sort))" ]; ck $? "and nothing beside them"
  for p in $(ls /usr/sbin/php-fpm* 2> /dev/null); do "$p" -t > /dev/null 2>&1; ck $? "$(basename "$p") reads its settings"; done; [ $bad = 0 ] && rm -f "$K/packages.done"; return $bad; }
packages() {
  local was now x P; [ ! -e "$K/packages.done" ] || [ -n "$(php_now)" ] || { echo "PACKAGES-OK already"; return 0; }; [ -e "$K/code.done" ]; ck $? "the code is away (php-exit.sh code)"; kept; ck $? "the packages are kept, and whole (php-exit.sh keep)"; cmp -s <(php_now) "$K/list"; ck $? "what is kept is what is installed"
  [ -L "$H/previous" ] && [ -d "$H/previous/" ]; ck $? "there is a package before, for live.sh back"; simulate; ck $? "only the packages of PHP are taken out"; dpkg --audit > "$K/audit" 2>&1; [ ! -s "$K/audit" ]; ck $? "no package is half installed"; ready; [ $bad = 0 ] || stop "nothing was changed"
  mapfile -t P < <(php_now | names); was=$(running); touch "$K/packages.done"; apt-get purge -y -qq -o APT::Get::AutomaticRemove=false -o DPkg::Lock::Timeout=120 "${P[@]}" > "$K/purge.log" 2>&1; ck $? "the packages were taken out"; [ $bad = 0 ] || tail -8 "$K/purge.log"
  if [ -f /usr/local/bin/composer ]; then mkdir -p "$K/bin" && mv /usr/local/bin/composer "$K/bin/composer"; fi; for x in "${SAVED[@]}"; do [ ! -e "$x" ] || rm -rf "${x:?}"; done; systemctl daemon-reload; systemctl reset-failed 'php*' 2> /dev/null; hash -r
  [ -z "$(php_now)" ] && ! command -v php > /dev/null && [ -z "$(ls -d /usr/lib/php /usr/bin/php[0-9]* /usr/sbin/php-fpm* 2> /dev/null)" ]; ck $? "no PHP on this machine"; sleep 3; whole; now=$(running); [ "$was" = "$now" ]; ck $? "nothing of what runs was started again"
  if [ $bad != 0 ]; then echo "not as it should be: PHP comes back"; bad=0; packages_back && echo "PACKAGES-BACK"; exit 1; fi; echo "PACKAGES-OK: ${#P[@]} are out. The way back: bash $ME undo"; }
undo() { local did=0; if [ -e "$K/packages.done" ]; then packages_back || stop "PHP did not come back whole: $K/back.log"; echo "PACKAGES-BACK (PHP is installed, and at rest)"; did=1; fi; if [ -e "$K/moved" ]; then code_back || stop "the code did not go back whole"; echo "CODE-BACK"; did=1; fi; [ $did = 1 ] || { echo "nothing to put back"; return 0; }; bad=0; whole; [ $bad = 0 ] && echo "UNDO-OK"; }

[ "$(id -u)" = 0 ] || { [ $# = 0 ] && sed -n '3,8p' "$0"; echo "root only"; exit 1; }
case "${1:-}" in plan) plan; exit 0 ;; keep | code | packages | undo) ;; *) sed -n '3,8p' "$0"; exit 1 ;; esac
ME="$(readlink -f "${BASH_SOURCE[0]}")"
# النافذةُ إن انقطعت لا تقطع العمل. ولا نسخَ ولا استعادةَ ولا تركيبَ من GitHub في هذه اللحظة. وقفلُ live.sh لا يُؤخذ: فيبقى الحارسُ يعمل
if [ -z "${HELD:-}" ]; then
  trap '' HUP INT; install -d -m 700 "$K" "$WORK"; V="$K/$1.$(date +%Y%m%d-%H%M%S)"; : > "$V"; HELD=1 setsid flock -n -o -E 99 /run/abaad-node-install.lock flock -n -o -E 99 "$WORK/lock" bash "$ME" "$1" > "$V" 2>&1 < /dev/null & w=$!; tail -n +1 -f -s 0.3 --pid="$w" "$V" 2> /dev/null; wait "$w"; r=$?; [ $r != 99 ] || echo "STOP  an install, a backup or a restore is running. Nothing was changed"; exit $r
fi
"$1"
