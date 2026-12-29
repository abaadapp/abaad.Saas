import { useState } from 'react';
import { router } from '@inertiajs/react';
import SmartLink from '@/Components/SmartLink';
import Tabs from '@/Components/Tabs';
import { Button } from '@/Components/ui/button';
import { Card } from '@/Components/ui/card';
import { Input } from '@/Components/ui/input';
import { money, number } from '@/lib/format';
import { useTranslate } from '@/lib/i18n';
import type { Currency } from '@/types';

export interface Insights {
    period: { key: string; from: string | null; to: string };
    now: {
        companies: number;
        active: number;
        trials: number;
        expired: number;
        expiring: number;
        expiring_days: number;
        open_requests: number;
        unpaid_count: number;
        unpaid_amount: number;
    };
    during: {
        collected: number;
        new_companies: number;
        new_requests: number;
        trials_started: number;
        trials_converted: number;
        conversion_rate: number | null;
    };
    by_sector: { name: string; count: number }[];
    by_plan: { name: string; count: number }[];
    apps: { name: string; count: number }[];
}

const PERIODS = [
    { key: 'month', label: 'هذا الشهر' },
    { key: 'last_month', label: 'الشهر الماضي' },
    { key: 'quarter', label: 'هذا الربع' },
    { key: 'year', label: 'هذه السنة' },
    { key: 'all', label: 'كل الفترات' },
    { key: 'custom', label: 'فترة محدّدة' },
];

/** رقمٌ يفتح ما وراءه — أو يُقرأ وحدَه */
function Figure({ label, value, hint, href, tone }: { label: string; value: string; hint?: string; href?: [string, Record<string, string>?]; tone?: 'warn' }) {
    const t = useTranslate();
    const body = (
        <>
            <p className="text-[13px] text-[#6b7280]">{t(label)}</p>
            <p className={`mt-1 text-[21px] font-bold tabular-nums ${tone === 'warn' ? 'text-[#b45309]' : 'text-[#111]'}`}>{value}</p>
            {hint && <p className="mt-0.5 text-[12px] text-[#9ca3af]">{hint}</p>}
        </>
    );

    return href ? (
        <SmartLink routeName={href[0]} href={route(href[0], href[1])} className="block bg-white p-4 transition-colors hover:bg-[#fafafa]">
            {body}
        </SmartLink>
    ) : (
        <div className="bg-white p-4">{body}</div>
    );
}

