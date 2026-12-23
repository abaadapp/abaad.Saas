// @ts-nocheck
/* مولَّد من c11/blade2ts.php — لا يُحرَّر باليد */
/* eslint-disable */
export const VIEWS = {
  "documents.v1.grn": (env, rt, v) => {
;v.show = ((...a) => ((v) => (rt.bool((rt.at(v.tpl, v.k) ?? v.default))))({ ...v, k: a[0], default: a[1] ?? true }))
;v.headerNote = rt.fn.trim(rt.str((rt.at(v.tpl, "header") ?? "")))
;v.vatNumber = (rt.bool(v.show("show_vat_no", false)) ? (v.vatNumber ?? "") : "")
;v.issuerCap = "جهة الاستلام"
;v.hasOrdered = rt.fn.collect(rt.at(v.doc, "items")).contains(((...a) => ((v) => (rt.fn.filled((rt.at(v.i, "ordered") ?? null))))({ ...v, i: a[0] })))
env.out("\n")
;env.startSection("type", "سند استلام بضاعة")
;env.startSection("number", rt.at(v.doc, "number"))
env.out("\n")
;env.startSection("parties")
env.out("    ")
if (rt.bool(v.show("show_supplier"))) {
env.out("        ")
env.out(rt.str(env.make("documents.v1.partials.parties", { "parties": rt.at(v.doc, "parties") }, v).render()))
env.out("    ")
}
;env.stopSection()
env.out("\n")
;v.metaCells = rt.fn.array_merge([{ "label": "رقم السند", "value": rt.at(v.doc, "number") }], ((rt.bool(v.show("show_datetime")) && rt.bool(rt.fn.filled(rt.at(v.doc, "date")))) ? [{ "label": "تاريخ الاستلام", "value": rt.at(v.doc, "date") }] : []), (rt.at(v.doc, "meta") ?? []), ((rt.bool(v.show("show_branch")) && rt.bool(rt.fn.filled(rt.at(v.doc, "branch")))) ? [{ "label": "المخزن / الفرع", "value": rt.at(v.doc, "branch") }] : []), ((rt.bool(v.show("show_employee")) && rt.bool(rt.fn.filled(rt.at(v.doc, "employee")))) ? [{ "label": "المستلِم", "value": rt.at(v.doc, "employee") }] : []))
env.out("\n")
;env.startSection("figure")
env.out("    \n    ")
if (rt.bool(v.showPrices)) {
env.out("        ")
env.out(rt.str(env.make("documents.v1.partials.figure", { "label": "الإجمالي", "value": (rt.at(rt.fn.collect(rt.at(v.doc, "totals")).firstWhere("grand", true), "value") ?? ""), "status": (rt.at(v.doc, "status") ?? "") }, v).render()))
env.out("    ")
}
;env.stopSection()
env.out("\n")
;env.startSection("body")
env.out("    ")
env.out(rt.str(env.make("documents.v1.partials.items", { "items": rt.at(v.doc, "items"), "showPrices": v.showPrices, "showOrdered": v.hasOrdered, "itemsLabel": "الصنف" }, v).render()))
env.out("\n    \n    ")
env.out(rt.str(env.make("documents.v1.partials.totals", { "totals": (rt.bool(v.showPrices) ? rt.at(v.doc, "totals") : []) }, v).render()))
env.out("\n    ")
env.out(rt.str(env.make("documents.v1.partials.close", { "panels": [(rt.bool(v.show("show_notes")) ? { "cap": "ملاحظات الاستلام", "text": rt.at(v.doc, "notes") } : [])] }, v).render()))
env.out("\n    ")
if (rt.bool(v.show("show_signature"))) {
env.out("        <table class=\"sign sm\">\n            <tr>\n                <td class=\"space\" colspan=\"3\"></td>\n            </tr>\n            <tr>\n                <td class=\"box\">")
env.out(rt.e(rt.fn.__("توقيع المورّد / الناقل")))
env.out("</td>\n                <td class=\"gap\"></td>\n                <td class=\"box\">")
env.out(rt.e(rt.fn.__("توقيع المستلِم")))
env.out("</td>\n            </tr>\n        </table>\n    ")
}
;env.stopSection()
env.out("\n")
if ((rt.fn.trim(rt.str((rt.at(v.tpl, "footer") ?? ""))) !== "")) {
env.out("    ")
;env.startSection("foot")
env.out("        ")
;v.__currentLoopData = rt.fn.preg_split("/\\r\\n|\\r|\\n/", rt.at(v.tpl, "footer"))
;env.addLoop(v.__currentLoopData)
for (const [k, item] of rt.entries(v.__currentLoopData)) {
v.l = item
;env.incrementLoopIndices()
;v.loop = env.getLastLoop()
env.out("            <div>")
env.out(rt.e(v.l))
env.out("</div>\n        ")
}
;env.popLoop()
;v.loop = env.getLastLoop()
env.out("    ")
;env.stopSection()
}
env.out("\n")
env.out(rt.str(env.make("documents.v1.layout", v).render()))
},
  "documents.v1.layout": (env, rt, v) => {
env.out("\n")
;v.t = v.tokens
;v.rtl = rt.Paper.rtl()
;[v.titleFirst, v.titleSecond] = rt.Paper.pair(rt.fn.trim(rt.fn.strip_tags(env.yieldContent("type"))))
env.out(rt.str(env.make("documents.v1.partials.tokens", v).render()))
env.out("\n\n<div class=\"paper\">\n\n<div class=\"brandrule\"></div>\n\n")
env.out(rt.str(env.make("documents.v1.partials.cover", v).render()))
env.out("\n<table class=\"head\">\n    <tr>\n        \n        <td style=\"width:27%\">\n            \n            <table class=\"fields\">\n                <tr><td class=\"doctitle\">")
env.out(rt.e(v.titleFirst))
env.out("</td></tr>\n                <tr><td class=\"doctitle2 f-title\">")
env.out(rt.e(((v.titleSecond !== "") ? v.titleSecond : " ")))
env.out("</td></tr>\n            </table>\n\n            ")
env.out(rt.str(env.yieldContent("parties")))
env.out("        </td>\n        <td class=\"gap\" style=\"width:3%\"></td>\n\n        \n        <td style=\"width:40%\">\n            ")
env.out(rt.str(env.make("documents.v1.partials.meta", { "cells": (v.metaCells ?? []) }, v).render()))
env.out("        </td>\n        <td class=\"gap\" style=\"width:3%\"></td>\n\n        \n        <td style=\"width:27%\">\n            ")
env.out(rt.str(env.make("documents.v1.partials.identity", v).render()))
env.out("        </td>\n    </tr>\n</table>\n\n\n")
env.out(rt.str(env.yieldContent("figure")))
env.out("\n")
env.out(rt.str(env.yieldContent("body")))
env.out("\n\n<div class=\"pagespacer\"></div><!--abaad:close-->\n<div class=\"closezone\">\n\n")
env.out(rt.str(env.yieldPushContent("closezone")))
env.out("\n")
if (!!rt.bool(rt.fn.trim(env.yieldContent("foot")))) {
env.out("    <div class=\"foot\">")
env.out(rt.str(env.yieldContent("foot")))
env.out("</div>\n")
}
env.out("\n")
env.out(rt.str(env.make("documents.v1.partials.docfoot", v).render()))
env.out("\n</div>\n\n</div>\n")
},
  "documents.v1.partials.close": (env, rt, v) => {
env.out("\n")
;v.panels = rt.fn.array_values(rt.fn.array_filter((v.panels ?? []), ((...a) => ((v) => ((rt.bool(rt.fn.filled((rt.at(v.p, "text") ?? null))) || (rt.num(rt.fn.count(rt.fn.array_filter((rt.at(v.p, "rows") ?? [])))) > rt.num(0)))))({ ...v, p: a[0] }))))
;v.hasCode = ((((v.eInvoice ?? "") !== "") || ((v.paperUrl ?? "") !== "")) || ((v.googleReview ?? "") !== ""))
env.out("\n")
if (rt.bool(v.hasCode)) {
env.out("    ")
;env.startPush("closezone")
env.out("        ")
env.out(rt.str(env.make("documents.v1.partials.qr", { "compact": true, "align": (rt.bool(rt.Paper.rtl()) ? "right" : "left"), "size": (v.qrSize ?? 0.6) }, v).render()))
env.out("    ")
;env.stopPush()
}
env.out("\n")
if ((rt.num(rt.fn.count(v.panels)) > rt.num(0))) {
env.out("    <table class=\"stack\" style=\"margin-top:")
env.out(rt.e(rt.fn.round(12, 2)))
env.out("pt\">\n        ")
;v.__currentLoopData = v.panels
;env.addLoop(v.__currentLoopData)
for (const [k, item] of rt.entries(v.__currentLoopData)) {
v.panel = item
;env.incrementLoopIndices()
;v.loop = env.getLastLoop()
env.out("            ")
;[v.first, v.second] = rt.Paper.pair(rt.at(v.panel, "cap"))
env.out("            <tr><td class=\"cap lbl\">")
env.out(rt.e(v.first))
env.out("</td></tr>\n            ")
if ((v.second !== "")) {
env.out("                <tr><td class=\"cap lbl2\" dir=\"")
env.out(rt.e(rt.Paper.dirOf(v.second, "ltr")))
env.out("\">")
env.out(rt.e(v.second))
env.out("</td></tr>\n            ")
}
env.out("            <tr><td>\n                ")
if (rt.bool(rt.fn.filled((rt.at(v.panel, "text") ?? null)))) {
env.out("                    <div class=\"bidi\" dir=\"")
env.out(rt.e(rt.Paper.dirOf(rt.at(v.panel, "text"))))
env.out("\">")
env.out(rt.e(rt.at(v.panel, "text")))
env.out("</div>\n                ")
}
env.out("                ")
if ((rt.num(rt.fn.count(rt.fn.array_filter((rt.at(v.panel, "rows") ?? [])))) > rt.num(0))) {
env.out("                    <table style=\"width:100%; border-collapse:collapse\">\n                        ")
;v.__currentLoopData = rt.fn.array_filter(rt.at(v.panel, "rows"))
;env.addLoop(v.__currentLoopData)
for (const [k, item] of rt.entries(v.__currentLoopData)) {
v.row = item
;env.incrementLoopIndices()
;v.loop = env.getLastLoop()
env.out("                            <tr>\n                                <td class=\"lbl2\" style=\"width:30%; border:none; padding:1.5pt 0\">")
env.out(rt.e(rt.at(v.row, "label")))
env.out("</td>\n                                <td style=\"border:none; padding:1.5pt 0\">\n                                    ")
if (rt.bool((rt.at(v.row, "ltr") ?? false))) {
env.out("                                        <span class=\"ltr b\">")
env.out(rt.e(rt.at(v.row, "value")))
env.out("</span>\n                                    ")
} else {
env.out("                                        ")
env.out(rt.e(rt.at(v.row, "value")))
env.out("\n                                    ")
}
env.out("                                </td>\n                            </tr>\n                        ")
}
;env.popLoop()
;v.loop = env.getLastLoop()
env.out("                    </table>\n                ")
}
env.out("            </td></tr>\n        ")
}
;env.popLoop()
;v.loop = env.getLastLoop()
env.out("    </table>\n")
}
},
  "documents.v1.partials.cover": (env, rt, v) => {
env.out("\n")
;v.cover = (v.coverImage ?? null)
;v.hasCover = (rt.bool(rt.fn.is_string(v.cover)) && (v.cover !== ""))
;v.chose = ((rt.at(v.t, "primary") ?? "") !== "#111827")
env.out("\n")
if (rt.bool(v.hasCover)) {
env.out("    <div class=\"cover\" style=\"background-image: url('")
env.out(rt.e(v.cover))
env.out("'); background-size: cover; background-position: center;\">\n        \n        <div style=\"height:")
env.out(rt.e(rt.fn.round(108, 2)))
env.out("pt;\"></div>\n    </div>\n")
}
},
  "documents.v1.partials.docfoot": (env, rt, v) => {
env.out("\n")
;v.brand = rt.Paper.brand((v.business ?? null), (v.vatNumber ?? ""))
;v.name = rt.fn.trim(rt.str(rt.at(v.brand, "name")))
env.out("\n\n")
if ((v.name !== "")) {
env.out("    <div class=\"docfoot\">\n        <table class=\"docfoot\">\n            <tr><td>")
env.out(rt.e(v.name))
env.out("</td></tr>\n        </table>\n    </div>\n")
}
},
  "documents.v1.partials.fields": (env, rt, v) => {
env.out("\n")
;v.rows = rt.fn.array_values(rt.fn.array_filter((v.fields ?? []), ((...a) => ((v) => (rt.fn.filled((rt.at(v.f, "value") ?? null))))({ ...v, f: a[0] }))))
;v.end = ((v.align ?? "start") === "end")
env.out("\n")
if ((rt.num(rt.fn.count(v.rows)) > rt.num(0))) {
env.out("    <table class=\"fields")
env.out(rt.e((rt.bool(v.end) ? " fieldsend" : "")))
env.out("\">\n        ")
;v.__currentLoopData = v.rows
;env.addLoop(v.__currentLoopData)
for (const [k, item] of rt.entries(v.__currentLoopData)) {
v.field = item
;env.incrementLoopIndices()
;v.loop = env.getLastLoop()
env.out("            ")
;[v.first, v.second] = rt.Paper.pair(rt.at(v.field, "label"))
env.out("            <tr><td class=\"lbl\" dir=\"")
env.out(rt.e(rt.Paper.dirOf(v.first, "ltr")))
env.out("\">")
env.out(rt.e(v.first))
env.out("</td></tr>\n            ")
if ((v.second !== "")) {
env.out("                \n                <tr><td class=\"lbl2\" dir=\"")
env.out(rt.e(rt.Paper.dirOf(v.second, "ltr")))
env.out("\">")
env.out(rt.e(v.second))
env.out("</td></tr>\n            ")
}
env.out("            \n            <tr><td class=\"val")
env.out(rt.e((rt.bool(v.loop.last) ? "" : " f-end")))
env.out("\"\n                    dir=\"")
env.out(rt.e(rt.Paper.dirOf(rt.str(rt.at(v.field, "value")), "ltr")))
env.out("\">")
env.out(rt.e(rt.at(v.field, "value")))
env.out("</td></tr>\n        ")
}
;env.popLoop()
;v.loop = env.getLastLoop()
env.out("    </table>\n")
}
},
  "documents.v1.partials.figure": (env, rt, v) => {
env.out("\n")
;v.money = rt.fn.trim(rt.str((v.value ?? "")))
;(v.hit = rt.fn.preg_match("/[\\d][\\d.,]*/u", v.money))
;v.number = (rt.at(v.hit, 0) ?? v.money)
;v.currency = rt.fn.trim(rt.fn.str_replace(v.number, "", v.money))
;[v.first, v.second] = rt.Paper.pair((v.label ?? "الإجمالي"))
;v.stamp = rt.fn.trim(rt.str((v.status ?? "")))
env.out("\n")
if ((v.money !== "")) {
env.out("    <table class=\"fields fieldsend figwrap\">\n        <tr><td class=\"lbl\">")
env.out(rt.e(v.first))
env.out("</td></tr>\n        ")
if ((v.second !== "")) {
env.out("            <tr><td class=\"lbl2\" dir=\"")
env.out(rt.e(rt.Paper.dirOf(v.second, "ltr")))
env.out("\">")
env.out(rt.e(v.second))
env.out("</td></tr>\n        ")
}
env.out("        \n        <tr>\n            <td class=\"fig\">")
env.out(rt.e(v.number))
if ((v.currency !== "")) {
env.out(" <span class=\"fig-cur\">")
env.out(rt.e(v.currency))
env.out("</span>")
}
env.out("</td>\n        </tr>\n        \n        ")
if ((v.stamp !== "")) {
env.out("            <tr><td class=\"stamp\">")
env.out(rt.e(v.stamp))
env.out("</td></tr>\n        ")
}
env.out("    </table>\n")
}
},
  "documents.v1.partials.identity": (env, rt, v) => {
env.out("\n")
;v.brand = rt.Paper.brand((v.business ?? null), (v.vatNumber ?? ""))
;v.vat = rt.fn.trim(rt.str((v.vatNumber ?? "")))
;v.cr = rt.fn.trim(rt.str((v.crNumber ?? "")))
;v.proof = [{ "label": "الرقم الضريبي", "value": v.vat }, { "label": "السجل التجاري", "value": v.cr }]
env.out("\n\n")
if ((rt.bool((rt.at(v.tpl, "show_logo") ?? true)) && rt.bool(rt.at(v.brand, "logo")))) {
env.out("    <img src=\"")
env.out(rt.e(rt.at(v.brand, "logo")))
env.out("\"\n         style=\"max-height:")
env.out(rt.e(rt.fn.round(40, 2)))
env.out("pt; margin-bottom:8pt;\"\n         alt=\"\">\n")
}
env.out("\n<table class=\"fields fieldsend\">\n    \n    ")
if ((rt.fn.trim(rt.str((v.issuerCap ?? ""))) !== "")) {
env.out("        ")
;[v.issuerFirst, v.issuerSecond] = rt.Paper.pair(v.issuerCap)
env.out("        <tr><td class=\"lbl\">")
env.out(rt.e(v.issuerFirst))
env.out("</td></tr>\n        ")
if ((v.issuerSecond !== "")) {
env.out("            <tr><td class=\"lbl2\" dir=\"")
env.out(rt.e(rt.Paper.dirOf(v.issuerSecond, "ltr")))
env.out("\">")
env.out(rt.e(v.issuerSecond))
env.out("</td></tr>\n        ")
}
env.out("    ")
}
env.out("\n    <tr><td class=\"shop\">")
env.out(rt.e(rt.at(v.brand, "name")))
env.out("</td></tr>\n\n    ")
if ((rt.at(v.brand, "sub") !== "")) {
env.out("        <tr><td class=\"lbl2\">")
env.out(rt.e(rt.at(v.brand, "sub")))
env.out("</td></tr>\n    ")
}
env.out("\n    ")
if ((rt.fn.trim(rt.str((v.headerNote ?? ""))) !== "")) {
env.out("        <tr><td class=\"lbl2\">")
env.out(rt.e(v.headerNote))
env.out("</td></tr>\n    ")
}
env.out("\n    ")
;v.__currentLoopData = rt.at(v.brand, "contact")
;env.addLoop(v.__currentLoopData)
for (const [k, item] of rt.entries(v.__currentLoopData)) {
v.line = item
;env.incrementLoopIndices()
;v.loop = env.getLastLoop()
env.out("        <tr><td class=\"val")
env.out(rt.e((rt.bool(v.loop.last) ? " f-end" : "")))
env.out("\"\n                dir=\"")
env.out(rt.e(rt.Paper.dirOf(v.line, "ltr")))
env.out("\">")
env.out(rt.e(v.line))
env.out("</td></tr>\n    ")
}
;env.popLoop()
;v.loop = env.getLastLoop()
env.out("</table>\n\n")
env.out(rt.str(env.make("documents.v1.partials.fields", { "align": "end", "fields": v.proof }, v).render()))
},
  "documents.v1.partials.items": (env, rt, v) => {
env.out("\n")
;v.items = (v.items ?? [])
;v.prices = rt.bool((v.showPrices ?? true))
;v.ordered = rt.bool((v.showOrdered ?? false))
;v.cols = (rt.num((rt.num(2) + rt.num((rt.bool(v.ordered) ? 1 : 0)))) + rt.num((rt.bool(v.prices) ? 2 : 0)))
;v.head = ((...a) => ((v) => {
;[v.a, v.b] = rt.Paper.pair(v.key)
return ((("<span class=\"lbl\">" + rt.e(v.a)) + "</span>") + rt.str(((v.b !== "") ? (("<br><span class=\"lbl2\">" + rt.e(v.b)) + "</span>") : "")))
})({ ...v, key: a[0] }))
env.out("\n<table class=\"items\">\n    <thead>\n        <tr>\n            <th>")
env.out(rt.str(v.head((v.itemsLabel ?? "البيان"))))
env.out("</th>\n            ")
if (rt.bool(v.ordered)) {
env.out("                <th style=\"width:14%\" class=\"num\">")
env.out(rt.str(v.head("المطلوبة")))
env.out("</th>\n                <th style=\"width:14%\" class=\"num\">")
env.out(rt.str(v.head("المستلمة")))
env.out("</th>\n            ")
} else {
env.out("                \n                <th style=\"width:")
env.out(rt.e((rt.bool(v.prices) ? 16 : 26)))
env.out("%\" class=\"num\">")
env.out(rt.str(v.head((v.qtyLabel ?? "الكمية"))))
env.out("</th>\n            ")
}
env.out("            ")
if (rt.bool(v.prices)) {
env.out("                <th style=\"width:18%\" class=\"amt\">")
env.out(rt.str(v.head((v.unitLabel ?? "السعر"))))
env.out("</th>\n                <th style=\"width:24%\" class=\"amt\">")
env.out(rt.str(v.head((v.totalLabel ?? "المبلغ"))))
env.out("</th>\n            ")
}
env.out("        </tr>\n    </thead>\n    <tbody>\n        ")
;v.__empty_1 = true
;v.__currentLoopData = v.items
;env.addLoop(v.__currentLoopData)
for (const [k, item] of rt.entries(v.__currentLoopData)) {
v.item = item
;env.incrementLoopIndices()
;v.loop = env.getLastLoop()
;v.__empty_1 = false
env.out("            <tr>\n                \n                <td class=\"bidi item\" dir=\"")
env.out(rt.e(rt.Paper.dirOf(rt.at(v.item, "name"))))
env.out("\">\n                    ")
env.out(rt.e(rt.at(v.item, "name")))
env.out("\n                    ")
if (rt.bool(rt.fn.filled((rt.at(v.item, "note") ?? null)))) {
env.out("                        \n                        ")
if (rt.bool(rt.fn.filled((rt.at(v.item, "note_cap") ?? null)))) {
env.out("                            <div class=\"lbl2\">")
env.out(rt.e(rt.fn.__(rt.at(v.item, "note_cap"))))
env.out(": <span class=\"bidi\" dir=\"")
env.out(rt.e(rt.Paper.dirOf(rt.at(v.item, "note"))))
env.out("\">")
env.out(rt.e(rt.at(v.item, "note")))
env.out("</span></div>\n                        ")
} else {
env.out("                            <div dir=\"")
env.out(rt.e(rt.Paper.dirOf(rt.at(v.item, "note"))))
env.out("\" class=\"bidi lbl2\">")
env.out(rt.e(rt.at(v.item, "note")))
env.out("</div>\n                        ")
}
env.out("                    ")
}
env.out("                    \n                    ")
;v.__currentLoopData = (rt.at(v.item, "custom") ?? [])
;env.addLoop(v.__currentLoopData)
for (const [k, item] of rt.entries(v.__currentLoopData)) {
v.line = item
;env.incrementLoopIndices()
;v.loop = env.getLastLoop()
env.out("                        \n                        <div dir=\"")
env.out(rt.e(rt.Paper.dirOf(((rt.str(rt.at(v.line, "label")) + " ") + rt.str(rt.at(v.line, "value"))))))
env.out("\" class=\"bidi lbl2\">")
env.out(rt.e(rt.at(v.line, "label")))
env.out(": ")
env.out(rt.e(rt.at(v.line, "value")))
env.out("</div>\n                    ")
}
;env.popLoop()
;v.loop = env.getLastLoop()
env.out("                    ")
;v.extras = (rt.at(v.item, "addons") ?? null)
env.out("                    \n                    ")
if (((rt.at(v.extras, "mode") ?? null) === "included")) {
env.out("                        ")
;v.__currentLoopData = rt.at(v.extras, "rows")
;env.addLoop(v.__currentLoopData)
for (const [k, item] of rt.entries(v.__currentLoopData)) {
v.addon = item
;env.incrementLoopIndices()
;v.loop = env.getLastLoop()
env.out("                            <div class=\"bidi detail\" data-addon=\"included\" dir=\"")
env.out(rt.e(rt.Paper.dirOf(rt.at(v.addon, "name"))))
env.out("\">+ ")
env.out(rt.e(rt.at(v.addon, "name")))
env.out(" × <span dir=\"ltr\">")
env.out(rt.e(rt.at(v.addon, "qty")))
env.out("</span> — ")
env.out(rt.e(rt.fn.__("ضمن السعر")))
env.out("</div>\n                        ")
}
;env.popLoop()
;v.loop = env.getLastLoop()
env.out("                    ")
}
env.out("                </td>\n                ")
if (rt.bool(v.ordered)) {
env.out("                    <td class=\"num lbl2\">")
env.out(rt.e((rt.at(v.item, "ordered") ?? "—")))
env.out("</td>\n                ")
}
env.out("                <td class=\"num\">")
env.out(rt.e(rt.at(v.item, "qty")))
env.out("</td>\n                ")
if (rt.bool(v.prices)) {
env.out("                    \n                    <td class=\"amt\"><span dir=\"ltr\">")
env.out(rt.e((rt.at(v.item, "unit") ?? "—")))
env.out("</span></td>\n                    <td class=\"amt\"><span dir=\"ltr\">")
env.out(rt.e((rt.at(v.item, "total") ?? "—")))
env.out("</span></td>\n                ")
}
env.out("            </tr>\n            ")
if (((rt.at(v.extras, "mode") ?? null) === "priced")) {
env.out("                ")
;v.__currentLoopData = rt.at(v.extras, "rows")
;env.addLoop(v.__currentLoopData)
for (const [k, item] of rt.entries(v.__currentLoopData)) {
v.addon = item
;env.incrementLoopIndices()
;v.loop = env.getLastLoop()
env.out("                    <tr class=\"sub\" data-addon=\"priced\">\n                        <td class=\"bidi item\" dir=\"")
env.out(rt.e(rt.Paper.dirOf(rt.at(v.addon, "name"))))
env.out("\">+ ")
env.out(rt.e(rt.at(v.addon, "name")))
env.out("</td>\n                        ")
if (rt.bool(v.ordered)) {
env.out("                            <td class=\"num lbl2\"></td>\n                        ")
}
env.out("                        <td class=\"num\">")
env.out(rt.e(rt.at(v.addon, "qty")))
env.out("</td>\n                        ")
if (rt.bool(v.prices)) {
env.out("                            <td class=\"amt\"><span dir=\"ltr\">")
env.out(rt.e(rt.at(v.addon, "unit")))
env.out("</span></td>\n                            <td class=\"amt\"><span dir=\"ltr\">")
env.out(rt.e(rt.at(v.addon, "total")))
env.out("</span></td>\n                        ")
}
env.out("                    </tr>\n                ")
}
;env.popLoop()
;v.loop = env.getLastLoop()
env.out("            ")
} else if (((rt.at(v.extras, "mode") ?? null) === "bundled")) {
env.out("                \n                <tr class=\"sub\" data-addon=\"bundled\">\n                    <td class=\"bidi item\" dir=\"")
env.out(rt.e(rt.Paper.dirOf(rt.at(v.extras, "names"))))
env.out("\">+ ")
env.out(rt.e(rt.fn.__("إضافات")))
env.out(": ")
env.out(rt.e(rt.at(v.extras, "names")))
env.out("</td>\n                    ")
if (rt.bool(v.ordered)) {
env.out("                        <td class=\"num lbl2\"></td>\n                    ")
}
env.out("                    <td class=\"num\"></td>\n                    ")
if (rt.bool(v.prices)) {
env.out("                        <td class=\"amt\"></td>\n                        <td class=\"amt\"><span dir=\"ltr\">")
env.out(rt.e(rt.at(v.extras, "total")))
env.out("</span></td>\n                    ")
}
env.out("                </tr>\n            ")
}
env.out("        ")
}
;env.popLoop()
;v.loop = env.getLastLoop()
if (rt.bool(v.__empty_1)) {
env.out("            <tr><td class=\"empty\" colspan=\"")
env.out(rt.e(v.cols))
env.out("\">")
env.out(rt.e(rt.fn.__("لا أصناف على هذا المستند")))
env.out("</td></tr>\n        ")
}
env.out("    </tbody>\n</table>\n\n\n")
if ((rt.bool((rt.at(v.tpl, "show_items_count") ?? false)) && (rt.num(rt.fn.count(v.items)) > rt.num(0)))) {
env.out("    <div class=\"muted xs\" style=\"margin-top:4pt\">\n        ")
env.out(rt.e(rt.fn.__("عدد الأصناف")))
env.out(": <span dir=\"ltr\">")
env.out(rt.e(rt.fn.count(v.items)))
env.out("</span>\n    </div>\n")
}
},
  "documents.v1.partials.meta": (env, rt, v) => {
env.out("\n")
;v.cells = rt.fn.array_values((v.cells ?? []))
;v.split = (rt.num(rt.fn.count(v.cells)) > rt.num(4))
;v.half = rt.int(rt.fn.ceil((rt.num(rt.fn.count(v.cells)) / rt.num(2))))
env.out("\n")
if (rt.bool(v.split)) {
env.out("    \n    <table class=\"metasplit\">\n        <tr>\n            <td>")
env.out(rt.str(env.make("documents.v1.partials.fields", { "fields": rt.fn.array_slice(v.cells, 0, v.half) }, v).render()))
env.out("</td>\n            <td class=\"gap\"></td>\n            <td>")
env.out(rt.str(env.make("documents.v1.partials.fields", { "fields": rt.fn.array_slice(v.cells, v.half) }, v).render()))
env.out("</td>\n        </tr>\n    </table>\n")
} else {
env.out("    ")
env.out(rt.str(env.make("documents.v1.partials.fields", { "fields": v.cells }, v).render()))
}
},
  "documents.v1.partials.parties": (env, rt, v) => {
env.out("\n")
;v.shown = rt.fn.array_values(rt.fn.array_filter((v.parties ?? []), ((...a) => ((v) => ((rt.num(rt.fn.count(rt.fn.array_filter((rt.at(v.p, "lines") ?? [])))) > rt.num(0))))({ ...v, p: a[0] }))))
env.out("\n")
;v.__currentLoopData = v.shown
;env.addLoop(v.__currentLoopData)
for (const [k, item] of rt.entries(v.__currentLoopData)) {
v.party = item
;env.incrementLoopIndices()
;v.loop = env.getLastLoop()
env.out("    ")
;[v.first, v.second] = rt.Paper.pair(rt.at(v.party, "cap"))
env.out("    <table class=\"fields\">\n        <tr><td class=\"lbl\" dir=\"")
env.out(rt.e(rt.Paper.dirOf(v.first, "ltr")))
env.out("\">")
env.out(rt.e(v.first))
env.out("</td></tr>\n        ")
if ((v.second !== "")) {
env.out("            <tr><td class=\"lbl2\" dir=\"")
env.out(rt.e(rt.Paper.dirOf(v.second, "ltr")))
env.out("\">")
env.out(rt.e(v.second))
env.out("</td></tr>\n        ")
}
env.out("        ")
;v.__currentLoopData = rt.fn.array_values(rt.fn.array_filter(rt.at(v.party, "lines")))
;env.addLoop(v.__currentLoopData)
for (const [k, item] of rt.entries(v.__currentLoopData)) {
v.n = k; v.line = item
;env.incrementLoopIndices()
;v.loop = env.getLastLoop()
env.out("            \n            <tr><td class=\"")
env.out(rt.e(((v.n === 0) ? "val b" : "val lbl2")))
env.out(rt.e((rt.bool(v.loop.last) ? " f-end" : "")))
env.out("\"\n                    dir=\"")
env.out(rt.e(rt.Paper.dirOf(v.line, "ltr")))
env.out("\">")
env.out(rt.e(v.line))
env.out("</td></tr>\n        ")
}
;env.popLoop()
;v.loop = env.getLastLoop()
env.out("    </table>\n")
}
;env.popLoop()
;v.loop = env.getLastLoop()
},
  "documents.v1.partials.qr": (env, rt, v) => {
env.out("\n")
;v.codes = rt.fn.array_values(rt.fn.array_filter([(((v.eInvoice ?? "") !== "") ? { "code": v.eInvoice, "cap": rt.fn.__("رمز الفوترة الإلكترونية") } : null), (((v.paperUrl ?? "") !== "") ? { "code": v.paperUrl, "cap": (rt.bool((v.verify ?? false)) ? rt.fn.__("امسح للتحقق من المستند") : rt.fn.__("امسح لعرض الفاتورة")) } : null), (((v.googleReview ?? "") !== "") ? { "code": v.googleReview, "cap": rt.fn.__("امسح الرمز لتقييمنا على Google") } : null)]))
;v.size = (v.size ?? 0.9)
;v.align = (v.align ?? "center")
env.out("\n")
if ((rt.num(rt.fn.count(v.codes)) > rt.num(0))) {
env.out("    ")
if (rt.bool((v.compact ?? false))) {
env.out("        <div class=\"qr-block\">\n            ")
;v.__currentLoopData = v.codes
;env.addLoop(v.__currentLoopData)
for (const [k, item] of rt.entries(v.__currentLoopData)) {
v.q = item
;env.incrementLoopIndices()
;v.loop = env.getLastLoop()
env.out("                <div style=\"text-align:")
env.out(rt.e(v.align))
env.out("; margin-bottom:3pt;\">\n                    <barcode code=\"")
env.out(rt.e(rt.at(v.q, "code")))
env.out("\" type=\"QR\" size=\"")
env.out(rt.e(v.size))
env.out("\" error=\"M\" />\n                    <div class=\"qr-cap\">")
env.out(rt.e(rt.at(v.q, "cap")))
env.out("</div>\n                </div>\n            ")
}
;env.popLoop()
;v.loop = env.getLastLoop()
env.out("        </div>\n    ")
} else {
env.out("        <table class=\"qr-block\" style=\"width:100%;\">\n            <tr>\n                ")
;v.__currentLoopData = v.codes
;env.addLoop(v.__currentLoopData)
for (const [k, item] of rt.entries(v.__currentLoopData)) {
v.q = item
;env.incrementLoopIndices()
;v.loop = env.getLastLoop()
env.out("                    <td style=\"width:")
env.out(rt.e(rt.int((rt.num(100) / rt.num(rt.fn.count(v.codes))))))
env.out("%; text-align:center; border:none; padding:0 4pt;\">\n                        <barcode code=\"")
env.out(rt.e(rt.at(v.q, "code")))
env.out("\" type=\"QR\" size=\"")
env.out(rt.e(v.size))
env.out("\" error=\"M\" />\n                        <div class=\"qr-cap\">")
env.out(rt.e(rt.at(v.q, "cap")))
env.out("</div>\n                    </td>\n                ")
}
;env.popLoop()
;v.loop = env.getLastLoop()
env.out("            </tr>\n        </table>\n    ")
}
}
},
  "documents.v1.partials.tokens": (env, rt, v) => {
env.out("\n")
;v.t = v.tokens
;v.size = rt.PaperSize.of((v.paper ?? "A4"))
;v.scale = rt.num((rt.at(v.t, "scale") ?? 1))
;v.s = ((...a) => ((v) => ((rt.str(rt.fn.round((rt.num(v.size) * rt.num(v.scale)), 2)) + "pt")))({ ...v, size: a[0] }))
;v.fx = ((...a) => ((v) => ((rt.str(rt.fn.round(v.size, 2)) + "pt")))({ ...v, size: a[0] }))
;v.hair = ((rt.str(v.fx(0.74)) + " solid ") + rt.str(rt.at(v.t, "rule")))
;v.rtl = rt.Paper.rtl()
;v.start = (rt.bool(v.rtl) ? "right" : "left")
;v.end = (rt.bool(v.rtl) ? "left" : "right")
env.out("<style>\n    :root {\n")
env.out(rt.str(rt.Theme.css(v.t)))
env.out("\n    }\n\n")
env.out(rt.str(rt.PaperSize.css(v.size)))
env.out("\n\n    /*\n        و`border-box` على كلّ شيء — لا على الصندوق وحده.\n\n        بلا ذلك يُضاف الحشوُ إلى العرض المصرَّح به: عمودٌ عرضُه ٢٠٪ وحشوُه\n        ٧pt يخرج أعرضَ من خُمس الورقة، فتتجاوز الأعمدةُ مجتمعةً حدَّها\n        ويُقلّص المحرّكُ الجدولَ ليُلائمه — وهو تصغيرٌ لا يطلبه أحد.\n    */\n")
env.out(rt.str(env.make("documents.v1.partials.webfont", v).render()))
env.out("    \n    * { font-family: ibmplexsansarabic, 'IBM Plex Sans Arabic', sans-serif; box-sizing: border-box; }\n\n    body {\n        /* ولا هامشَ افتراضيًّا من المتصفّح: ٨ بكسل تُزيح الورقة عن حدّها */\n        margin: 0;\n        padding: 0;\n        direction: ")
env.out(rt.e((rt.bool(v.rtl) ? "rtl" : "ltr")))
env.out(";\n        text-align: ")
env.out(rt.e(v.start))
env.out(";\n        color: var(--document-text); color: ")
env.out(rt.e(rt.at(v.t, "text")))
env.out(";\n        background: var(--document-background); background: ")
env.out(rt.e(rt.at(v.t, "background")))
env.out(";\n        font-size: ")
env.out(rt.e(v.s(12)))
env.out(";\n        line-height: 1.5;\n    }\n\n    /* ————————————————— النصّ ————————————————— */\n\n    .muted { color: var(--document-muted); color: ")
env.out(rt.e(rt.at(v.t, "muted")))
env.out("; }\n    .faint { color: var(--document-faint); color: ")
env.out(rt.e(rt.at(v.t, "faint")))
env.out("; }\n    .brandink { color: var(--document-primary-ink); color: ")
env.out(rt.e(rt.at(v.t, "primary_ink")))
env.out("; }\n    .xs { font-size: ")
env.out(rt.e(v.s(10)))
env.out("; }\n    .sm { font-size: ")
env.out(rt.e(v.s(11)))
env.out("; }\n    .md { font-size: ")
env.out(rt.e(v.s(13)))
env.out("; }\n    .lg { font-size: ")
env.out(rt.e(v.s(18)))
env.out("; }\n    .b  { font-weight: bold; }\n    .c  { text-align: center; }\n\n    /*\n        ═══ سطرا التسمية: العربيّةُ فوق والإنجليزيّةُ تحتها ═══\n\n        هذا هو العنصرُ الأصغرُ في الورقة كلِّها، ومنه تُبنى الترويسةُ\n        وحقولُ المستند ورؤوسُ الجدول والمجاميع. ثلاثةُ أسطر:\n\n            .lbl   التسميةُ بلغة الورقة — داكنةٌ ثقيلة\n            .lbl2  التسميةُ باللغة الأخرى — أفتحُ وأخفّ\n            .val   القيمة — داكنةٌ خفيفة\n\n        والوزنُ هو ما يفصلها: لو تساوى السطران لقُرئت الورقةُ ضِعفَ ما\n        فيها. انظر `Paper::pair` — هي التي تأتي بالسطرين من جدول الترجمة\n        نفسِه الذي تقرؤه الشاشة.\n    */\n    .lbl  { font-weight: bold; color: var(--document-text); color: ")
env.out(rt.e(rt.at(v.t, "text")))
env.out("; }\n    .lbl2 { color: var(--document-second); color: ")
env.out(rt.e(rt.at(v.t, "second")))
env.out("; }\n    .val  { color: var(--document-text); color: ")
env.out(rt.e(rt.at(v.t, "text")))
env.out("; }\n\n    /*\n        المبالغُ إلى الطرف المقابل دائمًا، ولا تنكسر.\n\n        مبلغٌ ومعه رمزُ العملة كان يُقسَم سطرين في عمودٍ ضيّق فيُقرأ رقمين.\n        و`direction: ltr` لأنّ الرقم يُقرأ من اليسار في اللغتين معًا.\n    */\n    .amt { text-align: ")
env.out(rt.e(v.end))
env.out("; white-space: nowrap; direction: ltr; }\n    .num { text-align: center; direction: ltr; }\n\n    /*\n        وكلُّ ما يُقرأ من اليسار داخل سطرٍ عربيّ يُعزَل.\n\n        رقمُ فاتورةٍ أو آيبانٌ أو بريدٌ داخل نصٍّ عربيّ يتبع اتّجاهَ السطر لا\n        اتّجاهَ نفسِه، فينقلب طرفاه. و`unicode-bidi: isolate` تفصله عمّا حوله\n        فيُقرأ كما كُتب.\n    */\n    .ltr { direction: ltr; unicode-bidi: isolate; display: inline-block; }\n\n    \n    .bidi { text-align: ")
env.out(rt.e(v.start))
env.out("; }\n\n    /* ————————————————— أعلى الورقة ————————————————— */\n\n    .cover {\n        width: 100%;\n        height: ")
env.out(rt.e(v.fx(108)))
env.out(";\n        overflow: hidden;\n        margin-bottom: ")
env.out(rt.e(v.fx(16)))
env.out(";\n    }\n\n    /*\n        وخيطٌ واحدٌ بلون التاجر أعلى الورقة — وهو كلُّ ما يناله اللون.\n\n        ═══ ولمَ خيطٌ لا شريط ═══\n\n        المرجعُ المعتمد لا لونَ فيه إلّا في الشعار: الورقةُ بيضاء والحبرُ\n        كحليٌّ والخطوطُ رماديّة. وهو الصواب — «White يجب أن يبقى اللون\n        المسيطر». لكنّ تاجرًا لم يرفع شعارًا تخرج ورقتُه بلا أثرٍ منه\n        البتّة، وهويّةُ التاجر إعدادٌ قائمٌ في النظام لا يُلغى.\n\n        فخيطٌ بسُمك نقطةٍ واحدة أعلى الورقة: يقول «هذه ورقةُ فلان» بحبرٍ\n        لا يكاد يُذكر، ولا ينازع شيئًا. وهو «subtle line» في المواصفة —\n        ولا يقع لونُ التاجر في غيره على هذه الورقة.\n    */\n    .brandrule {\n        width: 100%;\n        height: ")
env.out(rt.e(v.fx(1)))
env.out(";\n        background: var(--document-primary); background: ")
env.out(rt.e(rt.at(v.t, "primary")))
env.out(";\n        /* والفراغُ تحته هو فراغُ الأقسام نفسُه — رقمٌ واحدٌ يحكم إيقاعَ الورقة */\n        margin-bottom: ")
env.out(rt.e(v.fx(15)))
env.out(";\n        font-size: 0;\n        line-height: 0;\n    }\n\n    /*\n        ═══ ترويسةٌ بثلاثة أعمدة ═══\n\n        من جهة البداية: عنوانُ المستند ثمّ الطرفُ الآخر — وهو أوّلُ ما\n        تقع عليه العين. وفي الوسط: حقولُ المستند. وفي الطرف المقابل:\n        الشعارُ وهويّةُ المُصدِر.\n\n        وهو ترتيبُ المرجع حرفًا بحرف، وله سببٌ يُقرأ: من يفتح الورقة يسأل\n        «ما هي؟» ثمّ «لمن؟» ثمّ «بأيّ رقمٍ وتاريخ؟» — وأخيرًا «ممّن؟».\n        والهويّةُ في الطرف المقابل مع الشعار حيث تعوّدت العينُ أن تجدها.\n    */\n    table.head { width: 100%; table-layout: fixed; border-collapse: collapse; }\n    table.head td { vertical-align: top; border: none; padding: 0; }\n    table.head td.gap { padding: 0; font-size: 0; line-height: 0; }\n\n    /*\n        وعنوانُ المستند سطران بمقاسٍ واحد ووزنين.\n\n        `فاتورة ضريبية` داكنةٌ ثقيلة، و`Tax Invoice` تحتها بالمقاس نفسِه\n        وبحبرٍ أفتحَ ووزنٍ عاديّ. فيُقرأ الأوّلُ عنوانًا والثاني ترجمةً —\n        بلا أن يصغر أحدُهما فيبدو حاشية.\n    */\n    .doctitle {\n        font-size: ")
env.out(rt.e(v.s(28.8)))
env.out(";\n        font-weight: bold;\n        line-height: 1.35;\n        color: var(--document-text); color: ")
env.out(rt.e(rt.at(v.t, "text")))
env.out(";\n    }\n    .doctitle2 {\n        font-size: ")
env.out(rt.e(v.s(28.8)))
env.out(";\n        font-weight: normal;\n        line-height: 1.35;\n        color: var(--document-second); color: ")
env.out(rt.e(rt.at(v.t, "second")))
env.out(";\n    }\n\n    /*\n        ═══ واسمُ المتجر أكبرُ من جسد الورقة ═══\n\n        في المرجع تُثبّت هويّةَ المُصدِر صورتُه: شعارٌ بارتفاعٍ يقارب ثلاثةَ\n        أضعاف سطرِ النصّ، والاسمُ تحته. وتاجرٌ لم يرفع شعارًا — وهم أكثرُ\n        مستعملي النظام — تبقى هويّتُه سطرًا بمقاس بقيّة السطور، فتُقرأ\n        الورقةُ بلا صاحب.\n\n        فيأخذ الاسمُ درجةً واحدةً فوق الجسد. لا صندوقَ حوله ولا أرضيّةَ\n        ولا لون — مقاسُه وحدَه يقول إنّه اسمُ من أصدر الورقة.\n    */\n    .shop {\n        font-size: ")
env.out(rt.e(v.s(14)))
env.out(";\n        font-weight: bold;\n        line-height: 1.3;\n    }\n\n    /*\n        ═══ رصُّ الحقول: صفٌّ لكلّ سطر ═══\n\n        قِيس في الـPDF: **mpdf يُسقط هوامشَ كتل الـ`div` وحشوَها داخل خليّة\n        جدول**، فتتراكم أسطرُ الحقل بلا فراغٍ بينها ويركب بعضُها على بعض.\n        وحشوُ خليّة الجدول يُحترم كاملًا. فما لا يُضبط بكتلةٍ يُضبط بصفّ.\n\n        والخطوتان مقيستان من المرجع: ١٣٫٤ نقطة بين سطرَي الحقل الواحد،\n        و٢٠٫٧ بين حقلٍ وآخر. والفرقُ بينهما هو ما يجعل الحقولَ تُقرأ\n        مجموعات.\n    */\n    table.fields { width: 100%; border-collapse: collapse; }\n    table.fields td {\n        border: none;\n        padding: 0;\n        line-height: ")
env.out(rt.e(rt.fn.round((rt.num(14.6) / rt.num(12)), 3)))
env.out(";\n        text-align: ")
env.out(rt.e(v.start))
env.out(";\n    }\n    /* والفراغُ بين الحقول حشوٌ أسفلَ القيمة — لا هامشٌ يسقط */\n    table.fields td.f-end { padding-bottom: ")
env.out(rt.e(v.fx((rt.num(21.6) - rt.num(14.6)))))
env.out("; }\n    table.fields tr:last-child td { padding-bottom: 0; }\n    \n    table.fieldsend td { text-align: ")
env.out(rt.e(v.end))
env.out("; }\n\n    /*\n        ═══ وحقولُ المستند عمودان حين تكثر ═══\n\n        `table-layout: fixed` شرطٌ لا زينة: جدولٌ بعرض ١٠٠٪ داخل خليّةٍ\n        ضيّقةٍ يُفسد حسابَ العرض الأدنى عند mpdf فيخرج العمودان متداخلين —\n        وهي القاعدةُ نفسُها التي تحكم `table.head`.\n    */\n    table.metasplit { width: 100%; table-layout: fixed; border-collapse: collapse; }\n    table.metasplit td { border: none; padding: 0; vertical-align: top; }\n    table.metasplit td.gap { width: ")
env.out(rt.e(v.fx(14)))
env.out("; padding: 0; font-size: 0; line-height: 0; }\n\n    /* وفراغٌ تحت عنوان المستند يفصله عن الطرف الذي يليه */\n    table.fields td.f-title { padding-bottom: ")
env.out(rt.e(v.fx(18)))
env.out("; }\n\n    /*\n        ═══ الرقمُ الأهمّ على الورقة ═══\n\n        في المرجع: «الرصيد المستحق / Total due» ثمّ الرقمُ بمقاس العنوان\n        نفسِه. لا صندوقَ حوله ولا أرضيّةَ ولا لون — مقاسُه وحدَه يجعله\n        أوّلَ ما تقع عليه العين بعد عنوان المستند.\n\n        وهو ما يُبحث عنه أوّلًا في كلّ ورقةٍ ماليّة: كم؟ فيُعطى ما يستحقّ\n        من الوزن، ويُترك حوله بياضٌ يُظهره. والعملةُ بجانبه بمقاسٍ أصغر:\n        الرقمُ هو الخبر، والعملةُ وحدةُ قياسه.\n    */\n    /* وفراغُه حولَه هامشٌ: كتلةٌ في مجرى الورقة، والهوامشُ هنا تُحترم */\n    table.figwrap { margin-top: ")
env.out(rt.e(v.fx(13)))
env.out("; margin-bottom: ")
env.out(rt.e(v.fx(11)))
env.out("; page-break-inside: avoid; }\n    .fig {\n        font-size: ")
env.out(rt.e(v.s(28.8)))
env.out(";\n        font-weight: bold;\n        line-height: 1.25;\n        direction: ltr;\n        color: var(--document-text); color: ")
env.out(rt.e(rt.at(v.t, "text")))
env.out(";\n    }\n    .fig-cur {\n        font-size: ")
env.out(rt.e(v.s(14)))
env.out(";\n        font-weight: normal;\n        color: var(--document-second); color: ")
env.out(rt.e(rt.at(v.t, "second")))
env.out(";\n    }\n\n    /*\n        وحالُ المستند سطرٌ هادئ، لا خَتمٌ مؤطَّر.\n\n        المواصفة: «والحالة تظهر بشكل منفصل وبسيط». وإطارٌ حول كلمةٍ في\n        ورقةٍ نُزعت عنها الأطرُ كلُّها يعود صندوقًا خامسًا. فتُكتب الحالُ\n        سطرًا تحت الرقم بحبر التاجر — وهو «small status detail» الذي\n        تسمح به المواصفةُ للون.\n\n        ولا تُطبع حالٌ ليست في النموذج: خانةٌ خاويةٌ تُقرأ حقلًا نُسي.\n    */\n    .stamp {\n        font-size: ")
env.out(rt.e(v.s(11)))
env.out(";\n        font-weight: bold;\n        letter-spacing: 0.06em;\n        color: var(--document-primary-ink); color: ")
env.out(rt.e(rt.at(v.t, "primary_ink")))
env.out(";\n    }\n\n    /* ————————————————— جدول الأصناف ————————————————— */\n\n    /*\n        ═══ جدولٌ بخطّين اثنين: تحت الرأس، وتحت كلّ صفّ ═══\n\n        لا أرضيّةَ للرأس ولا لونَ ولا حدودَ رأسيّةً ولا تناوبَ صفوف. وهذا\n        هو المرجعُ حرفيًّا، وهو ما تعنيه المواصفةُ بـ«ممنوع spreadsheet\n        appearance»: الجدولُ ليس شبكةً تُملأ، إنّما أسطرٌ تُقرأ.\n\n        ورأسُه سطران — تسميةٌ بلغة الورقة وأخرى تحتها — بالمقاس نفسِه الذي\n        تُكتب به الصفوف. يفصله عنها الوزنُ والخطُّ أسفله، لا صبغٌ ولا مقاس.\n\n        وارتفاعُ الصفّ ٢١٫٥ نقطة مقيسًا: يكفي ليتنفّس السطرُ ولا يجعل\n        عشرةَ أصنافٍ تمتدّ صفحتين.\n    */\n    table.items { width: 100%; border-collapse: collapse; margin-bottom: ")
env.out(rt.e(v.fx(8)))
env.out("; }\n    table.items th {\n        text-align: ")
env.out(rt.e(v.start))
env.out(";\n        vertical-align: bottom;\n        padding: 0 ")
env.out(rt.e(v.fx(6)))
env.out(" ")
env.out(rt.e(v.fx(5)))
env.out(";\n        font-size: ")
env.out(rt.e(v.s(12)))
env.out(";\n        font-weight: normal;\n        border-bottom: ")
env.out(rt.e(v.hair))
env.out(";\n    }\n    table.items th.num { text-align: center; }\n    table.items th.amt { text-align: ")
env.out(rt.e(v.end))
env.out("; }\n    table.items td {\n        padding: ")
env.out(rt.e(v.fx(4)))
env.out(" ")
env.out(rt.e(v.fx(6)))
env.out(" ")
env.out(rt.e(v.fx(4)))
env.out(";\n        font-size: ")
env.out(rt.e(v.s(12)))
env.out(";\n        border-bottom: ")
env.out(rt.e(v.hair))
env.out(";\n        vertical-align: top;\n        \n        word-wrap: break-word;\n        overflow-wrap: break-word;\n    }\n    /* واسمُ الصنف أقوى من سطر وصفه — وهو ما يُبحث عنه في السطر */\n    table.items td.item { font-weight: bold; }\n    /*\n        وما يميّز البندَ تحته — ملاحظتُه وخياراتُه والمشمولُ في ثمنه — أخفُّ\n        منه ولا يُزاحمه (`InvoiceLineDetails::rows`). والإضافةُ المدفوعةُ صفٌّ\n        بمالها تحت صنفها، مزاحةً عنه بقدر ما تُقرأ تابعةً له لا صنفًا آخر.\n    */\n    table.items td.item .detail {\n        font-weight: normal;\n        color: var(--document-second); color: ")
env.out(rt.e(rt.at(v.t, "second")))
env.out(";\n        padding-top: ")
env.out(rt.e(v.fx(1)))
env.out(";\n    }\n    table.items tr.sub td.item { font-weight: normal; padding-")
env.out(rt.e(v.start))
env.out(": ")
env.out(rt.e(v.fx(16)))
env.out("; }\n\n    /*\n        الصفُّ لا ينكسر بين صفحتين، والرأسُ يتكرّر على كلّ صفحة.\n\n        سطرٌ نصفُه هنا ونصفُه هناك يُقرأ مرّتين، وجدولٌ يمتدّ ثلاثَ صفحاتٍ\n        بلا رؤوسِ أعمدةٍ في الثانية والثالثة يُقرأ بالتخمين: أيُّ عمودٍ\n        الكميّةُ وأيُّها السعر.\n    */\n    table.items tr { page-break-inside: avoid; }\n    table.items thead { display: table-header-group; }\n    table.items tfoot { display: table-footer-group; }\n    table.items td.empty {\n        text-align: center;\n        color: var(--document-second); color: ")
env.out(rt.e(rt.at(v.t, "second")))
env.out(";\n        padding: ")
env.out(rt.e(v.fx(18)))
env.out(" ")
env.out(rt.e(v.fx(6)))
env.out(";\n    }\n\n    /* ————————————————— المجاميع ————————————————— */\n\n    /*\n        ═══ المجاميعُ أسطرٌ تتبع الجدول، لا لوحةٌ بجانبه ═══\n\n        في المرجع تقع تحت الجدول مباشرة، بأعمدةٍ تحاذي أعمدتَه: المبلغُ\n        تحت «المجموع»، والتسميةُ تحت «السعر»، والعملةُ في الطرف. فتُقرأ\n        امتدادًا للجدول لا كتلةً ثانية.\n\n        ولا إطارَ ولا أرضيّةَ ولا خطَّ فوق الإجمالي: الخطُّ الأخيرُ من\n        الجدول يفصله عمّا قبله، والمقاسُ والوزنُ يقولان أيُّها الأهمّ.\n    */\n    table.totals { width: 100%; border-collapse: collapse; page-break-inside: avoid; }\n    table.totals td {\n        border: none;\n        padding: ")
env.out(rt.e(v.fx(3)))
env.out(" ")
env.out(rt.e(v.fx(6)))
env.out(";\n        font-size: ")
env.out(rt.e(v.s(12)))
env.out(";\n        vertical-align: top;\n        text-align: ")
env.out(rt.e(v.start))
env.out(";\n    }\n    table.totals td.amt { text-align: ")
env.out(rt.e(v.end))
env.out("; }\n    \n    table.totals td.lblcell { line-height: ")
env.out(rt.e(rt.fn.round((rt.num(14.6) / rt.num(12)), 3)))
env.out("; }\n    /* والإجماليُّ أثقلُ سطرٍ فيها — بالوزن وحده */\n    table.totals tr.grand td { font-weight: bold; }\n    table.totals tr.grand td.lblcell .lbl2 { font-weight: normal; }\n\n    /* ————————————————— كتلٌ متفرّقة ————————————————— */\n\n    /*\n        الملاحظاتُ والشروط — عنوانٌ صغيرٌ ونصٌّ تحته، بلا صندوق.\n\n        وتقع في الجهة المقابلة للمجاميع حيث كان نصفُ السطر خاليًا، والرمزُ\n        أسفلها. انظر `partials/close`: هي التي تبني العمودين لتسع أوراق.\n    */\n    table.stack { width: 100%; border-collapse: collapse; }\n    table.stack td { border: none; padding: 0 0 ")
env.out(rt.e(v.fx(7)))
env.out(" 0; vertical-align: top; text-align: ")
env.out(rt.e(v.start))
env.out("; }\n    table.stack tr:last-child td { padding-bottom: 0; }\n    table.stack td.cap { padding-bottom: ")
env.out(rt.e(v.fx(2)))
env.out("; }\n\n    /*\n        وخانةُ التوقيع خطٌّ يُوقَّع فوقه — لا صندوقٌ منقوطٌ حوله.\n\n        الفراغُ المحجوز ثمّ الخطُّ ثمّ اسمُ ما يُوقَّع تحته: وهو ما تستعمله\n        كلُّ استمارةٍ تُوقَّع، ويُقرأ موضعًا بلا إطار.\n    */\n    table.sign { width: 100%; border-collapse: collapse; margin-top: ")
env.out(rt.e(v.fx(22)))
env.out("; page-break-inside: avoid; }\n    table.sign td.gap { width: ")
env.out(rt.e(v.fx(24)))
env.out("; padding: 0; }\n    table.sign td.space { border: none; padding: 0; height: ")
env.out(rt.e(v.fx(26)))
env.out("; font-size: 0; line-height: 0; }\n    table.sign td.box {\n        border-top: ")
env.out(rt.e(v.hair))
env.out(";\n        padding: ")
env.out(rt.e(v.fx(5)))
env.out(" 0 0 0;\n        vertical-align: top;\n    }\n\n    /*\n        ═══ خاتمةُ الورقة: فاصلٌ يتمدّد، ثمّ كتلةٌ تقف في الأسفل ═══\n\n        `.pagespacer` لا ارتفاعَ له في الـPDF — هو **علامة**: عندها يشقّ\n        `MpdfDriver::sheet` الرسمَ شطرين ويكتب الفراغَ محسوبًا. وعلى\n        الشاشة يتمدّد بـflexbox لأنّ صندوقَ الورقة بمقاس A4 فعليًّا.\n\n        والخاتمةُ لا تنكسر بين صفحتين: رمزٌ في أسفل صفحةٍ وسطرُ شكرٍ في\n        أعلى التالية خاتمةٌ مقطوعة.\n    */\n    /*\n        و`flex` خارجَ الوسائط: يقرؤه المتصفّحُ على الشاشة **وعند الطبع**.\n\n        كان داخل `@media screen` وحدَها، فطبعُ الورقة من المتصفّح يُخرجها\n        بخاتمةٍ ملتصقةٍ بالمجاميع — قِيس بـChrome. وصندوقُ الورقة عمودٌ\n        مرن في الموضعين: `display: flex` هنا للشاشة، وفي كتلة `print`\n        بارتفاع منطقة المحتوى — انظر `PaperSize::css`.\n\n        وmpdf يتجاهل `flex` كلَّه: موضعُ الخاتمة عنده بالحساب لا بالتخطيط.\n    */\n    .pagespacer { flex: 1 1 auto; font-size: 0; line-height: 0; }\n    .closezone { page-break-inside: avoid; }\n\n    @media screen {\n        .paper { display: flex; flex-direction: column; }\n        .pagespacer { min-height: ")
env.out(rt.e(v.fx(18)))
env.out("; }\n    }\n\n    /* والرمزُ لا يركب على الجدول: كتلةٌ محجوزةٌ كاملةً */\n    .qr-block { page-break-inside: avoid; margin-top: ")
env.out(rt.e(v.fx(4)))
env.out("; }\n    .qr-block .c { text-align: center; }\n    .qr-cap {\n        font-size: ")
env.out(rt.e(v.s(10)))
env.out(";\n        color: var(--document-second); color: ")
env.out(rt.e(rt.at(v.t, "second")))
env.out(";\n        margin-top: ")
env.out(rt.e(v.fx(2)))
env.out(";\n        line-height: 1.35;\n    }\n\n    .foot {\n        margin-top: ")
env.out(rt.e(v.fx(8)))
env.out(";\n        padding-top: ")
env.out(rt.e(v.fx(4)))
env.out(";\n        border-top: ")
env.out(rt.e(v.hair))
env.out(";\n        color: var(--document-second); color: ")
env.out(rt.e(rt.at(v.t, "second")))
env.out(";\n        font-size: ")
env.out(rt.e(v.s(11)))
env.out(";\n        page-break-inside: avoid;\n    }\n\n    /*\n        ═══ تذييلُ الورقة: هادئٌ ولا ينافس — وللشاشة وحدها ═══\n\n        في المرجع سطرٌ واحدٌ صغيرٌ في أسفل الصفحة: اسمُ المُصدِر في طرف،\n        و«Page 1 of 1 - Server» في الآخر. لا خطَّ فوقه ولا وزن.\n\n        وفي الـPDF يرسم هذا السطرَ **كاملًا** `MpdfDriver::pageNumbers` في\n        تذييل كلّ صفحة: الاسمُ في طرفٍ والصفحةُ ورقمُ المستند في الآخر.\n        فكتلةٌ في مجرى الورقة تحمل الاسمَ كانت تطبعه مرّتين — واحدةً\n        فوق الأخرى بفارق سنتيمتر.\n\n        وأسوأُ من التكرار أثرُه على الصفحات: كتلةٌ في آخر المجرى لا يتّسع\n        لها ما بقي من الصفحة **تفتح صفحةً جديدة** — فاتورةٌ بثلاثين صنفًا\n        كانت تخرج ثلاثَ صفحات، ثالثتُها بيضاءُ إلّا من اسم المتجر.\n\n        والرابطُ العامُّ والمعاينةُ لا محرّكَ فيهما ولا تذييلَ صفحة، فتبقى\n        الكتلةُ لهما وحدهما — بالطريق نفسِه الذي يُرسَم به صندوقُ الورقة:\n        mpdf يقرأ `print` ويتجاهل `screen` كاملًا. انظر `PaperSize`.\n    */\n    /*\n        والإخفاءُ على كتلةٍ لا على جدول — قِيس في mpdf.\n\n        `display: none` على `<table>` يتجاهله المحرّكُ صامتًا فيُطبع\n        الجدولُ كما هو، ويحترمه على `<div>`. فالكتلةُ غلافٌ يُخفى،\n        والجدولُ في جوفها كما هو.\n    */\n    div.docfoot { display: none; }\n\n    @media screen {\n        div.docfoot { display: block; }\n\n        table.docfoot {\n            width: 100%;\n            border-collapse: collapse;\n            margin-top: ")
env.out(rt.e(v.fx(4)))
env.out(";\n        }\n        table.docfoot td {\n            border: none;\n            padding: 0;\n            font-size: ")
env.out(rt.e(v.s(10)))
env.out(";\n            color: var(--document-second); color: ")
env.out(rt.e(rt.at(v.t, "second")))
env.out(";\n            text-align: center;\n            line-height: 1.4;\n        }\n    }\n</style>\n")
},
  "documents.v1.partials.totals": (env, rt, v) => {
env.out("\n")
;v.rows = rt.fn.array_values(rt.fn.array_filter((v.totals ?? []), ((...a) => ((v) => (rt.fn.filled((rt.at(v.r, "value") ?? null))))({ ...v, r: a[0] }))))
;v.w = (rt.bool((v.wide ?? false)) ? [6, 66, 28] : [58, 18, 24])
;v.nowrap = (rt.bool((v.wide ?? false)) ? " style=\"white-space:nowrap\"" : "")
env.out("\n")
if ((rt.num(rt.fn.count(v.rows)) > rt.num(0))) {
env.out("    <table class=\"totals\">\n        ")
;v.__currentLoopData = v.rows
;env.addLoop(v.__currentLoopData)
for (const [k, item] of rt.entries(v.__currentLoopData)) {
v.row = item
;env.incrementLoopIndices()
;v.loop = env.getLastLoop()
env.out("            ")
;[v.first, v.second] = rt.Paper.pair(rt.at(v.row, "label"))
env.out("            <tr class=\"")
env.out(rt.e((rt.bool((rt.at(v.row, "grand") ?? false)) ? "grand" : "")))
env.out("\">\n                <td style=\"width:")
env.out(rt.e(rt.at(v.w, 0)))
env.out("%\"></td>\n                <td style=\"width:")
env.out(rt.e(rt.at(v.w, 1)))
env.out("%\" class=\"lblcell\">\n                    <span class=\"lbl\">")
env.out(rt.e(v.first))
env.out("</span>")
env.out(rt.str(((rt.bool((v.wide ?? false)) && (v.second !== "")) ? ((" <span class=\"lbl2\">" + rt.e(v.second)) + "</span>") : "")))
if (rt.bool(rt.fn.filled((rt.at(v.row, "hint") ?? null)))) {
env.out("&nbsp;<span class=\"lbl2 ltr\"")
env.out(rt.str(v.nowrap))
env.out(">")
env.out(rt.e((rt.bool((v.wide ?? false)) ? rt.fn.str_replace(" ", " ", rt.str(rt.at(v.row, "hint"))) : rt.at(v.row, "hint"))))
env.out("</span>")
env.out(rt.str((rt.bool(rt.fn.filled((rt.at(v.row, "hint_date") ?? null))) ? ((" <span class=\"lbl2\" dir=\"ltr\" style=\"white-space:nowrap\">" + rt.e(rt.at(v.row, "hint_date"))) + "</span>") : "")))
}
env.out("                    ")
if (((v.second !== "") && !rt.bool((v.wide ?? false)))) {
env.out("                        <br><span class=\"lbl2\">")
env.out(rt.e(v.second))
env.out("</span>\n                    ")
}
env.out("                </td>\n                \n                <td style=\"width:")
env.out(rt.e(rt.at(v.w, 2)))
env.out("%\" class=\"amt\"><span dir=\"ltr\">")
env.out(rt.e(rt.at(v.row, "value")))
env.out("</span></td>\n            </tr>\n        ")
}
;env.popLoop()
;v.loop = env.getLastLoop()
env.out("    </table>\n")
}
},
  "documents.v1.partials.webfont": (env, rt, v) => {
env.out("\n    @media screen {\n        @font-face {\n            font-family: 'IBM Plex Sans Arabic';\n            font-style: normal;\n            font-weight: 400;\n            font-display: swap;\n            src: url('/fonts/ibmpsa-5.woff2') format('woff2');\n            unicode-range: U+0600-06FF, U+0750-077F, U+0870-088E, U+0890-0891, U+0897-08E1, U+08E3-08FF, U+200C-200E, U+2010-2011, U+204F, U+2E41, U+FB50-FDFF, U+FE70-FE74, U+FE76-FEFC;\n        }\n        @font-face {\n            font-family: 'IBM Plex Sans Arabic';\n            font-style: normal;\n            font-weight: 400;\n            font-display: swap;\n            src: url('/fonts/ibmpsa-8.woff2') format('woff2');\n            unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD;\n        }\n        @font-face {\n            font-family: 'IBM Plex Sans Arabic';\n            font-style: normal;\n            font-weight: 700;\n            font-display: swap;\n            src: url('/fonts/ibmpsa-17.woff2') format('woff2');\n            unicode-range: U+0600-06FF, U+0750-077F, U+0870-088E, U+0890-0891, U+0897-08E1, U+08E3-08FF, U+200C-200E, U+2010-2011, U+204F, U+2E41, U+FB50-FDFF, U+FE70-FE74, U+FE76-FEFC;\n        }\n        @font-face {\n            font-family: 'IBM Plex Sans Arabic';\n            font-style: normal;\n            font-weight: 700;\n            font-display: swap;\n            src: url('/fonts/ibmpsa-20.woff2') format('woff2');\n            unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD;\n        }\n    }\n")
},
  "documents.v1.purchase": (env, rt, v) => {
;v.show = ((...a) => ((v) => (rt.bool((rt.at(v.tpl, v.k) ?? v.default))))({ ...v, k: a[0], default: a[1] ?? true }))
;v.headerNote = rt.fn.trim(rt.str((rt.at(v.tpl, "header") ?? "")))
;v.vatNumber = (rt.bool(v.show("show_vat_no")) ? (v.vatNumber ?? "") : "")
;v.issuerCap = "المشتري"
env.out("\n")
;env.startSection("type", "أمر شراء")
;env.startSection("number", rt.at(v.doc, "number"))
env.out("\n")
;env.startSection("parties")
env.out("    ")
if (rt.bool(v.show("show_supplier"))) {
env.out("        ")
env.out(rt.str(env.make("documents.v1.partials.parties", { "parties": rt.at(v.doc, "parties") }, v).render()))
env.out("    ")
}
;env.stopSection()
env.out("\n")
;v.metaCells = rt.fn.array_merge([{ "label": "رقم الأمر", "value": rt.at(v.doc, "number") }], ((rt.bool(v.show("show_datetime")) && rt.bool(rt.fn.filled(rt.at(v.doc, "date")))) ? [{ "label": "تاريخ الأمر", "value": rt.at(v.doc, "date") }] : []), (rt.at(v.doc, "meta") ?? []), ((rt.bool(v.show("show_branch", false)) && rt.bool(rt.fn.filled(rt.at(v.doc, "branch")))) ? [{ "label": "يُشحن إلى", "value": rt.at(v.doc, "branch") }] : []))
env.out("\n")
;env.startSection("figure")
env.out("    \n    ")
if (rt.bool(v.showPrices)) {
env.out("        ")
env.out(rt.str(env.make("documents.v1.partials.figure", { "label": "إجمالي الأمر", "value": (rt.at(rt.fn.collect(rt.at(v.doc, "totals")).firstWhere("grand", true), "value") ?? ""), "status": "" }, v).render()))
env.out("    ")
}
;env.stopSection()
env.out("\n")
;env.startSection("body")
env.out("    ")
env.out(rt.str(env.make("documents.v1.partials.items", { "items": rt.at(v.doc, "items"), "showPrices": v.showPrices, "itemsLabel": "الصنف المطلوب", "qtyLabel": "المطلوبة" }, v).render()))
env.out("\n    \n    ")
env.out(rt.str(env.make("documents.v1.partials.totals", { "totals": (rt.bool(v.showPrices) ? rt.at(v.doc, "totals") : []) }, v).render()))
env.out("\n    ")
env.out(rt.str(env.make("documents.v1.partials.close", { "panels": [(rt.bool(v.show("show_notes")) ? { "cap": "ملاحظات وشروط", "text": rt.at(v.doc, "notes") } : [])] }, v).render()))
env.out("\n    ")
if (rt.bool(v.show("show_signature", false))) {
env.out("        <table class=\"sign sm\">\n            <tr>\n                <td class=\"space\" colspan=\"3\"></td>\n            </tr>\n            <tr>\n                <td class=\"box\">")
env.out(rt.e(rt.fn.__("اعتماد الطلب")))
env.out("</td>\n                <td class=\"gap\"></td>\n                <td class=\"box\">")
env.out(rt.e(rt.fn.__("إقرار المورّد")))
env.out("</td>\n            </tr>\n        </table>\n    ")
}
;env.stopSection()
env.out("\n")
if ((rt.fn.trim(rt.str((rt.at(v.tpl, "footer") ?? ""))) !== "")) {
env.out("    ")
;env.startSection("foot")
env.out("        ")
;v.__currentLoopData = rt.fn.preg_split("/\\r\\n|\\r|\\n/", rt.at(v.tpl, "footer"))
;env.addLoop(v.__currentLoopData)
for (const [k, item] of rt.entries(v.__currentLoopData)) {
v.l = item
;env.incrementLoopIndices()
;v.loop = env.getLastLoop()
env.out("            <div>")
env.out(rt.e(v.l))
env.out("</div>\n        ")
}
;env.popLoop()
;v.loop = env.getLastLoop()
env.out("    ")
;env.stopSection()
}
env.out("\n")
env.out(rt.str(env.make("documents.v1.layout", v).render()))
},
  "documents.v1.supplier-invoice": (env, rt, v) => {
;v.show = ((...a) => ((v) => (rt.bool((rt.at(v.tpl, v.k) ?? v.default))))({ ...v, k: a[0], default: a[1] ?? true }))
;v.headerNote = rt.fn.trim(rt.str((rt.at(v.tpl, "header") ?? "")))
;v.vatNumber = (rt.bool(v.show("show_vat_no")) ? (v.vatNumber ?? "") : "")
;v.issuerCap = "المشتري"
env.out("\n")
;env.startSection("type", "فاتورة المورّد")
;env.startSection("number", rt.at(v.doc, "number"))
env.out("\n")
;env.startSection("parties")
env.out("    ")
if (rt.bool(v.show("show_supplier"))) {
env.out("        ")
env.out(rt.str(env.make("documents.v1.partials.parties", { "parties": rt.at(v.doc, "parties") }, v).render()))
env.out("    ")
}
;env.stopSection()
env.out("\n")
;v.metaCells = rt.fn.array_merge([{ "label": "رقم فاتورة المورّد", "value": rt.at(v.doc, "number") }], (rt.bool(v.show("show_datetime")) ? (rt.at(v.doc, "meta") ?? []) : rt.fn.array_values(rt.fn.array_filter((rt.at(v.doc, "meta") ?? []), ((...a) => ((v) => (!rt.bool(rt.fn.in_array((rt.at(v.c, "label") ?? ""), ["تاريخ الإصدار", "تاريخ الاستحقاق"], true))))({ ...v, c: a[0] }))))))
env.out("\n")
;env.startSection("figure")
env.out("    \n    ")
;v.due = rt.fn.collect(rt.at(v.doc, "totals")).firstWhere("due", true)
env.out("    ")
;v.grand = rt.fn.collect(rt.at(v.doc, "totals")).firstWhere("grand", true)
env.out("    ")
env.out(rt.str(env.make("documents.v1.partials.figure", { "label": (rt.bool(v.due) ? "الرصيد المستحق" : (rt.at(v.grand, "label") ?? "الإجمالي")), "value": (rt.at(rt.or(v.due, v.grand), "value") ?? ""), "status": (rt.at(v.doc, "status") ?? "") }, v).render()))
;env.stopSection()
env.out("\n")
;env.startSection("body")
env.out("    ")
env.out(rt.str(env.make("documents.v1.partials.totals", { "totals": rt.at(v.doc, "totals") }, v).render()))
env.out("\n    ")
env.out(rt.str(env.make("documents.v1.partials.close", { "panels": [{ "cap": "عن هذه الورقة", "text": rt.fn.__("سجلُّ المتجر لهذه الفاتورة، لا أصلَها عند المورّد — وبضاعتُها في أمر الشراء وسندات الاستلام.") }, (rt.bool(v.show("show_notes")) ? { "cap": "ملاحظات", "text": rt.at(v.doc, "notes") } : [])] }, v).render()))
;env.stopSection()
env.out("\n")
if ((rt.fn.trim(rt.str((rt.at(v.tpl, "footer") ?? ""))) !== "")) {
env.out("    ")
;env.startSection("foot")
env.out("        ")
;v.__currentLoopData = rt.fn.preg_split("/\\r\\n|\\r|\\n/", rt.at(v.tpl, "footer"))
;env.addLoop(v.__currentLoopData)
for (const [k, item] of rt.entries(v.__currentLoopData)) {
v.l = item
;env.incrementLoopIndices()
;v.loop = env.getLastLoop()
env.out("            <div>")
env.out(rt.e(v.l))
env.out("</div>\n        ")
}
;env.popLoop()
;v.loop = env.getLastLoop()
env.out("    ")
;env.stopSection()
}
env.out("\n")
env.out(rt.str(env.make("documents.v1.layout", v).render()))
},
}
