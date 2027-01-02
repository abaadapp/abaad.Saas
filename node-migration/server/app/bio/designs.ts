/**
 * صفحة الروابط («صفحتي») — التصاميمُ الجاهزة. التصميمُ ترتيبُ عناصرَ وشكلُ ترويسةٍ وألوانٌ وزوايا وأزرارٌ وخطّان وشكلُ رصّ (layouts.ts).
 * لا يحمل نصًّا ولا صورة: ما يُعرض فيه من المتجر نفسِه. ويُختار منه ثمّ يُبدَّل فيه كلُّ شيء.
 */
export type Design = {
  key: string; name: string; kinds: string[]
  order: string[]
  /** طريقةُ عرض المنتجات حيث وُجدت */
  view: 'grid' | 'list' | 'strip'
  look: Record<string, unknown>; header: Record<string, unknown>
}
const d = (key: string, name: string, kinds: string[], order: string[], view: Design['view'], look: Record<string, unknown>, header: Record<string, unknown>): Design => ({ key, name, kinds, order, view, look, header })
const SHOP = ['whatsapp', 'products', 'hours', 'delivery', 'map', 'social', 'registration']
export const BLANK = 'blank'
export const DESIGNS: Design[] = [
  d('classic', 'الأصيل', ['shop', 'services'], SHOP, 'grid', { key: 'safi' }, { shape: 'center', avatar: 'circle' }),
  d('quiet', 'هدوء فاخر', ['shop', 'salon'], ['products', 'whatsapp', 'map', 'hours', 'social'], 'grid', { key: 'safi', layout: 'quiet', background: '#f6f3ee', accent: '#2b2723', ink: '#2b2723', card: '#fbf9f6', font_ar: 'plex', font_en: 'playfair', corners: 'none', button: 'fill', spacing: 'airy' }, { shape: 'center', avatar: 'free' }),
  d('magazine', 'مجلّة', ['shop', 'food'], ['offer', 'products', 'whatsapp', 'hours', 'map', 'social', 'registration'], 'grid', { key: 'safi', layout: 'magazine', background: '#fbfaf8', card: '#fbfaf8', accent: '#a8321e', ink: '#15120f', font_ar: 'alexandria', font_en: 'playfair', corners: 'sharp' }, { shape: 'cover', avatar: 'square' }),
  d('boutique', 'بوتيك', ['shop', 'salon'], ['whatsapp', 'products', 'social', 'hours', 'map', 'delivery'], 'strip', { key: 'ward', layout: 'boutique', background: '#f4efec', accent: '#5b3a46', font_ar: 'readex', font_en: 'dmsans', corners: 'soft', button: 'raised' }, { shape: 'side', avatar: 'soft' }),
  d('evening', 'سهرة', ['shop', 'food', 'salon'], ['whatsapp', 'products', 'menu', 'hours', 'map', 'social'], 'list', { key: 'layl', layout: 'evening', background: '#0f0e0c', card: '#17150f', ink: '#f2ede2', accent: '#c9a96a', font_ar: 'cairo', font_en: 'montserrat', corners: 'sharp', button: 'fill' }, { shape: 'center', avatar: 'circle' }),
  d('cover', 'صورة الغلاف', ['shop', 'food', 'salon', 'services'], ['whatsapp', 'products', 'menu', 'hours', 'map', 'social'], 'grid', { key: 'safi', layout: 'cover', accent: '#1d1d1f', font_ar: 'tajawal', font_en: 'inter', corners: 'soft', button: 'fill' }, { shape: 'cover', avatar: 'circle' }),
  d('minimal', 'قائمة بسيطة', ['shop', 'services', 'salon'], ['whatsapp', 'link', 'products', 'social', 'map', 'hours'], 'list', { key: 'safi', layout: 'minimal', background: '#ffffff', card: '#ffffff', ink: '#161616', accent: '#161616', font_ar: 'plex', font_en: 'inter', corners: 'sharp', button: 'fill', spacing: 'tight' }, { shape: 'side', avatar: 'circle' }),
  d('bento', 'مربعات', ['shop', 'food', 'services'], ['whatsapp', 'map', 'social', 'products', 'hours', 'delivery'], 'grid', { key: 'falaj', layout: 'bento', background: '#e9ece8', accent: '#1f4a3d', font_ar: 'readex', font_en: 'dmsans', corners: 'soft' }, { shape: 'side', avatar: 'soft' }),
  d('cafe', 'قائمة المقهى', ['food'], ['menu', 'whatsapp', 'hours', 'map', 'social'], 'list', { key: 'fakhar', layout: 'cafe', background: '#efe6d8', card: '#fbf6ec', ink: '#2e2015', accent: '#6b4226', font_ar: 'alexandria', font_en: 'playfair', corners: 'mid' }, { shape: 'center', avatar: 'circle' }),
  d('salon', 'صالون', ['salon'], ['whatsapp', 'menu', 'products', 'hours', 'map', 'social'], 'grid', { key: 'ward', layout: 'salon', background: '#f8f1ee', card: '#fffaf8', accent: '#8c4a5e', font_ar: 'tajawal', font_en: 'poppins', corners: 'pill', button: 'fill', spacing: 'airy' }, { shape: 'cover', avatar: 'circle' }),
  d('oud', 'عود وعطور', ['shop'], ['products', 'whatsapp', 'delivery', 'map', 'social', 'registration'], 'grid', { key: 'layl', layout: 'oud', background: '#1c110c', card: '#26170f', ink: '#f4e6d4', accent: '#d69a55', btn: '#d69a55', btn_ink: '#1c110c', font_ar: 'alexandria', font_en: 'montserrat', corners: 'mid' }, { shape: 'center', avatar: 'circle' }),
  d('flowers', 'ورد', ['shop', 'salon'], ['offer', 'products', 'whatsapp', 'delivery', 'social', 'map'], 'grid', { key: 'ward', layout: 'flowers', background: '#fbf3f2', card: '#ffffff', accent: '#b0476a', font_ar: 'readex', font_en: 'poppins', corners: 'soft', button: 'fill', spacing: 'airy' }, { shape: 'center', avatar: 'circle' }),
  d('services', 'خدمات', ['services'], ['link', 'whatsapp', 'contact', 'hours', 'map', 'social', 'registration'], 'list', { key: 'nila', layout: 'services', background: '#eef1f6', accent: '#1b2f52', font_ar: 'cairo', font_en: 'inter', corners: 'mid' }, { shape: 'side', avatar: 'circle' }),
  d('market', 'رفّ المتجر', ['shop', 'food'], ['offer', 'whatsapp', 'products', 'menu', 'delivery', 'hours', 'map'], 'grid', { key: 'falaj', layout: 'market', background: '#f3f4f1', accent: '#14532d', font_ar: 'almarai', font_en: 'poppins', corners: 'mid', spacing: 'tight' }, { shape: 'side', avatar: 'square' }),
]
export const isDesign = (v: unknown): v is string => v === BLANK || DESIGNS.some((x) => x.key === v)
export const designOf = (key: string): Design | null => DESIGNS.find((x) => x.key === key) ?? null
