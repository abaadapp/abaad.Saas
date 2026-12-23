/** C15 — HTML الورقة ← مستندٌ يطبعه Chromium: القوالبُ لا تُمسّ، وكلُّ ما يخصّ المحرّك هنا (المقاسُ والتذييلُ والرموزُ وفروقُ mPDF) */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { qr } from '../native/qr.js'
import type { Job } from './types.js'

export const MARK = '<!--abaad:close-->'
export const PX = 96 / 25.4
const unesc = (s: string) =>
  s.replace(/&(?:#0?39|#x27|apos);/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
const cssText = (s: string) => `"${s.replace(/["\\]/g, '\\$&').replace(/[\n\r\f]/g, ' ')}"`

const fontDir = process.env.ABAAD_PDF_FONTS ?? resolve(import.meta.dirname, '../fonts')
let faces: string | null = null
/** الخطّان مضمَّنان: لا يُطلب شيءٌ من الشبكة ولا من القرص */
const fontFaces = () =>
  (faces ??= [
    [400, 'Regular'],
    [700, 'Bold'],
  ]
    .map(([w, f]) => `@font-face{font-family:ibmplexsansarabic;font-weight:${w};src:url(data:font/ttf;base64,${readFileSync(resolve(fontDir, `IBMPlexSansArabic-${f}.ttf`)).toString('base64')})}`)
    .join(''))

/** ‎<barcode type="QR" size="s">‎: ضلعُه 25mm × s وفيه هامشُ أربع وحدات، كما يرسمه mPDF */
export function codes(html: string): string {
  return html.replace(/<barcode code="([^"]*)" type="QR" size="([\d.]+)" error="(\w)"\s*\/?>/g, (_, code: string, size: string, level: string) => {
    const m = qr(unesc(code).replaceAll('\\r\\n', '\r\n').replaceAll('\\n', '\n'), level)
    const n = m.size + 8
    let d = ''
    for (let y = 0; y < m.size; y++)
      for (let x = 0; x < m.size; x++) {
        if (!m.dark(x, y)) continue
        let w = 1
        while (x + w < m.size && m.dark(x + w, y)) w++
        d += `M${x + 4} ${y + 4}h${w}v1h-${w}z`
        x += w
      }
    const mm = (25 * Number(size)).toFixed(3)
    return `<svg class="abaad-qr" style="width:${mm}mm;height:${mm}mm" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n}v${n}h-${n}z"/><path d="${d}"/><path fill="none" stroke="#000" stroke-width=".25" d="M.1 .1h${n - 0.2}v${n - 0.2}h-${n - 0.2}z"/></svg>`
  })
}

/** تذييلُ الصفحات كما يكتبه MpdfDriver::pageNumbers — بصناديق هامش @page */
function footer(job: Extract<Job, { kind: 'sheet' }>): string {
  if (job.preset.footer <= 0) return ''
  const rtl = job.locale !== 'en'
  const ctx = (job.context ?? '').trim()
  const base = `font-family:ibmplexsansarabic;vertical-align:bottom;padding-bottom:${job.preset.footer}mm;white-space:pre;direction:ltr;`
  if (ctx === '') return `@bottom-center{content:counter(page) " / " counter(pages);${base}font-size:8pt;color:#9ca3af;width:100%;text-align:center}`
  const cut = ctx.indexOf(' · ')
  const number = (cut < 0 ? ctx : ctx.slice(0, cut)).trim()
  const name = cut < 0 ? '' : ctx.slice(cut + 3).trim()
  const color = 'font-size:7.5pt;color:#8898b3;width:50%;'
  // جدولُ التذييل في mPDF باتّجاه المستند (rtl دائمًا في إعداده): الاسمُ يمينًا والصفحةُ يسارًا؛ ومحاذاةُ الخانة الثانية وحدَها تتبع اللغة
  return `@bottom-right{content:${cssText(name)};${base}${color}text-align:right;direction:${rtl ? 'rtl' : 'ltr'}}@bottom-left{content:"Page " counter(page) " of " counter(pages)${number === '' ? '' : ' ' + cssText(' - ' + number)};${base}${color}text-align:${rtl ? 'left' : 'right'}}`
}

