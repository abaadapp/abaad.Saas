bash <<'EOF'
A=/var/www/abaad; echo "== ssh logins accepted (30 days)"; journalctl -u ssh --since "30 days ago" --no-pager 2>/dev/null | grep -oE 'Accepted [a-z]+ for [a-z0-9-]+ from [0-9a-f.:]+' | sort | uniq -c | sort -rn | head -12
echo "refused tries: $(journalctl -u ssh --since '30 days ago' --no-pager 2>/dev/null | grep -cE 'Failed|Invalid user')"; sshd -T 2>/dev/null | grep -E '^(passwordauthentication|permitrootlogin) '
echo "== users with a shell"; awk -F: '$7 ~ /(bash|sh|zsh)$/ {print $1, $3}' /etc/passwd | tr '\n' ';'; echo; echo "== login keys (comment and date only)"; for f in /root/.ssh/authorized_keys /home/*/.ssh/authorized_keys; do [ -f $f ] && echo "$f $(date -r $f +%F) $(grep -c '^[^#]' $f) keys: $(awk '!/^#/ && NF {print $NF}' $f | cut -c1-40 | paste -sd,)"; done
echo "== listening to the outside"; ss -tlnpH | awk '$4 !~ /^(127\.|\[::1\])/ {print $4, $6}' | sed -E 's/users:\(\("([^"]+)".*/\1/' | sort -u
echo "== code changed on the server, not by a deploy"; git -c safe.directory='*' --no-optional-locks -C $A status --porcelain 2>&1 | head -10; git -c safe.directory='*' -C $A log -1 --format='%h %cd'
echo "== php files where uploads live (0 expected): $(find -L $A/storage/app $A/public/storage -type f \( -iname '*.php*' -o -iname '*.phtml' -o -iname '*.phar' \) 2>/dev/null | wc -l)"
echo "== system files changed in 14 days"; find /etc/cron* /etc/systemd/system /etc/nginx /etc/sudoers.d /etc/ssh /usr/local/bin /usr/local/sbin -type f -mtime -14 -printf '%TF %p\n' 2>/dev/null | sort | tail -15; echo "programs in temporary folders: $(find /tmp /var/tmp /dev/shm -type f -perm /111 2>/dev/null | wc -l)"
echo "== sensitive paths that were answered 200"; cat /var/log/nginx/access.log.1 /var/log/nginx/access.log | awk '$9 == 200 {split($7,a,"?"); print a[1]}' | grep -iE '\.(env|git|sql|bak|zip|log|ini|yml)|phpmyadmin|telescope|horizon|_ignition|wp-' | sort | uniq -c | sort -rn | head
echo "== busiest commands"; ps -eo user,pcpu,etime,comm --sort=-pcpu | head -8
EOF
