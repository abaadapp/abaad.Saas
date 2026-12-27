bash <<'EOF'
F=/etc/nginx/sites-available/abaad; ls -l /etc/nginx/sites-enabled/; grep -n "conf.d" /etc/nginx/nginx.conf; echo "== planned change"
sed -E -e '/location \^~ \/build\/ \{/,/\}/ s/try_files \$uri =404;/try_files $uri @missing;/' -e '0,/server_name app\.abaadapp\.om;/ s/^( *)server_name app\.abaadapp\.om;/&\n\1if ($abaad_temp_block) { return 403; }\n\1location @missing { return 404 "Not found\\n"; }/' $F | diff $F -
echo "== lines 14-24 today"; sed -n '1,36p' $F | grep -vE 'ssl_certificate'
EOF