/**
 * الافتراضيُّ الذي يبدأ منه mPDF (Css/DefaultCss) بدل افتراضيّ المتصفّح — تسبق أنماطَ القالب فتغلبها أنماطُه.
 * وأهمُّه: خليّةُ الجدول سطرُها 1.2 لا ترث سطرَ المتن. والمستندُ بلا doctype عمدًا: في هذا الوضع لا يرفع السطرَ إلّا حرفٌ فيه
 * (لا «دعامة» بخطّ الخليّة)، وهو حسابُ mPDF. القياسُ في docs/PDF-CUTOVER.md §الفروق.
 */
const BASE = `
html,body{margin:0;padding:0}
body{-webkit-print-color-adjust:exact;font-family:ibmplexsansarabic;font-size:11pt}
table{line-height:1.2;font-size:inherit;font-weight:inherit;font-style:inherit;color:inherit;text-align:inherit}
.abaad-qr{display:inline-block;vertical-align:bottom}
.abaad-w,.abaad-max td,.abaad-max th{white-space:nowrap}
.abaad-break td,.abaad-break th,.abaad-break .abaad-w{overflow-wrap:anywhere;white-space:normal!important}
thead,tfoot{break-inside:avoid}
`
/** حذفُ كتل ‎@media print|screen‎: mPDF يقرأ وسيطًا اسمُه mpdf فيتجاهلهما معًا، وكذلك هنا */
export function dropMedia(css: string): string {
  let out = ''
  for (let i = 0; ; ) {
    const m = /@media\s+(?:print|screen)\b[^{]*\{/g
    m.lastIndex = i
    const r = m.exec(css)
    if (!r) return out + css.slice(i)
    out += css.slice(i, r.index)
    let depth = 1
    let j = m.lastIndex
    for (; j < css.length && depth; j++) if (css[j] === '{') depth++
    else if (css[j] === '}') depth--
    else if (css.startsWith('/*', j)) j = css.indexOf('*/', j) + 1
    i = j
  }
}
const styles = (html: string) => html.replace(/(<style[^>]*>)([\s\S]*?)(<\/style>)/gi, (_, a: string, css: string, z: string) => a + dropMedia(css) + z)

export type Prepared = { html: string; widthPx: number; heightPx: number; close: boolean; mark: string }
export function prepare(job: Job): Prepared {
  const dir = job.locale === 'en' ? 'ltr' : 'rtl'
  const body = codes(styles(job.html))
  const doc = (css: string, inner: string) => `<html dir="${dir}"><head><meta charset="utf-8"><style>${fontFaces()}${BASE}${css}</style></head><body>${inner}</body></html>`
  if (job.kind === 'strip') {
    const m = job.widthMm <= 60 ? 2 : 3
    return { html: doc('', `<div id="abaad-strip" style="box-sizing:border-box;width:${job.widthMm}mm;padding:3mm ${m}mm 0">${body.replace(MARK, '')}</div>`), widthPx: job.widthMm * PX, heightPx: 0, close: false, mark: '' }
  }
  const p = job.preset
  const [w, h] = job.landscape ? [p.height, p.width] : [p.width, p.height]
  const page = `@page{size:${w}mm ${h}mm;margin:${p.top}mm ${p.side}mm ${p.bottom}mm;${footer(job)}}`
  const [main, close] = body.split(MARK, 2)
  // خاتمةٌ لا يُرسم منها شيء (اسمُ النشاط للشاشة وحدها) لا تُثبَّت
  const drawn = close === undefined ? '' : close.replace(/<div class="docfoot">\s*<table[\s\S]*?<\/table>\s*<\/div>/g, '')
  const some = close !== undefined && (/<svg class="abaad-qr"|<img/.test(drawn) || drawn.replace(/<[^>]*>/g, '').trim() !== '')
  const mark = '<div id="abaad-gap"></div>'
  return { html: doc(page, close === undefined ? main : main + mark + close + '<div id="abaad-end"></div>'), widthPx: (w - 2 * p.side) * PX, heightPx: (h - p.top - p.bottom) * PX, close: some, mark }
}
