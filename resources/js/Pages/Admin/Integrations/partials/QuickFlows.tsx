import { router } from '@inertiajs/react';
import { Zap } from 'lucide-react';
import { useState } from 'react';
import { Panel } from '@/Components/ChannelKit';
import Toggle from '@/Components/Toggle';
import { Button } from '@/Components/ui/button';
import { useTranslate } from '@/lib/i18n';
import { fromRecipe, payload, type FlowEvent, type FlowRecipe, type FlowRow, type FlowsView } from '@/Pages/Admin/Integrations/partials/flows';

/** الجاهزُ الذي يُشغَّل بضغطة: إشعاراتُ الخدمة. والعرضُ يلزمه إقرارُ التاجر بموافقة عملائه، فيُفتح في محرّره */
export const isQuick = (r: FlowRecipe, events: FlowEvent[]): boolean => events.some((e) => e.key === r.event && ! e.marketing);

const statuses = (c: { statuses?: string[] } | undefined) => [...(c?.statuses ?? [])].sort().join('|');
/** أتمتةُ التاجر التي تقوم مقام هذا الجاهز — والتي تعمل قبل غيرها */
export function flowFor(r: FlowRecipe, flows: FlowRow[]): FlowRow | undefined {
    const same = flows.filter((f) => f.event === r.event && statuses(f.conditions) === statuses(r.conditions));

    return same.find((f) => f.status === 'published') ?? same[0];
}

/** رسائلُ المتجر الجاهزة، كلٌّ بمفتاح: يُشغَّل بنصّه المكتوب، ويُعدَّل لمن أراد */
export default function QuickFlows({ view, onEdit }: { view: FlowsView; onEdit: (r: FlowRecipe, flow: FlowRow | undefined) => void }) {
    const t = useTranslate();
    const [busy, setBusy] = useState<string | null>(null);
    const quick = view.recipes.filter((r) => isQuick(r, view.events));
    const linked = Boolean(view.sender.kind) || view.lines.length > 0;
    const full = view.flows.length >= view.limits.flows;
    if (quick.length === 0) return null;

    const flip = (r: FlowRecipe, flow: FlowRow | undefined, on: boolean) => {
        const options = { preserveScroll: true, onStart: () => setBusy(r.key), onFinish: () => setBusy(null) };
        if (flow) return router.post(route('admin.integrations.whatsapp.flows.status', flow.id), { status: on ? 'published' : 'paused' }, options);

        return router.post(route('admin.integrations.whatsapp.flows.store'), payload(fromRecipe(r, view.events.find((e) => e.key === r.event)!, t), true) as never, options);
    };

    return (
        <Panel title="رسائل جاهزة" icon={Zap} testId="quick-flows">
            <p className="mb-2 text-[13px] leading-relaxed text-[#6b7280]">{t('شغّل ما تريد بضغطة. نرسل النص إلى واتساب للمراجعة أول مرة، ثم تخرج الرسالة وحدها.')}</p>
            <ul className="divide-y divide-[#f0f0f0]">
                {quick.map((r) => {
                    const flow = flowFor(r, view.flows), on = flow?.status === 'published', states = Object.values(flow?.templates ?? {}).map((x) => x?.status ?? '');
                    const waits = on && ! states.includes('APPROVED') && states.some((s) => ['PENDING', 'IN_APPEAL'].includes(s)), refused = on && ! states.includes('APPROVED') && states.includes('REJECTED');

                    return (
                        <li key={r.key} className="flex items-center gap-2 py-1.5" data-testid={`quick-${r.key}`}>
                            <div className="min-w-0 flex-1">
                                <Toggle on={on} label={r.name} hint={waits ? 'قيد مراجعة واتساب، وتبدأ حين يعتمدها.' : refused ? 'رفض واتساب النص — عدّله وانشره من جديد.' : r.description}
                                    disabled={! view.may_manage || ! linked || busy !== null || (! flow && full)} onChange={(v) => flip(r, flow, v)} />
                            </div>
                            {view.may_manage && <Button type="button" variant="ghost" size="sm" disabled={! flow && full} onClick={() => onEdit(r, flow)} data-testid={`recipe-${r.key}`}>{t('تعديل')}</Button>}
                        </li>
                    );
                })}
            </ul>
        </Panel>
    );
}
