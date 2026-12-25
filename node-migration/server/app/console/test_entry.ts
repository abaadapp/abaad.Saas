/** C3 — `node ace <أمر>` بساعةٍ مجمَّدة: يقلع Adonis بأوامر app/console (السطر الواحد المطلوب في adonisrc يُضاف هنا في الذاكرة) ثمّ يشغّل الأمر كما يشغّله ace. */
import 'reflect-metadata'
import { Ignitor, prettyPrintError } from '@adonisjs/core/ignitor'
import { freeze, now } from './clock.js'
import { appendFileSync } from 'node:fs'
import { dnsStub, httpStub } from './test_stubs.js'
import { setHttp } from './http.js'
import { setResolver } from './commands/domains_check.js'
import { setTransport } from './mail.js'
import { fakePolicies } from './support/policies.js'

const ROOT = new URL('../../', import.meta.url)
if (process.env.C3_NOW) freeze(process.env.C3_NOW)
// شيفرةُ C10 تحت النسخ، وكاشُ C16 تحت إنذار الاشتراك، تقرآن Date.now لا ساعةَ الأوامر. ولهذين وحدَهما: مطالباتُ الصور في trash:purge بالساعة الحقيقيّة في الجانبين (time() في PHP)
if (process.env.C3_NOW && ['backup:run', 'subscriptions:notify'].includes(process.argv[2])) { const at = now().toMillis(); Date.now = () => at }
if (process.env.C3_POLICIES) fakePolicies(process.env.C3_POLICIES.split(','))
if (process.env.C3_DNS) setResolver(dnsStub(JSON.parse(process.env.C3_DNS)))
if (process.env.C3_HTTP) setHttp(httpStub(JSON.parse(process.env.C3_HTTP), (l) => appendFileSync(process.env.C3_HTTP_LOG!, l)))
if (process.env.C3_MAIL) setTransport(async (m) => { appendFileSync(process.env.C3_MAIL!, JSON.stringify(m) + '\n'); if (process.env.C3_MAIL_FAIL && m.to.includes(process.env.C3_MAIL_FAIL)) throw new Error('smtp down') })
new Ignitor(ROOT, { importer: (p: string) => import(p.startsWith('.') ? new URL(p, ROOT).href : p) })
  .tap((app) => { app.initiating(() => { app.rcContents({ providers: [], preloads: [], commands: [() => import('./ace.js')] } as any) }) })
  .ace().handle(process.argv.slice(2)).catch((e) => { process.exitCode = 1; prettyPrintError(e) })
