import { History } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Panel } from '@/Components/ChannelKit';
import { Select } from '@/Components/Field';
import { Badge } from '@/Components/ui/badge';
import { Button } from '@/Components/ui/button';
import { useTranslate } from '@/lib/i18n';
import type { FlowRow, FlowRun } from '@/Pages/Admin/Integrations/partials/flows';

const STATE: Record<string, { label: string; variant: 'success' | 'neutral' | 'warning' | 'danger' }> = {
    waiting: { label: 'بانتظار وقتها', variant: 'neutral' }, sending: { label: 'تُرسل الآن', variant: 'neutral' }, sent: { label: 'أُرسلت', variant: 'success' }, delivered: { label: 'وصلت', variant: 'success' }, read: { label: 'قُرئت', variant: 'success' },
    failed: { label: 'فشلت', variant: 'danger' }, skipped: { label: 'لم تُرسل', variant: 'warning' },
};

/** سجلُّ ما خرج وما لم يخرج، وسببُه */
export default function FlowLog({ flows }: { flows: FlowRow[] }) {
    const t = useTranslate();
    const [flow, setFlow] = useState('');
    const [status, setStatus] = useState('');
    const [items, setItems] = useState<FlowRun[] | null>(null);
    const [more, setMore] = useState(false);
    const [failed, setFailed] = useState(false);

    const load = useCallback(async (before?: number) => {
        setFailed(false);
        try {
            const r = await fetch(route('admin.integrations.whatsapp.flows.runs', { flow, status, ...(before ? { before } : {}) }), { headers: { Accept: 'application/json' } });
            if (! r.ok) throw new Error(String(r.status));
            const got = (await r.json()) as { items: FlowRun[]; more: boolean };
            setItems((was) => (before ? [...(was ?? []), ...got.items] : got.items));
            setMore(got.more);
        } catch { setFailed(true); }
    }, [flow, status]);
    useEffect(() => { void load(); }, [load]);

    return (
        <Panel title="سجل الإرسال" icon={History} testId="flow-log">
            <div className="mb-3 grid gap-2 sm:grid-cols-2">
                <Select aria-label={t('الأتمتة')} value={flow} onChange={(e) => setFlow(e.target.value)} options={[{ value: '', label: t('كل الأتمتات') }, ...flows.map((f) => ({ value: f.id, label: f.name }))]} />
                <Select aria-label={t('الحالة')} value={status} onChange={(e) => setStatus(e.target.value)} options={[{ value: '', label: t('كل الحالات') }, { value: 'sent', label: t('أُرسلت') }, { value: 'failed', label: t('فشلت') }, { value: 'skipped', label: t('لم تُرسل') }, { value: 'waiting', label: t('بانتظار وقتها') }]} />
            </div>
            {failed && <p className="text-[13px] text-[#b91c1c]">{t('تعذّر تحميل السجل — حاول بعد قليل.')} <button type="button" className="underline" onClick={() => void load()}>{t('أعد المحاولة')}</button></p>}
            {items?.length === 0 && ! failed && <p className="rounded-[10px] bg-[#f9fafb] px-3 py-3 text-[13px] text-[#6b7280]">{t('لا رسائل بعد — تظهر هنا كل رسالة وسببها إن لم تخرج.')}</p>}
            <ul className="divide-y divide-[#f0f0f0]">
                {(items ?? []).map((r) => (
                    <li key={r.id} className="py-3" data-testid={`run-${r.id}`}>
                        <p className="flex flex-wrap items-center gap-2 text-[13px] font-semibold text-[#111]">
                            {r.customer ?? '—'} <span dir="ltr" className="font-normal text-[#6b7280]">{r.recipient_phone}</span>
                            <Badge variant={(STATE[r.status] ?? STATE.waiting).variant}>{t((STATE[r.status] ?? STATE.waiting).label)}</Badge>
                        </p>
                        <p className="mt-0.5 text-[12px] text-[#6b7280]">{r.flow_name}{r.label && r.label !== r.customer && <> · {r.label}</>} · <span dir="ltr">{(r.read_at ?? r.delivered_at ?? r.sent_at ?? (r.status === 'waiting' ? r.due_at : r.created_at)).slice(0, 16)}</span></p>
                        {r.why && <p className="mt-0.5 text-[12px] text-[#b45309]">{r.why}</p>}
                        {r.body && <p dir="auto" className="mt-1 whitespace-pre-line break-words text-[12px] leading-relaxed text-[#374151]">{r.body}</p>}
                    </li>
                ))}
            </ul>
            {more && <div className="mt-2 flex justify-center"><Button type="button" variant="outline" onClick={() => void load(items?.at(-1)?.id)}>{t('المزيد')}</Button></div>}
        </Panel>
    );
}