function Bars({ title, rows, empty }: { title: string; rows: { name: string; count: number }[]; empty: string }) {
    const t = useTranslate();
    const max = Math.max(1, ...rows.map((r) => r.count));

    return (
        <Card className="p-5">
            <h3 className="mb-3 text-[15px] font-bold text-[#111]">{t(title)}</h3>
            {rows.length === 0 ? (
                <p className="text-[13px] text-[#9ca3af]">{t(empty)}</p>
            ) : (
                <ul className="space-y-3">
                    {rows.map((r) => (
                        <li key={r.name} className="text-[13px]">
                            <div className="mb-1 flex justify-between gap-3">
                                <span className="truncate text-[#374151]">{t(r.name)}</span>
                                <span className="font-semibold tabular-nums text-[#111]">{number(r.count)}</span>
                            </div>
                            <div className="h-1.5 overflow-hidden rounded-full bg-[#f2f2f0]">
                                <div className="h-full rounded-full bg-[#111]" style={{ width: `${(r.count / max) * 100}%` }} />
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </Card>
    );
}

/**
 * أرقامُ المنصّة بفترتها — «الآن» حالٌ لا تغيّره الفترة، و«خلال الفترة» حصيلتُها.
 *
 * والمالُ مالُ أبعاد (فواتيرُ الاشتراكات) لا مبيعاتُ التجّار: يحسبه `PlatformInsights` في الخادم.
 */
export default function PlatformInsights({ data, routeName, currency, brief = false }: { data: Insights; routeName: string; currency: Currency; /** فوقه بطاقاتٌ تقول الشركاتِ والمشتركين والتجارب — فلا تُعاد */ brief?: boolean }) {
    const t = useTranslate();
    const [custom, setCustom] = useState(data.period.key === 'custom');
    const [from, setFrom] = useState(data.period.from ?? '');
    const [to, setTo] = useState(data.period.to);
    const go = (params: Record<string, string>) => router.get(route(routeName), params, { preserveScroll: true, preserveState: true, only: ['insights'] });
    const { now, during } = data;

    return (
        <section className="mb-6 space-y-4" data-testid="platform-insights">
            <Card className="overflow-hidden">
                <h3 className="px-5 pb-3 pt-4 text-[15px] font-bold text-[#111]">{t('الوضع الآن')}</h3>
                <div className="grid grid-cols-2 gap-px bg-[var(--ui-border,#e8e8e8)] sm:grid-cols-4">
                    {!brief && (
                        <>
                            <Figure label="إجمالي الشركات" value={number(now.companies)} href={['super-admin.businesses.index']} />
                            <Figure label="الشركات المشتركة" value={number(now.active)} href={['super-admin.subscriptions.index']} />
                            <Figure label="التجارب المجانية" value={number(now.trials)} href={['super-admin.trials.index']} />
                        </>
                    )}
                    <Figure label="طلبات مفتوحة" value={number(now.open_requests)} href={['super-admin.signup-requests.index']} />
                    <Figure label="تنتهي قريبًا" value={number(now.expiring)} hint={t('خلال :n يومًا', { n: now.expiring_days })} href={['super-admin.subscriptions.index']} tone={now.expiring ? 'warn' : undefined} />
                    <Figure label="اشتراكات منتهية" value={number(now.expired)} href={['super-admin.subscriptions.index']} />
                    <Figure label="فواتير غير مسددة" value={number(now.unpaid_count)} hint={brief ? money(now.unpaid_amount, currency) : undefined} href={['super-admin.subscriptions.invoices']} tone={now.unpaid_count ? 'warn' : undefined} />
                    {!brief && <Figure label="مبلغها" value={money(now.unpaid_amount, currency)} href={['super-admin.subscriptions.invoices']} />}
                </div>
            </Card>

            <Card className="overflow-hidden">
                <div className="px-5 pt-3">
                    <Tabs
                        current={custom ? 'custom' : data.period.key}
                        onChange={(k) => {
                            setCustom(k === 'custom');
                            if (k !== 'custom') go({ period: k });
                        }}
                        tabs={PERIODS}
                    />
                </div>
                {custom && (
                    <form
                        className="flex flex-wrap items-end gap-3 px-5 pt-4"
                        onSubmit={(e) => {
                            e.preventDefault();
                            go({ period: 'custom', from, to });
                        }}
                    >
                        <label className="text-[12.5px] text-[#6b7280]">
                            {t('من')}
                            <Input type="date" dir="ltr" className="mt-1" required value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
                        </label>
                        <label className="text-[12.5px] text-[#6b7280]">
                            {t('إلى')}
                            <Input type="date" dir="ltr" className="mt-1" required value={to} min={from} onChange={(e) => setTo(e.target.value)} />
                        </label>
                        <Button type="submit" variant="outline">
                            {t('عرض')}
                        </Button>
                    </form>
                )}
                <p className="px-5 pb-3 pt-3 text-[12px] text-[#9ca3af]" dir="auto">
                    {data.period.from ? `${data.period.from} → ${data.period.to}` : t('منذ البداية')}
                </p>
                <div className="grid grid-cols-2 gap-px bg-[var(--ui-border,#e8e8e8)] sm:grid-cols-4">
                    <Figure label="الإيرادات المحصّلة" value={money(during.collected, currency)} hint={t('فواتير أبعاد المدفوعة بتاريخ إصدارها')} />
                    <Figure label="طلبات تسجيل جديدة" value={number(during.new_requests)} />
                    <Figure label="شركات جديدة" value={number(during.new_companies)} />
                    <Figure
                        label="التحويل من تجربة إلى مدفوع"
                        value={during.conversion_rate === null ? '—' : `${during.conversion_rate}%`}
                        hint={t(':a من :b تجربة بدأت في الفترة', { a: during.trials_converted, b: during.trials_started })}
                    />
                </div>
            </Card>

            <div className="grid gap-4 lg:grid-cols-3">
                <Bars title="المشتركون حسب القطاع" rows={data.by_sector} empty="لا مشتركين بعد" />
                <Bars title="المشتركون حسب الباقة" rows={data.by_plan} empty="لا مشتركين بعد" />
                <Bars title="اشتراكات التطبيقات التكاملية" rows={data.apps} empty="لا شركة مشتركة في تطبيقٍ بعد." />
            </div>
        </section>
    );
}
