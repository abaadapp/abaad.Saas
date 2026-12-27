bash <<'EOF'
echo "== the log starts: $(journalctl -u ssh --no-pager -o short-iso 2>/dev/null | grep -m1 -oE '^[0-9]{4}-[0-9-]+T[0-9:]+')"
L=$(journalctl -u ssh --no-pager -o short-iso 2>/dev/null | grep 'Accepted publickey')
for u in root abaad-ops abaad-deploy; do f=$([ $u = root ] && echo /root/.ssh/authorized_keys || echo /home/$u/.ssh/authorized_keys); echo "== $u, file changed $(stat -c '%y' $f | cut -c1-16)"
ssh-keygen -lf $f | while read bits fp name; do echo "$name | $fp"; echo "$L" | grep -F "$fp" | grep " for $u " | sed -E 's/^([0-9-]+)T([0-9:]{5}).* from ([0-9a-f.:]+) .*/\3 \1 \2/' | awk '{n[$1]++; if(!f[$1]) f[$1]=$2" "$3; l[$1]=$2" "$3} END{for(i in n) print "     " i ": " n[i] " times, " f[i] " to " l[i]}'; done; done
echo "== logins with a key that is no longer there"; for f in /root/.ssh/authorized_keys /home/*/.ssh/authorized_keys; do ssh-keygen -lf $f; done | awk '{print $2}' > /dev/shm/k.$$; echo "$L" | grep -vFf /dev/shm/k.$$ | sed -E 's/^([0-9-]+)T([0-9:]{5}).* for ([a-z-]+) from ([0-9a-f.:]+) .*/\1 \2 \3 \4/' | tail -12; rm -f /dev/shm/k.$$
echo "== managed lines"; grep -c 'DigitalOcean' /root/.ssh/authorized_keys
EOF
