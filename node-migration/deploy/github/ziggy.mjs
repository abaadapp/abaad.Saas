// مسارٌ جديدٌ في manifest/routes.json يُزاد على خريطة المسارات التي تقرؤها الشاشات؛ وما فيها يبقى كما هو.   node ziggy.mjs <ziggy.json> <routes.json>
import { readFileSync, writeFileSync } from 'node:fs'
const [file, manifest] = process.argv.slice(2), z = JSON.parse(readFileSync(file, 'utf8')), added = []
for (const r of JSON.parse(readFileSync(manifest, 'utf8')).routes) {
  if (!r.name) continue
  const was = z.routes[r.name], uri = r.uri === '/' ? '/' : r.uri.replace(/^\/+/, ''), methods = r.method === 'GET' ? ['GET', 'HEAD'] : [r.method]
  if (was) { if (was.uri.replace(/^\/+/, '') !== uri.replace(/^\/+/, '')) { console.error(`FAIL ziggy: ${r.name} moved from ${was.uri} to ${uri}`); process.exit(1) } continue }
  const parameters = [...uri.matchAll(/\{(\w+)\??\}/g)].map((m) => m[1]); z.routes[r.name] = { uri, methods, ...(parameters.length ? { parameters } : {}), ...(r.domain ? { domain: r.domain } : {}) }; added.push(r.name) }
if (added.length) writeFileSync(file, JSON.stringify(z)); console.log(`ok  ziggy ${Object.keys(z.routes).length} routes, ${added.length} new${added.length ? ': ' + added.join(' ') : ''}`)
