bash <<'EOF'
F=/etc/nginx/sites-available/abaad; T=/etc/nginx/conf.d/abaad-temp-block.conf; D=/root/abaad-nginx-$(date +%Y%m%d-%H%M%S); A=https://app.abaadapp.om; R="--resolve app.abaadapp.om:443:127.0.0.1"
grep -q '@missing' $F && { echo "ALREADY APPLIED, nothing done"; exit; }
mkdir -m 700 $D && cp -p $F $D/abaad && tar czf $D/etc-nginx.tgz -C /etc nginx || { echo "NO BACKUP, nothing done"; exit; }
back() { cp -p $D/abaad $F; rm -f $T; nginx -t -q && systemctl reload nginx; echo "ROLLED BACK: $1"; exit; }
cat > $T <<'MAP'
# temporary, app.abaadapp.om only: four scanner addresses, ends by itself after 3 January 2027 (UTC)
map "$remote_addr $time_iso8601" $abaad_temp_block {
    default 0;
    "~^78\.153\.140\.(149|156|225|238) (2026-12-(2[7-9]|3[01])|2027-01-0[1-3])T" 1;
}
MAP
sed -i -E -e '/location \^~ \/build\/ \{/,/\}/ s/try_files \$uri =404;/try_files $uri @missing;/' -e '0,/server_name app\.abaadapp\.om;/ s/^( *)server_name app\.abaadapp\.om;/&\n\1if ($abaad_temp_block) { return 403; }\n\1location @missing { return 404 "Not found\\n"; }/' $F
diff $D/abaad $F; [ "$(diff $D/abaad $F | grep -c '^>')" = 3 ] || back "the file is not as expected"
nginx -t || back "nginx refused the change"
systemctl reload nginx; sleep 2; J=$(ls /var/www/abaad/public/build/assets/*.js | head -1); J=${J#/var/www/abaad/public}
c() { curl -s -o /dev/null -m 20 $R -w '%{http_code}' "$A$1"; }
[ "$(c /health)" = 200 ] || back "health"; [ "$(c /login)" = 200 ] || back "login"; [ "$(c $J)" = 200 ] || back "app script"
[ "$(curl -s -m 20 $R $A/build/assets/none-1.js)" = "Not found" ] || back "missing file still starts Laravel"
echo "DONE. backup: $D"
EOF
