import { usePage } from '@inertiajs/react';
import { Badge } from '@/Components/ui/badge';
import { useTranslate } from '@/lib/i18n';
import type { PageProps } from '@/types';

/**
 * شارةُ «مؤرشف» لبوتيكٍ أُرشف — في شاشات التاجر وحدها.
 *
 * تقرأ قائمةَ المؤرشَفة من سياق التاجر (`context.archivedBoutiques`، `BoutiqueHistory::archived`):
 * بالرقم إن عُرف، وإلّا بالاسم — والأسماءُ فيها ما لا يحمله بوتيكٌ نشط، فلا تقع على نشطٍ يشاركه اسمه.
 * والأرشفةُ لا تمسّ بيعًا ولا مالًا؛ والشارةُ عرضٌ وحده، ولا تُرسل إلى قناةٍ يراها العميل.
 */
export function useArchivedBoutique(): (id?: number | null, name?: string | null) => boolean {
    const archived = usePage<PageProps>().props.context?.archivedBoutiques;

    return (id, name) => {
        if (!archived) return false;
        if (id !== undefined && id !== null) return archived.ids.includes(Number(id));
        return !!name && archived.names.includes(name);
    };
}

export default function ArchivedBoutiqueBadge({ id, name }: { id?: number | null; name?: string | null }) {
    const t = useTranslate();
    const isArchived = useArchivedBoutique();

    return isArchived(id, name) ? (
        <Badge variant="neutral" data-testid="archived-boutique">
            {t('مؤرشف')}
        </Badge>
    ) : null;
}
