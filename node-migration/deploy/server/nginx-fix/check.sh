bash <<'EOF'
A=https://app.abaadapp.om; P=/var/www/abaad/public; J=$(ls $P/build/assets/*.js | head -1); C=$(ls $P/build/assets/*.css | head -1); I=$(find -L $P/storage/ -type f \( -name '*.webp' -o -name '*.jpg' -o -name '*.png' \) 2>/dev/null | head -1)
t() { printf '%-34s %s\n' "$1" "$(curl -s -o /dev/null -m 20 --resolve app.abaadapp.om:443:127.0.0.1 -w '%{http_code} %{content_type}' "$A$2")"; }
t "health" /health; t "login page" /login; t "cashier (guest goes to login)" /pos; t "invoices (guest goes to login)" /admin/customer-invoices; t "orders (guest goes to login)" /admin/orders
t "app script" "${J#$P}"; t "app style" "${C#$P}"; t "uploaded image" "${I#$P}"; t "manifest" /brand/abaad/manifest.webmanifest; t "missing build file" /build/assets/none-$RANDOM.js; t "missing image" /storage/none-$RANDOM.jpg; t "hidden file" /.env
t "unknown shop" /s/no-such-shop; t "whatsapp webhook, no token" /webhooks/whatsapp; t "instagram webhook, no token" /webhooks/instagram; t "paymob webhook, GET" /webhooks/paymob
echo "missing build file body: $(curl -s -m 20 --resolve app.abaadapp.om:443:127.0.0.1 $A/build/assets/none-$RANDOM.js | head -c 40 | tr '\n' ' ')"; printf 'website %s\n' "$(curl -s -o /dev/null -w '%{http_code}' --resolve abaadapp.om:443:127.0.0.1 https://abaadapp.om/)"
EOF
