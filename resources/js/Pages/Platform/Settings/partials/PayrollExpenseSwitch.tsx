import { useState } from 'react';
import { router } from '@inertiajs/react';
import { useConfirm } from '@/Components/ConfirmDialog';
import { Badge } from '@/Components/ui/badge';
import { Button } from '@/Components/ui/button';
import { Card } from '@/Components/ui/card';
import { useTranslate } from '@/lib/i18n';

/** ‏‏حالُ المفتاح — انظر `App\Support\PayrollExpenseSwitch::state` */
export interface PayrollExpenseState {
    on: boolean;
    readable: boolean;
    changed_at: string | null;
    history: { at: string; by: string; from: boolean; to: boolean }[];
}

/**
 * ‏‏مفتاحُ إيقاف «الرواتب في المصاريف الشهرية» — لمدير المنصّة وحده (`super-admin.payroll-expenses.update`).
 *
 * مشغَّلٌ افتراضًا لكلّ التجّار. موقوفًا لا يُكتب صفُّ راتبٍ جديد، وما كُتب يبقى، والمسيراتُ
 * واعتمادُها وصرفُها وقيودُها لا تتأثّر.
 */
export default function PayrollExpenseSwitch({ state, locale }: { state: PayrollExpenseState; locale?: string }) {
    const t = useTranslate();
    const [confirm, dialog] = useConfirm();
    const [busy, setBusy] = useState(false);
    const when = (iso: string) =>
        new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'ar-OM', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Muscat' }).format(new Date(iso));
    const word = (on: boolean) => (on ? t('مشغّل') : t('موقوف'));

    const flip = async () => {
        const next = !state.on;
        const ok = await confirm({
            title: next ? t('تشغيل الرواتب في المصاريف الشهرية') : t('إيقاف الرواتب في المصاريف الشهرية'),
            message: next
                ? t('تعود رواتب الموظّفين إلى المصاريف الشهرية لكلّ التجّار، ويوفّق الأمرُ المجدول الشهرَ الجاري في تشغيله التالي.')
                : t('لا يُكتب صفُّ راتبٍ جديد في المصاريف الشهرية لأيّ تاجر. ما كُتب يبقى كما هو، والمسيرات واعتمادها وصرفها وقيودها لا تتأثّر.'),
            action: next ? t('تشغيل') : t('إيقاف'),
            danger: !next,
        });
        if (!ok) return;
        router.post(route('super-admin.payroll-expenses.update'), { enabled: next }, { preserveScroll: true, onStart: () => setBusy(true), onFinish: () => setBusy(false) });
    };

    return (
        <Card className="p-6" data-testid="payroll-expenses-switch">
            <div className="mb-1 flex flex-wrap items-center gap-2">
                <h3 className="text-[18px] font-bold text-[#111]">{t('الرواتب في المصاريف الشهرية')}</h3>
                <Badge variant={state.on ? 'success' : 'warning'} data-testid="payroll-expenses-state">
                    {state.on ? t('يعمل الآن') : t('لا يعمل الآن')}
                </Badge>
            </div>
            <p className="mb-5 text-[13px] leading-relaxed text-[#6b7280]">
                {t('يظهر راتبُ كلّ موظّفٍ في مصاريف شهره مستحقًّا غير مدفوع، ويصير مدفوعًا حين تُصرف المسيرة. الصفُّ للعرض وحده: الربحُ والقيودُ من المسيرة المعتمدة مرّةً واحدة.')}
            </p>
            {!state.readable && (
                <p data-testid="payroll-expenses-unreadable" className="mb-4 rounded-[10px] bg-[#fef2f2] px-3 py-2 text-[12px] text-[#b91c1c]">
                    {t('تعذّرت قراءة المفتاح من القاعدة، فلا يُكتب صفُّ راتبٍ حتى يُقرأ.')}
                </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[var(--ui-border,#e8e8e8)] px-4 py-3">
                <span className="text-sm text-[#111]">
                    {t('مفتاح المنصّة')}: <strong data-testid="payroll-expenses-platform">{word(state.on)}</strong>
                    {state.changed_at && <span className="ms-2 text-[12px] text-[#9ca3af]">· {t('آخر تغيير')} {when(state.changed_at)}</span>}
                </span>
                <Button data-testid="payroll-expenses-flip" variant={state.on ? 'outline' : 'primary'} loading={busy} onClick={() => void flip()}>
                    {state.on ? t('إيقاف') : t('تشغيل')}
                </Button>
            </div>
            {state.history.length > 0 && (
                <div className="mt-5">
                    <p className="mb-2 text-[12px] font-semibold text-[#6b7280]">{t('آخر التغييرات')}</p>
                    <ul className="space-y-1.5" data-testid="payroll-expenses-history">
                        {state.history.map((h, i) => (
                            <li key={i} className="text-[12px] text-[#4b4b4b]">
                                {when(h.at)} — {h.by}: {t('كان')} {word(h.from)}، {t('صار')} {word(h.to)}
                            </li>
                        ))}
                    </ul>
                </div>
            )}
            {dialog}
        </Card>
    );
}
