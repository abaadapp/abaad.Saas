bash <<'EOF'
D=$(ls -d /root/abaad-nginx-* | tail -1); [ -f $D/abaad ] || { echo "no backup found"; exit; }
cp -p $D/abaad /etc/nginx/sites-available/abaad; rm -f /etc/nginx/conf.d/abaad-temp-block.conf; nginx -t && systemctl reload nginx && echo "BACK as before, from $D"
EOF
