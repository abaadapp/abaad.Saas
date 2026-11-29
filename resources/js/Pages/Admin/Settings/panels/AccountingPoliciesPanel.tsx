import { useState } from 'react';
import { router } from '@inertiajs/react';
import { Button } from '@/Components/ui/button';
import { useTranslate } from '@/lib/i18n';

/**
 * «السياسات المحاسبية» — مفاتيحُ لكلّ متجرٍ، مطفأةٌ حتى يشغّلها صاحبُ النشاط (`AccountingPolicies`).
 *
 * ═══ ما يُرى قبل الضغط ═══
 *
 * لكلّ سياسةٍ اسمُها وحالُها ومنذ متى، وتحذيرُها — ما يتغيّر حين تُشغَّل. والتبديلُ
 * لا يقع بضغطة: يُفتح التحذيرُ ويُطلب تأكيدٌ صريح، والخادمُ يردّ الطلبَ بلا تأكيد
 * (`confirm`) كما تردّه الشاشة. و«يحسن قبلها» يُعرض ولا يشغّل شيئًا. والموقوفةُ من
 * المنصّة، وما لم يُتَح بعد اعتماد المحاسب، تُقالان ولا تُشغَّلان.
 */
export interface AccountingPolicyRow {
    key: string;
    label: string;
    warning: string;
    depends_on: { key: string; label: string }[];
    on: boolean;
    since: string | null;
    killed: boolean;
    /** أُتيحت في الكود بعد اعتماد المحاسب — وإلّا «بانتظار اعتماد المحاسب» ولا تُشغَّل */
    available: boolean;
}

export default function AccountingPoliciesPanel({ policies }: { policies: AccountingPolicyRow[] }) {
    const t = useTranslate();
    const [asking, setAsking] = useState<string | null>(null);
    const [understood, setUnderstood] = useState(false);
    const [busy, setBusy] = useState(false);

    if (policies.length === 0) {
        return (
            <p className="text-[13px] text-[#6b7280]" data-testid="accounting-policies-empty">
                {t('لا سياسة محاسبية جديدة تنتظر قرارك الآن. كل ما يعمل في متجرك يعمل بالسياسة الحالية.')}
            </p>
        );
    }

    const submit = (p: AccountingPolicyRow) => {
        setBusy(true);
        router.post(
            route('admin.settings.accountingPolicies.update'),
            { key: p.key, enabled: !p.on, confirm: understood },
            {
                preserveScroll: true,
                onFinish: () => setBusy(false),
                onSuccess: () => {
                    setAsking(null);
                    setUnderstood(false);
                },
            },
        );
    };

    return (
        <div className="space-y-3" data-testid="accounting-policies">
            <p className="text-[13px] text-[#4b4b4b]">
                {t('كل سياسة هنا مطفأة حتى تشغّلها أنت لمتجرك. تسري على ما يصدر من لحظة تشغيلها، ولا تمسّ ما صدر قبلها. وإطفاؤها لا يعيد احتساب ما صدر وهي مشغّلة.')}
            </p>
            {policies.map((p) => (
                <div key={p.key} className="rounded-lg border border-[#e5e7eb] p-3" data-testid={`accounting-policy-${p.key}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium">{p.label}</span>
                        <span
                            className={p.on ? 'text-[12px] font-medium text-[#047857]' : 'text-[12px] text-[#6b7280]'}
                            data-testid={`accounting-policy-${p.key}-state`}
                        >
                            {!p.available
                                ? t('بانتظار اعتماد المحاسب')
                                : p.killed
                                  ? t('موقوفة من إدارة المنصّة')
                                  : p.on
                                    ? t('مشغّلة منذ :d', { d: p.since ?? '—' })
                                    : t('مطفأة')}
                        </span>
                    </div>
                    {p.depends_on.length > 0 && (
                        <p className="mt-1 text-[12px] text-[#6b7280]">
                            {t('يحسن تشغيلها بعد')}: {p.depends_on.map((d) => d.label).join('، ')} — {t('ولا يُشغَّل شيءٌ منها تلقائيًا.')}
                        </p>
                    )}
                    {asking === p.key ? (
                        <div className="mt-2 space-y-2 rounded-md bg-[#fff7ed] p-2 text-[13px]" data-testid={`accounting-policy-${p.key}-warning`}>
                            <p>{p.on ? t('إطفاؤها يعيد ما يصدر من الآن إلى السياسة الحالية. ما صدر وهي مشغّلة يبقى كما صدر.') : p.warning}</p>
                            <label className="flex items-start gap-2">
                                <input
                                    type="checkbox"
                                    checked={understood}
                                    onChange={(e) => setUnderstood(e.target.checked)}
                                    data-testid={`accounting-policy-${p.key}-confirm`}
                                />
                                <span>{t('قرأت التحذير وأفهم أثره على متجري.')}</span>
                            </label>
                            <div className="flex flex-wrap gap-2">
                                <Button size="sm" disabled={!understood || busy} onClick={() => submit(p)} data-testid={`accounting-policy-${p.key}-apply`}>
                                    {p.on ? t('إطفاء السياسة') : t('تشغيل السياسة')}
                                </Button>
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                        setAsking(null);
                                        setUnderstood(false);
                                    }}
                                >
                                    {t('إلغاء')}
                                </Button>
                            </div>
                        </div>
                    ) : (
                        <Button
                            size="sm"
                            variant="outline"
                            className="mt-2"
                            disabled={!p.on && (p.killed || !p.available)}
                            onClick={() => {
                                setAsking(p.key);
                                setUnderstood(false);
                            }}
                            data-testid={`accounting-policy-${p.key}-toggle`}
                        >
                            {p.on ? t('إطفاء…') : t('تشغيل…')}
                        </Button>
                    )}
                </div>
            ))}
        </div>
    );
}
