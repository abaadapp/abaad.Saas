/** C15 — مساراتُ الورق وPDF. يُستورد من start/routes.ts بسطر واحد: `import './routes_c15.js'` */
import { registerFromManifest } from '../app/manifest/register.js'
import { admin, platform, shared } from '../app/pdf/http.js'
import { PAPERS, type Paper } from '../app/pdf/papers.js'

/** ضمُّ ملفّ الاشتراك يحتاج pdf-lib؛ وما لم تُثبَّت فالمسارُ يبقى عند Laravel */
const merges = (() => {
  try {
    return Boolean(import.meta.resolve('pdf-lib'))
  } catch {
    return false
  }
})()
const LIMIT: Record<string, [max: number, prefix: string, cookies?: string[]]> = {
  'platform-invoice.pdf': [60, 'platform-invoice'],
  'signup-quote.pdf': [60, 'signup-quote'],
  'documents.sign.pdf': [30, 'sign-paper', ['abaad_signed_copy']],
}
type Run = (http: any) => Promise<unknown>
const all = (papers: Record<string, Paper>, wrap: (name: string, p: Paper) => Run) =>
  Object.fromEntries(
    Object.entries(papers)
      .filter(([n]) => merges || n !== 'super-admin.businesses.subscription-file')
      .map(([n, p]) => {
        const run = wrap(n, p)
        return [n, [async () => ({ default: class { run = run } }), 'run'] as [() => Promise<any>, string]]
      })
  )
registerFromManifest({
  ...all(PAPERS.merchant, (n, p) => admin(n, ...p)),
  ...all(PAPERS.platform, (n, p) => platform(n, n.includes('.crm.') ? 'sales' : 'super', ...p)),
  ...all(PAPERS.shared, (n, [c, m, a]) => shared(LIMIT[n][0], LIMIT[n][1], c, m, a!, LIMIT[n][2])),
})
