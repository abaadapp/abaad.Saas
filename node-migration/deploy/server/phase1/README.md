# المرحلة 1: ظلٌّ على الخادم الحاليّ

**نُفّذت الخطواتُ أ إلى د في 2026-12-27 بإذن المالك، وتبقى هـ. النتائجُ والرجوع: `progress/PHASE1-RESULTS.md`.** Laravel يخدم الجميع كما اليوم. Node على `127.0.0.1:3333` وحده، يقرأ ولا يكتب.

**ما يُضاف إلى الخادم:** `/opt/abaad-node`، و`/etc/systemd/system/abaad-node.service`، و`/etc/apparmor.d/abaad-node-chromium`، ومكتباتُ المتصفّح من مستودع Ubuntu إن نقصت. **ما لا يُلمس:** nginx وPHP وPostgreSQL و`/var/www/abaad` والدومينات و`.env`.

**ما يُكتب مع ذلك:** أداةُ المقارنة تدخل من Laravel، فيكتب Laravel دخولًا وجلسةً عاديّين. وNode لا يكتب شيئًا.

**الوقت:** نحو ساعة، نهارًا، خارج 5 إلى 8 مساءً وخارج 3:00 إلى 5:30 صباحًا.

## أ. على الماك

```bash
cd ~/Downloads && shasum -a 256 -c abaad-node.tgz.sha256
```
يجب: `abaad-node.tgz: OK`، والبصمة `5a667f1a01d621cddd096b02909475ea55d32ccb475582bd57341d1da0c93eae`.

في نافذة الخادم (DigitalOcean Console)، بصمةُ الخادم لتُقابَل بما يعرضه الماك عند أوّل اتّصال:
```bash
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
```
```bash
ssh -o IdentitiesOnly=yes -i ~/.ssh/abaad_root_ed25519 root@165.227.145.219 hostname
```
```bash
scp -o IdentitiesOnly=yes -i ~/.ssh/abaad_root_ed25519 ~/Downloads/abaad-node.tgz ~/Downloads/abaad-node.tgz.sha256 root@165.227.145.219:/root/
```

## ب. على الخادم: التحقّق والفحص (لا يشغّل شيئًا)

```bash
cd /root && sha256sum -c abaad-node.tgz.sha256 && echo "5a667f1a01d621cddd096b02909475ea55d32ccb475582bd57341d1da0c93eae  abaad-node.tgz" | sha256sum -c
```
```bash
test ! -e /opt/abaad-node && tar -xzf /root/abaad-node.tgz --no-same-owner -C /opt && cd /opt/abaad-node && sha256sum -c --quiet SHA256SUMS && echo FILES-OK
```
```bash
bash /opt/abaad-node/install.sh check
```
`READY` أو ما ينقص. **إن قال إنّ مكتباتٍ ناقصة، توقَّف:** يطبع سطرَ `apt`، ويُجرَّب أوّلًا بـ`-s` (محاكاةٌ لا تثبّت) ويُراجَع ناتجُه، ويجب أن يكون فيه `0 upgraded` و`0 to remove`. و`NEEDRESTART_SUSPEND=1` فيه لازم، كي لا يعيد Ubuntu تشغيلَ PHP أو القاعدة.

## ج. التركيبُ والتشغيل

```bash
bash /opt/abaad-node/install.sh install
```
```bash
systemctl start abaad-node; sleep 15; systemctl is-active abaad-node; curl -s -o /dev/null -w 'node %{http_code}\n' -H 'Host: app.abaadapp.om' http://127.0.0.1:3333/login; free -m
```
`active` و`node 200`. (`/health` يجيب 503 في الظلّ لأنّه يجرّب الكتابة؛ متوقَّع.)
```bash
systemctl show abaad-node -p ActiveState -p MemoryCurrent -p MemoryPeak -p MemoryHigh -p MemoryMax -p MemorySwapMax -p CPUQuotaPerSecUSec -p IPAddressDeny -p NRestarts; ss -ltnp | grep 3333
```
`MemoryMax=419430400` و`CPUQuotaPerSecUSec=500ms`، والمنفذُ على `127.0.0.1` وحده.

