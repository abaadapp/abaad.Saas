#!/usr/bin/env python3
"""C8 — يطبّق على نسخة اختبارٍ ما يطلبه PROGRESS-C8 §8 من الملفّات المشتركة (لا يُودَع ناتجُه). آمنُ الإعادة."""
import pathlib, re
routes = pathlib.Path(__file__).resolve().parent.parent / 'server/start/routes.ts'
s = routes.read_text()
s = s.replace("router.delete('/admin/orders/:number', [T3cController, 'destroyOrder'])\n", '')  # admin.orders.destroy في routes_c8
s = s.replace("router.put('/admin/orders/:number/items/:item', [T3dController, 'returnLine'])\n", '')  # admin.orders.items.update
if s.count('T3dController') == 1:
    s = re.sub(r"const T3dController = .*\n|import T3dController .*\n", '', s)
if 'routes_c8' not in s:
    s += "\nimport './routes_c8.js'\n"
routes.write_text(s)
# خادمُ Vite التطويريّ يردّ 403 على كلّ مضيفٍ لا يعرفه قبل أن يصل الطلبُ إلى المسارات؛ لا أثرَ له في النسخة المبنيّة
vite = routes.parent.parent / 'vite.config.ts'
s = vite.read_text()
if 'allowedHosts' not in s:
    assert 'export default defineConfig({\n' in s
    vite.write_text(s.replace('export default defineConfig({\n', "export default defineConfig({\n  server: { allowedHosts: ['ribbon.abaadapp.om'] },\n", 1))
