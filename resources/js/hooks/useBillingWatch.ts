import { useCallback, useEffect, useRef, useState } from 'react';
import { router } from '@inertiajs/react';
import { csrfHeaders } from '@/lib/csrf';

/** لا يُسأل أكثر من مرّةٍ في هذه المدّة، ولو عاد التبويبُ وذهب: والخادمُ لا يسأل Meta أكثر منها (`WhatsAppBillingSelf::EVERY_SECONDS`) */
export const GAP_MS = 21_000;
/** والصفحةُ مفتوحة: من ذهب إلى صفحة الدفع أقربُ إلى أن تكون بطاقتُه قد أُضيفت */
export const SOON_MS = 60_000;
export const LATER_MS = 120_000;
/** ثمّ تُترك للخلفيّة (`whatsapp:own-billing --waiting`) */
export const TRIES = 20;

/**
 * أضاف التاجرُ بطاقته عند Meta؟ — يُسأل عنها وحدها: حين تُفتح الصفحة، وحين يعود إليها من صفحة الدفع، وما دامت أمامه.
 *
 * Meta لا تعيده من صفحة الدفع ولا ترسل لأبعاد إشعارًا بالبطاقة. والجوابُ من الخادم وحده: لا يقول «اشتغل» إلّا بعد أن تقوله Meta،
 * وتُعاد الصفحةُ حينها بحالها الجديد دون أن يُمسّ ما يكتبه. والتبويبُ المخفيّ لا يسأل.
 */
export function useBillingWatch({ kind, enabled, soon }: { kind?: 'api' | 'business_app'; enabled: boolean; soon: boolean }): boolean {
    const [asking, setAsking] = useState(false);
    const last = useRef(0);
    const tries = useRef(0);
    const flight = useRef<AbortController | null>(null);

    const ask = useCallback(async () => {
        if (document.hidden || flight.current || Date.now() - last.current < GAP_MS) return;
        last.current = Date.now();
        tries.current += 1;
        const mine = new AbortController();
        flight.current = mine;
        setAsking(true);
        try {
            const r = await fetch(route('admin.integrations.whatsapp.billing.check'), {
                method: 'POST',
                credentials: 'same-origin',
                headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...csrfHeaders() },
                body: JSON.stringify(kind ? { kind } : {}),
                signal: mine.signal,
            });
            if (!r.ok || mine.signal.aborted) return;
            const { state } = (await r.json()) as { state: 'ready' | 'waiting' | 'none' };
            if (state === 'ready' && !mine.signal.aborted) router.reload();
        } catch {
            // انقطاعٌ عابر أو مغادرة: المحاولةُ التالية، والخلفيّةُ بعدها
        } finally {
            if (flight.current === mine) {
                flight.current = null;
                setAsking(false);
            }
        }
    }, [kind]);

    useEffect(() => {
        if (!enabled) return;
        const back = () => void ask();
        back();
        document.addEventListener('visibilitychange', back);
        window.addEventListener('focus', back);
        window.addEventListener('pageshow', back);

        return () => {
            document.removeEventListener('visibilitychange', back);
            window.removeEventListener('focus', back);
            window.removeEventListener('pageshow', back);
            flight.current?.abort();
            flight.current = null;
        };
    }, [enabled, ask]);

    useEffect(() => {
        if (!enabled) return;
        const id = setInterval(() => { if (tries.current < TRIES) void ask(); }, soon ? SOON_MS : LATER_MS);

        return () => clearInterval(id);
    }, [enabled, soon, ask]);

    return asking;
}
