import { AlignJustify, Clock, FileText, Link2, type LucideIcon, MapPin, MessageCircle, Minus, ShoppingBag, Tag, Truck, UserRound } from 'lucide-react';

/** أسماءُ العناصر الأحد عشر وأيقوناتُها */
export const BLOCK: Record<string, { name: string; hint: string; icon: LucideIcon }> = {
    whatsapp: { name: 'زر واتساب', hint: 'يفتح محادثة مع المحل', icon: MessageCircle },
    products: { name: 'المنتجات', hint: 'من منتجات أبعاد بأسعارها', icon: ShoppingBag },
    menu: { name: 'قائمة الأسعار', hint: 'أصناف وأسعار بلا صور', icon: AlignJustify },
    offer: { name: 'شريط عرض', hint: 'سطر بارز مع موعد انتهاء', icon: Tag },
    link: { name: 'رابط', hint: 'زر لأي عنوان', icon: Link2 },
    social: { name: 'حسابات التواصل', hint: 'إنستغرام وتيك توك وسناب', icon: UserRound },
    map: { name: 'موقع المحل', hint: 'خريطة وزر الاتجاهات', icon: MapPin },
    hours: { name: 'ساعات العمل', hint: 'مع مفتوح أو مغلق الآن', icon: Clock },
    delivery: { name: 'مناطق التوصيل', hint: 'المنطقة والرسوم', icon: Truck },
    registration: { name: 'السجل التجاري', hint: 'رقم السجل أو الترخيص', icon: FileText },
    divider: { name: 'فاصل', hint: 'خط أو مسافة بين جزأين', icon: Minus },
};
export const GROUPS: [string, string[]][] = [
    ['للبيع', ['whatsapp', 'products', 'menu', 'offer']],
    ['للتواصل', ['link', 'social', 'map']],
    ['معلومات المحل', ['hours', 'delivery', 'registration']],
    ['للمحتوى', ['divider']],
];
export const LOOK_NAME: Record<string, string> = { safi: 'صافي', layl: 'ليل', falaj: 'فلج', nila: 'نيلة', fakhar: 'فخّار', ward: 'ورد' };
/** اسمُ الخطّ العربيّ بالعربيّة: ملفُّه عندنا للحروف العربيّة وحدها، فالاسمُ اللاتينيُّ لا يُرسم به */
export const FONT_AR_NAME: Record<string, string> = { plex: 'بلكس', tajawal: 'تجوال', almarai: 'المراعي', readex: 'ريدكس', cairo: 'القاهرة', alexandria: 'الإسكندرية' };
export const NETWORK_NAME: Record<string, string> = { instagram: 'إنستغرام', tiktok: 'تيك توك', snapchat: 'سناب شات', x: 'إكس', facebook: 'فيسبوك', youtube: 'يوتيوب' };
export const DAY_NAME: Record<string, string> = { sat: 'السبت', sun: 'الأحد', mon: 'الاثنين', tue: 'الثلاثاء', wed: 'الأربعاء', thu: 'الخميس', fri: 'الجمعة' };
/** ألوانُ التصميم المعتمد. و`null` لونُ المظهر نفسِه */
export const GROUNDS: [string, string][] = [['#ffffff', 'أبيض'], ['#eceff1', 'ضبابي'], ['#e6eee6', 'أخضر هادئ'], ['#e4ecf5', 'سماوي'], ['#f3e8ec', 'وردي']];
export const ACCENTS: [string, string][] = [['#0d5247', 'أخضر'], ['#24407a', 'نيلي'], ['#8a3b22', 'فخّاري'], ['#7a2648', 'وردي داكن'], ['#5a4a1e', 'زيتوني']];
