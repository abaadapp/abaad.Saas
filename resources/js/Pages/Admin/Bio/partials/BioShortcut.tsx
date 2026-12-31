import { Link, usePage } from '@inertiajs/react';
import { Link2 } from 'lucide-react';
import { SettingsSection } from '@/Components/Settings';
import { Button } from '@/Components/ui/button';
import { useTranslate } from '@/lib/i18n';
import type { PageProps } from '@/types';

/** من صفحة ربط إنستغرام إلى صفحة الروابط. ومن لا يفتحها (أو لم تُطلق لمتجره بعد) لا يرسل الخادمُ قسمَها، فلا يراه */
export default function BioShortcut() {
    const t = useTranslate();
    const { auth } = usePage<PageProps>().props;

    if (!auth?.abilities?.includes('bio')) return null;

    return (
        <SettingsSection title="ضع رابط صفحتك في البايو" icon={Link2} description="صفحة واحدة فيها منتجاتك وواتساب ودوامك وموقعك. ضع رابطها في حسابك ليطلب منها زبونك مباشرة.">
            <Button asChild variant="outline"><Link href={route('admin.bio.index')} data-testid="bio-shortcut">{t('افتح صفحة الروابط')}</Link></Button>
        </SettingsSection>
    );
}
