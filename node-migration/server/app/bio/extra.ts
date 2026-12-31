/**
 * صفحة الروابط («صفحتي») — أنماطُ ما تختاره الوثيقةُ فوق الأساس. كلُّ قطعةٍ لا تُكتب إلّا حين تُستعمل، فالصفحةُ القديمةُ تبقى أنماطُها كما كانت.
 */
import { layoutCss } from './layouts.js'
import type { Focus, View } from './view.js'

/** كلُّ ما يُتوقّع ضغطُه يُضغط: بطاقةُ المنتج كلُّها، والسطرُ كلُّه، وبطاقةُ الخريطة والدوام. رابطٌ واحدٌ يُمدّ عليها، فلا رابطَ في رابط */
/** ومعه: صورةٌ طوليّةٌ تملأ إطارَها من وسطها ولا تُقصّ من أسفلها وحدَه */
const PRESS = `.photo{position:relative}.photo img{position:absolute;inset:0}.shelf li,.table li,.card.table,.card.map{position:relative}
.shelf .buy a::after,.table .st::after,.card.table .go::after,.card.map a::after{content:"";position:absolute;inset:0;border-radius:inherit}
.shelf li:has(a){border-radius:var(--r1);transition:transform .15s}.shelf li:has(a):active{transform:scale(.98)}
.table li:has(.st){align-items:center;min-height:44px}
.go{display:flex;justify-content:center;align-items:center;min-height:44px;font-size:13px;font-weight:600;text-decoration:underline;text-underline-offset:3px}
.pills a{position:relative;display:inline-flex;align-items:center;gap:6px;padding:4px 12px;border-radius:999px;background:var(--tile)}.pills a::after{content:"";position:absolute;inset:-8px 0}.sideways .logo{width:68px;height:68px}.sideways .pills{gap:4px;font-size:12px}.sideways .pills>*{padding-inline:9px}
.head img.logo{background:transparent}
.pills{max-width:100%}.pills>*{max-width:100%;min-width:0;overflow-wrap:anywhere;text-align:center}.buy{flex-wrap:wrap}.buy .num{white-space:nowrap}
.logolink{display:grid;border-radius:var(--avatar);position:relative}`
/** عناصرُ ما بعد الأحد عشر */
const BLOCKS = `.prose h2,.pic figcaption{margin:0}.prose h2{font-size:17px;margin-bottom:6px}.prose p{white-space:pre-line}.mid{text-align:center}
.pic{margin:0;padding:8px}.pic img{display:block;width:100%;height:auto;max-height:520px;object-fit:cover;border-radius:var(--r1)}.pic figcaption{padding:8px 8px 2px;font-size:14px;color:var(--soft);text-align:center}
.zoom{display:block;min-height:44px}
.mosaic{display:grid;gap:8px;grid-template-columns:repeat(2,minmax(0,1fr))}.mosaic img{display:block;width:100%;aspect-ratio:1;object-fit:cover;border-radius:var(--r1)}.mosaic li:first-child:nth-last-child(odd){grid-column:1/-1}.mosaic li:first-child:nth-last-child(odd) img{aspect-ratio:16/10}
.video{display:flex;flex-direction:column;gap:10px;padding:8px 8px 14px}.frame{position:relative;display:grid;place-items:center;overflow:hidden;aspect-ratio:16/9;border-radius:var(--r1);background:var(--tile)}.frame img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.frame i{position:relative;display:grid;place-items:center;width:58px;height:58px;border-radius:50%;background:rgba(0,0,0,.62);color:#fff}.video .text{padding:0 8px;font-weight:600;text-align:center}
.sub{font-size:13px;color:var(--soft)}
.table li{position:relative}.table .st{font-weight:600}.table .st::after{content:"";position:absolute;inset:0}.table li:has(.st){align-items:center;min-height:44px}`
const LINKS = `.row .text small{display:block;font-size:13px;font-weight:400;opacity:.75}
.row b.own{overflow:hidden;padding:0}.row b.own img{width:100%;height:100%;object-fit:cover}
.row.big{flex-direction:column;align-items:stretch;gap:0;padding:8px}.row.big>img{display:block;width:100%;height:auto;aspect-ratio:16/9;object-fit:cover;border-radius:var(--r0)}.row.big .line{display:flex;align-items:center;gap:12px;min-height:52px;padding:4px 4px 0}
.tiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.row.tile{flex-direction:column;justify-content:center;gap:10px;min-height:164px;padding:14px 12px;text-align:center}.row.tile>img{width:100%;flex:1;min-height:0;object-fit:cover;border-radius:var(--r0)}.row.tile .text{flex:none;max-width:100%}`
const PRODUCT = '.shelf.one{grid-template-columns:minmax(0,1fr)}.shelf.one .photo{aspect-ratio:4/3}.shelf.one h3{font-size:17px}.ad{font-size:11px;color:var(--soft);text-align:end}'
const HEADLINE = '.headline{font-size:14px;font-weight:600;color:var(--accent-on-ground);margin-top:2px}'
const HOLES = '.hole{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-height:64px;padding:12px;border:1.5px dashed color-mix(in srgb,currentColor 35%,transparent);border-radius:var(--r1);text-align:center;font-size:13px}.hole span{opacity:.65}'
/** نقاطُ الصور المهمّةُ وطريقةُ وقوفها: صنفٌ لكلّ موضعٍ استُعمل، من أعدادٍ مفحوصة */
function focusCss(v: View): string {
  const all: Focus[] = []
  const see = (o: any) => { for (const f of [o?.focus, o?.logo_focus, o?.cover_focus]) if (f) all.push(f) }
  see(v.header)
  for (const b of v.blocks) { see(b.data); for (const x of [...(b.data.images ?? []), ...(b.data.items ?? [])]) see(x) }
  if (!all.length) return ''
  const rules = new Set(all.map((f) => `img.f${f.x}-${f.y}{object-position:${f.x}% ${f.y}%}`))
  if (all.some((f) => f.fit === 'contain')) rules.add('img.whole{object-fit:contain!important}')
  for (const f of all) if (f.back) rules.add(`img.on-${f.back}{background:${f.back === 'light' ? '#ffffff' : '#141516'}!important;padding:6px}`)
  return [...rules].join('')
}
const SPACING: Record<string, string> = { tight: '.wrap,.side,.main{gap:6px}.head{padding-top:18px;padding-bottom:16px}.card{padding:12px 14px}.shop{padding:12px 10px 10px}.row{min-height:52px}', airy: '.wrap,.side,.main{gap:24px}.head{padding-top:42px;padding-bottom:34px}.card{padding:24px 22px}.shop{padding:24px 18px 20px}.shelf{gap:22px 14px}.row{min-height:68px}' }
const BUTTON: Record<string, string> = {
  soft: '.row.fill.soft{background:var(--tint);color:var(--on-tint);border-color:transparent}',
  raised: '.row.raised{box-shadow:0 14px 26px -16px color-mix(in srgb,var(--accent) 90%,#000);transform:translateY(-1px)}.row.raised:active{transform:translateY(1px)}',
}
/** لونُ الزرّ ونصُّه، وقد وُضعا في المتغيّرات */
const COLOURED = '.row.fill:not(.soft),.buy a span,.offer{background:var(--btn);color:var(--btn-ink);border-color:var(--btn)}.row.outline{color:var(--btn-on-ground);border-color:currentColor}'
const PHOTO_COVER = '.head img.cover{width:auto;max-width:none;height:190px;object-fit:cover;align-self:stretch}'
const LANG = '.lang{position:absolute;z-index:2;top:10px;inset-inline-end:10px;display:grid;place-items:center;min-width:44px;min-height:44px;padding:0 14px;border-radius:999px;background:var(--card);color:var(--ink);border:1px solid var(--line);font-size:13px;font-weight:600}.head .lang+*{margin-top:18px}.head .cover+.lang+*{margin-top:0}'
const FREE_LOGO = '.head .logo{width:auto;max-width:min(230px,100%);min-width:64px;height:88px;border-radius:12px;object-fit:contain;background:transparent;box-shadow:none}.head span.logo{width:88px;background:var(--tile)}'
const SR = '.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}'

