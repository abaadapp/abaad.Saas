// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {

env.startSection("title", ((R.s(R.at(v.t, "cartTitle")) + " — ") + R.s(R.at(v.seo, "brand"))));
env.startSection("content");
env.w("<section class=\"rb-screen\" style=\"max-width:760px;margin:0 auto;padding:40px 24px\" data-testid=\"rb-cart-page\">\n    <h1 class=\"rb-h1\" style=\"margin-bottom:24px\">");
env.w(F.e(R.at(v.t, "cartTitle")));
env.w("</h1>\n    \n    ");
if (!R.t(v.accepts)) {
env.w("        <div class=\"rb-box\" data-testid=\"rb-closed\" role=\"status\" style=\"white-space:pre-line;margin-bottom:24px\">");
env.w(F.e(v.closedSays));
env.w("</div>\n    ");
}
env.w("    <div data-rb-empty style=\"display:none;text-align:center;padding:60px 0\">\n        <p style=\"margin:0 0 20px\">");
env.w(F.e(R.at(v.t, "cartEmpty")));
env.w("</p>\n        <a class=\"rb-btn-ghost\" href=\"");
env.w(F.e(v.base));
env.w("/shop\">");
env.w(F.e(R.at(v.t, "continueShopping")));
env.w("</a>\n    </div>\n    <div data-rb-full style=\"display:none\">\n        <div data-rb-lines style=\"display:flex;flex-direction:column;border-top:1px solid var(--rb-line)\"></div>\n        <div data-rb-errors class=\"rb-error\"></div>\n        <div style=\"display:flex;justify-content:space-between;align-items:center;padding:24px 0;font-size:16px\">\n            <span>");
env.w(F.e(R.at(v.t, "subtotal")));
env.w("</span>\n            <span style=\"font-size:20px;font-weight:600\" data-rb-subtotal></span>\n        </div>\n        <div style=\"display:flex;gap:12px;flex-wrap:wrap\">\n            ");
if (R.t(v.accepts)) {
env.w("                <a class=\"rb-btn\" href=\"");
env.w(F.e(v.base));
env.w("/checkout\" style=\"flex:1;min-width:200px\" data-testid=\"rb-to-checkout\">");
env.w(F.e(R.at(v.t, "toCheckout")));
env.w("</a>\n            ");
}
env.w("            <a class=\"rb-btn-ghost\" href=\"");
env.w(F.e(v.base));
env.w("/shop\" style=\"border-color:var(--rb-border)\">");
env.w(F.e(R.at(v.t, "continueShopping")));
env.w("</a>\n        </div>\n    </div>\n</section>\n");
env.stopSection();
env.startSection("scripts");
env.w("<script>\n(function () {\n    var T = ");
env.w(R.s(F.json_encode(v.t, 15, 512)));
env.w(";\n    function esc(s) { return String(s == null ? '' : s).replace(/[&<>\"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;' }[c]; }); }\n    function render() {\n        var items = RB.read();\n        document.querySelector('[data-rb-empty]').style.display = items.length ? 'none' : 'block';\n        document.querySelector('[data-rb-full]').style.display = items.length ? 'block' : 'none';\n        if (!items.length) return;\n        RB.quote().then(function (q) {\n            var box = document.querySelector('[data-rb-lines]'), err = document.querySelector('[data-rb-errors]');\n            err.textContent = '';\n            if (!q.ok) {\n                err.textContent = Object.values(q.errors || {}).flat().join(' · ');\n                box.innerHTML = '';\n                /*\n                    وما نفدت كمّيّتُه يُزال بضغطة — السلّةُ لا ترسم بنودَها هنا،\n                    فكان يُقال للزبون «أزله» ولا يجد ما يضغطه. والخادمُ يسمّيه\n                    بمعرّفه (`WebsiteSoldOut::inCart`)، وما سواه يبقى في السلّة.\n                */\n                var sold = (q.sold_out || []).map(Number);\n                if (sold.length) {\n                    var b = document.createElement('button');\n                    b.type = 'button'; b.className = 'rb-btn-ghost'; b.style.marginTop = '12px';\n                    b.setAttribute('data-testid', 'rb-remove-soldout');\n                    b.textContent = T.removeSoldOut;\n                    b.addEventListener('click', function () {\n                        RB.write(RB.read().filter(function (it) { return sold.indexOf(+it.id) < 0; }));\n                        render();\n                    });\n                    err.appendChild(document.createElement('br'));\n                    err.appendChild(b);\n                }\n                return;\n            }\n            /*\n                والبندُ يُعرَف بإضافاته كذلك: تُرسم تحت اسمه بأسمائها وكمّيّاتها\n                ومجموعِ كلٍّ منها، و«إجماليُّ البند» إلى جانبه يحملها. والحذفُ\n                والكمّيّةُ على البند بإضافاته نفسِها (`RBLines.same`).\n\n                والبندُ يُعرَف بنصّ كرته كذلك (`ribbon-cart-lines.js`): الكمّيّةُ\n                والحذفُ على البند نفسِه لا على كلّ كرتٍ في السلّة. والنصُّ\n                يُعرض تحت اسم الكرت وحده ليُراجعه الزبون.\n\n                وملاحظةُ المنتج مثلُه (`NotesAndEdits`): جزءٌ من هويّة البند،\n                تُعرض تحته بعنوانٍ بلغة الموقع ونصِّها كما كُتب. ولا يعيدها\n                الخادمُ إلّا لمتجرٍ فُتحت له الميزة.\n            */\n            box.innerHTML = q.lines.map(function (l) {\n                return '<div style=\"display:grid;grid-template-columns:88px 1fr auto;gap:18px;align-items:center;padding:18px 0;border-bottom:1px solid var(--rb-line)\" data-rb-line data-id=\"' + l.id + '\" data-variant=\"' + (l.variant_id || '') + '\" data-note=\"' + esc(l.note || '') + '\" data-addons=\"' + esc(JSON.stringify((l.addons || []).map(function (a) { return { id: a.id, qty: a.qty }; }))) + '\">'\n                    + '<div style=\"width:88px;height:88px;border-radius:var(--rb-r);overflow:hidden;background:var(--rb-soft)\">' + (l.image ? '<img src=\"' + esc(l.image) + '\" alt=\"\" class=\"rb-pfit\" style=\"width:100%;height:100%\">' : '') + '</div>'\n                    + '<div><div style=\"font-size:15px\">' + esc(l.name) + '</div>' + (l.variant ? '<div style=\"font-size:13px;margin-top:2px\">' + esc(l.variant) + '</div>' : '')\n                    + (l.gift_card && l.note ? '<div style=\"font-size:13px;margin-top:4px;white-space:pre-wrap;overflow-wrap:anywhere\" data-testid=\"rb-cart-card-note\">' + esc(T.cartCardMessage) + ' ' + esc(l.note) + '</div>' : '')\n                    + (!l.gift_card && l.note ? '<div style=\"font-size:13px;margin-top:4px;overflow-wrap:anywhere\" data-testid=\"rb-cart-product-note\"><span>' + esc(T.cartProductNote) + '</span> <span dir=\"ltr\" style=\"white-space:pre-wrap\">' + esc(l.note) + '</span></div>' : '')\n                    + ((l.addons || []).length ? '<div style=\"font-size:13px;margin-top:4px\" data-testid=\"rb-cart-addons\"><span>' + esc(T.cartAddons) + '</span> ' + l.addons.map(function (a) { return '<span data-testid=\"rb-cart-addon\">' + esc(a.name) + (a.qty > 1 ? ' × ' + a.qty : '') + ' (' + esc(a.total_text) + ')</span>'; }).join('، ') + '</div>' : '')\n                    + '<div style=\"display:flex;align-items:center;gap:14px;margin-top:10px\"><div class=\"rb-qty\" style=\"height:34px\"><button type=\"button\" data-dec style=\"width:36px;height:34px\">−</button><span style=\"min-width:24px;font-size:14px\">' + l.qty + '</span><button type=\"button\" data-inc style=\"width:36px;height:34px\">+</button></div>'\n                    + '<button type=\"button\" data-remove style=\"border:0;background:transparent;color:#8a6d3b;font-size:13px;cursor:pointer;padding:0;text-decoration:underline\">' + esc(T.remove) + '</button></div></div>'\n                    + '<div style=\"font-size:17px;font-weight:600\">' + esc(l.line_text) + '</div></div>';\n            }).join('');\n            document.querySelector('[data-rb-subtotal]').textContent = q.subtotal_text;\n        });\n    }\n    document.addEventListener('click', function (e) {\n        var row = e.target.closest('[data-rb-line]'); if (!row) return;\n        var id = +row.dataset.id, v = row.dataset.variant ? +row.dataset.variant : null, note = row.dataset.note || '';\n        var addons = []; try { addons = JSON.parse(row.dataset.addons || '[]'); } catch (x) { addons = []; }\n        var cur = (RB.read().find(function (it) { return RBLines.same(it, id, v, note, addons); }) || { qty: 0 }).qty;\n        if (e.target.closest('[data-inc]')) RB.set(id, v, cur + 1, note, addons);\n        else if (e.target.closest('[data-dec]')) RB.set(id, v, Math.max(1, cur - 1), note, addons);\n        else if (e.target.closest('[data-remove]')) RB.set(id, v, 0, note, addons);\n        else return;\n        render();\n    });\n    render();\n})();\n</script>\n");
env.stopSection();
env.w("\n");
env.w(R.s((await env.render("store.ribbon.layout", null, { ...v }))));
}
