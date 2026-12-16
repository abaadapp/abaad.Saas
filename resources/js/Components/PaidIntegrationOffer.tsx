import { Link } from '@inertiajs/react';
import { Lock } from 'lucide-react';
import { Badge } from '@/Components/ui/badge';
import { Button } from '@/Components/ui/button';
import { Card } from '@/Components/ui/card';
import { useTranslate } from '@/lib/i18n';

/** تكاملٌ مدفوعٌ مفصولٌ لم يملكه المتجرُ بعد — كما يبنيه App\Support\Addons\AddonViews::missingIntegrations */
export interface IntegrationOffer {
    code: string;
    name: string;
    description: string | null;
    pricing: 'paid' | 'free' | 'quote';
    note?: string | null;
    pending: boolean;
    requestable: boolean;
}

/**
 * «إضافةٌ مدفوعةٌ مستقلّة» — تُقال قبل الربط لا عند آخر خطوةٍ منه.
 *
 * الشاشةُ لا تعرض ربطًا يردّه الخادم: من لا يملك الاستحقاق يرى ما الخدمةُ، وأنّها باشتراكٍ مستقلّ،
 * وزرًّا يأخذه إلى طلبها في متجر الإضافات (عرضُ سعرٍ أو اشتراكٌ بحسب تسعيرها). والخادمُ يحرس الربطَ نفسَه.
 */
export default function PaidIntegrationOffer({ offer, className = '' }: { offer: IntegrationOffer; className?: string }) {
    const t = useTranslate();

    return (
        <Card className={`flex flex-col gap-2 p-5 ${className}`} data-testid={`paid-integration-${offer.code}`}>
            <div className="flex items-center gap-2">
                <Lock className="size-4 text-[#6b7280]" />
                <p className="text-[14px] font-bold text-[#111]">{offer.name}</p>
                <Badge variant="warning">{t('إضافة مدفوعة مستقلّة')}</Badge>
            </div>
            {offer.description && <p className="text-[13px] text-[#4b4b4b]">{offer.description}</p>}
            <p className="text-[12px] text-[#6b7280]">{offer.note ?? t('خدمةٌ باشتراكٍ مستقلّ عن باقتك — ليست ضمنها ولا مجّانيّة.')}</p>
            <div className="mt-auto flex justify-end pt-1">
                {offer.pending ? (
                    <Badge variant="warning">{t('طلبك قيد المعالجة')}</Badge>
                ) : offer.requestable ? (
                    <Button asChild size="sm">
                        <Link href={route('admin.subscription.addons', { addon: offer.code })} data-testid={`ask-integration-${offer.code}`}>
                            {t(offer.pricing === 'quote' ? 'اطلب عرض سعر' : 'اشترك في الإضافة')}
                        </Link>
                    </Button>
                ) : (
                    <Link href={route('admin.help.index', { topic: 'services' })} className="text-[12px] font-medium text-[#6d28d9] hover:underline">
                        {t('استفسر عبر فريق أبعاد')}
                    </Link>
                )}
            </div>
        </Card>
    );
}
