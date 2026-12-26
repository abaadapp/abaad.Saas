// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {
  env.w('<!DOCTYPE html>\n<html lang="')
  env.w(F.e(R.call(F.app(), 'getLocale', [])))
  env.w('" dir="')
  env.w(F.e(R.call(F.app(), 'getLocale', []) === 'en' ? 'ltr' : 'rtl'))
  env.w(
    '">\n<head>\n    <meta charset="utf-8">\n    <meta name="viewport" content="width=device-width, initial-scale=1">\n    <title>'
  )
  env.w(F.e(v.message))
  env.w(
    '</title>\n    <style>\n        body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; background: #f7f7f5; color: #111; font-family: system-ui, -apple-system, "Segoe UI", Tahoma, sans-serif; padding: 16px; box-sizing: border-box; }\n        main { max-width: 480px; background: #fff; border: 1px solid #e5e5e2; border-radius: 12px; padding: 28px 24px; text-align: center; }\n        h1 { font-size: 18px; margin: 0 0 12px; }\n        p { font-size: 14px; color: #555; line-height: 1.7; margin: 0 0 20px; }\n        button { font: inherit; font-size: 14px; padding: 8px 18px; border-radius: 8px; border: 1px solid #111; background: #111; color: #fff; cursor: pointer; }\n    </style>\n</head>\n<body>\n    <main>\n        <h1>'
  )
  env.w(F.e(v.message))
  env.w('</h1>\n        <p>')
  env.w(F.e(v.detail))
  env.w('</p>\n        <button type="button" onclick="window.close()">')
  env.w(F.e(F.__('إغلاق')))
  env.w('</button>\n    </main>\n</body>\n</html>\n')
}
