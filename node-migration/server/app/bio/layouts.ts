/**
 * صفحة الروابط («صفحتي») — رصُّ التصاميم: أنماطٌ فوق الصفحة نفسِها، لا HTML آخر. لا تُكتب في صفحةٍ لم يُختر لها رصٌّ.
 * الحركةُ دخولٌ هادئٌ بالأنماط وحدها، ولا شيءَ منها لمن طلب تقليلَ الحركة.
 */
const ENTER = '@media(prefers-reduced-motion:no-preference){@keyframes rise{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}.side>*,.main>*{animation:rise .55s cubic-bezier(.2,.7,.2,1) backwards}.main>:nth-child(2){animation-delay:.07s}.main>:nth-child(3){animation-delay:.14s}.main>:nth-child(n+4){animation-delay:.2s}}'
/** بلا بطاقة: المحتوى على الورق نفسِه */
const BARE = (sel: string) => `${sel}{background:transparent;border:0;border-radius:0;box-shadow:none}`
export const LAYOUT_CSS: Record<string, string> = {
  quiet: `
.wrap,.main,.side{gap:28px}
${BARE('.head,.card,.row:not(.fill)')}
.head{padding:48px 12px 8px;gap:22px}
h1{font-size:30px;font-weight:400}
.address{letter-spacing:.14em;font-size:11px;text-transform:uppercase}
.pills span,.pills a{background:transparent;padding:4px 6px;font-weight:400}
.icons a{border:0}
.shop,.card{padding:0}.shop h2,.table h2{font-weight:400;font-size:13px;letter-spacing:.06em;text-align:center;color:var(--soft)}
.shop h2{margin-bottom:10px}.table header{justify-content:center;flex-wrap:wrap}
.shelf:not(.list,.strip){gap:32px 14px}
.shelf:not(.list) .photo{aspect-ratio:4/5}
.shelf:not(.list) .what{align-items:center;text-align:center}.what h3{font-weight:400;font-size:15px}
.shelf:not(.list) .buy{flex-direction:column;justify-content:center;gap:4px;margin-top:auto;padding-top:4px}.shelf .buy a{margin:0}
.buy a span{background:transparent;color:var(--ink);border:1px solid color-mix(in srgb,var(--ink) 28%,transparent);border-radius:0;padding:7px 24px}
.row{justify-content:center;min-height:58px;border-block:1px solid var(--line);font-weight:400}
.row b,.row>svg{display:none}.row .text{flex:0 1 auto;text-align:center}
.row.outline{background:transparent;color:var(--ink);border-block:1px solid color-mix(in srgb,var(--ink) 40%,transparent)}
.table li{border-bottom:1px solid var(--line);padding:12px 2px}.map>svg{display:none}.card.map div{border-block:1px solid var(--line);padding:12px 4px}
.nets a{background:transparent;border:0;text-decoration:underline;text-underline-offset:5px;font-weight:400}`,
  magazine: `
${BARE('.head,.card')}
.wrap{gap:20px}.main{gap:36px}
.head{align-items:stretch;text-align:start;padding:0 4px 22px;border-bottom:3px solid var(--ink);gap:16px}
.head .who{align-items:flex-start}.head .pills{justify-content:flex-start}
.head img.cover{margin:0 -4px;height:360px}
.head div.cover{margin:0 -4px;height:10px;background:var(--accent)}
.head .logo{margin-top:-2px}
h1{font-size:44px;line-height:1.4;font-weight:700;padding-bottom:.18em}.address{margin-top:6px}
.head .bio{text-align:start;font-size:17px;max-width:34ch}
.card{padding:0}
.shop,.table{border-top:1px solid var(--ink);padding-top:14px}
.shop h2,.table h2{font-size:24px;font-weight:700;padding:0}
.shelf:not(.list,.strip){gap:28px 14px}
.shelf:not(.list,.strip)>li:first-child{grid-column:1/-1}
.shelf:not(.list,.strip)>li:first-child .photo{aspect-ratio:4/3}
.shelf:not(.list,.strip)>li:first-child h3{font-size:24px;line-height:1.4;margin-top:4px}
.shelf:not(.list,.strip) .photo{aspect-ratio:1}
.what{padding:0}.buy a span{display:block;background:transparent;color:var(--accent-on-ground);padding:3px 0;border-bottom:2px solid currentColor;border-radius:0}
.offer{background:transparent;color:var(--accent-on-ground);border-block:1px solid currentColor;border-radius:0;padding:14px 2px;font-size:19px}
.row{border-radius:0}.table li{border-bottom:1px solid var(--line);padding:10px 0}`,
  boutique: `
.wrap,.main,.side{gap:16px}
.head{border:0;box-shadow:0 18px 40px -28px rgba(60,30,40,.45);padding:24px}
.head.sideways{flex-direction:row;align-items:flex-start;text-align:start}.head.sideways .who{align-items:flex-start}.head.sideways .pills{justify-content:flex-start}
h1{font-size:22px}
.card,.row{border:0;box-shadow:0 18px 40px -30px rgba(60,30,40,.45)}
.shop{padding:20px 0 6px}.shop h2{padding:0 20px;font-size:19px}
.shelf.strip{grid-auto-columns:min(72%,250px);gap:14px;padding:4px 20px 18px;scroll-snap-type:x mandatory;scroll-padding-inline:20px}
.strip li{scroll-snap-align:start;gap:12px}.shelf.strip .photo{aspect-ratio:4/5}
.strip .what h3{font-size:16px}
.row{min-height:68px;padding-inline:14px}.row b{border-radius:50%}
.card.table{padding:20px}`,
  evening: `
.wrap{gap:14px}
.head,.card,.row{border-color:color-mix(in srgb,var(--accent) 34%,transparent)}
.head{background:linear-gradient(180deg,color-mix(in srgb,var(--accent) 12%,var(--card)),var(--card) 62%);padding-top:44px}
.head .logo{box-shadow:0 0 0 1px var(--accent),0 0 0 6px var(--card),0 0 0 7px color-mix(in srgb,var(--accent) 45%,transparent);margin-bottom:6px}
h1{font-size:28px;font-weight:600}
.address{color:var(--accent-on-ground);letter-spacing:.08em}
.shop h2,.table h2{color:var(--accent-on-ground);font-weight:600;font-size:16px}
.shop h2{text-align:center}.shop h2::after{content:"";display:block;width:36px;height:1px;margin:10px auto 4px;background:var(--accent)}
.list li{gap:14px;padding-bottom:14px;border-bottom:1px solid var(--line)}.list li:last-child{border-bottom:0;padding-bottom:0}
.shelf.list .photo{width:92px}
.buy a span{background:transparent;color:var(--accent-on-ground);border:1px solid currentColor}
.row.outline{border-color:var(--accent)}.row b{background:transparent;color:var(--accent-on-ground)}.table li{padding:8px 0}`,
  cover: `
.head{padding-top:0;border:0;box-shadow:0 22px 44px -30px rgba(0,0,0,.45)}
.head img.cover{height:300px;margin:0 -20px -62px}
.head div.cover{height:180px;margin:0 -20px -62px}
.head .logo{width:104px;height:104px;box-shadow:0 0 0 5px var(--card),0 8px 24px rgba(0,0,0,.18)}
h1{font-size:30px}
.card,.row{border:0;box-shadow:0 1px 2px rgba(0,0,0,.05),0 16px 32px -26px rgba(0,0,0,.35)}
.shelf:not(.list,.strip) .photo{aspect-ratio:4/5}
.row{min-height:64px}
@media(min-width:600px){.head img.cover{height:380px}}`,
  minimal: `
.wrap,.main,.side{gap:8px}.wrap{padding-top:28px}
${BARE('.head,.card,.row:not(.fill),.nets a')}
.head{padding:0 6px 18px;border-bottom:1px solid var(--line);border-radius:0}
.head.sideways{flex-direction:row;text-align:start;gap:14px;align-items:flex-start}.head.sideways .who{align-items:flex-start}.head.sideways .pills{justify-content:flex-start}
.head .logo{width:60px;height:60px;box-shadow:none;font-size:24px}
h1{font-size:21px;font-weight:700}
.head .pills span,.head .pills a{padding-inline:0 10px;background:transparent;font-weight:400}
.icons a{border:0;background:var(--tile)}
.row,.row.outline{min-height:60px;padding:6px;border-bottom:1px solid var(--line);color:var(--ink)}
.row.fill{background:var(--accent);color:var(--on-accent);border-radius:var(--r1);margin:8px 0;padding-inline:14px}
.row b{width:30px;height:30px;background:transparent}
.card{padding:14px 6px}.shop h2,.table h2{font-size:13px;color:var(--soft);font-weight:600}.shop h2{padding:0 0 6px}
.shelf.list{gap:0}.list li{padding:12px 0;border-bottom:1px solid var(--line)}.shelf.list .photo{width:58px}
.buy a span{background:transparent;color:var(--ink);border:1px solid var(--line)}
.table li{border-bottom:1px solid var(--line);padding:10px 0}.map>svg{display:none}.card.map div{padding:6px 0}.nets{justify-content:flex-start}.nets a{padding:0 6px;text-decoration:underline;text-underline-offset:4px}`,
  bento: `
.wrap,.side{gap:10px}
.main{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;align-content:start}
.main>*{grid-column:1/-1;min-width:0}
.main>.row,.main>.map,.main>.video{grid-column:span 1;margin:0}
.main>.row{flex-direction:column;align-items:flex-start;justify-content:space-between;min-height:140px;padding:16px;border-radius:var(--r2)}
.main>.row>svg{display:none}.main>.row .text{flex:0;font-size:15px}
.main>.card.map{display:flex;flex-direction:column;justify-content:space-between}.main>.map>svg{flex:1;height:auto;min-height:70px}.main>.map div{flex-wrap:wrap;gap:0;padding:6px 14px}
.main>.nets{background:var(--card);border-radius:var(--r2);padding:14px}
.head,.card,.row{border:0}
.head.sideways{flex-direction:row;text-align:start;gap:16px;align-items:flex-start;padding:22px}.head.sideways .who{align-items:flex-start}.head.sideways .pills{justify-content:flex-start}
h1{font-size:25px}
.shop{padding:12px}.shelf:not(.list,.strip){gap:10px}
.shelf:not(.list,.strip) li{background:var(--tile);border-radius:var(--r1);padding:6px 6px 8px}.shelf:not(.list,.strip) .photo{aspect-ratio:1}`,
  cafe: `
.wrap{gap:14px}
${BARE('.head')}
.head{padding:28px 16px 8px}
.head .logo{width:96px;height:96px;box-shadow:0 0 0 1px color-mix(in srgb,var(--accent) 40%,transparent),0 0 0 6px var(--ground)}
h1{font-size:30px}
.address{letter-spacing:.12em}
.card.table,.card.shop{border:1px solid color-mix(in srgb,var(--accent) 24%,transparent);box-shadow:inset 0 0 0 5px var(--card),inset 0 0 0 6px color-mix(in srgb,var(--accent) 24%,transparent);padding:28px 24px}
.table header{flex-direction:column;align-items:center;gap:2px;margin-bottom:14px}
.table h2{font-size:22px;color:var(--accent)}
.table li{align-items:baseline;gap:8px;padding:10px 0;font-size:15px}
.table li>:first-child{flex:1;display:flex;align-items:baseline;gap:8px}
.table li>:first-child::after{content:"";flex:1;min-width:16px;border-bottom:2px dotted color-mix(in srgb,var(--ink) 26%,transparent)}
.table li>:last-child{color:var(--ink);font-weight:600}
.shop h2{text-align:center;color:var(--accent);font-size:20px}`,
  salon: `
.wrap,.main,.side{gap:18px}
${BARE('.head')}
.head{padding:8px 8px 4px;gap:18px}
.head img.cover{align-self:center;width:min(100%,300px);height:370px;margin:0 0 -64px;border-radius:999px 999px 24px 24px}
.head div.cover{align-self:center;width:min(100%,300px);height:210px;margin:0 0 -64px;border-radius:999px 999px 24px 24px;background:color-mix(in srgb,var(--accent) 22%,var(--card))}
.head .logo{width:96px;height:96px;box-shadow:0 0 0 6px var(--ground)}
h1{font-size:28px;font-weight:600}
.card{border:0;border-radius:28px;padding:22px}
.table h2,.shop h2{text-align:center;font-size:18px;font-weight:600;color:var(--accent-on-ground)}
.table header{flex-direction:column;align-items:center}
.table li{padding:12px 0;border-bottom:1px dashed var(--line)}.table li:last-child{border-bottom:0}
.row{border:0;justify-content:center;min-height:56px}.row>svg{display:none}.row .text{flex:0 1 auto}.row b{background:transparent}
.card.shop{padding:22px 14px}.shelf:not(.list) .photo{aspect-ratio:3/4;border-radius:999px 999px 16px 16px}
.shelf:not(.list) .what{align-items:center;text-align:center}.shelf:not(.list) .buy{flex-direction:column;justify-content:center;gap:4px}.shelf .buy a{margin-inline:0}`,
  oud: `
.wrap,.main,.side{gap:18px}
${BARE('.head')}
.head{padding:44px 14px 10px}
.head .logo{width:100px;height:100px;box-shadow:0 0 0 1px var(--accent),0 0 0 8px var(--ground),0 0 0 9px color-mix(in srgb,var(--accent) 40%,transparent);margin-bottom:8px}
h1{font-size:32px;font-weight:600;color:var(--accent-on-ground)}
.address{letter-spacing:.3em;text-transform:uppercase;font-size:11px}
.card{background:linear-gradient(180deg,var(--card),color-mix(in srgb,var(--card) 60%,var(--ground)));border-color:color-mix(in srgb,var(--accent) 22%,transparent)}
.card.shop{background:transparent;border:0;padding:0}.shop h2,.table h2{font-weight:600;font-size:18px;color:var(--accent-on-ground)}
.shop h2{margin-bottom:8px;text-align:center}.shop h2::before,.shop h2::after{content:"";display:inline-block;width:34px;height:1px;margin:0 12px;vertical-align:middle;background:var(--accent)}
.shelf:not(.list) .photo{aspect-ratio:3/4;border-radius:999px 999px 8px 8px;border:1px solid color-mix(in srgb,var(--accent) 45%,transparent);padding:6px;background:transparent}
.shelf:not(.list) .photo img{border-radius:999px 999px 4px 4px}
.shelf:not(.list) .what{align-items:center;text-align:center}.shelf:not(.list) .buy{flex-direction:column;justify-content:center;gap:4px}.shelf:not(.list) .buy a{margin:0}
.row{border-color:color-mix(in srgb,var(--accent) 40%,transparent)}.table header{flex-direction:column;align-items:center}`,
  flowers: `
.wrap,.main,.side{gap:20px}
${BARE('.head')}
body{background:radial-gradient(120% 60% at 50% 0,color-mix(in srgb,var(--accent) 16%,var(--ground)),var(--ground) 70%) no-repeat var(--ground)}
.head{padding:36px 12px 0}
.head .logo{width:112px;height:112px;box-shadow:0 0 0 6px var(--card),0 0 0 7px color-mix(in srgb,var(--accent) 30%,transparent);margin-bottom:6px}
h1{font-size:30px;font-weight:600}
.card,.row{border:0;box-shadow:0 20px 44px -34px color-mix(in srgb,var(--accent) 80%,transparent)}
.card{border-radius:30px;padding:22px 18px}
.card.shop{background:transparent;box-shadow:none;padding:0}.shop h2{text-align:center;font-size:20px;margin-bottom:6px}
.shelf:not(.list,.strip){gap:28px 16px}
.shelf:not(.list) .photo{aspect-ratio:1;border-radius:50%;box-shadow:0 14px 30px -18px color-mix(in srgb,var(--accent) 70%,transparent);border:5px solid var(--card)}
.shelf:not(.list) .what{align-items:center;text-align:center}.shelf:not(.list) .buy{flex-direction:column;justify-content:center;gap:2px}.shelf:not(.list) .buy a{margin:0}
.offer{justify-content:center;border-radius:999px;text-align:center}.row{border-radius:999px;padding-inline:10px}.row b{border-radius:50%}`,
  services: `
.wrap{gap:12px}
.head{background:var(--accent);color:var(--on-accent);border:0;padding:32px 22px}
.head.sideways{flex-direction:row;text-align:start;align-items:flex-start;gap:16px}.head.sideways .who{align-items:flex-start}.head.sideways .pills{justify-content:flex-start}
.head .address,.head .bio{color:inherit;opacity:.82}
.head .logo{box-shadow:none}.head span.logo{background:var(--card);color:var(--ink)}
.head .pills span,.head .pills a{background:color-mix(in srgb,currentColor 14%,transparent);color:inherit}
.head .icons a{border-color:color-mix(in srgb,currentColor 34%,transparent)}
h1{font-size:24px}
.row{min-height:76px;padding:12px 14px;border-inline-start:4px solid var(--accent-on-ground)}
.row b{width:46px;height:46px}
.row.fill{border-inline-start-color:var(--accent)}
.card{padding:20px}
.table h2{font-size:17px}.table li{padding:11px 0;border-top:1px solid var(--line)}`,
  market: `
.wrap,.main,.side{gap:8px}.wrap{padding:10px 8px 24px}
.head{padding:16px}.head.sideways{flex-direction:row;text-align:start;gap:12px;align-items:flex-start}.head.sideways .who{align-items:flex-start;gap:6px}.head.sideways .pills{justify-content:flex-start}
.head .logo{width:58px;height:58px;font-size:24px}
h1{font-size:19px}.head .bio{font-size:13px}
.card.shop{padding:12px 8px 8px}.shop h2{font-size:15px}
.shelf:not(.list,.strip){grid-template-columns:repeat(3,minmax(0,1fr));gap:14px 6px}
.shelf:not(.list,.strip) .photo{aspect-ratio:1}
.shelf:not(.list,.strip) .what{padding:0 2px}.shelf:not(.list,.strip) .what h3{font-size:12px;font-weight:600;line-height:1.5}
.shelf:not(.list,.strip) .buy{flex-direction:column;align-items:stretch;gap:2px;font-size:12px}
.shelf:not(.list,.strip) .buy a{margin:0;width:100%}.shelf:not(.list,.strip) .buy a span{display:block;width:100%;padding:6px 0;text-align:center;border-radius:var(--r0)}
.row{min-height:52px}.row b{width:36px;height:36px}
@media(min-width:600px){.shelf:not(.list,.strip){grid-template-columns:repeat(4,minmax(0,1fr))}}`,
}
export const layoutCss = (key: string | undefined): string => (key && Object.hasOwn(LAYOUT_CSS, key) ? (LAYOUT_CSS[key] + ENTER).replace(/\n/g, '') : '')