export function extraCss(v: View): string {
  const look = v.look, out: string[] = [], types = new Set(v.blocks.map((b) => b.type))
  if (v.press) out.push(PRESS)
  if (['text', 'image', 'gallery', 'video', 'items', 'contact'].some((t) => types.has(t))) out.push(BLOCKS)
  // صورةُ الغلاف أساسُها أوّلًا، ثمّ يبدّل رصُّ التصميم ارتفاعَها
  if (v.blocks.some((b) => b.type === 'link' && b.data.icon !== undefined)) out.push(LINKS)
  if (types.has('product')) out.push(BLOCKS, PRODUCT)
  if (v.header.headline) out.push(HEADLINE)
  if (v.chips) out.push('.pills i.on{background:var(--open)}')
  if (types.has('hole')) out.push(HOLES)
  if (v.cover) out.push(PHOTO_COVER)
  if (look.spacing) out.push(SPACING[look.spacing] ?? '')
  if (look.layout) out.push(layoutCss(look.layout))
  if (look.corners === 'pill') out.push('.photo,.frame,.pic img,.mosaic img{border-radius:22px}')
  if (BUTTON[look.button]) out.push(BUTTON[look.button])
  if (look.btn || look.btn_ink) out.push(COLOURED)
  // الألوانُ والمساراتُ مفحوصةٌ بأنماطٍ مغلقة قبل أن تصل (document.ts)، فلا نصَّ حرًّا في الأنماط
  const { cover_a: a, cover_b: b } = v.header
  if (a || b) out.push(`.head div.cover{background:linear-gradient(135deg,${a ?? b},${b ?? a})}`)
  if (look.background_to) out.push(`body{background:linear-gradient(180deg,var(--ground),${look.background_to}) no-repeat ${look.background_to};background-size:100% 100vh}`)
  if (v.ground) out.push(`body{background:var(--ground)}body::before{content:"";position:fixed;z-index:-1;inset:0;background:url("${v.ground}") center/cover no-repeat}.reg,.badge{align-self:center;padding:5px 14px;border-radius:999px;background:var(--card);color:var(--ink)}`)
  // فوق صورةٍ أو تدرّجٍ لا يُعرف ما خلف الزرّ ذي الإطار: تحته لونُ الصفحة
  if (v.ground || look.background_to) out.push('.row.outline{background:var(--ground)}')
  if (v.header.avatar === 'free') out.push(FREE_LOGO)
  if (v.langs) out.push(LANG)
  if (v.hide?.includes('name')) out.push(SR)
  out.push(focusCss(v))
  return out.join('').replace(/\n/g, '')
}
