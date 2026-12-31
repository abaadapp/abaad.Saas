import { type ReactNode, useEffect, useState } from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import {
    Check,
    ChevronDown,
    ClipboardList,
    CreditCard,
    Languages,
    LayoutDashboard,
    Lock,
    LogOut,
    Receipt,
    ReceiptText,
    Settings,
    Store,
    User,
    UserRound,
    Users,
} from 'lucide-react';
import { router } from '@inertiajs/react';
import { Toaster, toast } from 'sonner';
import { Avatar, AvatarFallback, AvatarImage } from '@/Components/ui/avatar';
import { Button } from '@/Components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/Components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/Components/ui/dropdown-menu';
import { initials } from '@/lib/format';
import { useOnScreenKeyboard } from '@/lib/keyboard';
import { useTranslate } from '@/lib/i18n';
import { logout } from '@/lib/logout';
import { readAll as salesOnDevice } from '@/lib/outbox-store';
import OverlapGate from '@/Components/OverlapGate';
import ImpersonationBar from '@/Components/ImpersonationBar';
import InvoicePrintQueue from '@/Components/InvoicePrintQueue';
import { cn } from '@/lib/utils';
import type { PageProps } from '@/types';

/**
 * `ability` هنا اختيارية: الرابط بلا صلاحية يظهر للجميع، والرابط الذي
 * يحملها يظهر لمن يملكها فقط. الحارس الفعلي على الخادم (middleware
 * ability على المسار) — وهذا إخفاءٌ للواجهة لا حماية.
 */
const POS_NAV = [
    { label: 'نقطة البيع', icon: Store, route: 'pos.index' },
    { label: 'الطلبات', icon: ReceiptText, route: 'pos.orders' },
    { label: 'الفواتير', icon: Receipt, route: 'pos.receipts' },
    // حصيلة الصندوق وطرق الدفع — لصاحب النشاط لا للكاشير
    { label: 'المدفوعات', icon: CreditCard, route: 'pos.payments', ability: 'finance' },
    { label: 'العملاء', icon: Users, route: 'pos.customers' },
    /*
     * لوحةُ التجهيز بابُها من الصندوق أيضًا: من يصنع الباقة يقف عنده لا في
     * اللوحة. والصفحةُ صفحةُ اللوحة نفسُها (`admin.preparation.index`)، لا
     * نسخةٌ ثانية — وقسمُها `preparation` يُمنح للموظّف من ملفّه.
     */
    { label: 'لوحة التجهيز', icon: ClipboardList, route: 'admin.preparation.index', ability: 'preparation' },
] as const;

interface PosLayoutProps {
    title: string;
    children: ReactNode;
    /** شاشة البيع تملأ الشاشة بلا تمرير؛ الصفحات الأخرى تُمرَّر عاديًا */
    fill?: boolean;
}

