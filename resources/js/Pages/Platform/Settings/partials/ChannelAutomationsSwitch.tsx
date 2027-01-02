import { useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import { Bot } from 'lucide-react';
import { useConfirm } from '@/Components/ConfirmDialog';
import { Badge } from '@/Components/ui/badge';
import { Button } from '@/Components/ui/button';
import { Card } from '@/Components/ui/card';
import { Input } from '@/Components/ui/input';
import { useTranslate } from '@/lib/i18n';

export type AutomationsMode = 'off' | 'pilot' | 'all';

/** ‏‏لمن تُفتح أتمتةُ الردود بالكلمات — `App\Support\ChannelAutomationsSwitch::state` */
export interface ChannelAutomationsState {
    mode: AutomationsMode;
    pilot: number[];
    modes: AutomationsMode[];
    pilot_max: number;
    /** لإنستقرام وحده: لم يُضبط بعدُ فيتبع مفتاحَ واتساب */
    follows?: boolean;
}

export const AUTOMATIONS_LABEL: Record<AutomationsMode, string> = {
    off: 'مقفلة',
    pilot: 'لمتاجر التجربة',
    all: 'مفتوحة لكل التجار',
};

/** ‏‏ما يختلف بين القناتين — والبطاقةُ واحدة، ولكلٍّ مفتاحُه */
const CHANNELS = {
    whatsapp: {
        title: 'أتمتة الردود بالكلمات',
        line: 'يكتب التاجر كلمات وردًا، فيخرج الرد وحده من رقمه في واتساب حين يكتبها زبون.',
        route: 'super-admin.automations.switch',
        error: 'pilot',
        id: 'automations',
    },
    flows: {
        title: 'أتمتة أحداث واتساب',
        line: 'يختار التاجر حدثًا من متجره ورسالته، فتخرج وحدها من رقمه هو وعلى حسابه عند Meta.',
        route: 'super-admin.whatsappFlows.switch',
        error: 'whatsapp_flows',
        id: 'flows',
    },
    instagram: {
        title: 'أتمتة إنستقرام',
        line: 'يعلّق زبون أو يكتب رسالة فيخرج رد التاجر وحده من حسابه في إنستقرام.',
        route: 'super-admin.instagram.automations',
        error: 'instagram_automations',
        id: 'ig-automations',
    },
} as const;

/**
 * ‏‏مديرُ المنصّة يفتح أتمتةَ الردود بالكلمات — لمتاجر تجربةٍ بأرقامها، أو للجميع، أو يقفلها.
 *
 * والإقفالُ يُسكت الأتمتات المنشورة ولا يمحوها. ويسري من الطلب التالي، ويُقيَّد في السجلّ.
 */
export default function ChannelAutomationsSwitch({ state, channel = 'whatsapp' }: { state: ChannelAutomationsState; channel?: keyof typeof CHANNELS }) {
    const copy = CHANNELS[channel];
    const t = useTranslate();
    const [confirm, dialog] = useConfirm();
    const [mode, setMode] = useState<AutomationsMode>(state.mode);
    const [pilot, setPilot] = useState(state.pilot.join('، '));
    const errors = (usePage().props.errors ?? {}) as Record<string, string>;

    const save = async () => {
        const ok = await confirm({
            title: copy.title,
            message: mode === 'off'
                ? 'إقفالها يسكت أتمتات التجار المنشورة — ولا يمحوها. متابعة؟'
                : 'تصير الأتمتة :state. تعمل على أرقام التجار وحساباتهم الحقيقية حين ينشرون أتمتة. متابعة؟',
            values: { state: t(AUTOMATIONS_LABEL[mode]) },
            action: 'حفظ',
        });

        if (ok) {
            router.post(route(copy.route), { mode, pilot }, { preserveScroll: true });
        }
    };

    return (
        <Card className="mb-6 p-6" data-testid={`${copy.id}-switch`}>
            {dialog}
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                    <span className="flex size-9 items-center justify-center rounded-[10px] bg-[#f3f4f6]"><Bot className="size-[18px]" /></span>
                    <div>
                        <h2 className="font-bold text-[#111]">{t(copy.title)}</h2>
                        <p className="mt-0.5 text-[13px] text-[#6b7280]">{t(copy.line)}</p>
                        {state.follows && <p className="mt-1 text-[12px] text-[#b45309]" data-testid={`${copy.id}-follows`}>{t('لم تُضبط بعد — تتبع أتمتة واتساب الآن. وأوّل حفظ هنا، أو تغيير هناك، يفصلهما.')}</p>}
                    </div>
                </div>
                <Badge variant={state.mode === 'off' ? 'neutral' : 'success'} data-testid={`${copy.id}-state`}>{t(AUTOMATIONS_LABEL[state.mode])}</Badge>
            </div>

            <div className="grid gap-2 sm:grid-cols-3" role="radiogroup">
                {state.modes.map((m) => (
                    <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)} data-testid={`${copy.id}-mode-${m}`}
                        className={`rounded-[12px] border p-3 text-start text-[13px] font-medium ${mode === m ? 'border-2 border-[#111]' : 'border-[#e5e7eb]'}`}>
                        {t(AUTOMATIONS_LABEL[m])}
                    </button>
                ))}
            </div>

            {mode === 'pilot' && (
                <div className="mt-3 space-y-1">
                    <Input value={pilot} onChange={(e) => setPilot(e.target.value)} dir="ltr" placeholder="5, 12" data-testid={`${copy.id}-pilot`} />
                    <p className="text-[12px] text-[#9ca3af]">{t('أرقام المتاجر مفصولة بفاصلة — :max على الأكثر.', { max: state.pilot_max })}</p>
                </div>
            )}
            {errors[copy.error] && <p className="mt-2 text-[12px] text-[#b91c1c]" data-testid={`${copy.id}-error`}>{errors[copy.error]}</p>}

            <div className="mt-4 flex justify-end">
                <Button type="button" onClick={save} data-testid={`${copy.id}-save`}>{t('حفظ')}</Button>
            </div>
        </Card>
    );
}
