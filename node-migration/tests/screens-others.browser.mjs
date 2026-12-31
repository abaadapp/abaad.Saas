// The platform's own screens, the till, and the doors that a visitor sees
import { test } from 'node:test'
import { pages, screens, VIEWS } from './browser-kit.mjs'
const w = await screens()
for (const lang of ['ar', 'en']) test(`the platform, ${lang}`, () => w.sweep('super', pages('/super-admin/'), lang, 'computer'))
for (const view in VIEWS) test(`the till, ${view}`, () => w.sweep('admin_a', pages('/pos'), 'ar', view))
for (const lang of ['ar', 'en']) for (const view in VIEWS) test(`a visitor, ${lang}, ${view}`, () => w.sweep(null, ['/login', '/register', '/forgot-password'], lang, view))
