# فحصٌ آليٌّ يشغل المعالج: ما وُجد وعلاجُه (2026-12-27)

**الحال:** عناوينُ من `78.153.140.0/24` أرسلت 18,062 طلبًا في يومين (17,742 من واحدٍ في 50 دقيقة)، أكثرُها لملفّاتٍ غيرِ موجودةٍ في `/build/assets`، ومنها محاولاتُ `.env`. لم تحصل إلّا على الصفحة الأولى (3 مرّات). ولا تاجرَ في ذلك: الحملُ 4 على معالجٍ واحد.

**السبب:** ‏`error_page 404 /index.php` في كتلة التطبيق: كلُّ ملفٍّ ناقصٍ في `/build` يشغّل Laravel كاملًا. أُعيد إنتاجُه معزولًا، وجُرّب العلاجان.

**العلاجان (تعديلٌ على الخادم: ينتظران كلمةَ المالك):**

1. منعُ النطاق: `/etc/nginx/conf.d/abaad-blocked.conf` فيه `deny 78.153.140.0/24;`. الرجوع: حذفُ الملفّ وإعادةُ التحميل.
2. الملفُّ الناقصُ في `/build` يردّه nginx بنفسه:

```bash
F=/etc/nginx/sites-available/abaad; K=/root/nginx-abaad-$(date +%Y%m%d-%H%M%S).bak; cp -p $F $K && sed -i -E '/location \^~ \/build\/ \{/,/\}/ s/try_files \$uri =404;/try_files $uri @missing;/; 0,/location \^~ \/build\/ \{/ s/^( *)location \^~ \/build\/ \{/\1location @missing { return 404 "Not found\\n"; }\n&/' $F; diff $K $F; if nginx -t; then systemctl reload nginx && echo "DONE, backup: $K"; else cp -p $K $F; echo "RESTORED, nothing changed"; fi
```

وقراءةُ الذروة في 2026-12-27 08:01 UTC لا تُحتسب: ذاكرتُها 416MB متاحة، ومعالجُها كان لهذا الفحص. تُعاد بعد العلاج.
