import type { ReactNode } from 'react';
import { usePage } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import { PLATFORM_NAV, PLATFORM_SALES_NAV } from '@/lib/nav';
import type { PageProps } from '@/types';

/**
 * قشرة لوحة المنصة.
 *
 * ليست نسخة من قشرة لوحة التاجر بل هي نفسها: AdminLayout ذاته بقائمة تنقّل
 * أخرى. فالثيمة مطابقة بحكم البناء — أي تعديل على الشريط أو الترويسة أو
 * الحاوية يسري على اللوحتين معًا ولا تتباعدان.
 */
export default function PlatformLayout({ title, children }: { title: string; children: ReactNode }) {
    /* وموظّفُ مبيعات المنصّة يرى CRM وحدَه — ما سواه يردّه الخادمُ بـ٤٠٣ */
    const crmOnly = usePage<PageProps>().props.auth?.user.crmOnly === true;

    return (
        <AdminLayout title={title} nav={crmOnly ? PLATFORM_SALES_NAV : PLATFORM_NAV} sidebarSubtitle="لوحة إدارة المنصة">
            {children}
        </AdminLayout>
    );
}