export default function PosLayout({ title, children, fill = false }: PosLayoutProps) {
    const { auth, context, flash, locale, csrf, posCashier } = usePage<PageProps>().props;
    const t = useTranslate();
    const current = route().current();
    /*
     * ‏الخروجُ وعلى الجهاز بيعاتٌ لم يؤكّدها الخادم: يُقال قبله لا بعده.
     *
     * الخروجُ لا يمسّها — تبقى في المتصفّح وتُرسل حين يدخل مستخدمٌ من المتجر
     * نفسِه. لكنّ من يخرج قد يمسح بياناتِ المتصفّح أو يترك الجهاز، فيُقال له
     * كم بيعةً عليه وما يحفظها. و`null`: لا سؤالَ مفتوح.
     */
    const [leaving, setLeaving] = useState<number | null>(null);
    const signOut = () => {
        const shop = auth?.user?.businessId ?? null;
        const waiting = salesOnDevice().filter((e) => shop === null || e.business === undefined || e.business === shop).length;
        if (waiting === 0) {
            logout(route('logout'), csrf);

            return;
        }
        // ‏بعد أن تُغلق القائمة — نافذةٌ تُفتح معها تُقفل الصفحة تحتها
        setTimeout(() => setLeaving(waiting), 0);
    };

    // ارتفاع لوحة المفاتيح في `--kb` — تقرؤه هذه الشاشة والنوافذ المنبثقة
    useOnScreenKeyboard();

    // الأقسام المسموح بها تصل من الخادم — لا نُخمّنها من الدور في الواجهة
    const abilities = auth?.abilities ?? [];
    const navItems = POS_NAV.filter((i) => !('ability' in i) || abilities.includes(i.ability));

    useEffect(() => {
        if (!flash?.toast) return;
        const { msg, type } = flash.toast;
        const fn =
            type === 'success' ? toast.success
            : type === 'danger' ? toast.error
            : type === 'warning' ? toast.warning
            : toast;
        fn(msg);
    }, [flash?.toast]);

    /**
     * لا إعادة تحميل: الاتجاه يُزامَن من خاصية `dir` في app.tsx مع كل
     * استجابة، والترجمات تُعاد حسابها في كل رد. الاعتماد على reload كان
     * يترك الواجهة عربية داخل تخطيط LTR إن تعثّر.
     */
    const switchLocale = (next: 'ar' | 'en') => {
        if (next === locale) return;
        router.post(route('pos.language.update'), { locale: next }, { preserveScroll: true });
    };

    return (
        /*
         * dvh لا vh: على الآيباد يقيس vh الشاشةَ بشريط سفاري مطويًّا، فتُبنى
         * شاشةُ البيع أطولَ من المرئي وتُقصّ نهايتها — وفيها زرّ الدفع —
         * و`overflow-hidden` يمنع الوصول إليها. ثم يتغيّر المقاس عند أوّل
         * تمرير حين ينطوي الشريط، فتقفز الواجهة تحت الإصبع. وdvh يتبع
         * المرئيَّ فعلًا فلا قصَّ ولا قفزة.
         *
         * وطرحُ `--kb` معها: لوحةُ المفاتيح لا تُقلّص الصفحةَ على الآيباد،
         * فتبقى `dvh` كاملةً ويُغطّى نصفُها السفليّ — وفيه زرّ الدفع نفسه.
         * انظر `useOnScreenKeyboard`.
         */
        <div
            className={cn(
                'pos-scope flex flex-col',
                fill ? 'h-[calc(100dvh-var(--kb,0px))] overflow-hidden' : 'min-h-dvh',
            )}
        >
            <Head title={title} />
            <OverlapGate />

            <ImpersonationBar />

            {/*
             * الشريط مثبَّت: صفحات الطلبات والفواتير والعملاء تُمرَّر طويلًا،
             * وكان يذهب مع التمرير فيبقى الكاشير بلا تنقّلٍ ولا مبدّل موظّف
             * حتى يعود إلى الأعلى. وفي شاشة البيع (fill) لا تمريرَ أصلًا،
             * فالتثبيت هناك بلا أثر.
             *
             * وعلى الهاتف والآيباد العموديّ صفّان: كان ما في الطرف الآخر (الموظّف واللغة والحساب)
             * يأخذ العرض كلَّه، فيبقى للتنقّل صفرٌ حتى عرض 390، ويزيد الرأسُ على
             * الشاشة عند 360. فالتنقّل في صفٍّ له وحده، واسمُ الموظّف ينكمش.
             * والآيباد العموديّ مثلُه (دون 1024): كان يُرى منه قسمٌ واحد.
             */}
            <header className="sticky top-[var(--chrome-top,0px)] z-30 flex shrink-0 transform-gpu flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-gray-100 bg-white px-4 py-2 lg:h-16 lg:flex-nowrap lg:py-0">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-[12px] bg-[#111] text-white">
                    <Store className="size-[18px]" />
                </span>

                <nav className="order-last flex w-full items-center gap-1 overflow-x-auto no-scrollbar lg:order-none lg:w-auto">
                    {navItems.map((item) => {
                        const Icon = item.icon;
                        const active = current === item.route;
                        return (
                            <Link
                                key={item.route}
                                href={route(item.route)}
                                className={cn(
                                    'flex items-center gap-2 whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-medium transition-colors',
                                    active
                                        ? 'bg-[#111] text-white'
                                        : 'text-gray-600 hover:bg-gray-100 hover:text-[#111]',
                                )}
                            >
                                <Icon className="size-4" />
                                {t(item.label)}
                            </Link>
                        );
                    })}
                </nav>

                <div className="ms-auto flex min-w-0 flex-1 items-center justify-end gap-1.5 lg:min-w-auto lg:flex-initial">
                    {/*
                        «الخوير • كاشير 01».
                        الجهاز هو من يقرّر الفرع، فعرضُه ليس زينة: من يقف على
                        الصندوق يرى بنظرةٍ أين يبيع، قبل أن يكتشفه من الجرد.
                    */}
                    {context?.deviceName && (
                        <span className="me-1 hidden items-center gap-1.5 rounded-full bg-[#f7f7f5] px-3 py-1 text-[12px] text-[#4b4b4b] md:flex">
                            <Store className="size-3.5 text-gray-400" />
                            <span>
                                {context.branchName} • {context.deviceName}
                            </span>
                        </span>
                    )}

                    {/*
                     * العودة إلى لوحة النشاط — إلى أوّل قسمٍ يملكه هذا الموظّف
                     * لا إلى لوحة التحكم دائمًا. كان الزرّ يظهر لمن يدخل اللوحة
                     * ثم يقوده إلى `dashboard`، فمن مُنح المخزون وحده يصطدم
                     * بـ403 على قسمٍ لم يُمنحه. والوجهة تأتي من الخادم، ومن لا
                     * وجهة له لا يرى الزرّ.
                     */}
                    {/*
                     * ومن لا يدخل اللوحة لا يبقى بلا باب: يجد «حسابي» — بياناته
                     * وراتبه ومبيعاته هو. كان الزرّ يغيب عن الكاشير كلّيًّا،
                     * فيسأل صاحب المحلّ عن راتبه شفاهةً آخر الشهر.
                     */}
                    <Button variant="ghost" size="sm" className="gap-1.5" asChild>
                        <Link href={auth?.panelUrl ?? route('pos.me')}>
                            <LayoutDashboard className="size-4" />
                            <span className="hidden sm:inline">
                                {auth?.panelUrl ? t('لوحة النشاط') : t('حسابي')}
                            </span>
                        </Link>
                    </Button>

                    {/*
                     * اسم من تُنسب إليه البيعة، لا اسم الحساب المسجَّل. عرضه
                     * دائمًا مقصود: الخطأ الذي يكلّف هو أن يبيع موظفٌ باسم
                     * زميله ساعةً كاملة لأن أحدًا لم ينتبه لمن اختير.
                     */}
                    {posCashier && (
                        <button
                            type="button"
                            onClick={() => router.post(route('pos.cashier.leave'))}
                            className="flex min-w-0 items-center gap-1.5 rounded-full border border-gray-200 px-2.5 py-1 text-[13px] font-medium text-[#111] transition-colors hover:bg-gray-50 lg:min-w-auto"
                            title={t('تبديل الموظف')}
                        >
                            <UserRound className="size-3.5 shrink-0 text-gray-400" />
                            <span className="min-w-0 max-w-28 truncate lg:min-w-auto">{posCashier.name}</span>
                        </button>
                    )}

                    {context && context.currencies.length > 1 && (
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="sm" className="gap-1.5">
                                    <span>{context.currency.symbol || context.currency.code}</span>
                                    <ChevronDown className="size-3.5" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                <DropdownMenuLabel>{t('عملة العرض')}</DropdownMenuLabel>
                                <DropdownMenuSeparator />
                                {context.currencies.map((c) => (
                                    <DropdownMenuItem key={c.code} asChild>
                                        <a href={route('pos.currency.switch', c.is_base ? 'base' : c.code)}>
                                            {context.currency.code === c.code && <Check className="size-4" />}
                                            {c.name}
                                        </a>
                                    </DropdownMenuItem>
                                ))}
                            </DropdownMenuContent>
                        </DropdownMenu>
                    )}

                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                variant="ghost"
                                size="sm"
                                className="gap-1.5"
                                aria-label={locale === 'en' ? 'Change language' : 'تغيير اللغة'}
                            >
                                <Languages className="size-4" />
                                <span className="font-medium">{locale === 'en' ? 'EN' : 'ع'}</span>
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuItem onSelect={() => switchLocale('ar')}>
                                {locale === 'ar' && <Check className="size-4" />}
                                العربية
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => switchLocale('en')}>
                                {locale === 'en' && <Check className="size-4" />}
                                English
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>

                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <button className="flex items-center gap-2 rounded-full px-1.5 py-1 transition-colors hover:bg-gray-100">
                                <Avatar className="size-8">
                                    {auth?.user.avatar && <AvatarImage src={auth.user.avatar} alt="" />}
                                    <AvatarFallback>{initials(auth?.user.name)}</AvatarFallback>
                                </Avatar>
                                <span className="hidden text-start sm:block">
                                    <span className="block text-[13px] font-medium leading-tight text-[#111]">
                                        {auth?.user.name}
                                    </span>
                                    <span className="block text-[11px] leading-tight text-gray-400">
                                        {auth?.user.roleLabel}
                                    </span>
                                </span>
                            </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-52">
                            <DropdownMenuItem asChild>
                                <Link href={route('profile.edit')}>
                                    <User />
                                    {t('الملف الشخصي')}
                                </Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild>
                                <Link href={route('pos.settings')}>
                                    <Settings />
                                    {t('الإعدادات')}
                                </Link>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            {/*
                                القفل لا الخروج: تنتهي جلسة الموظف ويبقى
                                الجهاز مفعَّلًا، فيدخل التالي بأربعة أرقام.
                                والخروج الكامل يترك الشاشة عند البريد وكلمة
                                المرور — أي يستدعي مديرًا لتبديل كاشير.
                            */}
                            <DropdownMenuItem onSelect={() => router.post(route('pos.lock'))}>
                                <Lock />
                                {t('قفل الشاشة')}
                            </DropdownMenuItem>
                            <DropdownMenuItem destructive onSelect={signOut}>
                                <LogOut />
                                {t('تسجيل الخروج')}
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </header>

            {/*
                وفواتيرُ العملاء المسدَّدة على صندوقها — تطبعها نقطةُ البيع المفتوحة
                (`useInvoicePrintJobs`). ولا يُرسم شيءٌ لصندوقٍ لم تُعيَّن طابعتُه.
            */}
            <InvoicePrintQueue />

            <Dialog open={leaving !== null} onOpenChange={(open) => !open && setLeaving(null)}>
                <DialogContent className="max-w-md" data-testid="logout-pending">
                    <DialogHeader>
                        <DialogTitle>{t('بيعات لم يؤكدها الخادم بعد')}</DialogTitle>
                        <DialogDescription>
                            {t('على هذا الجهاز :n من البيعات لم يؤكدها الخادم بعد. تبقى محفوظة في هذا المتصفح بعد الخروج، وتُرسل حين يدخل مستخدم من المتجر نفسه على هذا الجهاز. لا تمسح بيانات المتصفح قبل ذلك.', { n: leaving ?? 0 })}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="gap-2 px-5 pb-5">
                        <Button variant="outline" onClick={() => setLeaving(null)}>
                            {t('إلغاء')}
                        </Button>
                        <Button variant="danger" data-testid="logout-anyway" onClick={() => logout(route('logout'), csrf)}>
                            {t('تسجيل الخروج')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <main className={cn(fill ? 'min-h-0 flex-1' : 'flex-1')}>{children}</main>

            {/* والرسالة لا تُدفن تحت اللوحة: «أُضيف إلى السلّة» يقع في القاع نفسه */}
            <Toaster
                position="bottom-center"
                richColors
                offset={{ bottom: 'calc(24px + var(--kb, 0px))' }}
                mobileOffset={{ bottom: 'calc(16px + var(--kb, 0px))' }}
            />
        </div>
    );
}
