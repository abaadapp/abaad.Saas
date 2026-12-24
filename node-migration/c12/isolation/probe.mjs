// أسماءٌ محجوزة للتوثيق (RFC 2606/5737) وحدها: لا خدمةَ حقيقيّة
import net from 'node:net'; import dns from 'node:dns'; import fs from 'node:fs'
const tcp=(host,port)=>new Promise(r=>{const s=net.connect({host,port,timeout:4000});s.on('connect',()=>{s.destroy();r('CONNECTED')}).on('timeout',()=>{s.destroy();r('timeout')}).on('error',e=>r(e.code))})
console.log('واجهات:',fs.readFileSync('/proc/net/dev','utf8').split('\n').slice(2).map(l=>l.split(':')[0].trim()).filter(Boolean).join(','))
console.log('مسارات IPv4:',fs.readFileSync('/proc/net/route','utf8').trim().split('\n').length-1)
console.log('DNS example.com:',await new Promise(r=>dns.lookup('example.com',(e,a)=>r(e?.code??a))))
console.log('TCP 192.0.2.1:443:',await tcp('192.0.2.1',443))
console.log('TCP 203.0.113.53:53 (خادم DNS للجهاز):',await tcp('203.0.113.53',53))
console.log('fetch https://example.com:',await fetch('https://example.com').then(r=>r.status,e=>e.cause?.code??e.message))
console.log('HTTPS_PROXY:',process.env.HTTPS_PROXY||'(لا وكيل)')
