bash <<'EOF'
L=/var/log/nginx/access.log; S=$(date -u +%s); N0=$(wc -l < $L); echo "started $(date -u '+%F %T') UTC, 10 minutes, please wait"
for i in $(seq 20); do vmstat 30 2 | tail -1 | awk '{printf "%d %d ", $13+$14, $1}'; free -m | awk 'NR==2{printf "%d ", $7} NR==3{printf "%d ", $3}'; echo "$(pgrep -fc 'php-fpm: pool www') $(cut -d' ' -f1 /proc/loadavg)"; done | awk '{c+=$1; if($1>mc)mc=$1; if($2>mr)mr=$2; if(!ma||$3<ma)ma=$3; if($4>ms)ms=$4; if($5>mp)mp=$5; if($6>ml)ml=$6} END{printf "cpu busy: average %.0f%%, highest %d%%\nwaiting for the cpu, most: %d\nload, highest: %s\nmemory available, lowest: %d MB\nswap used, highest: %d MB\nphp workers, most: %d of 5\n", c/NR, mc, mr, ml, ma, ms, mp}'
tail -n +$((N0+1)) $L | awk '/^78\.153\.140\./{b++; next} {split($7,a,"?"); n++; if($9>=500)e++; if($6 ~ /POST/ && a[1]=="/pos/checkout")s++; if(a[1] ~ /^\/(admin|pos)/)w++} END{printf "requests: %d, from the shops: %d, sales at the till: %d, server errors: %d, scanner refused: %d\n", n, w, s, e, b}'
echo "ended $(date -u '+%F %T') UTC"
EOF
