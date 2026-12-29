import { useEffect, useRef, useState } from 'react';
import { router } from '@inertiajs/react';
import { AlertTriangle } from 'lucide-react';
import Field from '@/Components/Field';
import { Button } from '@/Components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/Components/ui/dialog';
import { Input } from '@/Components/ui/input';
import { useTranslate } from '@/lib/i18n';

type Visit = { url: URL | string; method: string; data: unknown } & Record<string, unknown>;

/** البياناتُ نفسُها ومعها الإقرار — كائنًا كانت أو `FormData` */
export function acknowledged(data: unknown, reason: string): FormData | Record<string, unknown> {
    if (data instanceof FormData) {
        const copy = new FormData();
        data.forEach((v, k) => copy.append(k, v));
        copy.set('acknowledge_overlap', '1');
        copy.set('overlap_reason', reason);

        return copy;
    }

    return { ...((data ?? {}) as Record<string, unknown>), acknowledge_overlap: 1, overlap_reason: reason };
}

/**
 * «هذا الثمن سُجّل من قبل» — بابٌ واحد لكلّ شاشةٍ يردّ خادمُها بالتكرار (`errors.overlap` من `SupplierBillOverlap`).
 *
 * المصروفُ والسندُ يُكتبان ويُسدَّدان من أبوابٍ كثيرة (الحركة الماليّة، درجُ الصندوق، اعتمادُ السند وسدادُه، التسوية). فيُلتقط الردُّ
 * هنا ويُعاد الطلبُ نفسُه بالإقرار والسبب: ببياناته ومفتاح محاولته وما كانت شاشتُه ستفعله عند النجاح — فلا نافذةَ في كلّ شاشة.
 *
 * ولنموذج المصروف نافذتُه (يعرض السندات المشتبه بها)، فلا تُفتح له هذه.
 */
export default function OverlapGate() {
    const t = useTranslate();
    const last = useRef<Visit | null>(null);
    const [asked, setAsked] = useState<{ visit: Visit; message: string } | null>(null);
    const [reason, setReason] = useState('');

    useEffect(() => {
        const offBefore = router.on?.('before', (e) => {
            const visit = e.detail.visit as unknown as Visit;
            // تحديثٌ حيٌّ في الخلفيّة لا يحلّ محلّ الطلب الذي ينتظر جوابَه
            if (visit.method !== 'get') last.current = visit;
        });
        const offError = router.on?.('error', (e) => {
            const message = (e.detail.errors as Record<string, string>).overlap;
            const visit = last.current;
            if (!message || !visit || String(visit.url).split('?')[0].endsWith('/admin/expenses')) return;
            setAsked({ visit, message });
        });

        return () => {
            offBefore?.();
            offError?.();
        };
    }, []);

    const close = () => {
        setAsked(null);
        setReason('');
    };

    const proceed = () => {
        if (!asked) return;
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { url, data, id, cancelled, completed, interrupted, ...options } = asked.visit;
        close();
        router.visit(url, { ...options, data: acknowledged(data, reason.trim()) } as never);
    };

    return (
        <Dialog open={asked !== null} onOpenChange={(open) => !open && close()}>
            <DialogContent className="max-w-lg" data-testid="overlap-gate">
                <DialogHeader>
                    <DialogTitle>{t('قد يكون هذا المبلغ مكررًا')}</DialogTitle>
                </DialogHeader>
                <div className="space-y-3 px-5 pb-5 text-sm">
                    <p className="flex items-start gap-2 text-[#92400e]">
                        <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                        {asked?.message}
                    </p>
                    <Field label="سبب المتابعة" htmlFor="overlap-reason">
                        <Input id="overlap-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={255} />
                    </Field>
                    <div className="flex justify-end gap-2 pt-1">
                        <Button type="button" variant="outline" onClick={close}>
                            {t('إلغاء')}
                        </Button>
                        <Button type="button" onClick={proceed}>
                            {t('عملية مختلفة — تابع')}
                        </Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
