import { useCallback, useEffect, useRef } from 'react';
import { router } from '@inertiajs/react';
import { isInstalledApp } from '@/lib/installed-app';
import { LEAVE_MS, leaveForMeta } from '@/lib/leave';

interface Trip {
    /** انتهت المحاولةُ والصفحةُ هنا: ردّ الخادم، أو انقطع، أو لم تذهب الصفحة */
    failed: () => void;
    /** لم تذهب الصفحةُ بعد مهلة */
    late?: () => void;
}

/**
 * من الهاتف إلى صفحة Meta في التبويب نفسه — لواتساب وإنستقرام معًا.
 *
 * العنوانُ يأتي من الخادم، والذهابُ إليه هنا: Inertia تذهب بالضغطة نفسِها، فيفتح iOS تطبيقَ فيسبوك (`leaveForMeta`). ويُلغى الذهابُ
 * الذي لم يقع بعد عند محاولةٍ ثانية، ومع ترك الصفحة.
 */
export function useMetaTrip() {
    const stay = useRef<() => void>(() => {});
    useEffect(() => () => stay.current(), []);

    const go = useCallback((url: string, data: Record<string, string>, { failed, late }: Trip) => {
        stay.current();
        const off = router.on('location', (e) => {
            const cancel = leaveForMeta(e.detail.url);
            if (!cancel) return;
            e.preventDefault();
            const timer = setTimeout(() => {
                if (document.visibilityState !== 'visible') return;
                stay.current();
                failed();
                late?.();
            }, LEAVE_MS);
            stay.current = () => { clearTimeout(timer); cancel(); };
        });
        router.post(url, { ...data, from: isInstalledApp() ? 'app' : 'browser' }, { preserveScroll: true, onSuccess: failed, onError: failed, onHttpException: failed, onNetworkError: failed, onFinish: off });
    }, []);
    const cancel = useCallback(() => stay.current(), []);

    return { go, cancel };
}
