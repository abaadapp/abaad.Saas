// Every screen of the shop, in English, on a computer and on a telephone
import { test } from 'node:test'
import { pages, screens, VIEWS } from './browser-kit.mjs'
const w = await screens()
for (const view in VIEWS) test(`the shop in English, ${view}`, () => w.sweep('admin_a', pages('/admin/'), 'en', view))
