#!/bin/bash
# isonet '<cmd>' — كـharness، داخل فضاء شبكةٍ لا واجهةَ فيه إلا loopback: لا مسارَ ولا DNS إلى الخارج مهما فعل الكود
H=/run/isonet.pid
if ! { [ -s $H ] && [ -e /proc/$(cat $H)/ns/net ] && [ "$(readlink /proc/$(cat $H)/ns/net)" != "$(readlink /proc/1/ns/net)" ]; }; then
  setsid unshare -n bash -c 'echo $$ > /run/isonet.pid; exec sleep infinity' >/dev/null 2>&1 < /dev/null &
  sleep 0.5
  nsenter -t $(cat $H) -n python3 -I -c "
import fcntl,socket,struct
s=socket.socket(); f=struct.unpack('16sH',fcntl.ioctl(s,0x8913,struct.pack('16sH14s',b'lo',0,b''))[:18])[1]
fcntl.ioctl(s,0x8914,struct.pack('16sH14s',b'lo',f|1,b''))"
fi
[ "$(nsenter -t $(cat $H) -n cat /proc/net/dev | tail -n +3 | cut -d: -f1 | tr -d ' \n')" = lo ] || { echo 'isonet: واجهةٌ غير loopback — لا تشغيل'; exit 1; }
HTTPS_PROXY= NO_PROXY= exec nsenter -t $(cat $H) -n /usr/local/bin/harness "$1"
