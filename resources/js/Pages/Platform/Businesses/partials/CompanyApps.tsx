import { Badge } from '@/Components/ui/badge';
import { Card } from '@/Components/ui/card';
import { useTranslate } from '@/lib/i18n';
import type { Currency } from '@/types';
import { priceText } from '../../Subscriptions/Addons';
import { TECHNICAL, type IntegrationApp } from '../../Integrations/Index';
import AddonsPanel, { type BusinessAddons } from './AddonsPanel';

export type CompanyApp = Omit<IntegrationApp, 'companies' | 'subscribers'> & { mode: 'eligible' | 'included' | null };

/** تطبيقاتُ الشركة: ما يحقّ لها، وما هي مشتركةٌ فيه وحتى متى — ولا إعدادَ ربطٍ هنا */
export default function CompanyApps({ businessId, apps, addons, subscribed, currency }: { businessId: number; apps: CompanyApp[]; addons: BusinessAddons; subscribed: boolean; currency: Currency }) {
    const t = useTranslate();
    const active = new Map(addons.entitlements.filter((e) => e.active).map((e) => [e.addon.id, e]));

    return (
        <>
            {!subscribed && (
                <p className="mb-4 rounded-[12px] border border-[#fde68a] bg-[#fffbeb] px-4 py-3 text-[13px] text-[#92400e]" role="status">
                    {t('التطبيقات المدفوعة تحتاج اشتراكًا فعّالًا في أبعاد — رقِّ التجربة أو جدّد الاشتراك أولًا.')}
                </p>
            )}
            <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" data-testid="company-apps">
                {apps.map((a) => {
                    const held = active.get(a.id);

                    return (
                        <Card key={a.id} className="p-4">
                            <div className="flex items-start justify-between gap-2">
                                <p className="text-sm font-semibold text-[#111]">{t(a.name)}</p>
                                <Badge variant={held || a.technical === 'open' ? 'success' : 'neutral'}>
                                    {t(held ? 'مشتركة' : a.technical === 'open' || a.mode === 'included' ? 'مشمول' : a.sellable && a.mode ? 'إضافة مدفوعة' : 'غير متاح')}
                                </Badge>
                            </div>
                            <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#6b7280]">
                                {held ? (
                                    <>
                                        {t(held.source === 'grant' ? 'منحة' : 'شراء')} · <span dir="ltr">{held.starts_at} → {held.ends_at ?? '∞'}</span>
                                    </>
                                ) : a.technical === 'open' || a.technical === 'planned' ? (
                                    t(TECHNICAL[a.technical].hint)
                                ) : (
                                    priceText(a, currency, t)
                                )}
                            </p>
                        </Card>
                    );
                })}
            </div>
            <Card className="mb-6 overflow-hidden">
                <AddonsPanel businessId={businessId} data={addons} currency={currency} />
            </Card>
        </>
    );
}
