import { AlignJustify, Clock, FileText, GalleryHorizontal, Image, LayoutList, Link2, type LucideIcon, MapPin, MessageCircle, Minus, Phone, Play, ShoppingBag, SquareStar, Tag, Truck, Type, UserRound } from 'lucide-react';

/** أسماءُ العناصر وأيقوناتُها */
export const BLOCK: Record<string, { name: string; hint: string; icon: LucideIcon }> = {
    whatsapp: { name: 'زر واتساب', hint: 'يفتح محادثة مع المحل', icon: MessageCircle },
    products: { name: 'المنتجات', hint: 'من منتجات أبعاد بأسعارها', icon: ShoppingBag },
    product: { name: 'بطاقة منتج', hint: 'منتج واحد بصورته وزره', icon: SquareStar },
    items: { name: 'أصنافي', hint: 'أصناف تكتبها أنت بصورها', icon: LayoutList },
    menu: { name: 'قائمة الأسعار', hint: 'أصناف وأسعار بلا صور', icon: AlignJustify },
    offer: { name: 'شريط عرض', hint: 'سطر بارز مع موعد انتهاء', icon: Tag },
    link: { name: 'رابط', hint: 'زر لأي عنوان', icon: Link2 },
    social: { name: 'حسابات التواصل', hint: 'إنستغرام وتيك توك وسناب', icon: UserRound },
    contact: { name: 'تواصل معنا', hint: 'اتصال وبريد', icon: Phone },
    map: { name: 'موقع المحل', hint: 'خريطة وزر الاتجاهات', icon: MapPin },
    text: { name: 'نص', hint: 'عنوان وفقرة تكتبها', icon: Type },
    image: { name: 'صورة', hint: 'صورة واحدة ولها رابط إن شئت', icon: Image },
    gallery: { name: 'معرض صور', hint: 'حتى ثماني صور', icon: GalleryHorizontal },
    video: { name: 'فيديو', hint: 'بطاقة تفتح الفيديو', icon: Play },
    hours: { name: 'ساعات العمل', hint: 'مع مفتوح أو مغلق الآن', icon: Clock },
    delivery: { name: 'مناطق التوصيل', hint: 'المنطقة والرسوم', icon: Truck },
    registration: { name: 'السجل التجاري', hint: 'رقم السجل أو الترخيص', icon: FileText },
    divider: { name: 'فاصل', hint: 'خط أو مسافة بين جزأين', icon: Minus },
};
export const GROUPS: [string, string[]][] = [
    ['للبيع', ['whatsapp', 'products', 'product', 'items', 'menu', 'offer']],
    ['للتواصل', ['link', 'social', 'contact', 'map']],
    ['للمحتوى', ['text', 'image', 'gallery', 'video', 'divider']],
    ['معلومات المحل', ['hours', 'delivery', 'registration']],
];
export const LOOK_NAME: Record<string, string> = { safi: 'صافي', layl: 'ليل', falaj: 'فلج', nila: 'نيلة', fakhar: 'فخّار', ward: 'ورد' };
/** اسمُ الخطّ العربيّ بالعربيّة: ملفُّه عندنا للحروف العربيّة وحدها، فالاسمُ اللاتينيُّ لا يُرسم به */
export const FONT_AR_NAME: Record<string, string> = { plex: 'بلكس', tajawal: 'تجوال', almarai: 'المراعي', readex: 'ريدكس', cairo: 'القاهرة', alexandria: 'الإسكندرية' };
export const NETWORK_NAME: Record<string, string> = { instagram: 'إنستغرام', tiktok: 'تيك توك', snapchat: 'سناب شات', x: 'إكس', facebook: 'فيسبوك', youtube: 'يوتيوب' };
export const DAY_NAME: Record<string, string> = { sat: 'السبت', sun: 'الأحد', mon: 'الاثنين', tue: 'الثلاثاء', wed: 'الأربعاء', thu: 'الخميس', fri: 'الجمعة' };
export const SPOKEN_NAME: Record<string, string> = { ar: 'العربية', en: 'الإنجليزية', hi: 'الهندية', ur: 'الأردية', bn: 'البنغالية', fa: 'الفارسية', sw: 'السواحيلية', bal: 'البلوشية', fr: 'الفرنسية', tr: 'التركية', tl: 'الفلبينية', ml: 'المليبارية' };
export const STATE_NAME: Record<string, string> = { '': 'بدون', hours: 'من ساعات العمل', orders: 'نستقبل الطلبات', limited: 'طلبات محدودة', closed: 'مغلق مؤقتًا', own: 'عبارتي' };
export const PART_NAME: Record<string, string> = { picture: 'الصورة', name: 'الاسم والنبذة', badges: 'الشارات', icons: 'أيقونات التواصل' };
export const ICON_NAME: Record<string, string> = { instagram: 'إنستغرام', map: 'الموقع', call: 'اتصال', whatsapp: 'واتساب', email: 'البريد' };
export const HIDE_NAME: Record<string, string> = { logo: 'الشعار', name: 'الاسم', address: 'سطر الرابط', bio: 'النبذة', place: 'المدينة', state: 'مفتوح أو مغلق' };
export const LINK_ICON_NAME: Record<string, string> = { link: 'رابط', web: 'موقع', instagram: 'إنستغرام', whatsapp: 'واتساب', tiktok: 'تيك توك', snapchat: 'سناب شات', x: 'إكس', youtube: 'يوتيوب', facebook: 'فيسبوك', map: 'خرائط', telegram: 'تيليغرام', call: 'اتصال', email: 'بريد' };
/** ألوانُ التصميم المعتمد. و`null` لونُ المظهر نفسِه */
export const GROUNDS: [string, string][] = [['#ffffff', 'أبيض'], ['#eceff1', 'ضبابي'], ['#e6eee6', 'أخضر هادئ'], ['#e4ecf5', 'سماوي'], ['#f3e8ec', 'وردي']];
export const ACCENTS: [string, string][] = [['#0d5247', 'أخضر'], ['#24407a', 'نيلي'], ['#8a3b22', 'فخّاري'], ['#7a2648', 'وردي داكن'], ['#5a4a1e', 'زيتوني']];
