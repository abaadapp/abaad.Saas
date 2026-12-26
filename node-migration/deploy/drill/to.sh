# to.sh laravel|node — one symlink and a graceful reload
cd ~/work/satest3/ngx && ln -sfn $1.conf backend.new && mv -T backend.new backend.conf && /usr/sbin/nginx -t -q -c $PWD/nginx.conf 2>&1 | grep -v "user\|could not open" ; /usr/sbin/nginx -s reload -c $PWD/nginx.conf 2>/dev/null
