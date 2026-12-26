/** C9 — ‎@vite([...])‎: وسومُ التحميل المسبق ثمّ الأنماط ثمّ البرنامج من public/build/manifest.json، بترتيب Illuminate\Foundation\Vite */
import { readFileSync, statSync } from 'node:fs'
import { conf } from './conf.js'
import { arr, s } from './runtime/core.js'
import { ctx } from './runtime/ctx.js'
import { HtmlString } from './runtime/facades.js'
type Chunk = { file: string; css?: string[]; imports?: string[]; integrity?: string; isEntry?: boolean; src?: string }
let held: { at: number; m: Record<string, Chunk> } | null = null
const manifest = () => {
  const f = conf.publicPath('build/manifest.json')
  const at = statSync(f).mtimeMs
  if (held?.at !== at) held = { at, m: JSON.parse(readFileSync(f, 'utf8')) }
  return held!.m
}
const url = (f: string) => conf.absolute(`build/${f}`)
const css = (f: string) => /\.(css|less|sass|scss|styl|stylus|pcss|postcss)$/.test(f)
const tag = (f: string) => (css(f) ? `<link rel="stylesheet" href="${url(f)}" />` : `<script type="module" src="${url(f)}"></script>`)
const pre = (f: string) => (css(f) ? `<link rel="preload" as="style" href="${url(f)}" />` : `<link rel="modulepreload" as="script" href="${url(f)}" />`)
/** AddLinkHeadersForPreloadedAssets: ترويسةُ Link بما حُمِّل مسبقًا */
export const preloaded = new WeakMap<object, string[]>()
export const viteTags = (entries: any): HtmlString => {
  const m = manifest()
  const tags: string[] = []
  const pres: string[] = []
  const deep = (x: Chunk, seen: string[] = []): string[] => {
    for (const i of x.imports ?? []) if (!seen.includes(i)) { seen.push(i); deep(m[i], seen) }
    return seen
  }
  for (const e of arr(entries).vals().map(s)) {
    const c = m[e]
    if (!c) throw new Error(`Unable to locate file in Vite manifest: ${e}.`)
    pres.push(c.file)
    for (const i of deep(c)) { pres.push(m[i].file); for (const k of m[i].css ?? []) { pres.push(k); tags.push(tag(k)) } }
    tags.push(tag(c.file))
    for (const k of c.css ?? []) { pres.push(k); tags.push(tag(k)) }
  }
  const uniq = (x: string[]) => [...new Set(x)]
  const p = uniq(pres).sort((a, b) => Number(css(b)) - Number(css(a)))
  const on = ctx().request?.http
  if (on) preloaded.set(on, p.map((f) => `<${url(f)}>; ${css(f) ? 'rel="preload"; as="style"' : 'rel="modulepreload"; as="script"'}`))
  const all = uniq(tags)
  return new HtmlString(p.map(pre).join('') + [...all.filter((x) => x.startsWith('<link')), ...all.filter((x) => x.startsWith('<script'))].join(''))
}
