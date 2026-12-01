import { useEffect, useState } from 'react';

/**
 * جوابُ آخرِ ما طُلب — لا جوابُ ما سبقه.
 *
 * البحثُ أثناء الكتابة يُطلق طلبًا بعد كلّ وقفة، والأجوبةُ تعود بترتيبٍ لا
 * يُضمن: جوابُ «ور» البطيءُ يصل بعد جواب «ورد» فيكتب فوقه، فيرى الكاتبُ
 * نتائجَ ما لم يعد مكتوبًا. وفي منتقي أصناف النقل كان أسوأ: جوابٌ متأخّر
 * للفرع السابق يكتب رصيدَه في أسطر السند بعد تبديل الفرع.
 *
 * والقاعدةُ هي ما كان يفعله قسمُ الموقع ومبيعاتُ البوتيك كلٌّ في مكانه
 * (`AbortController` يقطع السابق) — جُمعت هنا لتُستعمل لا لتُنسخ:
 *
 * - مهلةٌ بعد آخر تغيير، ثم طلبٌ واحد؛ وتغييرٌ جديد يُلغي المهلةَ والطلبَ معًا.
 * - والجوابُ يُحفظ مع الرابط الذي طلبه، ولا يُردّ إلّا إن كان رابطَ الآن.
 *   فلا يظهر جوابٌ قديم ولو أفلت من الإلغاء (شبكةٌ أتمّته قبل القطع).
 * - وما دام جوابُ الآن لم يصل: `data` فارغة و`loading` صادقة — لا تُعرض
 *   نتائجُ نصٍّ لم يعد مكتوبًا ولو للحظة.
 *
 * و`url === null` يعني «لا تسأل»: لا طلبَ ولا انتظار.
 */
export function useLatestJson<T>(url: string | null, delay = 250): { data: T | null; loading: boolean; failed: boolean } {
    const [got, setGot] = useState<{ url: string; data: T | null; failed: boolean } | null>(null);

    useEffect(() => {
        if (url === null) return;

        const stop = new AbortController();
        const timer = window.setTimeout(() => {
            fetch(url, {
                headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                credentials: 'same-origin',
                signal: stop.signal,
            })
                .then((r) => {
                    if (!r.ok) throw new Error(String(r.status));

                    return r.json() as Promise<T>;
                })
                .then((data) => {
                    if (!stop.signal.aborted) setGot({ url, data, failed: false });
                })
                .catch(() => {
                    // أُلغي الطلب لأنّ غيرَه جاء بعده — لا شيءَ يُكتب
                    if (!stop.signal.aborted) setGot({ url, data: null, failed: true });
                });
        }, delay);

        return () => {
            window.clearTimeout(timer);
            stop.abort();
        };
    }, [url, delay]);

    const current = got !== null && got.url === url ? got : null;

    return {
        data: current?.data ?? null,
        loading: url !== null && current === null,
        failed: current?.failed ?? false,
    };
}
