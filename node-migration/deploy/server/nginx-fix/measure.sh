bash <<'EOF'
echo "== $(date -u '+%F %T') UTC"; uptime; free -m | awk 'NR==2{print "memory available MB:", $7} NR==3{print "swap used MB:", $3}'
vmstat 5 7 | tail -6 | awk '{b+=$13+$14; r+=$1} END{printf "cpu busy (30 s average): %.0f%%   waiting: %.1f\n", b/NR, r/NR}'
echo "php workers: $(pgrep -fc 'php-fpm: pool www')"; M=$(for i in 1 2 3 4 5; do date -u -d "-$i min" '+%d/%b/%Y:%H:%M'; done | paste -sd'|')
tail -n 20000 /var/log/nginx/access.log | grep -E "$M" | awk '/^78\.153\.140\./{s++; next} {o++} END{printf "requests in the last 5 minutes: scanner %d, everyone else %d\n", s, o}'
EOF