## د. المقارنةُ والكتابةُ والتقارير

بحساب مدير متجرك، ثمّ بلا `--pdf` بحساب كاشير، ثمّ بحساب مدير متجر سعود إن أذنتَ به. يسأل عن البريد وكلمة المرور على الشاشة ولا يحفظهما.
```bash
cd /opt/abaad-node && runtime/node tools/shadow.mjs --laravel https://app.abaadapp.om --node http://127.0.0.1:3333 --readonly --pdf
```
```bash
grep -c 'read-only transaction' /var/log/postgresql/postgresql-16-main.log; journalctl -u abaad-node --since today | grep GUARD; journalctl -k --since today | grep -ci 'out of memory'; free -m
```

**تجربةُ الحارس على الخادم نفسِه، بلا ضغطٍ حقيقيّ** (يُعطى قراءةً كاذبةً 50MB فيوقف Node وحده خلال 10 ثوانٍ)، ثمّ يُشغَّل من جديد:
```bash
printf 'MemAvailable: 51200 kB\n' > /tmp/abaad-low; chmod 644 /tmp/abaad-low; runuser -u www-data -- env ABAAD_GUARD_MEMINFO=/tmp/abaad-low bash /opt/abaad-node/guard.sh "$(systemctl show abaad-node -p MainPID --value)"; sleep 2; systemctl is-active abaad-node; curl -s -o /dev/null -w 'laravel %{http_code}\n' https://app.abaadapp.om/login; rm -f /tmp/abaad-low
```
```bash
systemctl reset-failed abaad-node 2>/dev/null; systemctl start abaad-node; sleep 15; systemctl is-active abaad-node
```

## هـ. صباحَ اليوم التالي (بعد نسخة 3:00)

```bash
systemctl is-active abaad-node; systemctl show abaad-node -p MemoryPeak -p NRestarts; journalctl -u abaad-node --since yesterday | grep GUARD; journalctl -k --since yesterday | grep -ci 'out of memory'; cat /var/log/abaad-backup.status; free -m
```
ثمّ مقارنةُ «د» مرّةً أخيرة.

## شروطُ الانتهاء
0 فرقٍ لثلاثة أدوارٍ ولمتجر سعود · ثلاثةُ تقارير PDF · المتاحُ فوق 200MB بلا تقرير و60MB معه · 0 قتلٍ و0 سطر GUARD (غير التجربة) · ليلةٌ واحدةٌ ونسختُها ناجحة.

**يُوقَف فورًا إن:** بطؤ الصندوق، أو المتاحُ دون 60MB، أو خطأٌ جديدٌ في Laravel، أو أيُّ فرقٍ في مبلغ.

## الرجوع (ثوانٍ، ولا يراه أحد)
```bash
systemctl stop abaad-node; systemctl is-active abaad-node; curl -s -o /dev/null -w 'laravel %{http_code}\n' https://app.abaadapp.om/login
```
والإزالةُ كاملة:
```bash
bash /opt/abaad-node/install.sh remove && rm -rf /opt/abaad-node /root/abaad-node.tgz /root/abaad-node.tgz.sha256
```
لا شيءَ في أبعاد يُعاد، لأنّ شيئًا فيها لم يتغيّر. ومكتباتُ المتصفّح إن ثُبّتت تبقى بلا أثر، أو تُزال بالأسماء التي أظهرها `apt`.

## ما لم يُجرَّب إلّا هنا
حدودُ systemd نفسُها، وإذنُ AppArmor، ومكتباتُ المتصفّح على هذا الخادم. إن تعثّر واحدٌ منها فالرجوعُ سطرُ الإيقاف.
