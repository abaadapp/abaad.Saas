// C9 — تشغيلُ شيفرة الخادم (‎.ts‎) خارج Adonis في أدوات المقارنة: محوّلُ Adonis نفسُه، وبديلٌ خاوٍ لخدمتَي app وrouter
import { createRequire, registerHooks } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const POC = resolve(import.meta.dirname, '..')
await import(pathToFileURL(createRequire(resolve(POC, 'server/package.json')).resolve('@poppinss/ts-exec')).href)
const fake = { app: `export default { makePath: (...p) => ['${resolve(POC, 'server')}', ...p].join('/') }`, router: 'export default {}' }
registerHooks({ resolve: (spec, ctx, next) => { const m = /^@adonisjs\/core\/services\/(app|router)$/.exec(spec); return m ? { url: 'data:text/javascript,' + encodeURIComponent(fake[m[1]]), shortCircuit: true } : next(spec, ctx) } })
