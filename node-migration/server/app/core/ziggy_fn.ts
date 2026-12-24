import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

/** نصُّ دالّة `route()` من Ziggy كما يكتبه `@routes`. بمسار الملفّ لا بـ`app.makePath`: عاملُ الطابور يستورد من يقرؤه خارج تطبيق Adonis، فلا `app` هناك (سقط به c3-two-owners) */
export const ziggyFn = readFileSync(resolve(import.meta.dirname, '../../resources/vendor-ziggy/route.umd.js'), 'utf8')
