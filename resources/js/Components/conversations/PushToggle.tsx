import { useEffect, useState } from 'react';
import { Bell, BellRing } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/Components/ui/button';
import { useTranslate } from '@/lib/i18n';
import { disablePush, enablePush, PushError, type PushState, readPush, testPush } from '@/lib/push';

/** إشعاراتُ المحادثات على هذا الجهاز: تفعيلٌ وتجربةٌ وإيقاف. وما لا يستطيعه الجهازُ يُقال سببُه */
export function PushToggle() {
    const t = useTranslate();
    const [state, setState] = useState<PushState>('hidden');
    const [key, setKey] = useState('');
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        let here = true;
        readPush().then(
            (now) => {
                if (!here) return;
                setKey(now.key);
                setState(now.state);
            },
            () => undefined, // تعذّر السؤال: لا زرَّ، والمحادثاتُ كما هي
        );
        return () => {
            here = false;
        };
    }, []);

    const run = async (work: () => Promise<void>) => {
        setBusy(true);
        try {
            await work();
        } catch (e) {
            toast.error((e instanceof PushError && e.message) || t('تعذّر ذلك الآن. حاول مرة أخرى.'));
        } finally {
            setBusy(false);
        }
    };

    if (state === 'hidden') return null;
    if (state === 'install') return <p className="text-[12px] text-[#71717a]">{t('للإشعارات: افتح أبعاد من أيقونته على الشاشة الرئيسية.')}</p>;
    if (state === 'denied') return <p className="text-[12px] text-[#b45309]">{t('الإشعارات ممنوعة لأبعاد. اسمح بها من إعدادات الجهاز.')}</p>;
    if (state === 'off') {
        return (
            <Button
                size="sm"
                disabled={busy}
                onClick={() =>
                    run(async () => {
                        const now = await enablePush(key);
                        setState(now);
                        if (now === 'on') toast.success(t('فُعّلت الإشعارات على هذا الجهاز.'));
                    })
                }
            >
                <Bell className="size-4" />
                {t('تفعيل الإشعارات')}
            </Button>
        );
    }
    return (
        <div className="flex flex-wrap items-center gap-1.5">
            <span className="flex items-center gap-1 text-[12px] font-medium text-[#15803d]">
                <BellRing className="size-3.5" />
                {t('الإشعارات مفعّلة')}
            </span>
            <Button
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() =>
                    run(async () => {
                        await testPush();
                        toast.success(t('أُرسل إشعار تجريبي.'));
                    })
                }
            >
                {t('إرسال إشعار تجريبي')}
            </Button>
            <Button
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={() =>
                    run(async () => {
                        await disablePush();
                        setState('off');
                    })
                }
            >
                {t('إيقاف الإشعارات')}
            </Button>
        </div>
    );
}
