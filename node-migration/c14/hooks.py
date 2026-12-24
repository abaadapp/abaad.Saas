#!/usr/bin/env python3
"""C14 — يطبّق على نسخة اختبارٍ ما يطلبه PROGRESS-C14 §8 من الملفّات المشتركة (لا يُودَع ناتجُه). آمنُ الإعادة."""
import pathlib, re
root = pathlib.Path(__file__).resolve().parent.parent / 'server'
routes = root / 'start/routes.ts'
s = routes.read_text()
names = (root / 'start/routes_c14.ts').read_text()
OLD = {  # السطرُ القديم ⇒ الاسمُ الذي يحلّ محلّه
    "router.post('/admin/products', [T5bController, 'productStore'])\n": 'admin.products.store',
    "router.put('/admin/products/:id', [T5bController, 'productUpdate']).where('id', router.matchers.number())\n": 'admin.products.update',
    "router.patch('/admin/products/:id/quick', [T5bController, 'productQuick']).where('id', router.matchers.number())\n": 'admin.products.quick',
    "router.post('/admin/products/:id/toggle', [T5bController, 'productToggle']).where('id', router.matchers.number())\n": 'admin.products.toggle',
    "router.delete('/admin/products/:id', [T5bController, 'productDestroy']).where('id', router.matchers.number())\n": 'admin.products.destroy',
    "router.get('/admin/products/stock-feed', [T5aController, 'stockFeed'])\n": 'admin.products.stockFeed',
    "router.get('/admin/products', [T5aController, 'productsIndex'])\n": 'admin.products.index',
    "router.get('/admin/products/create', [T5aController, 'productsCreate']).as('t5a.products.create')\n": 'admin.products.create',
    "router.get('/admin/products/:id', [T5aController, 'productsShow']).as('t5a.products.show').where('id', router.matchers.number())\n": 'admin.products.show',
    "router.get('/admin/products/:id/edit', [T5aController, 'productsEdit']).as('t5a.products.edit').where('id', router.matchers.number())\n": 'admin.products.edit',
}
for line, name in OLD.items():
    if f"'{name}'" in names:
        s = s.replace(line, '')
if 'routes_c14' not in s:
    s += "\nimport './routes_c14.js'\n"
routes.write_text(s)
# حملُ خادم الاختبار يتقلّب بين النظامين، فيؤجَّل عملُ الصور في أحدهما دون الآخر: يُفتح الحارسُ في المرجع (تُقرأ عند تشغيل servers.sh start)
env = root.parent / 'laravel-ref/.env'
if env.exists() and 'IMAGES_GATE_MAX_LOAD' not in env.read_text():
    env.write_text(env.read_text().rstrip('\n') + '\nIMAGES_GATE_MAX_LOAD=100000\nIMAGES_GATE_AVAILABLE_MB=1\nIMAGES_GATE_MIN_DISK_MB=0\nIMAGES_RESERVE_MB=0\n')
