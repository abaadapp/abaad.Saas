/** C3 — `node ace <أمر>` بساعةٍ مجمَّدة: يقلع Adonis بأوامر app/console (السطر الواحد المطلوب في adonisrc يُضاف هنا في الذاكرة) ثمّ يشغّل الأمر كما يشغّله ace. */
import 'reflect-metadata'
import { Ignitor, prettyPrintError } from '@adonisjs/core/ignitor'
import { freeze } from './clock.js'
import { appendFileSync } from 'node:fs'
import { setLookup } from './commands/domains_check.js'
import { setTransport } from './mail.js'
import { fakePolicies } from './support/policies.js'

const ROOT = new URL('../../', import.meta.url)
if (process.env.C3_NOW) freeze(process.env.C3_NOW)
if (process.env.C3_POLICIES) fakePolicies(process.env.C3_POLICIES.split(','))
if (process.env.C3_DNS) { const map = JSON.parse(process.env.C3_DNS); setLookup(async (h) => (map[h] === undefined ? [] : map[h])) }
if (process.env.C3_MAIL) setTransport(async (m) => { appendFileSync(process.env.C3_MAIL!, JSON.stringify(m) + '\n'); if (process.env.C3_MAIL_FAIL && m.to.includes(process.env.C3_MAIL_FAIL)) throw new Error('smtp down') })
new Ignitor(ROOT, { importer: (p: string) => import(p.startsWith('.') ? new URL(p, ROOT).href : p) })
  .tap((app) => { app.initiating(() => { app.rcContents({ providers: [], preloads: [], commands: [() => import('./ace.js')] } as any) }) })
  .ace().handle(process.argv.slice(2)).catch((e) => { process.exitCode = 1; prettyPrintError(e) })
